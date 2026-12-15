import {gradeForResult} from './raw-results.mjs';
import {readingReportGrade} from './reading-report.mjs';

export const resultPolicyText='在线作答满 30 秒才计入成绩。已有雅思分低于 2.5 的记录不参与统计。';
export const isExcludedBand=band=>Number.isFinite(band)&&band>=0&&band<2.5;
const seconds=value=>Number.isFinite(value)&&value>=0;
const attemptKey=(name,id)=>JSON.stringify([name||'',id]);
const mockKey=r=>r.readingMockId||r.listeningMockId;
function durationOf(row){
  if(row.offline||row.sourceFile||row.source==='历史报告'||row.durationMeasured===false)return null;
  if(row.type==='reading'&&row.readingAssignment&&seconds(row.sessionDurationSec))return row.sessionDurationSec;
  if(mockKey(row)){
    if(seconds(row.sessionDurationSec))return row.sessionDurationSec;
    // Old mock clients apportioned one timer among passages. An individual allocation is not a timer.
    return null;
  }
  if(!seconds(row.durationSec))return null;
  if(row.durationSec===0&&row.durationMeasured!==true&&(
     row.type==='ideas'||row.type==='material'||/^paraphrases-|^extra-vocab-|^book-|^ext-(?:spell|words)-/.test(row.unitId||'')))return null;
  return row.durationSec;
}
function belowThreshold(grade){
  return isExcludedBand(grade?.band)||(!Number.isFinite(grade?.band)&&/^低于\s*2\.5(?:\s*分)?$/.test(grade?.label||''));
}
export function resultExclusionReason(row,catalog=[]){
  if(!row||row.absent||row.status==='absent')return '';
  const time=durationOf(row);
  if(time!==null&&time<30)return 'duration';
  const marked=row.marking?.status==='completed'?row.marking.overall:null;
  if(Number.isFinite(marked))return isExcludedBand(marked)?'band':'';
  const grade=row.resultGrade||gradeForResult(row,catalog)||row.sectionEstimate;
  if(belowThreshold(grade))return 'band';
  // A band recorded in the original report can coexist with a reference conversion.
  if(isExcludedBand(row.band)||isExcludedBand(row.readingBand)||belowThreshold(readingReportGrade(row)))return 'band';
  return '';
}
export const isExcludedResult=(row,catalog=[])=>Boolean(resultExclusionReason(row,catalog));

export function withResultContext(events){
  const marks=new Map(),mockParts=new Map(),times=new Map();
  for(const r of events){
    if(r.kind==='marking'&&r.marking)marks.set(attemptKey(r.name,r.attemptId),r.marking);
    if(!mockKey(r))continue;
    const key=attemptKey(r.name,mockKey(r));
    if(seconds(r.sessionDurationSec)){times.set(key,r.sessionDurationSec);continue;}
    if(!mockParts.has(key))mockParts.set(key,new Map());
    mockParts.get(key).set(r.unitId,r);
  }
  for(const [key,parts] of mockParts){
    if(times.has(key))continue;
    const rows=[...parts.values()];
    if(rows.length===(rows[0].readingMockId?3:4)&&rows.every(r=>seconds(r.durationSec)))
      times.set(key,rows.reduce((total,r)=>total+r.durationSec,0));
  }
  return events.map(r=>{
    if(r.kind&&r.kind!=='attempt')return r;
    const marking=marks.get(attemptKey(r.name,r.id));
    const sessionDurationSec=mockKey(r)&&times.get(attemptKey(r.name,mockKey(r)));
    return marking||seconds(sessionDurationSec)?{...r,...(marking?{marking}:{}),...(seconds(sessionDurationSec)?{sessionDurationSec}:{})}:r;
  });
}
export function validResultEvents(events,catalog=[]){
  const contextual=withResultContext(events),excluded=new Set(),mockSessions=new Map();
  for(const row of contextual){
    if(row.kind&&row.kind!=='attempt')continue;
    if(mockKey(row))mockSessions.set(attemptKey(row.name,row.id),mockKey(row));
    if(isExcludedResult(row,catalog))excluded.add(attemptKey(row.name,row.id));
  }
  return contextual.filter(row=>{
    if(excluded.has(attemptKey(row.name,row.attemptId||row.id)))return false;
    if(!row.parts?.length)return true;
    const keys=row.parts.map(p=>attemptKey(row.name,p.attemptId));
    if(!keys.some(k=>excluded.has(k)))return true;
    // A timed mock has its own measured total. An assembled weekly set depends on its individual attempts.
    const session=mockSessions.get(keys[0]);
    return Boolean(session&&keys.every(k=>mockSessions.get(k)===session));
  });
}

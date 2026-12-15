import {assessPassage} from './assess-passages';
import {readingBand} from '../public/portal/reading-band.mjs';

type Retrieve = (path:string) => Promise<Response>;
type PassageReceipt = {
  type:string; unitId:string; title:string; items:{questionId:string;answer:string}[];
  correct:number; total:number; readingQuestionCount?:number; readingPart?:number;
  practiceOnly?:boolean; readingMockId?:string; offline?:boolean; durationSec?:number; sessionDurationSec?:number; durationMeasured?:boolean;
};
type SetRequest = {id:string; partAttemptIds?:unknown};

function invalid(message:string):never {
  throw Object.assign(new Error(message),{status:422});
}

export async function assessReadingSet(db:D1Database, name:string, body:SetRequest, retrieve:Retrieve) {
  const ids=body.partAttemptIds;
  if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||
      typeof body.id!=='string'||!/^[a-zA-Z0-9_-]{12,100}$/.test(body.id)||
      !ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=180&&id!==body.id))
    invalid('整套阅读需要三篇不同的交卷记录。');
  const {results}=await db.prepare(
    "SELECT event_id,payload FROM activity WHERE name=? AND kind='attempt' AND event_id IN (?,?,?)"
  ).bind(name,...ids).all<{event_id:string;payload:string}>();
  const receipts=new Map(results.map(row=>[row.event_id,JSON.parse(row.payload) as PassageReceipt]));
  const parts=await Promise.all(ids.map(async(attemptId,index)=>{
    const r=receipts.get(attemptId);
    if(!r||r.practiceOnly||r.offline||r.type!=='reading'||(r.readingMockId && r.readingMockId!==body.id))
      invalid('请先同步本次模考的三篇阅读作答，再提交整卷。');
    // Receipts created before full-paper reporting can still be used when resuming a saved exam.
    const paper=r.readingPart ? r : await assessPassage(r,retrieve);
    if(paper?.readingPart!==index+1||paper.readingQuestionCount!==r.total||
        !Number.isInteger(r.total)||r.total<=0||!Number.isInteger(r.correct)||r.correct<0||r.correct>r.total)
      invalid('整卷须按顺序包含可完整评分的阅读 Part 1、2、3。');
    return {attemptId,unitId:r.unitId,title:r.title,correct:r.correct,total:r.total,
      ...(Number.isFinite(r.durationSec)?{durationSec:r.durationSec}:{}),
      ...(Number.isFinite(r.sessionDurationSec)?{sessionDurationSec:r.sessionDurationSec}:{})};
  }));
  const total=parts.reduce((sum,part)=>sum+part.total,0);
  if(total!==40||new Set(parts.map(p=>p.unitId)).size!==3)invalid('学术类阅读整卷须包含三篇不同文章，共 40 题。');
  const correct=parts.reduce((sum,part)=>sum+part.correct,0);
  const unitIds=parts.map(part=>part.unitId);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(unitIds)));
  const paperId=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  const cambridge=/^cambridge-(\d+)-test-(\d+)-reading-1$/.exec(unitIds[0]);
  const onePaper=cambridge&&unitIds.every((id,i)=>id==='cambridge-'+cambridge[1]+'-test-'+cambridge[2]+'-reading-'+(i+1));
  const title=onePaper?'剑桥雅思 '+cambridge[1]+' · Test '+cambridge[2]+' · 阅读整套':'阅读模考 · '+parts.map(p=>p.title).join(' / ');
  const sessions=parts.map(p=>p.sessionDurationSec).filter((s):s is number=>s!==undefined);
  const elapsed=sessions.length===parts.length?Math.max(...sessions):
    parts.every(p=>p.durationSec!==undefined)?parts.reduce((sum,p)=>sum+(p.durationSec||0),0):null;
  return {type:'readingset',mode:'mock',unitId:'reading-mock-'+paperId,title,items:[],parts,
    correct,total,score:100*correct/total,readingBand:readingBand(correct,total),
    ...(elapsed===null?{}:{durationSec:elapsed,durationMeasured:true})};
}

import {validResultEvents,isExcludedResult} from '../public/portal/result-policy.mjs';
import {gradeForResult,rawResult} from '../public/portal/raw-results.mjs';
import {isPublishedRubric,rubricItems} from '../public/portal/rubric-feedback.mjs';
import {observedSection,readingReportGrade} from '../public/portal/reading-report.mjs';
const five=new Set(['reading','listening','speaking','writing','vocabulary']);
const kinds={readingset:'reading',listeningset:'listening',dictation:'vocabulary',weekly:'vocabulary',synonym:'vocabulary'};
const plainFields='type unitId title correct total band status absent durationSec durationMeasured sessionDurationSec offline readingAssignment readingMockId listeningMockId practiceOnly practiceSkill verifiedPracticeOnly readingFullSet listeningFullSet readingScale readingPart readingQuestionCount listeningPart listeningQuestionCount subjectQuestionCount examPart taskKind repeatPart1Count trainingDate sourceFile sourceDetail attemptId updatedAt createdAt _verificationCleanup'.split(' ');
const partKeys=['attemptId','unitId','part','correct','total','readingPart','listeningPart','subjectQuestionCount','readingQuestionCount','listeningQuestionCount','examPart','repeatPart1Count'];
const partFields="(SELECT json_group_array(json_object("+partKeys.map(k=>"'"+k+"',json_extract(p.value,'$."+k+"')").join(',')+")) FROM json_each(payload,'$.parts') p) AS compactParts, CASE WHEN json_extract(payload,'$.unitId')='0caf3db4-0dce-4860-bbf5-6cd11f42a8d9' THEN (SELECT json_group_array(json_extract(item.value,'$.questionId')) FROM json_each(payload,'$.items') item) END AS questionIds";
const queryFields=partFields+','+plainFields.map(key=>"json_extract(payload,'$."+key+"') AS "+key).join(',');
const markFields="json_extract(payload,'$.marking.status') AS markStatus,json_extract(payload,'$.marking.source') AS markSource,json_extract(payload,'$.marking.model') AS markModel,json_extract(payload,'$.marking.overall') AS overall,json_extract(payload,'$.marking.taskKind') AS markKind,json_extract(payload,'$.marking.criteria') AS scales";
const day=value=>{
 if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const t=new Date(value).getTime();return value&&Number.isFinite(t)?new Date(t+28800000).toISOString().slice(0,10):null;
};
function normalize(r){
 const raw={...r,parts:JSON.parse(r.compactParts||'[]')};
 if(r.questionIds)raw.items=JSON.parse(r.questionIds).map(questionId=>({questionId}));
 for(const k of ['offline','absent','practiceOnly','verifiedPracticeOnly','readingFullSet','listeningFullSet','durationMeasured'])if(r[k]!==null)raw[k]=!!r[k];
 if(r.markStatus){
  const mark={status:r.markStatus,source:r.markSource,model:r.markModel,overall:r.overall,taskKind:r.markKind,criteria:JSON.parse(r.scales||'[]')};
  if(isPublishedRubric(mark))raw.marking=mark;
 }
 if(r.submittedAt)raw.createdAt=r.submittedAt;
 return raw;
}
function toPoint(r,catalog,allowed){
 const subject=kinds[r.type]||r.type;if(!five.has(subject)||r._verificationCleanup)return null;
 const date=day(r.trainingDate||r.createdAt);if(!date)return null;
 const raw=rawResult(r);
 const recorded=r.absent||r.status==='absent'?null:readingReportGrade(r);
 const grade=recorded?.basis==='原报告'?recorded:gradeForResult(r,catalog);
 const band=Number.isFinite(grade?.band)?grade.band:null;
 const section=['reading','listening'].includes(subject)?observedSection(r,subject,catalog):null;
 const task=r.taskKind||r.marking?.taskKind||(/task[ -]?1|小作文/i.test(r.title)?'task1':/task[ -]?2|大作文/i.test(r.title)?'task2':'');
 const scope=r.practiceSkill||((r.type==='dictation')?'听写':(r.type==='synonym')?'同义替换':(r.readingFullSet||r.listeningFullSet||r.type.endsWith('set')||raw?.total===40)?'全科试卷':section?.part?'Part '+section.part:task||'专项练习');
 const state=r.absent||r.status==='absent'?'absent':!allowed?'excluded':raw||band!==null?'scored':['writing','speaking'].includes(subject)?'pending':'unscored';
 const criteria=Object.fromEntries(rubricItems(r.marking).map(c=>[c?.name||c?.key,c?.score??c?.band]).filter(([name,score])=>typeof name==='string'&&Number.isFinite(score)));
 return {id:r.id,seq:r.seq||null,student:r.name,date,subject,title:r.title||r.unitId||'成绩登记',paper:r.unitId||r.title,scope,raw:raw?[raw.correct,raw.total]:null,band,basis:grade?.basis||'',criteria,state,source:r.source|| (r.offline?'课堂登记':'考试题库')};
}
export async function readBankGrowth(db,names,classId,catalog=[]){
 const group=JSON.stringify(names),arg=' IN (SELECT value FROM json_each(?))';
 const students=names.map(name=>({id:name,name,classId}));
 const [historical,activity,exams,goals]=await Promise.all([
  db.prepare('SELECT position,name,'+queryFields+','+markFields+' FROM historical_attempts WHERE name'+arg+' ORDER BY position').bind(group).all(),
  db.prepare("SELECT seq,event_id AS id,kind,name,created_at AS submittedAt,"+queryFields+','+markFields+" FROM activity WHERE name"+arg+" AND kind IN ('attempt','marking') ORDER BY seq").bind(group).all(),
  db.prepare('SELECT * FROM mock_exams WHERE name'+arg+' ORDER BY date,seq').bind(group).all(),
  db.prepare('SELECT name,target FROM graduation_targets WHERE name'+arg).bind(group).all()
 ]);
 const live=activity.results.map(normalize);
 const applicable=validResultEvents(live,catalog).filter(r=>r.kind==='attempt');
 const allowed=new Map(applicable.map(r=>[r.seq,r]));
 const points=[];
 for(const raw of historical.results){
  const r={...normalize(raw),id:'history:'+raw.position,source:'历史报告'};
  const p=toPoint(r,catalog,!isExcludedResult(r,catalog));if(p)points.push(p);
 }
 for(const r of live.filter(r=>r.kind==='attempt')){
  const p=toPoint(allowed.get(r.seq)||r,catalog,allowed.has(r.seq));if(p)points.push(p);
 }
 for(const exam of exams.results){
  for(const subject of ['reading','listening','writing','speaking']){
   if(!Number.isFinite(exam[subject])||exam[subject]<0||exam[subject]>9)continue;
   points.push({id:'exam:'+exam.id+':'+subject,student:exam.name,date:exam.date,subject,title:exam.batch||exam.source||'登记考试',paper:exam.batch||exam.source||'登记考试',scope:'全科试卷',source:exam.source||'教师登记',band:exam[subject],basis:'登记分数',state:'scored'});
  }
 }
 const targets=new Map(goals.results.map(g=>[g.name,g.target]));for(const s of students)if(targets.has(s.name))s.target=targets.get(s.name);
 return {classes:[classId],students,points,at:new Date().toISOString()};
}

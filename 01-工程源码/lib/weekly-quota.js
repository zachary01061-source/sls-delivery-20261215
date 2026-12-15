import {trialProductiveUnit} from '../public/portal/trial-productive.mjs';
import {assignedWeek} from './academic-week';
import {readingListeningPlan} from '../public/portal/week-plan.mjs';
import {weekendAssignments} from '../public/portal/weekend-plan.mjs';
import {nov30Homework} from '../public/portal/nov30-homework.mjs';
import {advancedForWeek} from '../public/vocab/weekly-plan.mjs';
import advancedCatalog from '../public/extra-vocab/catalog.json';
import {resultExclusionReason} from '../public/portal/result-policy.mjs';

const dated = {
  weekly:/^weekly-(\d{4}-\d{2}-\d{2})$/,
  writing:/^weekly-writing-(\d{4}-\d{2}-\d{2})-task[12]$/,
  speaking:/^speaking-week-(\d{4}-\d{2}-\d{2})$/,
  ideas:/^ideas-(\d{4}-\d{2}-\d{2})$/,
  synonym:/^paraphrases-(\d{4}-\d{2}-\d{2})$/
};
let catalogRequest;
export function readingCatalog(env,req){
  if(!catalogRequest){
    const binding=env.ASSETS||env.STATIC_ASSETS,url=new URL('/reading/catalog.json',req.url);
    catalogRequest=(binding?binding.fetch(new Request(url)):fetch(url)).then(res=>{
      if(!res.ok)throw Error('题库目录暂不可用。');
      return res.json();
    }).catch(err=>{catalogRequest=null;throw err;});
  }
  return catalogRequest;
}
const invalid=msg=>{throw Object.assign(new Error(msg),{status:422});};
export async function weeklyTask(type,unitId,explicit,env,req){
  if(/^trial-(writing|speaking)-/.test(unitId)){
    const task=trialProductiveUnit(type,unitId);
    if(!task||(explicit&&explicit!==task.trialDay))invalid('每日作业日期或题号无效。');
    return {weekKey:task.trialDay,type,unitId,limit:1};
  }
  const intrinsic=dated[type]?.exec(unitId)?.[1];
  if(!intrinsic&&!explicit)return null;
  const week=assignedWeek('weekly-'+(explicit||intrinsic));
  if(!week||intrinsic&&intrinsic!==week.weekKey)invalid('作业周次无效。');
  const {weekKey}=week;
  const windowed=['reading','listening','vocabulary'].includes(type);
  let questionCount;
  if(!intrinsic){
    if(type==='reading'||type==='listening'){
      const catalog=await readingCatalog(env,req);
      const weekend=weekendAssignments(catalog,weekKey).find(task=>task.type===type&&task.units[0]===unitId);
      if(weekend)return {weekKey,unitId,type,limit:1,windowed:true,questionCount:weekend.links[0].questionCount,weekendKey:weekend.taskKey};
      const plan=readingListeningPlan(catalog,weekKey);
      const item=plan[type].find(x=>x.id===unitId)||plan.previous?.[type]?.find(x=>x.id===unitId);
      if(!item)return null;
      questionCount=item.questionCount;
    }else if(type==='vocabulary'){
      if(advancedForWeek(advancedCatalog,weekKey)?.unitId!==unitId)return null;
    }else return null;
  }
  const readingAssignment=type==='reading'&&weekKey===nov30Homework.week&&nov30Homework.unitIds.includes(unitId)
    ?nov30Homework.id:null;
  return {weekKey,unitId,type,limit:type==='weekly'||type==='vocabulary'?3:1,windowed,questionCount,readingAssignment};
}

// Only the old, dated class instructions survive the move to teacher-published work.
// Repeating calendar selections are still available in the bank as independent practice.
export async function publishedWeekTask(type,unitId,week,env,req){
  if(week!==nov30Homework.week||!['reading','listening'].includes(type))return null;
  const catalog=await readingCatalog(env,req);
  const isPublished=nov30Homework.unitIds.includes(unitId)
    ||weekendAssignments(catalog,week).some(row=>row.type===type&&row.units.includes(unitId))
    ||type==='listening'&&readingListeningPlan(catalog,week).listening.some(row=>row.id===unitId);
  return isPublished?weeklyTask(type,unitId,week,env,req):null;
}

function candidateQuery(task){
  let predicate="name=? AND kind='attempt' AND json_extract(payload,'$.type')=? AND json_extract(payload,'$.unitId')=? AND json_extract(payload,'$.offline') IS NOT 1 AND json_extract(payload,'$._verificationCleanup') IS NULL AND json_extract(payload,'$.practiceContext') IS NOT 'independent'";
  const params=[task.type,task.unitId];
  if(task.weekendKey){
    return {predicate:predicate+" AND json_extract(payload,'$.weeklyAssignmentWeek')=?",params:[...params,task.weekKey]};
  }
  let legacy="json_extract(payload,'$.weeklyAssignmentWeek') IS NULL";
  if(task.windowed){
    const start=Date.parse(task.weekKey+'T00:00:00+08:00');
    legacy+=" AND created_at>=? AND created_at<?";
    params.push(task.weekKey,new Date(start).toISOString(),new Date(start+7*86400000).toISOString());
  }else params.push(task.weekKey);
  predicate+=" AND (json_extract(payload,'$.weeklyAssignmentWeek')=? OR ("+legacy+"))";
  return {predicate,params};
}

export async function quotaState(db,name,task){
  const {predicate,params}=candidateQuery(task);
  // Select only receipt metadata so even years of exercises with long essays do not fill a D1 response.
  const fields=['weeklyAssignmentWeek','correct','total','durationSec','durationMeasured','sectionEstimate','band','readingBand','resultGrade','marking'];
  const cols=fields.map(key=>"json_extract(payload,'$."+key+"') AS "+key).join(',');
  const {results}=await db.prepare("SELECT seq,event_id AS id,"+cols+",json_extract(payload,'$.recording.url') AS recording FROM activity WHERE "+predicate+" ORDER BY seq").bind(name,...params).all();
  const received=results.filter(row=>task.type!=='speaking'||row.recording);
  const valid=task.limit===3?received.filter(row=>{
    if(!Number.isInteger(row.correct)||!Number.isInteger(row.total)||row.total<=0)return false;
    return !resultExclusionReason({...row,type:task.type,unitId:task.unitId,durationMeasured:row.durationMeasured==null?undefined:Boolean(row.durationMeasured),marking:JSON.parse(row.marking||'null'),sectionEstimate:JSON.parse(row.sectionEstimate||'null'),resultGrade:JSON.parse(row.resultGrade||'null')});
  }):received;
  const legacy=valid.some(row=>!row.weeklyAssignmentWeek);
  const used=Math.min(task.limit,Number(legacy)+valid.filter(row=>row.weeklyAssignmentWeek).length);
  const best=valid.filter(row=>row.total>0&&Number.isFinite(row.correct)).reduce((a,b)=>!a||b.correct*a.total>a.correct*b.total?b:a,null);
  // A short, rejected speaking preflight can be retried after recording a longer answer.
  const pending=!received.length&&task.type==='speaking'?results.find(row=>!row.recording&&!(row.durationSec!=null&&row.durationSec<30)):null;
  return {lastSeq:results.at(-1)?.seq||0,predicate,params,quota:{weekKey:task.weekKey,type:task.type,unitId:task.unitId,limit:task.limit,used,remaining:task.limit-used,bestAttemptId:best?.id||null,lastAttemptId:valid.at(-1)?.id||null,pendingAttemptId:pending?.id||null}};
}

export async function saveWeeklyAttempt(db,name,id,createdAt,payload,task){
  const read=db.prepare("SELECT * FROM activity WHERE name=? AND kind='attempt' AND event_id=?").bind(name,id);
  // Optimistic compare and insert in one SQLite statement. Retries re-read the winning receipt.
  for(let n=0;n<8;n++){
    const snapshot=await quotaState(db,name,task),{quota,predicate,params,lastSeq}=snapshot;
    if(!quota.remaining||quota.pendingAttemptId){
      const prior=await read.first();
      if(prior)return {row:prior,quota};
      const code=quota.remaining?'weekly_pending':'weekly_limit';
      return {conflict:{code,quota,error:quota.remaining?'这份口语有未传完的录音，请接着上传。':'这份每周作业已用完提交次数。'}};
    }
    const [,result]=await db.batch([
      db.prepare("INSERT INTO activity(name,kind,event_id,created_at,payload) SELECT ?,'attempt',?,?,? WHERE (SELECT coalesce(max(seq),0) FROM activity WHERE "+predicate+")=? ON CONFLICT(name,kind,event_id) DO NOTHING")
        .bind(name,id,createdAt,JSON.stringify(payload),name,...params,lastSeq),read
    ]);
    if(result.results[0])return {row:result.results[0],quota:(await quotaState(db,name,task)).quota};
  }
  throw Object.assign(new Error('提交正在同步，请用原作答重试。'),{status:503});
}

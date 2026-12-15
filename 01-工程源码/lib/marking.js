import {writingAssignment} from '../public/reading/writing-sections.mjs';
import {trialProductiveUnit} from '../public/portal/trial-productive.mjs';
import {classroomRecordAccount} from './classroom';
import {weeklyWriting} from '../public/writing/tasks.mjs';
import {speakingWeek} from '../public/speaking/tasks.mjs';
import {seasonalSpeakingData} from '../public/reading/seasonal-speaking-content.mjs';
import existingTasks from '../private/marking-tasks.json';

const leaseMs=300000;
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const error=(message,status)=>{throw Object.assign(new Error(message),{status});};
const safeMessage=(s,n=1200)=>typeof s==='string'?s.trim().slice(0,n):'';
export function taskOf(data){
  const writingSpec=data.type==='writing'&&writingAssignment(data.unitId);
  if(writingSpec&&data.writingSection){
    const note=writingSpec.section==='full'?'':'\n本次只评指定部分。请针对这部分的内容和语言给出反馈，不因未写其余段落或未达到全文字数而扣分。';
    return {taskKind:'task'+writingSpec.part,title:writingSpec.title,chartFacts:writingSpec.chart?.facts||'',prompt:writingSpec.prompt+'\n'+writingSpec.instruction+note};
  }
  const daily=trialProductiveUnit(data.type,data.unitId);
  if(daily)return {taskKind:daily.taskKind,title:daily.title,prompt:daily.prompt,chartFacts:daily.chart?.facts||'',trialDay:daily.trialDay};
  const writing=/^weekly-writing-(\d{4}-\d{2}-\d{2})-(task[12])$/.exec(data.unitId);
  const speaking=/^speaking-week-(\d{4}-\d{2}-\d{2})$/.exec(data.unitId);
  if(writing&&data.type==='writing'){
    const t=weeklyWriting(writing[1])[writing[2]];
    return {taskKind:writing[2],title:t.title,prompt:t.prompt,chartFacts:t.chart?.facts||'',weekKey:writing[1]};
  }
  if(speaking&&data.type==='speaking'){
    const t=speakingWeek(speaking[1]);return {taskKind:'speaking',title:t.title,prompt:t.prompt,weekKey:t.weekKey,weekNumber:t.weekNumber,topicId:t.topicId};
  }
  const ref=Object.hasOwn(existingTasks,data.unitId)?existingTasks[data.unitId]:undefined;
  if(ref?.type===data.type)return {taskKind:ref.kind||(data.type==='speaking'?'speaking':'task2'),title:ref.title,prompt:ref.prompt};
  if(data.type==='speaking'){
    const t=[...seasonalSpeakingData.part1,...seasonalSpeakingData.part2].find(row=>row.id===data.unitId);
    if(t)return {taskKind:'speaking',title:t.title_zh,prompt:[t.title_en,...t.questions||t.cue_points||[],...t.part3_questions||[]].join('\n')};
  }
  error('这项作业尚未登记评分题目。',422);
}
export function codesFor(kind){return kind==='speaking'?['FC','LR','GRA','P']:[kind==='task1'?'TA':'TR','CC','LR','GRA'];}
function resultOf(data,task,codes){
  if(data?.status==='unavailable'||data?.status==='failed')return {status:data.status,error:safeMessage(data.error)||'本次未取得评分，可稍后重试。'};
  if(data?.status!=='completed'||!Array.isArray(data.criteria)||data.criteria.length!==4)throw Error('incomplete rubric');
  const rows=codes.map(code=>{
    const r=data.criteria.find(c=>c?.name===code);
    if(!r||typeof r.score!=='number'||!Number.isFinite(r.score)||r.score<0||r.score>9||!Number.isInteger(r.score*2)||!safeMessage(r.evidence)||!safeMessage(r.suggestion))throw Error('invalid criterion');
    return {name:code,score:r.score,evidence:safeMessage(r.evidence,1600),suggestion:safeMessage(r.suggestion,1600)};
  });
  const overall=Math.round(rows.reduce((n,r)=>n+r.score,0)/4*2)/2;
  const summary=safeMessage(data.summary,2400);if(!summary)throw Error('missing summary');
  return {status:'completed',overall,criteria:rows,summary,taskKind:task.taskKind,rubricVersion:'classroom-band-v1',gradedAt:new Date().toISOString(),...(data.model&&typeof data.model==='string'?{model:safeMessage(data.model,100)}:{}),...(task.weekKey?{weekKey:task.weekKey}:{}),...(task.weekNumber?{weekNumber:task.weekNumber,topicId:task.topicId}:{})};
}
async function current(db,seq){
  return db.prepare('SELECT state,lease,expires,receipt FROM marking_jobs WHERE attempt_seq=?').bind(seq).first();
}
function visible(job){
  if(!job)return {status:'none'};
  if(['queued','processing'].includes(job.state)&&job.expires<Date.now())return {status:'failed',error:'上次评分未完成，可以重新请求。'};
  return JSON.parse(job.receipt);
}
async function markSource(env,data,row,task,codes){
  const source={type:data.type,unitId:data.unitId,criteriaCodes:codes,...task,submissionText:data.type==='writing'?data.submissionText:'',requestId:'mark-'+row.seq};
  if(data.type==='speaking'){
    const r=data.recording;
    if(!['audio/wav','audio/mpeg','audio/mp3'].includes(r.mime))return {error:'这份旧录音需转换成评分音频。请重新录制或选择原文件提交。'};
    if(!Number.isSafeInteger(r.bytes)||r.bytes<=0||r.bytes>10485760||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('invalid recording metadata');
    const stored=await env.BUCKET.get('submissions/'+row.seq+'/'+r.sha256);
    if(!stored||stored.size!==r.bytes)throw Error('recording unavailable');
    source.recording={mime:r.mime,bytes:r.bytes,sha256:r.sha256,buffer:await stored.arrayBuffer()};
  }
  return {source};
}
export async function marking(req,env,runMarking){
 try{
  const url=new URL(req.url),id=decodeURIComponent(url.pathname.replace(/\/$/,'').split('/').pop()||'');
  if(!/^[a-zA-Z0-9_-]{1,180}$/.test(id))error('作答编号无效',400);
  const auth=await classroomRecordAccount(req,env);
  if(!auth.ok)return auth;
  const actor=await auth.json(),db=env.DB,seq=Number(url.searchParams.get('entry'));
  const stmt=actor.role==='admin'
    ?db.prepare("SELECT seq,event_id,payload,name FROM activity WHERE kind='attempt' AND event_id=? AND seq=?").bind(id,Number.isSafeInteger(seq)?seq:0)
    :db.prepare("SELECT seq,event_id,payload,name FROM activity WHERE kind='attempt' AND event_id=? AND name=?").bind(id,actor.name);
  const row=await stmt.first();if(!row)error('找不到这次作答',404);
  const data=JSON.parse(row.payload);
  if(!['writing','speaking'].includes(data.type))error('这项作业不使用写作或口语评分',422);
  if(!['GET','POST'].includes(req.method))error('请求方式无效',405);
  const published=await db.prepare('SELECT published FROM teacher_reviews WHERE attempt_seq=?').bind(row.seq).first('published');
  const publication=published?JSON.parse(published):{status:'pending'};
  if(req.method==='GET'||actor.role!=='admin')return reply(publication);
  const input=await req.json().catch(()=>({}));
  if(input?.action!=='suggest')return reply(publication);
  const origin=req.headers.get('Origin');
  if(origin&&new URL(origin).origin!==url.origin&&req.headers.get('Sec-Fetch-Site')!=='same-origin')error('请求来源无效',403);
  if(env.SLS_ENABLE_AI_SUGGESTIONS!=='true')return reply({status:'unavailable',error:'教师 AI 辅助未启用。'});
  const prior=await current(db,row.seq);
  if(data.type==='speaking'&&!data.recording)error('请先提交录音，再请求口语评分。',422);
  if(data.type==='writing'&&!String(data.submissionText||'').trim())error('请先提交作文正文。',422);
  if(prior && (prior.state==='completed'||(['processing','queued'].includes(prior.state)&&prior.expires>=Date.now())))return reply(visible(prior));
  const task=taskOf(data),codes=codesFor(task.taskKind),lease=crypto.randomUUID(),now=Date.now();
  const claimed=await db.prepare(`INSERT INTO marking_jobs(attempt_seq,state,lease,expires,receipt,updated_at) VALUES(?,'queued',?,?,?,?)
    ON CONFLICT(attempt_seq) DO UPDATE SET state='queued',lease=excluded.lease,expires=excluded.expires,receipt=excluded.receipt,updated_at=excluded.updated_at
    WHERE state IN ('failed','unavailable') OR (state IN ('processing','queued') AND expires<?)`).bind(row.seq,lease,now+leaseMs,'{"status":"queued"}',new Date(now).toISOString(),now).run();
  if(!claimed.meta.changes)return reply(visible(await current(db,row.seq)));
  await db.prepare("UPDATE marking_jobs SET state='processing',receipt=? WHERE attempt_seq=? AND lease=?").bind('{"status":"processing"}',row.seq,lease).run();
  let receipt;
  try{
    const payload=await markSource(env,data,row,task,codes);
    receipt=payload.error?{status:'unavailable',error:payload.error}:resultOf(await runMarking(payload.source,env,req),task,codes);
  }catch{
    receipt={status:'failed',error:'本次未取得完整评分。作业已保存，可以重试。'};
  }
  // Suggestions stay in a teacher-only table until a teacher explicitly publishes a review.
  await db.prepare('UPDATE marking_jobs SET state=?,expires=0,receipt=?,updated_at=? WHERE attempt_seq=? AND lease=?')
    .bind(receipt.status,JSON.stringify({...receipt,source:'ai-suggestion'}),new Date().toISOString(),row.seq,lease).run();
  return reply(visible(await current(db,row.seq)));
 }catch(e){
   return reply({error:e.status?e.message:'暂时无法读取评分记录，请稍后重试。'},e.status||503);
 }
}

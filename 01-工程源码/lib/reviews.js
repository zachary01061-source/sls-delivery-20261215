import {classroom} from './classroom';
import {dotStudentParams,dotStudentsSQL} from './dot-review-scope';
import {codesFor,taskOf} from './marking';
import {mainClassExclusionsJson} from './preview-student';
import {resultExclusionReason} from '../public/portal/result-policy.mjs';

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(message,status)=>{throw Object.assign(new Error(message),{status});};
const getJSON=value=>value?JSON.parse(value):null;
const select=`SELECT a.seq,a.event_id,a.name,a.created_at,a.payload,r.version,r.revision,r.draft,r.published,r.updated_at,
  m.receipt AS suggestion FROM activity a LEFT JOIN teacher_reviews r ON r.attempt_seq=a.seq
  LEFT JOIN marking_jobs m ON m.attempt_seq=a.seq WHERE a.kind='attempt' AND COALESCE(json_extract(a.payload,'$.offline'),0)=0 AND json_extract(a.payload,'$.type') IN ('writing','speaking')`;
function present(row){
  const d=JSON.parse(row.payload);
  let task;
  try{task=taskOf(d);}catch{task={taskKind:d.type==='speaking'?'speaking':'task2',prompt:'',title:d.title};}
  const draft=getJSON(row.draft),published=getJSON(row.published),suggested=getJSON(row.suggestion);
  return {attemptSeq:row.seq,attemptId:row.event_id,name:row.name,type:d.type,unitId:d.unitId,title:d.title||task.title,
    createdAt:row.created_at,exclusionReason:resultExclusionReason(d),submissionText:d.unitId.startsWith('speaking-week-')?'':d.submissionText||'',recording:d.recording||null,
    taskPrompt:task.prompt,taskKind:task.taskKind,chartFacts:task.chartFacts||'',weekKey:task.weekKey||d.weekKey||null,weekNumber:task.weekNumber||d.weekNumber||null,
    criteriaCodes:codesFor(task.taskKind),version:row.version||0,revision:row.revision||0,updatedAt:row.updated_at||null,
    status:draft?'draft':published?'published':'pending',draft,published,aiSuggestion:suggested?{...suggested,source:'ai-suggestion'}:null};
}
export async function reviewBySeq(db,seq){
  const row=await db.prepare(select+' AND a.seq=?').bind(seq).first();
  if(!row)fail('未找到这项写作或口语作业',404);
  return present(row);
}
// Restrict both enumeration and direct-ID lookup at the database boundary. The
// shared owner queue has no effect on /api/reviews or interactive classroom access.
const dotSelect=select+' AND '+dotStudentsSQL+` AND COALESCE(json_extract(a.payload,'$._verificationCleanup'),0)=0
  AND COALESCE(json_extract(a.payload,'$.absent'),0)=0
  AND COALESCE(json_extract(a.payload,'$.status'),'')<>'absent'`;
function dotReview(row){
  const data=JSON.parse(row.payload),r=present(row);
  if(data.marking?.status==='completed'&&!r.published)return null;
  // Timing and band thresholds govern growth statistics; existing student work still merits feedback.
  if(!r.taskPrompt?.trim())return null;
  if(r.type==='speaking'){
    if(!r.recording?.bytes||!/^audio\//.test(r.recording.mime)||!(/^[a-f0-9]{64}$/).test(r.recording.sha256))return null;
  }else{
    const essay=r.submissionText?.trim();
    if(!essay||essay===r.taskPrompt.trim()||/^(?:write your (?:answer|essay) here|type your (?:answer|essay) here|test submission|test essay|placeholder(?: essay)?|lorem ipsum|测试作文|测试文本|此处填写作文)[.。…!！\s]*$/i.test(essay))return null;
  }
  return r;
}
export async function dotReviewBySeq(db,seq){
  const row=await db.prepare(dotSelect+' AND a.seq=?').bind(...dotStudentParams,seq).first();
  return row?dotReview(row):null;
}
export async function dotReviewPage(db,before){
  const query=dotSelect+' AND r.draft IS NULL AND r.published IS NULL AND a.seq<? ORDER BY a.seq DESC LIMIT 65';
  const rows=(await db.prepare(query).bind(...dotStudentParams,before??Number.MAX_SAFE_INTEGER).all()).results;
  const page=rows.slice(0,64);
  return {reviews:page.map(dotReview).filter(Boolean),next:rows.length>64?page.at(-1).seq:null};
}
function comment(val,limit){
  if(val===undefined||val===null)return '';
  if(typeof val!=='string'||val.length>limit)fail('评语格式或长度不正确',422);
  return val.trim();
}
function compose(review,input,publishing,at,reviewer){
  if(publishing&&review.type==='speaking'&&!review.recording)fail('请先取得学生的口语录音，再发布口语分数。',422);
  if(publishing&&review.type==='writing'&&!review.submissionText.trim())fail('这份作业还没有作文正文。',422);
  const base=review.draft||review.published||{},codes=review.criteriaCodes;
  const ordered=new Map(codes.map(name=>[name,{name,score:null,evidence:'',suggestion:'',...(base.criteria||[]).find(c=>c.name===name)}]));
  const seen=new Set();
  if(input.criteria!==undefined&&!Array.isArray(input.criteria))fail('请逐项填写分数',422);
  for(const r of input.criteria||[]){
    if(!r||!ordered.has(r.name)||seen.has(r.name))fail('评分项无效或重复',422);
    seen.add(r.name);
    const target=ordered.get(r.name);
    if(Object.hasOwn(r,'score')){
      if(r.score!==null&&(typeof r.score!=='number'||!Number.isFinite(r.score)||r.score<0||r.score>9||!Number.isInteger(r.score*2)))fail('分数须为 0–9，间隔 0.5',422);
      target.score=r.score;
    }
    for(const field of ['evidence','suggestion'])if(Object.hasOwn(r,field))target[field]=comment(r[field],4000);
  }
  const criteria=Array.from(ordered.values()),summary=Object.hasOwn(input,'summary')?comment(input.summary,8000):base.summary||'';
  if(publishing&&criteria.some(r=>r.score===null))fail('发布前请填写完整的四项分数',422);
  const result={source:'teacher',reviewer,status:publishing?'completed':'draft',criteria,summary,updatedAt:at,version:review.version+1};
  if(publishing){
    result.avg=criteria.reduce((sum,c)=>sum+c.score,0)/4;
    result.overall=Math.round(result.avg*2)/2;result.publishedAt=at;result.revision=review.revision+1;
  }
  return result;
}
export async function writeReview(db,admin,input){
  if(!input||!Number.isSafeInteger(input.attemptSeq)||input.attemptSeq<=0||!['draft','publish'].includes(input.action))fail('批改请求无效',400);
  if(input.version!==undefined&&(!Number.isSafeInteger(input.version)||input.version<0))fail('批改版本无效',400);
  if(input.requestId!==undefined&&(typeof input.requestId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(input.requestId)))fail('请求编号无效',400);
  const review=await reviewBySeq(db,input.attemptSeq),seq=review.attemptSeq,pub=input.action==='publish';
  const nonce=input.requestId||crypto.randomUUID();
  const previous=await db.prepare('SELECT action FROM review_audit WHERE attempt_seq=? AND mutation_id=?').bind(seq,nonce).first();
  if(previous){if(previous.action!==input.action)fail('请求编号已用于另一项操作',409);return review;}
  if(input.version!==undefined&&input.version!==review.version)fail('另一处已修改这份批改，请刷新后再保存。',409);
  const at=new Date().toISOString(),result=compose(review,input,pub,at,admin.name),json=JSON.stringify(result);
  const next=review.version+1,revision=review.revision+(pub?1:0),snapshot=pub?json:review.published?JSON.stringify(review.published):null;
  const fence='EXISTS(SELECT 1 FROM teacher_reviews WHERE attempt_seq=? AND mutation_id=?)';
  const put=db.prepare(`INSERT INTO teacher_reviews(attempt_seq,version,revision,mutation_id,draft,published,updated_at) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(attempt_seq) DO UPDATE SET version=excluded.version,revision=excluded.revision,mutation_id=excluded.mutation_id,draft=excluded.draft,published=excluded.published,updated_at=excluded.updated_at
    WHERE teacher_reviews.version=?`).bind(seq,next,revision,nonce,pub?null:json,snapshot,at,review.version);
  const audit=db.prepare(`INSERT OR IGNORE INTO review_audit(attempt_seq,version,revision,mutation_id,action,actor,created_at,snapshot)
    SELECT attempt_seq,version,revision,mutation_id,?,?,updated_at,? FROM teacher_reviews WHERE attempt_seq=? AND mutation_id=?`).bind(input.action,admin.name,json,seq,nonce);
  const statements=[put,audit];
  if(pub){
    statements.push(db.prepare("UPDATE activity SET payload=json_set(payload,'$.marking',json(?)) WHERE seq=? AND "+fence).bind(json,seq,seq,nonce));
    statements.push(db.prepare("INSERT OR IGNORE INTO activity(name,kind,event_id,created_at,payload) SELECT name,'marking',?,?,json_object('attemptId',event_id,'attemptSeq',seq,'marking',json(?)) FROM activity WHERE seq=? AND "+fence).bind('teacher-pub-'+seq+'-'+revision,at,json,seq,seq,nonce));
  }
  const changes=await db.batch(statements);
  if(changes[0].meta.changes!==1){
    if(!await db.prepare('SELECT 1 FROM review_audit WHERE attempt_seq=? AND mutation_id=?').bind(seq,nonce).first())fail('批改版本已变化，请刷新后再保存。',409);
  }
  return reviewBySeq(db,seq);
}
export async function reviews(req,env){
 try{
  const url=new URL(req.url),auth=await classroom(new Request(new URL('/api/me',url),{headers:req.headers}),env);
  if(!auth.ok)return auth;
  const actor=await auth.json();if(actor.role!=='admin')fail('仅教师可以查看批改工作台',403);
  const db=env.DB;
  if(req.method==='POST'){
    const origin=req.headers.get('origin');
    if(origin&&new URL(origin).origin!==url.origin&&req.headers.get('sec-fetch-site')!=='same-origin')fail('请求来源无效',403);
    if(!req.headers.get('content-type')?.includes('application/json'))fail('请选择正确的提交格式',415);
    if(Number(req.headers.get('content-length'))>90000)fail('批改内容过长',413);
    const raw=await req.text();if(raw.length>90000)fail('批改内容过长',413);
    let input;try{input=JSON.parse(raw);}catch{fail('批改内容格式无效',400);}
    return reply({review:await writeReview(db,actor,input)});
  }
  if(req.method!=='GET')fail('请求方式无效',405);
  const id=url.searchParams.get('attemptSeq');
  const aiEnabled=env.SLS_ENABLE_AI_SUGGESTIONS==='true';
  if(id!==null){
    if(!/^\d+$/.test(id)||!Number.isSafeInteger(Number(id)))fail('作业编号无效',400);
    const result={reviews:[await reviewBySeq(db,Number(id))],aiEnabled,next:null};
    if(url.searchParams.get('history')==='1')result.history=(await db.prepare('SELECT version,revision,action,actor,created_at AS at FROM review_audit WHERE attempt_seq=? ORDER BY version DESC').bind(Number(id)).all()).results;
    return reply(result);
  }
  return reply({...await reviewPage(db,url),aiEnabled});
 }catch(e){return reply({error:e.status?e.message:'批改记录暂时无法保存或读取，请重试。'},e.status||503);}
}

export async function reviewPage(db,url){
  const before=Number(url.searchParams.get('before'))||Number.MAX_SAFE_INTEGER;
  const type=url.searchParams.get('type'),status=url.searchParams.get('status'),owner=url.searchParams.get('name');
  const conditions=['a.seq<?'],args=[before];
  if(type==='speaking'||type==='writing'){conditions.push("json_extract(a.payload,'$.type')=?");args.push(type);}
  conditions.push(owner?'a.name=?':'a.name NOT IN (SELECT value FROM json_each(?))');args.push(owner||mainClassExclusionsJson);
  if(status==='pending')conditions.push('r.draft IS NULL AND r.published IS NULL');
  if(status==='draft')conditions.push('r.draft IS NOT NULL');
  if(status==='published')conditions.push('r.published IS NOT NULL');
  const query=db.prepare(select+' AND '+conditions.join(' AND ')+' ORDER BY a.seq DESC LIMIT 80');
  const eligible=[];
  while(eligible.length<65){
    const {results}=await query.bind(...args).all();
    for(const row of results){
      const data=JSON.parse(row.payload),reason=resultExclusionReason(data);
      if(/^(?:speaking-week|trial-speaking)-/.test(data.unitId)&&!data.recording)continue;
      if(!reason||(reason==='band'&&row.published&&status==='published'))eligible.push(row);
    }
    if(results.length<80)break;
    args[0]=results.at(-1).seq;
  }
  const page=eligible.slice(0,64).map(present);
  return {reviews:page,next:eligible.length>64?page.at(-1).attemptSeq:null};
}

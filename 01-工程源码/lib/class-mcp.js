import {dotReviewBySeq,dotReviewPage,writeReview} from './reviews';
import {localReviewStates,needsLocalCheck} from './dot-review-scope';
import {recentReports,refreshDailyReport} from './dot-report';
import {audioExcerpt,audioBase64} from './dot-audio';

const nativeHost='sls-zac-class2517.nicecream33.chatgpt.site';
const version='2026-07-28';
const number={type:'integer',minimum:1},versionNumber={type:'integer',minimum:0};
const schema=(properties={},required=[])=>({type:'object',properties,required,additionalProperties:false});
const rubric=schema({name:{type:'string',enum:['TA','TR','CC','FC','LR','GRA','P']},score:{type:'number',minimum:0,maximum:9,multipleOf:0.5},
  evidence:{type:'string',minLength:1,maxLength:4000},suggestion:{type:'string',minLength:1,maxLength:4000}},['name','score','evidence','suggestion']);
const tools=[
  ['class_pending','List eligible speaking and writing from 25-17, its two independent learners, 25-16, and 25-S1/2. Pass next as before even for an empty page. If deferred, retry next run.',schema({before:number})],
  ['class_review','Read the prompt, rubric, essay or recording information, and any published feedback.',schema({attemptSeq:number},['attemptSeq'])],
  ['class_audio','Listen to one native audio excerpt. Start at part 0, then fetch every remaining part. A client that cannot listen must leave speaking pending.',schema({attemptSeq:number,part:versionNumber},['attemptSeq','part'])],
  ['class_publish','Publish a new four-criterion review for a pending submission at its original version. Returns the persisted student feedback. Keep drafts and published reviews; the source and growth report share one mark.',schema({attemptSeq:number,version:versionNumber,criteria:{type:'array',minItems:4,maxItems:4,items:rubric}},['attemptSeq','version','criteria'])],
  ['class_refresh_report','Calculate today’s same-paper class statistics from accepted results and save the teacher’s daily report. Safe to repeat.',schema()],
  ['class_reports','Read persisted daily class reports for the last seven days.',schema()]
].map(([name,description,inputSchema])=>({name,description,inputSchema}));
const asText=x=>({type:'text',text:JSON.stringify(x)});
const integer=(x,min)=>Number.isSafeInteger(x)&&x>=min;
function allowed(req,env){
  const host=new URL(req.url).hostname,owner=(env.DOT_SITE_OWNER_EMAIL||'').trim().toLowerCase();
  return host===nativeHost&&!!owner&&!!req.headers.get('oai-authenticated-user-id')&&
    req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===owner;
}
async function one(env,seq){
  if(!integer(seq,1))throw Error('作业编号无效。');
  const r=await dotReviewBySeq(env.DB,seq);
  if(!r)throw Error('此作业不在批改范围内，或缺少原题、作文、录音。');
  return r;
}
function detail(r){
  // Do not send account identifiers or the private recording URL to the model.
  return {attemptSeq:r.attemptSeq,version:r.version,status:r.status,type:r.type,title:r.title,taskKind:r.taskKind,taskPrompt:r.taskPrompt,
    chartFacts:r.chartFacts,essay:r.submissionText,hasRecording:!!r.recording,criteriaCodes:r.criteriaCodes,published:r.published};
}
function sameDotReview(review,a){
  const saved=review.published;
  return !review.draft&&review.version===a.version+1&&saved?.reviewer==='Your dot'&&
    Array.isArray(saved.criteria)&&saved.criteria.length===a.criteria.length&&saved.criteria.every((c,i)=>{
      const input=a.criteria[i];
      return c.name===input.name&&c.score===input.score&&c.evidence===input.evidence.trim()&&c.suggestion===input.suggestion.trim();
    });
}
async function execute(req,env,name,a){
  if(name==='class_reports')return [asText(await recentReports(env))];
  if(name==='class_refresh_report')return [asText(await refreshDailyReport(req,env))];
  if(name==='class_pending'){
    if(a.before!==undefined&&!integer(a.before,1))throw Error('分页编号无效。');
    const page=await dotReviewPage(env.DB,a.before),local=page.reviews.filter(needsLocalCheck);
    let states=new Map(),deferred=0;
    try{states=await localReviewStates(env,'state',local);}catch{deferred=local.length;}
    const visible=page.reviews.filter(r=>!needsLocalCheck(r)||['open','source'].includes(states.get(r.attemptSeq)));
    return [asText({next:page.next,reviews:visible.map(r=>({attemptSeq:r.attemptSeq,version:r.version,type:r.type,title:r.title})),deferred})];
  }
  const r=await one(env,a.attemptSeq);
  if(name!=='class_publish'&&needsLocalCheck(r)&&!r.published){
    const states=await localReviewStates(env,'state',[r]);
    if(!['open','source'].includes(states.get(r.attemptSeq)))throw Error('本班教师正在评阅、已经评阅或提交未能核实。');
  }
  if(name==='class_review')return [asText(detail(r))];
  if(name==='class_audio'){
    if(!r.recording||!integer(a.part,0))throw Error('请选择有效的口语录音和分段。');
    const o=await env.BUCKET.get('submissions/'+r.attemptSeq+'/'+r.recording.sha256);
    if(!o||o.size!==r.recording.bytes)throw Error('原音暂时无法完整读取。');
    const buffer=await o.arrayBuffer();
    const digest=await crypto.subtle.digest('SHA-256',buffer);
    const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!==r.recording.sha256)throw Error('原音校验失败，请稍后重试。');
    const clip=audioExcerpt(buffer,r.recording.mime,a.part);
    await env.DB.prepare('INSERT OR IGNORE INTO dot_heard_parts(attempt_seq,recording_hash,part,parts) VALUES(?,?,?,?)')
      .bind(r.attemptSeq,r.recording.sha256,a.part,clip.parts).run();
    return [asText({part:a.part,parts:clip.parts}),{type:'audio',mimeType:clip.mime,data:audioBase64(clip.bytes)}];
  }
  if(!integer(a.version,0)||!Array.isArray(a.criteria)||a.criteria.length!==4||
    a.criteria.some((c,i)=>c?.name!==r.criteriaCodes[i]||!Number.isFinite(c.score)||c.score<0||c.score>9||!Number.isInteger(c.score*2)||
      [c.evidence,c.suggestion].some(field=>typeof field!=='string'||!field.trim()||field.length>4000||r.type==='speaking'&&/\b\d{1,2}:\d{2}\b|第\s*\d+\s*秒/.test(field))))throw Error('请填写完整的四项分数、具体依据和建议。');
  if(sameDotReview(r,a))return [asText(detail(r))];
  if(r.published||r.draft||r.version!==a.version)throw Error('这份作业已有批改或草稿，请读回核对。');
  if(r.type==='speaking'){
    const heard=await env.DB.prepare('SELECT COUNT(*) AS n,MAX(parts) AS total FROM dot_heard_parts WHERE attempt_seq=? AND recording_hash=?')
      .bind(r.attemptSeq,r.recording.sha256).first();
    if(!heard?.total||heard.n!==heard.total)throw Error('请先逐段听完本次提交的原始录音。');
  }
  if(needsLocalCheck(r)){
    const states=await localReviewStates(env,'claim',[r]);
    if(states.get(r.attemptSeq)!=='source')throw Error('本班教师正在评阅、已经评阅或提交未能核实。');
  }
  const saved=await writeReview(env.DB,{name:'Your dot'},{
    attemptSeq:r.attemptSeq,action:'publish',version:a.version,requestId:'dot-grade-'+r.attemptSeq+'-v'+r.version,criteria:a.criteria,summary:''});
  if(!sameDotReview(saved,a))throw Error('另一处已提交不同的批改，请读回已有结果。');
  return [asText(detail(saved))];
}
export async function classMcp(req,env){
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  const send=(object,status=200)=>Response.json(object,{status,headers});
  if(!req.headers.get('content-type')?.includes('application/json'))return send({error:'JSON required'},415);
  let rpc;
  try{if(Number(req.headers.get('content-length'))>115000)return send({error:'Request too large'},413);
    const s=await req.text();if(s.length>115000)return send({error:'Request too large'},413);rpc=JSON.parse(s);
  }catch{return send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}},400);}
  const id=rpc?.id??null,ok=result=>send({jsonrpc:'2.0',id,result}),fail=(code,message,status=200)=>send({jsonrpc:'2.0',id,error:{code,message}},status);
  if(rpc?.jsonrpc!=='2.0')return fail(-32600,'Invalid request',400);
  if(rpc.method==='server/discover')return ok({supportedVersions:[version],capabilities:{tools:{}},serverInfo:{name:'sls-class-2517',version:'1.0'}});
  if(rpc.method==='initialize')return ok({protocolVersion:rpc.params?.protocolVersion||version,capabilities:{tools:{}},serverInfo:{name:'sls-class-2517',version:'1.0'}});
  if(rpc.method==='notifications/initialized')return new Response(null,{status:202,headers});
  if(rpc.method==='tools/list')return ok({tools});
  if(rpc.method!=='tools/call')return fail(-32601,'Method not found');
  if(!allowed(req,env))return fail(-32003,'仅站点所有者可使用此工具。',403);
  const name=rpc.params?.name,a=rpc.params?.arguments??{};
  if(!tools.some(t=>t.name===name)||typeof a!=='object'||a===null||Array.isArray(a))return fail(-32602,'Invalid tool request');
  try{return ok({content:await execute(req,env,name,a)});}
  catch(e){return ok({isError:true,content:[asText({error:e instanceof Error&&/^[\u4e00-\u9fff]/.test(e.message)?e.message:'读取或保存失败，请稍后重试。'})]});}
}

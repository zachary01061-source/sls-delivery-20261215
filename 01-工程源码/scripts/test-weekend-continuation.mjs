// Real assignment and attempt endpoints with synthetic logins, a disposable D1 and a controlled Shanghai calendar.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const json=async path=>JSON.parse(await read(path));
const bundle=await build({stdin:{resolveDir:fileURLToPath(root),contents:`
import {classroom} from './lib/classroom';
const RealDate=Date;let at;
globalThis.Date=class extends RealDate {
 constructor(...args){super(...(args.length?args:[at]));}
 static now(){return at;}
};
export default {fetch(req,env,ctx){
 at=RealDate.parse(req.headers.get('X-local-assessment-day')+'T02:00:00Z');return classroom(req,env,ctx);
}};`},bundle:true,write:false,format:'esm',platform:'browser',external:['cloudflare:workers']});
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],
 serviceBindings:{ASSETS:async req=>{
  const path=new URL(req.url).pathname;
  if(!path.startsWith('/reading/data/'))return new Response(null,{status:404});
  try{return Response.json(await json('public'+path));}catch{return new Response(null,{status:404});}
 }},outboundService:()=>new Response(null,{status:503})});
const fri='2026-12-11',sat='2026-12-12',sun='2026-12-13',mon='2026-12-14';
const a='回归甲',b='回归乙',c='回归丙',lu='示例同学',bankOnly='体验甲',teacher='zac';
const headers=new Map(),logins=new Map();
let day=fri;
async function call(who,path,body,status=200){
 const res=await mf.dispatchFetch('https://school.test/api/'+path,{
  method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-local-assessment-day':day,...headers.get(who)},
  body:body===undefined?undefined:JSON.stringify(body)});
 const value=await res.json();assert.equal(res.status,status,who+' '+path+' '+JSON.stringify(value).slice(0,220));return {value,res};
}
const get=async(who,when)=>(await call(who,'class-homework?day='+when)).value;
const post=async(who,body,status)=>(await call(who,'class-homework',body,status)).value;
const extend={action:'continue',sourceDay:fri,sourceRevision:1,targetDays:[sat,sun]};
const by=(report,id)=>report.assignments.find(x=>x.unitId===id);
const cat=await json('public/reading/catalog.json');
const spider='4cb99c97-d973-4f96-bf8f-1a9648f08683',robot='0470477a-8eb1-4eea-b185-c85208ca1c23';
const drill='drill/'+spider+'/判断题';
async function submit(student,assignment,{blanks=0,partialHomework,status=200}={}){
 const paper=await json('public'+cat.find(p=>p.id===assignment.unitId).file);
 const seen=new Map(),items=paper.groups.flatMap(group=>group.questions.map(q=>{
  const used=seen.get(q.setId)||new Set();
  const answer=q.setId?q.answers.find(x=>!used.has(x)):q.answers[0];
  if(q.setId){used.add(answer);seen.set(q.setId,used);}
  return {questionId:String(q.id),answer};
 }));
 for(const item of items.slice(0,blanks))item.answer=' ';
 return call(student,'attempts',{id:randomUUID(),type:assignment.subject,mode:'practice',title:paper.title,unitId:paper.id,items,durationSec:125,classAssignmentId:assignment.id,partialHomework},status);
}
try{
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('drizzle/',root))).filter(n=>n.endsWith('.sql')).sort())
  for(const sql of (await read('drizzle/'+name)).split(/;\s*(?:--> statement-breakpoint)?/).filter(s=>s.trim()))
   await db.prepare(sql).run();
 for(const [ix,person] of [teacher,a,b,c,lu,bankOnly].entries()){
  if(person!==teacher)await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(person,'local-'+ix,ix).run();
  const pass=randomBytes(12).toString('hex'),salt=randomBytes(16),hash=pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex');
  await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(person,salt.toString('hex'),hash).run();
  const signIn=async()=>{
   const login=(await call('','login',{name:person,password:pass})).res;
   headers.set(person,{cookie:login.headers.get('set-cookie').split(';')[0],'X-SLS-Page-Account':login.headers.get('X-SLS-Page-Account')});
  };
  logins.set(person,signIn);await signIn();
 }
 const original=await post(teacher,{day:fri,revision:0,unitIds:[spider,robot],targets:{[spider]:[a,b,lu],[robot]:[lu,c]}});
 assert.equal(original.revision,1);assert.deepEqual(original.assignments.map(i=>i.unitId),[spider,robot]);
 await submit(a,by(original,spider));
 const friday=await get(teacher,fri);assert.deepEqual(by(friday,spider).completedNames,[a]);
 day=sat;
 await post(bankOnly,extend,403);await post(b,extend,403);
 await post(teacher,{...extend,sourceRevision:2},409);
 const [week,duplicate]=await Promise.all([post(teacher,extend),post(teacher,extend)]);
 assert.deepEqual(week,duplicate);assert.deepEqual(week.weekend,{startDay:sat,endDay:sun,sourceDay:fri});
 assert.deepEqual(await get(teacher,fri),{...friday,today:sat});
 day=fri;
 assert.equal((await get(a,sat)).assignments.length,0);
 assert.equal((await get(a,sun)).assignments.length,0);
 await call(a,'class-homework?assignment='+by(week,spider).id,undefined,404);
 day=sat;
 assert.equal(week.revision,1);assert.notEqual(by(week,spider).id,by(original,spider).id);
 assert.deepEqual(by(week,spider).assignedNames,[a,b]);assert.deepEqual(by(week,spider).completedNames,[a]);
 const weekendLu=(await get(lu,sat)).assignments;
 assert.equal(weekendLu.length,2);assert(weekendLu.every(t=>t.subject==='reading' && ['判断题','观点判断'].includes(t.skill)));
 assert.equal(new Set(weekendLu.map(t=>t.paperId)).size,2);
 assert.deepEqual((await get(a,sat)).assignments.map(t=>[t.unitId,t.done]),[[spider,true]]);
 assert.deepEqual((await get(a,sun)).assignments,(await get(a,sat)).assignments);
 assert.equal((await get(teacher,sun)).day,sun);assert.deepEqual((await get(teacher,sun)).assignments,week.assignments);
 assert.equal((await get(teacher,mon)).assignments.length,0);
 await submit(b,by(original,spider)); // Late Friday submission still counts for both days.
 assert.deepEqual(by(await get(teacher,sun),spider).completedNames,[a,b]);
 await submit(c,by(week,robot)); // A Saturday submission syncs across the weekend, not backwards to Friday.
 assert.deepEqual(by(await get(teacher,sun),robot).completedNames,[c]);
 assert.deepEqual(by(await get(teacher,fri),robot).completedNames,[]);
 await call(bankOnly,'class-homework?day='+sun,undefined,403);
 await call(c,'class-homework?assignment='+by(week,spider).id,undefined,404);
 day=sun;
 assert((await get(a,sun)).assignments[0].done);
 assert.equal((await call(a,'class-homework?assignment='+by(week,spider).id)).value.day,sun);
 const units=week.assignments.map(t=>t.unitId);
 const unchanged=await post(teacher,{day:sun,revision:1,unitIds:units});
 assert.equal(unchanged.revision,1);
 await post(teacher,{day:sun,revision:0,unitIds:units},409);
 const changed=await post(teacher,{day:sun,revision:1,unitIds:units,targets:{[spider]:[b,lu]}});
 assert.equal(changed.revision,2);assert.equal((await get(teacher,sat)).revision,2);
 assert.deepEqual(by(changed,spider).completedNames,[b]);
 assert.deepEqual(by(await get(teacher,fri),spider).completedNames,[a,b]);
 const restored=await post(teacher,{day:sun,revision:2,unitIds:changed.assignments.map(t=>t.unitId),targets:{[spider]:[a,b,lu]}});
 assert.deepEqual(by(restored,spider).completedNames,[b]); // New grant cannot inherit a revoked recipient's Friday credit.
 const retried=await post(teacher,extend);
 assert.equal(retried.revision,restored.revision);
 assert.deepEqual((await get(lu,sun)).assignments.map(t=>t.id),weekendLu.map(t=>t.id));
 const later=await post(teacher,{...extend,sourceDay:sun,sourceRevision:restored.revision,targetDays:['2026-12-26','2026-12-27']});
 assert.equal(later.weekend.sourceDay,sun);
 assert.deepEqual(by(later,spider).completedNames,[b]);
 const next=['2026-12-19','2026-12-20'];
 await post(teacher,{day:next[1],revision:0,unitIds:[drill],targets:{[drill]:[a]}});
 await post(teacher,{...extend,targetDays:next},409);
 assert.equal((await get(teacher,next[0])).assignments.length,0);
 assert.equal((await get(teacher,next[1])).assignments.length,1);
 for(const table of ['class_homework_weekends','class_homework_versions']){
  const {n}=await db.prepare('SELECT count(*) AS n FROM '+table+(table.endsWith('versions')?' WHERE day=?':' WHERE end_day=?')).bind(sun).first();
  assert.equal(n,table.endsWith('versions')?0:1);
 }
 // Exact independent work is acknowledged only in its grant window. Shells
 // without an audio upload, wrong topics and ungranted students stay pending.
 day=mon;
 const prompt='textbook:speaking-topic-087',essay='textbook:writing-topic-037-fulltask',vocab='zj-L01-01-ec';
 const monday=await post(teacher,{day,revision:0,unitIds:[prompt,essay,vocab,spider],targets:{[prompt]:[a,b],[essay]:[a,b],[vocab]:[a,b],[spider]:[a,b]}});
 const spoken=by(monday,prompt),href=new URL(spoken.url,'https://school.test');
 assert.equal(href.searchParams.get('classTarget'),'speaking/'+prompt);
 const work=(person,unitId,extra={})=>call(person,'attempts',{id:randomUUID(),type:'speaking',title:'test',unitId,items:[],durationSec:57,status:'submitted',...extra});
 const short=(await work(a,prompt,{classAssignmentId:spoken.id,durationSec:15})).value;
 assert.equal(short.ok,true);assert.equal(short.scoreExcluded,true);
 async function audio(id){
  await db.prepare(`UPDATE activity SET payload=json_set(payload,'$.recording',json(?)) WHERE event_id=?`)
   .bind(JSON.stringify({bytes:12345,url:'/api/recordings/'+id}),id).run();
 }
 const lookup=async person=>by((await call(person,'class-homework?assignment='+spoken.id)).value,prompt);
 assert.equal((await lookup(a)).done,false);
 await audio(short.attempt.id);
 assert.equal((await lookup(a)).done,true);
 const legacy=(await work(b,prompt)).value.attempt;
 await audio((await work(b,prompt+'-discussion')).value.attempt.id);
 await audio((await work(c,prompt)).value.attempt.id);
 assert.deepEqual(by(await get(teacher,day),prompt).completedNames,[a]);
 await audio((await work(b,'season-2026-09-p2-07')).value.attempt.id);
 assert.equal((await lookup(b)).done,false);
 assert.equal((await lookup(b)).otherCards.length,1);
 assert.equal((await lookup(a)).otherCards,undefined);
 assert.deepEqual(by(await get(teacher,day),prompt).otherCards.map(r=>r.name),[b]);
 await audio(legacy.id);
 assert.equal((await lookup(b)).otherCards,undefined);
 assert.equal((await lookup(b)).done,true);
 assert.deepEqual(by(await get(teacher,day),prompt).completedNames,[a,b]);
 await work(b,essay,{type:'writing',submissionText:'The class is ready.'});
 assert.equal(by(await get(b,day),essay).done,true);
 const words=Array.from({length:20},(_,i)=>({questionId:String(i+1),answer:'test'}));
 await work(a,vocab,{type:'vocabulary',items:words});
 assert.equal(by(await get(a,day),vocab).done,true);
 const partial=async()=>by(await get(teacher,day),spider);
 await db.prepare("INSERT INTO activity(name,kind,event_id,created_at,payload) VALUES(?,'attempt',?,?,?)")
  .bind(b,randomUUID(),day+'T02:01:00.000Z',JSON.stringify({type:'reading',unitId:spider,practiceContext:'independent',
    items:Array.from({length:by(monday,spider).questionCount||cat.find(t=>t.id===spider).questionCount},(_,i)=>({answer:i<3?'':'x'}))})).run();
 assert.deepEqual((await partial()).partial,[{name:b,missing:3}]);
 assert.equal(by(await get(b,day),spider).missingAnswers,3);
 assert.equal(by(await get(a,day),spider).missingAnswers,undefined);
 assert.equal(by(await get(b,day),spider).done,false);
 await submit(b,by(monday,spider));
 assert.equal((await partial()).partial,undefined);
 assert.equal(by(await get(b,day),spider).done,true);
 const tue='2026-12-15';day=tue;
 const nextPrompt=await post(teacher,{day,revision:0,unitIds:[prompt],targets:{[prompt]:[a,b]}});
 assert.deepEqual(by(nextPrompt,prompt).completedNames,[]);
 // The original continuation keeps its plain Saturday key; an independent
 // daily list on that same weekend must leave Friday's receipts untouched.
 const view=async(person,date,channel)=>(await call(person,'class-homework?day='+date+'&calendar=1&channel='+channel)).value;
 const schedule=(date,channel,people=[a])=>({day:date,channel,revision:0,unitIds:[spider],targets:{[spider]:people}});
 day=sun;
 const sameSunday=await post(teacher,schedule(sun,'daily'));
 assert.equal(sameSunday.weekend,undefined);
 assert.notEqual(by(sameSunday,spider).id,by(restored,spider).id);
 assert.deepEqual((await view(teacher,sat,'weekend')).assignments,restored.assignments);
 assert.deepEqual((await view(teacher,sun,'weekend')).assignments,restored.assignments);
 assert.equal((await view(a,sun,'daily')).assignments[0].done,false);
 await submit(a,by(sameSunday,spider));
 assert.equal((await view(a,sun,'daily')).assignments[0].done,true);
 assert.equal(by(await view(a,sun,'weekend'),spider).done,false);
 assert.equal((await call(a,'class-homework?assignment='+by(sameSunday,spider).id)).value.channel,'daily');
 day=tue;
 const janSat='2027-01-02',janSun='2027-01-03',janMon='2027-01-04';
 const dayOne=await post(teacher,schedule(janSat,'daily',[a,b]));
 const dayTwo=await post(teacher,schedule(janSun,'daily',[b]));
 const long=await post(teacher,schedule(janSun,'weekend',[a,b]));
 assert.deepEqual(long.weekend,{startDay:janSat,endDay:janSun});
 assert.equal(long.channel,'weekend');
 assert.equal(new Set([dayOne,dayTwo,long].map(row=>by(row,spider).id)).size,3);
 assert.deepEqual((await view(teacher,janSat,'weekend')).assignments,long.assignments);
 assert.deepEqual((await view(teacher,'2026-12-28','weekend')).assignments,long.assignments);
 assert.equal((await view(a,janSat,'weekend')).assignments.length,0);
 assert(!(await view(a,tue,'daily')).calendar.some(row=>row.day===janSat));
 await call(a,'class-homework?assignment='+by(long,spider).id,undefined,404);
 await post(teacher,schedule(janSat,'weekend'),409);
 await post(teacher,schedule(janSat,'unknown'),400);
 await post(b,schedule(janSat,'weekend'),403);
 await call(c,'class-homework?day='+janSat+'&channel=unknown',undefined,400);
 day=janSat;
 for(const login of logins.values())await login();
 const visible=await view(a,day,'weekend');
 assert.deepEqual(visible.calendar.filter(row=>row.day===day).map(row=>row.channel).sort(),['daily','weekend']);
 assert(!visible.calendar.some(row=>row.day>day));
 assert(!(await view(c,day,'daily')).calendar.some(row=>row.day===day));
 assert.equal((await call(a,'class-homework?assignment='+by(long,spider).id)).value.channel,'weekend');
 await submit(a,by(dayOne,spider));
 assert.equal(by(await view(a,day,'daily'),spider).done,true);
 assert.equal(by(await view(a,day,'weekend'),spider).done,false);
 await db.prepare("INSERT INTO activity(name,kind,event_id,created_at,payload) VALUES(?,'attempt',?,?,?)")
  .bind(b,randomUUID(),day+'T02:01:00.000Z',JSON.stringify({type:'reading',unitId:spider,practiceContext:'independent',
    items:Array.from({length:cat.find(t=>t.id===spider).questionCount},()=>({answer:'x'}))})).run();
 for(const kind of ['daily','weekend'])assert.equal(by(await view(b,day,kind),spider).done,false);
 day=janSun;
 const edit=await post(teacher,{...schedule(janSat,'weekend',[a,b,c]),revision:1});
 assert.equal(edit.revision,2);
 assert.equal((await view(teacher,janSat,'daily')).revision,1);
 assert.equal((await view(teacher,janSun,'daily')).revision,1);
 await submit(b,by(long,spider));
 assert.equal(by(await view(b,day,'daily'),spider).done,false);
 assert.equal(by(await view(b,janSat,'weekend'),spider).done,true);
 day=janMon;
 await post(teacher,{...schedule(janSat,'weekend'),revision:2},422);
 const past=await view(a,day,'daily');
 assert.deepEqual(past.calendar.filter(row=>row.day===janSat).map(row=>row.channel).sort(),['daily','weekend']);
 assert(!past.calendar.some(row=>row.day===janSun));
 await submit(a,by(long,spider));
 assert.deepEqual(by(await view(teacher,janSat,'weekend'),spider).completedNames,[a,b]);
 assert.equal(by(await view(a,janSun,'weekend'),spider).done,true);
 assert.equal(by(await view(b,janSat,'daily'),spider).done,false);
 await submit(b,by(dayOne,spider));
 assert.deepEqual(by(await view(teacher,janSat,'daily'),spider).completedNames,[a,b]);
 assert.equal(by(await view(b,janSun,'daily'),spider).done,false);
 const late=by(dayTwo,spider);
 await submit(b,late,{blanks:2,status:422});
 await submit(b,late,{blanks:2,partialHomework:'true',status:422});
 await submit(b,late,{blanks:500,partialHomework:true,status:422});
 const timed=await submit(b,late,{blanks:2,partialHomework:true});
 assert.equal(timed.value.attempt.partialHomework,true);
 assert.equal(timed.value.attempt.missingAnswers,2);
 assert.equal(timed.value.attempt.dailyHomeworkId,late.id);
 assert.equal(by(await view(b,janSun,'daily'),spider).done,false);
 assert.equal(by(await view(b,janSun,'daily'),spider).missingAnswers,2);
 assert.deepEqual(by(await view(teacher,janSun,'daily'),spider).partial,[{name:b,missing:2}]);
 assert.deepEqual(by(await view(teacher,janSun,'daily'),spider).completedNames,[]);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM class_homework_submissions WHERE assignment_id=?').bind(late.id).first()).n,0);
 await submit(b,late,{blanks:3,partialHomework:true});
 assert.equal(by(await view(b,janSun,'daily'),spider).missingAnswers,2);
 await submit(b,late);
 assert.equal(by(await view(b,janSun,'daily'),spider).done,true);
 assert.equal(by(await view(b,janSun,'daily'),spider).missingAnswers,undefined);
 assert.deepEqual(by(await view(teacher,janSun,'daily'),spider).completedNames,[b]);
 console.log('PASS late timed submissions, blank denial, missing counts, teacher and student completion on retry');
 console.log('PASS separate weekend and daily IDs, legacy continuation, subscription calendar, overlapping attempts, late work and isolated revisions');
 const search=async(part,section)=>(await call(teacher,'class-homework/catalog?subject=writing&part='+part+'&section='+section)).value.items;
 for(const [part,sections] of [[1,['full','intro','overview','detail1','detail2']],[2,['full','intro','body1','body2','conclusion']]]){
  for(const section of sections){
   const rows=await search(part,section);
   assert(rows.length>0,'no writing material for Task '+part+' '+section);
   assert(rows.every(row=>row.part===part&&row.section===section&&!['w1','w4'].includes(row.unitId)));
  }
 }
 const full=(await search(2,'full'))[0],intro=(await search(2,'intro')).find(row=>row.unitId==='section/intro/'+full.unitId);
 assert(intro);
 const writing=await post(teacher,{day,channel:'daily',revision:0,unitIds:[full.unitId,intro.unitId],targets:{[full.unitId]:[a],[intro.unitId]:[a,b]}});
 const introId=by(writing,intro.unitId).id;
 assert.equal(new URL(by(writing,intro.unitId).url,'https://school.test').searchParams.get('classTarget'),'writing/'+intro.unitId);
 assert.deepEqual((await view(b,day,'daily')).assignments.map(row=>row.unitId),[intro.unitId]);
 await work(a,intro.unitId,{type:'writing',submissionText:'Some communities worry about the price of food. I agree that this issue deserves more attention.',classAssignmentId:introId});
 assert.equal(by(await view(a,day,'daily'),intro.unitId).done,true);
 assert.equal(by(await view(a,day,'daily'),full.unitId).done,false);
 assert.deepEqual(by(await view(teacher,day,'daily'),intro.unitId).completedNames,[a]);
 await post(teacher,{day,channel:'daily',revision:1,unitIds:['w1']},422);
 console.log('PASS Task 1 and 2 section choices, private targets, prompted links and separate full essay credit');
 console.log('PASS assigned prompt, short upload, completed audio, exact free answers, partial answers, individual visibility and date isolation');
 console.log('PASS teacher/student authorization, exact source targets, pre-existing and late credit, Lu judgement-only, same weekend IDs, receipt isolation, concurrent replay, stale revisions, recipient removal/regrant, occupied day, Monday empty.');
}finally{await mf.dispose();}

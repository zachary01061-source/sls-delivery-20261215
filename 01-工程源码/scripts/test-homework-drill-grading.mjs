// Exercise the production teacher, learner and scoring endpoints with disposable bindings.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {questionsOf,grade} from '../public/reading/core.mjs';
import {drillGroups,drillPaper} from '../public/reading/skill-practice.mjs';
import {homeworkContext,assignedAttempt,leftHomework} from '../public/reading/class-homework.mjs';
import {jfdCatalog,jfdSelection,jfdTestReady} from '../public/reading/jfd-catalog.mjs';

const root=new URL('../',import.meta.url), read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const catalog=await read('public/reading/catalog.json'),drills=await read('public/reading/data/homework-drills.json');
const book=jfdSelection(jfdCatalog((await read('public/reading/data/listening/index.json')).passages),'jfd/6/1').book;
assert.equal(book.tests.length,6);assert(book.tests.every(jfdTestReady));
const typeCount=new Set(Object.keys(drills).filter(k=>k.startsWith('drill/nineband-6-'))).size;assert.equal(typeCount,43);
const bundle=await build({stdin:{resolveDir:fileURLToPath(root),contents:"import {classroom} from './lib/classroom';export default {fetch:classroom};"},bundle:true,write:false,format:'esm',platform:'browser',external:['cloudflare:workers']});
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],serviceBindings:{ASSETS:async req=>{
 const {pathname}=new URL(req.url);if(!pathname.startsWith('/reading/data/'))return new Response(null,{status:404});
 try{return Response.json(await read('public'+pathname))}catch{return new Response(null,{status:404})}
}},outboundService:()=>new Response(null,{status:503})});
const logins=new Map();
async function request(person,path,body,status=200){
 const res=await mf.dispatchFetch('https://school.test/api/'+path,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',...logins.get(person)},body:body===undefined?undefined:JSON.stringify(body)});
 const json=await res.json();assert.equal(res.status,status,path+' '+JSON.stringify(json).slice(0,200));return {json,res};
}
const bare=(p,answers)=>({id:randomUUID(),type:p.subject||'reading',unitId:p.id,title:p.title,mode:'practice',items:answers,correct:1000,durationSec:65,practiceContext:'independent'});
const answerSet=(p,selected=p.groups)=>{
 const used=new Map();
 return selected.flatMap(g=>g.questions.map(q=>{
   const seen=used.get(q.setId)||new Set(),answer=q.setId?q.answers.find(x=>!seen.has(x)):q.answers[0];
   if(q.setId){seen.add(answer);used.set(q.setId,seen);}
   return {questionId:String(q.id),answer};
 }));
};
try{
 const db=await mf.getD1Database('DB');
 for(const filename of (await readdir(new URL('drizzle/',root))).filter(s=>s.endsWith('.sql')).sort())
  for(const sql of (await readFile(new URL('drizzle/'+filename,root),'utf8')).split(/;\s*(?:--> statement-breakpoint)?/).filter(s=>s.trim()))await db.prepare(sql).run();
 const teacher='zac',student='教学回归甲',other='教学回归乙',trial='体验甲',external=(await read('private/class25s12-students.json'))[0];
 for(const [ix,person] of [teacher,student,other,trial,external].entries()){
   if(person!==teacher)await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(person,'local-'+ix,ix).run();
   const pass=randomBytes(12).toString('hex'),salt=randomBytes(16),hash=pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex');
   await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(person,salt.toString('hex'),hash).run();
   const {res}=await request('', 'login',{name:person,password:pass});
   logins.set(person,{cookie:res.headers.get('set-cookie').split(';')[0],'X-SLS-Page-Account':res.headers.get('X-SLS-Page-Account')});
 }
 const search=async params=>(await request(teacher,'class-homework/catalog?'+new URLSearchParams(params))).json;
 const base={subject:'listening',source:'jfd',volume:'6',test:'1',part:'1'};
 const ls=await search(base);assert.deepEqual(ls.facets.volumes,[6,7]);assert.equal(ls.items.length,1);
 assert.equal((await search({subject:'listening',source:'jfd',volume:'6'})).total,24);
 const wanted=(await search({...base,skill:'笔记填空题'})).items[0];
 assert.deepEqual(wanted.questionNumbers,[8,9,10]);
 const task2=(await search({subject:'reading',source:'cambridge',volume:'20',test:'1',part:'2',skill:'*'})).items[0];assert(task2.skill);assert.equal(task2.volume,20);
 const task3=(await search({subject:'reading',source:'bank',part:'2',skill:'人名匹配题'})).items[0];assert(task3);assert(task3.questionNumbers.some(n=>n>=14));
 const today=(await request(teacher,'class-homework')).json.today,choices=[wanted,task2,task3];
 const result=(await request(teacher,'class-homework',{day:today,revision:0,unitIds:choices.map(t=>t.unitId),targets:Object.fromEntries(choices.map(t=>[t.unitId,[student]]))})).json;
 assert.equal(result.assignments.length,3);
 assert.equal((await request(other,'class-homework')).json.assignments.length,0);
 await request(external,'class-homework',undefined,403);await request(trial,'class-homework/catalog',undefined,403);
 for(const task of (await request(student,'class-homework')).json.assignments){
   const url=new URL(task.url,'https://school.test'),ctx=homeworkContext(url);assert.equal(ctx.unitId,task.unitId);
   const lo=new URL(url);lo.hash='exam';assert.equal(leftHomework(ctx,lo),false);lo.hash='library';assert(leftHomework(ctx,lo));
   const meta=catalog.find(r=>r.id===task.paperId),p=await read('public'+meta.file);
   const subset=drillPaper(p,drillGroups(p,task.skill),task.skill);
   assert.deepEqual([...new Set(questionsOf([subset]).map(row=>row.displayNumber))],task.questionNumbers);
   const answers=answerSet(p,subset.groups);
   const given=assignedAttempt(ctx,{...bare(p,answers),mode:'drill',unitId:task.unitId});assert.equal(given.classAssignmentId,task.id);
   const before=(await request(student,'class-homework')).json.assignments.find(a=>a.id===task.id);assert(!before.done);
   await request(student,'attempts',{...given,id:randomUUID(),mode:'practice'},422);
   await request(student,'attempts',{...given,id:randomUUID(),items:[...answers,{questionId:'unknown',answer:'A'}]},422);
   await request(student,'attempts',{...given,id:randomUUID(),items:answers.slice(1)},422);
   await request(student,'attempts',{...given,id:randomUUID(),items:answers.map((r,i)=>i?r:{...r,answer:''})},422);
   await request(other,'attempts',{...given,id:randomUUID()},404);
   await request(student,'attempts',{...given,id:randomUUID(),partialHomework:true,items:answers.slice(1)},422);
   await request(student,'attempts',{...given,id:randomUUID(),partialHomework:true,items:answers.map(r=>({...r,answer:''}))},422);
   if(answers.length>1){
     const timeout=await request(student,'attempts',{...given,id:randomUUID(),partialHomework:true,items:answers.map((r,i)=>i?r:{...r,answer:''})});
     assert.equal(timeout.json.attempt.missingAnswers,1);
     const incomplete=(await request(student,'class-homework')).json.assignments.find(a=>a.id===task.id);
     assert.equal(incomplete.done,false);assert.equal(incomplete.missingAnswers,1);
     assert.deepEqual((await request(teacher,'class-homework')).json.assignments.find(a=>a.id===task.id).partial,[{name:student,missing:1}]);
   }
   const receipt=(await request(student,'attempts',given)).json.attempt;
   assert.equal(receipt.total,task.questionCount);assert.equal(receipt.correct,task.questionCount);assert.equal(receipt.sectionEstimate,undefined);assert.equal(receipt.unitId,task.unitId);
   assert.equal(receipt.dailyHomeworkId,task.id);assert.equal(receipt.sourceUnitId,task.paperId);
   assert.equal((await request(student,'class-homework')).json.assignments.find(a=>a.id===task.id).done,true);
   assert.deepEqual((await request(teacher,'class-homework')).json.assignments.find(a=>a.id===task.id).completedNames,[student]);
 }
 let marks=0;
 for(const meta of book.tests.flatMap(t=>t.parts)){
   const p=await read('public/reading/'+meta.file),answers=answerSet(p),body=bare(p,answers);
   const tags=[...p.transcriptHtml.matchAll(/<img src="([^"]+)"/g)];assert(tags.length>0);for(const [,src] of tags)assert((await readFile(new URL('public/reading/'+src,root))).length>1000);
   assert.equal(grade([p],Object.fromEntries(answers.map(r=>[p.id+':'+r.questionId,r.answer]))).correct,10);
   const actual=(await request(student,'attempts',body)).json.attempt;assert.equal(actual.correct,10);assert.equal(actual.total,10);assert.equal(actual.listeningPart,p.part);marks+=actual.total;
   if(p.test===1)await request(trial,'attempts',{...body,id:randomUUID()},p.part===1?200:422);
 }
 assert.equal(marks,240);
 console.log('PASS six complete mocks, 24 transcripts and 240 server-scored questions; 43 new type-specific options; targeted JFD, Cambridge and real-bank drill assignments, original question numbers, score denominators, completion, ownership and Part 1 account restrictions.');
}finally{await mf.dispose();}

// Exercise the production teacher, learner and scoring endpoints with disposable bindings.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {questionsOf,grade} from '../public/reading/core.mjs';
import {drillGroups,drillPaper} from '../public/reading/skill-practice.mjs';
import {homeworkContext,assignedAttempt} from '../public/reading/class-homework.mjs';


const root=new URL('../',import.meta.url), read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const catalog=await read('public/reading/catalog.json'),drills=await read('public/reading/data/homework-drills.json');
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
 const teacher='zac',student='教学回归甲',other='教学回归乙';
 for(const [ix,person] of [teacher,student,other].entries()){
   if(person!==teacher)await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(person,'local-'+ix,ix).run();
   const pass=randomBytes(12).toString('hex'),salt=randomBytes(16),hash=pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex');
   await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(person,salt.toString('hex'),hash).run();
   const {res}=await request('', 'login',{name:person,password:pass});
   logins.set(person,{cookie:res.headers.get('set-cookie').split(';')[0],'X-SLS-Page-Account':res.headers.get('X-SLS-Page-Account')});
 }
 const search=async params=>(await request(teacher,'class-homework/catalog?'+new URLSearchParams(params))).json;
 const batch=catalog.filter(x=>x.addedOn==='2026-12-14');
 assert.equal(batch.length,26);
 const selected=new Set(batch.map(x=>x.id));
 const indexed=Object.keys(drills).filter(x=>selected.has(x.split('/')[1]));
 const allDrills=[];
 const list=async params=>{
   const rows=await search(params);let found=rows.items;
   for(let i=30;i<rows.total;i+=30)found.push(...(await search({...params,offset:String(i)})).items);
   return found;
 };
 for(const subject of ['reading','listening']){
   const criteria={subject,source:'bank',q:'12月新增'};
   const seen=await list(criteria);
   assert.deepEqual(seen.map(p=>p.unitId).sort(),batch.filter(p=>p.type===subject).map(p=>p.id).sort());
   allDrills.push(...await list({...criteria,skill:'*'}));
 }
 assert.deepEqual(allDrills.map(t=>t.unitId).sort(),indexed.sort());
 const today=(await request(teacher,'class-homework')).json.today;
 let fullMarks=0,drillMarks=0;
 const submissions=[...batch.map(p=>p.id),...indexed];
 for(let ix=0;ix<submissions.length;ix+=28){
   const day=today;
   const unitIds=submissions.slice(ix,ix+28);
   const result=(await request(teacher,'class-homework',{day,revision:ix/28,unitIds,targets:Object.fromEntries(unitIds.map(u=>[u,[student]]))})).json;
   assert.equal(result.assignments.length,unitIds.length);
   assert.equal((await request(other,'class-homework?day='+day)).json.assignments.length,0);
   const assigned=(await request(student,'class-homework?day='+day)).json.assignments;
   assert.equal(assigned.length,unitIds.length);
   for(const task of assigned){
    const unitId=task.unitId,drill=unitId.startsWith('drill/'),paperId=drill?task.paperId:unitId,meta=batch.find(r=>r.id===paperId);
    const ctx=homeworkContext(new URL(task.url,'https://school.test'));assert.equal(ctx.unitId,unitId);
    const p=await read('public'+meta.file),sub=drill?drillPaper(p,drillGroups(p,task.skill),task.skill):p;
    const xs=questionsOf([sub]);
    if(drill)assert.deepEqual([...new Set(xs.map(r=>r.displayNumber))],task.questionNumbers);
    const answers=answerSet(p,sub.groups);
    const key=Object.fromEntries(answers.map(r=>[p.id+':'+r.questionId,r.answer]));
    const g=grade([sub],key);
    const count=drill?task.questionCount:meta.questionCount;assert.equal(g.scoredTotal,count);assert.equal(g.correct,count);
    assert.equal(grade([sub],{}).correct,0);
    const assignment=assignedAttempt(ctx,{...bare(p,answers),mode:drill?'drill':'practice',unitId,durationSec:500});
    assert.equal(assignment.classAssignmentId,task.id);
    const actual=(await request(student,'attempts',assignment)).json.attempt;
    assert.equal(actual.correct,g.scoredTotal,p.title+' '+unitId);assert.equal(actual.total,g.scoredTotal);assert.equal(actual.dailyHomeworkId,task.id);
    if(drill)drillMarks+=actual.correct;
    else {
     fullMarks+=actual.correct;
     assert.equal(actual[p.subject+'Part'],p.part);
     const bad=answerSet(p);bad[0].answer='ZZZ';
     const reply=(await request(student,'attempts',{...bare(p,bad),durationSec:480})).json.attempt;
     assert.equal(reply.correct,g.scoredTotal-1,p.title+' incorrect item');
    }
   }
   for(const r of (await request(teacher,'class-homework?day='+day)).json.assignments)assert.deepEqual(r.completedNames,[student]);
   for(const r of (await request(student,'class-homework?day='+day)).json.assignments)assert.equal(r.done,true);
 }
 assert.equal(fullMarks,343);assert.equal(drillMarks,343);
 console.log('PASS December 14. All 26 papers, '+indexed.length+' drills, '+fullMarks+' marks. Search, targeted assignments, submissions, individual wrong answers, teacher and student receipts.');
}finally{await mf.dispose();}

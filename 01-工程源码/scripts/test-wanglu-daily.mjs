import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID,randomBytes,pbkdf2Sync,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {gradeWanglu,taskOrders} from '../private/wanglu-grade.mjs';
import {scheduledPassage1} from '../public/portal/passage1-plan.mjs';
import {referenceWords} from '../private/wanglu-grade.mjs';
import {validBankDestination} from '../public/portal/bank-destination.mjs';

const root=new URL('../',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const units=await json('private/wanglu-units.json'),manifest=await json('private/media-manifest.json');
assert.equal(units.length,132);
const sourceDir=process.env.WANGLU_TEST_SOURCE,voice=sourceDir?JSON.parse(await readFile(join(sourceDir,'ready-words.json'))):null;
for(const unit of units){
  const media=manifest['wanglu-audio/'+unit.id+'.mp3'];assert.equal(media?.mime,'audio/mpeg');
  const reference=referenceWords(unit.id,'printed'),grade=gradeWanglu(unit.id,reference.join('\n'),{order:'printed'});
  assert.equal(grade.total,reference.length);assert.equal(grade.correct,reference.length);assert.equal(grade.percent,100);
  if(voice){
    assert.deepEqual(reference,voice[unit.id],unit.id+' source word order');
    const bytes=await readFile(join(sourceDir,'audio',unit.id+'.mp3'));
    assert.equal(bytes.length,media.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),media.sha256);
  }
}
const pages=units.flatMap(t=>t.pages);assert.equal(pages.length,259);
for(const p of pages)assert.equal(manifest['wanglu/'+p.sha+'.webp']?.access,'wanglu-review');
const catalog=await json('public/reading/catalog.json'),jfd=catalog.filter(r=>r.jfd6||r.jfd7);assert.equal(jfd.length,48);
const drillIndex=await json('public/reading/data/homework-drills.json');
for(const p of jfd){
 assert(validBankDestination('/reading/#unit/'+p.id));
 for(const id of Object.keys(drillIndex).filter(k=>k.startsWith('drill/'+p.id+'/')))assert(validBankDestination('/reading/#drill/'+p.id+'/'+encodeURIComponent(id.split('/')[2])));
}
const pack=await build({stdin:{resolveDir:fileURLToPath(root),contents:"import {classroom} from './lib/classroom';import {media} from './lib/media';export default {fetch:(req,env)=>new URL(req.url).pathname.startsWith('/api/media/')?media(req,env):classroom(req,env)};"},bundle:true,platform:'browser',external:['cloudflare:workers'],write:false,format:'esm'});
const mf=new Miniflare({modules:true,script:pack.outputFiles[0].text,d1Databases:['DB'],r2Buckets:['BUCKET'],serviceBindings:{ASSETS:req=>new URL(req.url).pathname==='/reading/catalog.json'?Response.json(catalog):new Response(null,{status:404})},compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],outboundService:()=>new Response(null,{status:503})});
const sessions=new Map();
async function request(name,path,body,status=200){
 const res=await mf.dispatchFetch('https://school.test/api/'+path,{method:body===undefined?'GET':'POST',headers:{...sessions.get(name),'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json();assert.equal(res.status,status,path+' '+JSON.stringify(data).slice(0,220));return {data,res};
}
try{
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir(new URL('drizzle/',root))).filter(p=>p.endsWith('.sql')).sort())
  for(const sql of (await readFile(new URL('drizzle/'+file,root),'utf8')).split(/;\s*(?:--> statement-breakpoint)?/).filter(v=>v.trim()))await db.prepare(sql).run();
 const student='听写校验甲',other='听写校验乙',teacher='zac';
 for(const [index,name] of [teacher,student,other].entries()){
   const pass=randomBytes(16).toString('hex'),salt=randomBytes(16);
   if(name!==teacher)await db.prepare('INSERT INTO student_accounts VALUES (?,?,?)').bind(name,randomUUID(),index).run();
   await db.prepare('INSERT INTO login_passwords VALUES (?,?,?,1)').bind(name,salt.toString('hex'),pbkdf2Sync(pass,salt,100000,32,'sha256').toString('hex')).run();
   const {res}=await request('','login',{name,password:pass});sessions.set(name,{cookie:res.headers.get('set-cookie').split(';')[0],'X-SLS-Page-Account':res.headers.get('X-SLS-Page-Account')});
 }
 const exerciseWeek='2026-12-07',writing='weekly-writing-'+exerciseWeek+'-task2';
 assert.equal((await request(student,'class-homework')).data.assignments.length,0);
 assert.equal((await request(student,'weekly-quota?week='+exerciseWeek+'&type=writing&unitId='+writing)).data.quota,null);
 const exercise=(await request(student,'attempts',{id:randomUUID(),type:'writing',unitId:writing,title:'独立作文练习',items:[],submissionText:'A classroom exercise recorded without assigning a weekly obligation.',weekKey:exerciseWeek,weeklyAssignmentWeek:exerciseWeek,status:'submitted',durationSec:180})).data.attempt;
 assert.equal(exercise.practiceContext,'independent');assert(!exercise.weeklyAssignmentWeek);
 assert.equal((await request(student,'class-homework')).data.assignments.length,0);
 assert.equal((await request(student,'weekly-quota?week=2026-11-30&type=listening&unitId=27cc8787-4a9a-4541-ad67-1873bb0bb242')).data.quota?.remaining,1);
 const plan=scheduledPassage1(catalog);assert.equal(plan.length,15);assert.equal(plan[0].day,'2026-12-06');assert.equal(plan.at(-1).day,'2026-12-20');assert(plan.every(d=>d.papers.every(p=>p.drills.length>0)));
 const all=(await request(teacher,'class-homework/catalog?subject=listening&source=wanglu')).data;
 assert.equal(all.total,132);assert.deepEqual(all.facets.chapters,[3,4,5,6,7,8,9,10,11,12]);
 const filtered=(await request(teacher,'class-homework/catalog?subject=listening&source=wanglu&chapter=3')).data;
 assert.equal(filtered.total,16);const unit=filtered.items[0].unitId,task=units.find(t=>t.id===unit),day=(await request(teacher,'class-homework')).data.today;
 const posted=(await request(teacher,'class-homework',{day,revision:0,unitIds:[unit],targets:{[unit]:[student]}})).data;
 const a=posted.assignments[0],target='wanglu?unit='+unit+'&assignment='+a.id;
 const publicView=(await request(student,target)).data.task;
 assert.deepEqual(publicView.pages,[]);assert.equal(publicView.audio,'/api/media/wanglu-audio/'+unit+'.mp3');
 assert.deepEqual(Object.keys(publicView).sort(),['id','title','chapter','audio','recordings','pages'].sort());
 assert(!JSON.stringify(publicView).includes(task.pages[0].sha));
 await request(other,target,undefined,404);await request('',target,undefined,401);
 assert.equal((await request(teacher,'wanglu?unit='+unit)).data.task.pages.length,task.pages.length);
 const page=task.pages[0],asset='wanglu/'+page.sha+'.webp';
 function media(name,method='GET',extra={},body){return mf.dispatchFetch('https://school.test/api/media/'+asset,{method,headers:{...sessions.get(name),...extra},...(body?{body}:{})});}
 assert.equal((await media(student)).status,404);assert.equal((await media(other,'HEAD')).status,404);assert.equal((await media('')).status,401);
 let binary;
 if(process.env.WANGLU_TEST_PAGES){
   binary=await readFile(join(process.env.WANGLU_TEST_PAGES,page.page+'.webp'));
   const hdr={'Content-Type':'image/webp','Content-Length':String(binary.length),'X-Content-SHA256':page.sha};
   assert.equal((await media(student,'PUT',hdr,binary)).status,403);assert.equal((await media(teacher,'PUT',hdr,binary)).status,204);
   assert.equal((await media(teacher,'HEAD')).status,200);assert.equal((await media(student,'HEAD')).status,404);
 }
 const orders=taskOrders(unit),order=orders.includes('printed')?'printed':orders[0],skeleton=gradeWanglu(unit,'?',{order});
 const expected=skeleton.details.filter(r=>r.state!=='extra').map(r=>Array.isArray(r.expected)?r.expected[0]:r.expected);
 const text=[...expected.map((v,i)=>i===1?'intentionally-wrong':v),'extra-fixture-term'].join('\n');
 const gold=gradeWanglu(unit,text,{order});assert(gold.correct>0&&gold.correct<gold.total);
 const body={unitId:unit,id:randomUUID(),type:'listening',title:task.title,classAssignmentId:a.id,mode:'practice',items:[],score:100,durationSec:90,transcription:text};
 await request(other,'attempts',{...body,id:randomUUID()},404);
 const premature=await request(student,'attempts',{...body,id:randomUUID(),durationSec:1},422);assert(!premature.data.attempt);
 await request(student,'attempts',{...body,id:randomUUID(),transcription:''},422);
 await request(student,'attempts',{...body,id:randomUUID(),classAssignmentId:undefined},404);
 const receipt=(await request(student,'attempts',body)).data.attempt;
 assert(receipt.wangluGraded);assert.equal(receipt.correct,gold.correct);assert.equal(receipt.total,gold.total);assert.equal(receipt.score,gold.percent);assert.equal(receipt.dailyHomeworkId,a.id);
 assert.equal((await request(student,'attempts',body)).data.attempt.id,receipt.id);
 const restored=(await request(student,target)).data;assert.equal(restored.attempt.id,receipt.id);assert.equal(restored.task.pages.length,task.pages.length);
 assert.equal((await request(teacher,'class-homework')).data.assignments[0].completedStudents,1);
 assert.equal((await request(student,'class-homework')).data.assignments[0].done,true);
 if(binary){const read=await media(student,'GET',{Range:'bytes=0-15'});assert.equal(read.status,206);assert.deepEqual(Buffer.from(await read.arrayBuffer()),binary.subarray(0,16));}
 assert.equal((await media(other)).status,404);
 console.log('PASS 132 Wang Lu task IDs / 259 privately protected source pages, 48 native mock part SSO destinations, filter and assignment ownership, genuine instant scoring and review-only original page access.');
}finally{await mf.dispose();}

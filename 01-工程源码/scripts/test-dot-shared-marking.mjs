// Isolated D1 / R2. The code runs production handlers with synthetic attempts
// and a local, signature-verifying S12 coordination service.
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

const root=fileURLToPath(new URL('../',import.meta.url));
const {outputFiles}=await build({stdin:{resolveDir:root,contents:`
import {classMcp} from './lib/class-mcp';
import {reviews} from './lib/reviews';
import {classroom} from './lib/classroom';
import {bankStudents,s12Bank} from './lib/bank-access';
import {trialStudents} from './lib/preview-student';
export default {async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(path==='/test-roles')return Response.json([bankStudents[0],s12Bank.students[0],...trialStudents]);
  if(path==='/api/reviews')return reviews(req,env);
  if(path.startsWith('/api/'))return classroom(req,env);
  return classMcp(req,env);
}};`},bundle:true,write:false,format:'esm',platform:'browser',external:['cloudflare:workers']});
const keys=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const key=await webcrypto.subtle.exportKey('jwk',keys.privateKey);
const states=new Map();let unavailable=false;
async function coordination(req){
  assert.equal(new URL(req.url).pathname,'/api/bank-review-coordination');
  if(unavailable)return new Response(null,{status:503});
  const {action,issued,items,signature}=await req.json();
  assert.ok(items.length>=1&&items.length<=64);
  const signed=['s12-bank-review-v1','25-s12',action,issued,JSON.stringify(items.map(i=>[i.seq,i.eventId,i.name]))].join('\n');
  assert.ok(await webcrypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,Buffer.from(signature,'hex'),new TextEncoder().encode(signed)));
  const response=items.map(i=>{
    const s=states.get(i.seq)||'open';
    if(action==='claim'&&s==='open')states.set(i.seq,'source');
    return {seq:i.seq,state:states.get(i.seq)||s};
  });
  return Response.json({items:response});
}
const host='https://sls-zac-class2517.nicecream33.chatgpt.site',owner='test@example.invalid';
const mf=new Miniflare({modules:true,script:outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
  d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{DOT_SITE_OWNER_EMAIL:owner,SCHOOL_GROWTH_SIGNING_JWK:JSON.stringify(key)},outboundService:coordination});
const db=await mf.getD1Database('DB'),bucket=await mf.getR2Bucket('BUCKET');
const headers={'Content-Type':'application/json','oai-authenticated-user-id':'test-owner','oai-authenticated-user-email':owner};
async function rpc(name,args={},h=headers,origin=host){
  const resp=await mf.dispatchFetch(origin+'/mcp',{method:'POST',headers:h,body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})});
  const obj=await resp.json(),block=obj.result?.content?.[0];
  return {status:resp.status,error:Boolean(obj.error||obj.result?.isError),value:block?JSON.parse(block.text):null,parts:obj.result?.content};
}
const add=async(name,data)=>{
  const res=await db.prepare("INSERT INTO activity(event_id,name,kind,created_at,payload) VALUES(?,?,'attempt',?,?) RETURNING seq")
    .bind(crypto.randomUUID(),name,new Date().toISOString(),JSON.stringify(data)).first();
  return res.seq;
};
const paper={type:'writing',unitId:'weekly-writing-2026-12-07-task2',title:'测试作文',durationSec:100,submissionText:'A locally created example essay.'};
const marks=(names=['TR','CC','LR','GRA'])=>names.map(name=>({name,score:6.5,evidence:'引用原作的具体观察。',suggestion:'依据这条观察修改。'}));
const publish=(seq,criteria=marks())=>rpc('class_publish',{attemptSeq:seq,version:0,criteria});
const pending=async()=>{
  let before;
  const seqs=[],deferred=[];
  do{
    const {error,value}=await rpc('class_pending',before?{before}:{});
    assert.equal(error,false);seqs.push(...value.reviews.map(r=>r.attemptSeq));deferred.push(value.deferred);before=value.next;
  }while(before);
  return {seqs,deferred};
};
try{
  for(const name of (await readdir(root+'/drizzle')).filter(f=>f.endsWith('.sql')).sort()){
    const src=await readFile(root+'/drizzle/'+name,'utf8');
    for(const sql of src.split(';').map(s=>s.replaceAll('--> statement-breakpoint','').trim()).filter(Boolean))await db.prepare(sql).run();
  }
  const [bank,s12,ind1,ind2]=await (await mf.dispatchFetch(host+'/test-roles')).json();
  await db.prepare("INSERT INTO student_accounts VALUES('本班测试生','offline',1)").run();
  const names=['本班测试生',bank,s12,ind1,ind2];
  const ids=await Promise.all(names.map(n=>add(n,paper)));
  const rejected=[];
  for(const n of ['未知账号','学生体验','zac','招办','教学主管','25-S1/2教务'])rejected.push(await add(n,paper));
  for(const data of [{offline:true},{absent:true},{status:'absent'},{_verificationCleanup:true},{submissionText:''},{submissionText:'Write your answer here…'},{submissionText:'Test submission.'},{unitId:'unknown-prompt'},{marking:{status:'completed',source:'teacher',overall:6}}])rejected.push(await add(names[0],{...paper,...data}));
  for(const r of rejected)assert.equal((await rpc('class_review',{attemptSeq:r})).error,true);
  assert.equal((await rpc('class_pending',{},{'Content-Type':'application/json'})).status,403);
  assert.equal((await rpc('class_pending',{}, {...headers,'oai-authenticated-user-email':'other@example.invalid'})).status,403);
  assert.equal((await rpc('class_pending',{},headers,'https://other.example')).status,403);
  assert.deepEqual((await pending()).seqs.sort((a,b)=>a-b),[...ids].sort((a,b)=>a-b));
  const detail=(await rpc('class_review',{attemptSeq:ids[1]})).value;
  assert.ok(detail.essay);assert.ok(detail.taskPrompt);assert.ok(!('name' in detail));assert.ok(!('recording' in detail));

  const locallyReviewed=await add(s12,paper);states.set(locallyReviewed,'local');
  const invalid=await add(s12,paper);states.set(invalid,'invalid');
  for(const seq of [locallyReviewed,invalid]){
    assert.equal((await rpc('class_review',{attemptSeq:seq})).error,true);
    assert.equal((await publish(seq)).error,true);assert.ok(!(await pending()).seqs.includes(seq));
  }
  unavailable=true;
  assert.ok((await pending()).seqs.includes(ids[1]));assert.ok(!(await pending()).seqs.includes(ids[2]));
  assert.ok((await pending()).deferred.some(n=>n>0));
  assert.equal((await publish(ids[2])).error,true);
  unavailable=false;assert.equal((await publish(ids[2])).error,false);assert.equal(states.get(ids[2]),'source');

  const short=await add(bank,{...paper,durationSec:12,durationMeasured:true});
  assert.ok((await pending()).seqs.includes(short));
  const shortReview=await publish(short);assert.equal(shortReview.error,false);assert.equal(shortReview.value.published.overall,6.5);
  const draft=await add(names[0],paper);
  await db.prepare("INSERT INTO teacher_reviews VALUES(?,1,0,'teacher','{}',NULL,'2026-12-01')").bind(draft).run();
  assert.ok(!(await pending()).seqs.includes(draft));assert.equal((await publish(draft)).error,true);
  assert.equal((await rpc('class_publish',{attemptSeq:ids[1],version:2,criteria:marks()})).error,true);
  const result=await Promise.all([publish(ids[0]),publish(ids[0])]);assert.ok(result.some(r=>!r.error));
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM review_audit WHERE attempt_seq=?").bind(ids[0]).first()).n,1);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM activity WHERE kind='marking' AND json_extract(payload,'$.attemptSeq')=?").bind(ids[0]).first()).n,1);
  assert.equal((await rpc('class_review',{attemptSeq:ids[0]})).value.published.overall,6.5);

  assert.equal((await publish(ids[0])).error,false);
  const different=marks();different[0].score=8;
  assert.equal((await publish(ids[0],different)).error,true);
  const wav=Buffer.alloc(44+32000*14);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  const sha=createHash('sha256').update(wav).digest('hex');
  const speech={type:'speaking',unitId:'textbook:speaking-topic-001',title:'本地口语',durationSec:14,durationMeasured:true,recording:{bytes:wav.length,sha256:sha,mime:'audio/wav'}};
  const missing=await add(ind1,{...speech,recording:null});assert.ok(!(await pending()).seqs.includes(missing));
  const recording=await add(ind2,speech),speakingMarks=marks(['FC','LR','GRA','P']);
  assert.equal((await rpc('class_audio',{attemptSeq:recording,part:0})).error,true);
  await bucket.put('submissions/'+recording+'/'+sha,Buffer.alloc(wav.length,1));
  assert.equal((await rpc('class_audio',{attemptSeq:recording,part:0})).error,true);
  await bucket.put('submissions/'+recording+'/'+sha,wav);
  assert.equal((await publish(recording,speakingMarks)).error,true);
  const first=await rpc('class_audio',{attemptSeq:recording,part:0});assert.equal(first.value.parts,2);assert.equal(first.parts[1].type,'audio');
  assert.equal((await publish(recording,speakingMarks)).error,true);
  await rpc('class_audio',{attemptSeq:recording,part:0});assert.equal((await publish(recording,speakingMarks)).error,true);
  assert.equal((await rpc('class_audio',{attemptSeq:recording,part:1})).error,false);
  assert.equal((await publish(recording,speakingMarks)).error,false);

  for(let i=0;i<68;i++)await add(bank,paper);
  const all=await pending();assert.ok(all.seqs.length>64);assert.equal(new Set(all.seqs).size,all.seqs.length);
  async function asActor(name){
    const token=crypto.randomUUID()+crypto.randomUUID();
    await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(createHash('sha256').update(token).digest('hex'),name,Date.now()+300000).run();
    return {Cookie:'sls_session='+token};
  }
  const admin=await asActor('zac'),teacher=await asActor('教学主管'),s12Teacher=await asActor('25-S1/2教务'),student=await asActor(bank);
  const list=async(path,actor)=>mf.dispatchFetch(host+path,{headers:actor});
  const adminWork=await (await list('/api/reviews?status=pending',admin)).json();
  assert.ok(adminWork.reviews.every(r=>![bank,s12,ind1,ind2,'学生体验','教学主管','25-S1/2教务'].includes(r.name)));
  for(const actor of [teacher,s12Teacher,student])assert.equal((await list('/api/reviews?status=pending',actor)).status,403);
  for(const [supervisor,pupil,other,canHear] of [[teacher,bank,s12,false],[s12Teacher,s12,bank,true]]){
    const low=await add(pupil,{...speech,durationSec:55,marking:{status:'completed',source:'teacher',overall:2}});
    const attemptsPath='/api/attempts?name=';
    const answer=await (await list(attemptsPath+encodeURIComponent(pupil),supervisor)).json();
    const kept=answer.reviewedExcludedAttempts.find(a=>a.seq===low);
    if(pupil===bank){
      const shortFeedback=answer.reviewedExcludedAttempts.find(a=>a.seq===short);
      assert.equal(shortFeedback.exclusionReason,'duration');assert.equal(shortFeedback.marking.overall,6.5);
      assert.ok(answer.excludedIds.includes(shortFeedback.id));assert.ok(!answer.attempts.some(a=>a.seq===short));
      const own=await (await list('/api/attempts?id='+encodeURIComponent(shortFeedback.id),student)).json();
      assert.equal(own.attempt.marking.overall,6.5);
    }
    assert.equal(kept.exclusionReason,'band');assert.equal(kept.marking.overall,2);
    assert.equal(!!kept.recording,canHear);
    assert.ok(answer.excludedIds.includes(kept.id));assert.ok(!answer.attempts.some(a=>a.seq===low));
    assert.equal((await list(attemptsPath+encodeURIComponent(other),supervisor)).status,403);
  }
  assert.ok(!('reviewedExcludedAttempts' in await (await list('/api/attempts',student)).json()));
  const status=await mf.dispatchFetch(host+'/api/reviews?status=pending');assert.ok([401,403].includes(status.status));
  console.log('PASS – authorized cohorts, direct IDs, owner auth, S12 protected marks/outage, duplicate versions, original recording, two-page queue.');
}finally{await mf.dispose();}

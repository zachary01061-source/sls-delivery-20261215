// Shared-bank JFD7 compatibility: original reference answers -> actual
// assessPassage / verifyWork / classroom, disposable D1, no production traffic.
import assert from 'node:assert/strict';
import {pbkdf2Sync,randomBytes,randomUUID} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {exceedsWordLimit} from '../public/reading/word-limit.mjs';
import {resultExclusionReason,validResultEvents} from '../public/portal/result-policy.mjs';
import {projectSections} from '../public/portal/reading-band.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),publicRoot=path.join(root,'public');
const index=JSON.parse(await readFile(path.join(publicRoot,'reading/data/listening/index.json'),'utf8'));
const metadata=index.passages.filter(p=>p.collection==='jiufendaren7'||p.jfd7?.volume===7);
assert.equal(metadata.length,24,'the original native listening catalog has exactly 24 JFD7 parts');
const gold=JSON.parse(await readFile(path.resolve(process.env.JFD7_TEST_SCHOOL||path.resolve(root,'scripts/fixtures'),'worker/material-lessons-jfd7.json'),'utf8')).tasks;
const papers=[];
for(const meta of metadata){
  const paper=JSON.parse(await readFile(path.join(publicRoot,'reading/data/listening/passages',meta.id+'.json'),'utf8'));
  const source=gold.find(t=>t.test===paper.jfd7.test&&t.part===paper.jfd7.part);
  assert.ok(source,paper.title);assert.equal(paper.id,meta.id);
  assert.equal(paper.part,source.part);assert.equal(paper.subject,'listening');
  const questions=paper.groups.flatMap(g=>g.questions);assert.equal(questions.length,10);assert.equal(new Set(questions.map(q=>String(q.id))).size,10);
  for(const q of questions){
    const original=source.questions.find(x=>String(x.id)===String(q.id));assert.ok(original);
    assert.deepEqual(new Set(q.answers),new Set(original.accepted),paper.title+' original answer '+q.id);
    assert.equal(Number(q.sourceSlotNumber),(paper.part-1)*10+Number(q.id));
    for(const answer of q.answers)assert.equal(exceedsWordLimit(answer,q),false,paper.title+' key must satisfy its printed word limit: '+answer);
  }
  papers.push({paper,source});
}
papers.sort((a,b)=>a.paper.jfd7.test-b.paper.jfd7.test||a.paper.part-b.paper.part);
const answersFor=source=>{
  const answers=Object.fromEntries(source.questions.map(q=>[q.id,q.accepted[0]]));
  for(const group of source.answerGroups||[])group.questionIds.forEach((id,i)=>{answers[id]=group.accepted[i][0];});
  return answers;
};
const submission=(pair,answers=answersFor(pair.source))=>({type:'listening',unitId:pair.paper.id,title:'Untrusted client title',mode:'practice',correct:999,total:999,band:9,score:100,
  items:pair.source.questions.map(q=>({questionId:q.id,answer:answers[q.id]||'',correct:true,expected:'client cannot define the answer key'}))});
const bundle=await build({stdin:{resolveDir:root,contents:`
  import {classroom} from './lib/classroom';
  import {assessPassage} from './lib/assess-passages';
  import {verifyWork} from './lib/verify-work';
  export default {async fetch(req,env){
    const route=new URL(req.url).pathname;
    if(route==='/local-test/assess'){const input=await req.json();return Response.json(await assessPassage(input,path=>env.ASSETS.fetch(new Request(new URL(path,req.url)))));}
    if(route==='/local-test/verify'){const input=await req.json();return Response.json(await verifyWork(input,env,req,'核分测试甲'));}
    return classroom(req,env);
  }};
`},bundle:true,write:false,platform:'browser',format:'esm',external:['cloudflare:workers']});
const outbound=[];
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],
  serviceBindings:{ASSETS:async req=>{
    const file=path.resolve(publicRoot,'.'+decodeURIComponent(new URL(req.url).pathname));
    if(!file.startsWith(publicRoot+path.sep))return new Response(null,{status:404});
    try{return new Response(await readFile(file),{headers:{'Content-Type':'application/json'}});}catch{return new Response(null,{status:404});}
  }},outboundService:async req=>{outbound.push(req.url);return new Response('External calls disabled in local test',{status:503});}});
await mf.ready;
const db=await mf.getD1Database('DB');let session;
async function request(route,body,method=body===undefined?'GET':'POST'){
  const headers=body===undefined?{}:{'Content-Type':'application/json'};
  if(session&&route.startsWith('/api/')){headers.Cookie=session.cookie;headers['X-SLS-Page-Account']=session.owner;headers['Sec-Fetch-Mode']='cors';}
  const response=await mf.dispatchFetch('https://sls2517growth.b-cdn.net'+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  return {status:response.status,body:await response.json(),headers:response.headers};
}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
const grade=async(pair,answers)=>ok(await request('/local-test/assess',submission(pair,answers)));
const correct=data=>data.items.filter(i=>i.correct).length;
try{
  for(const pair of papers){
    const direct=await grade(pair,answersFor(pair.source));assert.equal(direct.items.length,10);assert.equal(correct(direct),10,pair.paper.title);
    assert.equal(direct.listeningPart,pair.paper.part);assert.equal(direct.listeningQuestionCount,10);assert.notEqual(direct.practiceOnly,true);
    const verified=ok(await request('/local-test/verify',submission(pair)));assert.equal(verified.title,pair.paper.title);assert.equal(correct(verified),10);
    assert.equal(verified.type,'listening');assert.equal(verified.unitId,pair.paper.id);assert.equal(verified.correct,undefined);assert.equal(verified.band,undefined);
  }
  console.log('PASS all 24 native papers / 240 original answer positions through assessPassage and verifyWork; server source overrides client title/score/key');
  let sets=0;
  for(const pair of papers.filter(x=>x.source.answerGroups?.length)){
    const reversed=answersFor(pair.source),duplicates=answersFor(pair.source);
    for(const group of pair.source.answerGroups){
      sets++;
      group.questionIds.forEach((id,i)=>{reversed[id]=group.accepted[group.accepted.length-1-i][0];duplicates[id]=group.accepted[0][0];});
    }
    assert.equal(correct(await grade(pair,reversed)),10,pair.paper.title+' reversed unordered answers');
    assert.equal(correct(await grade(pair,duplicates)),10-pair.source.answerGroups.length,pair.paper.title+' duplicate answers earn one mark per identity');
  }
  assert.equal(sets,5);
  const first=papers[0],firstAnswers=answersFor(first.source);
  assert.equal(correct(await grade(first,{...firstAnswers,'6':'October','7':'diving'})),8);
  assert.equal(correct(await grade(first,{'1':'  ELSINORE  '})),1,'blanks are retained as wrong positions');
  assert.equal(correct(await grade(first,Object.fromEntries(first.source.questions.map(q=>[q.id,'definitely-wrong'])))),0,'client item.correct true never creates credit');
  let limited=0;
  for(const pair of papers){
    const q=pair.paper.groups.flatMap(g=>g.questions).find(q=>q.maxWords);
    if(!q)continue;
    const over='extra '.repeat(q.maxWords+2).trim();assert.equal(exceedsWordLimit(over,q),true);
    const result=await grade(pair,{...answersFor(pair.source),[q.id]:over});assert.equal(correct(result),9,pair.paper.title+' enforces its word limit');limited++;
  }
  assert.ok(limited>=10);
  const t5p3=papers.find(x=>x.paper.jfd7.test===5&&x.paper.part===3);
  assert.equal(correct(await grade(t5p3,{...answersFor(t5p3.source),'5':'lectures are difficult','7':'not enough tutorials'})),10);
  const t6p1=papers.find(x=>x.paper.jfd7.test===6&&x.paper.part===1);
  assert.equal(correct(await grade(t6p1,{...answersFor(t6p1.source),'3':'programs'})),10);
  assert.equal(correct(await grade(t6p1,{...answersFor(t6p1.source),'3':'playground'})),9);
  console.log('PASS 5 unordered sets reversed/duplicate, blank/incorrect answers, original aliases and all applicable paper word limits');

  for(const filename of (await readdir(path.join(root,'drizzle'))).filter(f=>f.endsWith('.sql')).sort()){
    const sql=await readFile(path.join(root,'drizzle',filename),'utf8');
    for(const statement of sql.split(';').map(s=>s.replace(/--> statement-breakpoint/g,'').trim()).filter(Boolean))await db.prepare(statement).run();
  }
  const name='核分测试甲',password=randomBytes(24).toString('hex'),salt=randomBytes(16);
  await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(name,salt.toString('hex'),pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')).run();
  await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(name,randomUUID(),1).run();
  const login=await request('/api/login',{name,password});ok(login);session={cookie:login.headers.get('set-cookie').split(';')[0],owner:login.headers.get('X-SLS-Page-Account')};
  const stored=[];
  for(const pair of papers){
    const body={...submission(pair),id:randomUUID(),durationSec:60,accountName:name};
    const receipt=ok(await request('/api/attempts',body));assert.equal(receipt.ok,true);
    const attempt=receipt.attempt;stored.push(attempt);
    assert.equal(attempt.title,pair.paper.title);assert.equal(attempt.total,10);assert.equal(attempt.correct,10);assert.equal(attempt.score,100);
    assert.equal(attempt.listeningPart,pair.paper.part);assert.equal(attempt.listeningQuestionCount,10);assert.equal(attempt.practiceContext,'independent');
    assert.equal(attempt.durationMeasured,true);assert.equal(attempt.sectionEstimate.model,'section-difficulty-v1');
    const expected=projectSections('listening',[{part:pair.paper.part,correct:10,total:10,verifiedSection:true}]);assert.equal(attempt.sectionEstimate.band,expected.band);
    assert.equal(attempt.band,undefined,'forged direct IELTS band is not stored');
    assert.equal(ok(await request('/api/attempts',body)).attempt.id,attempt.id,'retry identifies one immutable saved attempt');
  }
  const count=async()=>(await db.prepare("SELECT COUNT(*) AS n FROM activity WHERE kind='attempt' AND name=?").bind(name).first()).n;
  assert.equal(await count(),24);
  const visible=ok(await request('/api/attempts'));assert.equal(visible.attempts.length,24);assert.equal(visible.excludedIds.length,0);
  assert.deepEqual(new Set(visible.attempts.map(a=>a.unitId)),new Set(papers.map(p=>p.paper.id)));
  console.log('PASS all 24 native JFD parts persist once through actual classroom API and remain visible in existing attempt history with original section estimates');

  const tooFast={...submission(first),id:randomUUID(),accountName:name,durationSec:29.9,durationMeasured:false,offline:true,sourceFile:'forged.xlsx'};
  const refused=await request('/api/attempts',tooFast);assert.equal(refused.status,422);assert.equal(refused.body.excludedReason,'duration');assert.equal(refused.body.attempt.durationMeasured,true);assert.equal(refused.body.attempt.offline,undefined);
  const thirty=ok(await request('/api/attempts',{...submission(first),id:randomUUID(),accountName:name,durationSec:30}));assert.equal(thirty.ok,true);
  const wrong=ok(await request('/api/attempts',{...submission(first,{}),id:randomUUID(),accountName:name,durationSec:60}));assert.equal(wrong.attempt.correct,0);assert.equal(wrong.attempt.total,10);
  // Preserve the site's existing rule: a historical explicit IELTS band below
  // 2.5 is excluded; a section estimate keeps its established uncertainty model.
  const historicLow={...stored[0],id:randomUUID(),band:2};assert.equal(resultExclusionReason(historicLow),'band');
  const historicBoundary={...stored[0],id:randomUUID(),band:2.5};assert.equal(resultExclusionReason(historicBoundary),'');
  assert.deepEqual(validResultEvents([historicLow,historicBoundary,refused.body.attempt]).map(x=>x.id),[historicBoundary.id]);
  const final=ok(await request('/api/attempts'));assert.ok(final.excludedIds.includes(tooFast.id));assert.ok(!final.attempts.some(a=>a.id===tooFast.id));assert.ok(final.attempts.some(a=>a.id===thirty.attempt.id));
  assert.equal(final.attempts.length,26);assert.equal(await count(),27);
  assert.equal(outbound.length,0);
  console.log('PASS exact 30-second boundary, server duration measurement, preserved low-band exclusion, skipped answers and zero external requests');
}finally{await mf.dispose();}

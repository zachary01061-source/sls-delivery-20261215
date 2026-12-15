// Actual shared-bank media handler and classroom authentication. All bindings
// are ephemeral; redirect destinations are inspected without following them.
import assert from 'node:assert/strict';
import {createHash,pbkdf2Sync,randomBytes,randomUUID} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

const root=fileURLToPath(new URL('../',import.meta.url));
const listening=JSON.parse(await readFile(path.join(root,'private/listening-media-manifest.json'),'utf8'));
const general=JSON.parse(await readFile(path.join(root,'private/media-manifest.json'),'utf8'));
const added=Object.entries(listening).filter(([key])=>key.startsWith('listening/jiufendaren7/'));
assert.equal(added.length,24);
for(const [key,info] of added){
  assert.match(key,/^listening\/jiufendaren7\/jfd7-test-[1-6]-part-[1-4]\.mp3$/);
  assert.equal(info.source,'https://sls-reading-zac.b-cdn.net/api/guest/jfd-media/'+info.sha256);
  assert.equal(info.access,'classroom');assert.equal(info.mime,'audio/mpeg');assert.ok(info.bytes>0);
}
const existing=Object.entries(listening).find(([key])=>!key.startsWith('listening/jiufendaren7/'));
// Only the test worker uses this synthetic entry. The export has no student files.
general['exams/week13-responses/archive-fixture.jpg']={access:'student-attempt',mime:'image/jpeg',bytes:1,sha256:'0'.repeat(64)};
const protectedEntry=Object.entries(general).find(([,info])=>info.access==='student-attempt');
assert.ok(existing);assert.ok(protectedEntry);
const bundle=await build({stdin:{resolveDir:root,contents:`import {media} from './lib/media';import {classroom} from './lib/classroom';export default {fetch(req,env){return new URL(req.url).pathname.startsWith('/api/media/')?media(req,env):classroom(req,env);}};`},plugins:[{name:'synthetic-media',setup(b){b.onLoad({filter:/\/private\/media-manifest\.json$/},()=>({contents:JSON.stringify(general),loader:'json'}))}}],bundle:true,write:false,platform:'browser',format:'esm',external:['cloudflare:workers']});
const outbound=[];
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],outboundService:async req=>{outbound.push(req.url);return new Response('External requests disabled',{status:503});}});
await mf.ready;const db=await mf.getD1Database('DB'),bucket=await mf.getR2Bucket('BUCKET');
const request=(pathname,{method='GET',cookie,body,headers={}}={})=>mf.dispatchFetch('https://sls2517growth.b-cdn.net'+pathname,{method,redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...headers},body});
try{
  for(const file of (await readdir(path.join(root,'drizzle'))).filter(f=>f.endsWith('.sql')).sort()){
    const sql=await readFile(path.join(root,'drizzle',file),'utf8');
    for(const statement of sql.split(';').map(s=>s.replace(/--> statement-breakpoint/g,'').trim()).filter(Boolean))await db.prepare(statement).run();
  }
  const name='媒体验证学生',password=randomBytes(24).toString('hex'),salt=randomBytes(16);
  await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(name,salt.toString('hex'),pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')).run();
  await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(name,randomUUID(),1).run();
  const login=await request('/api/login',{method:'POST',body:JSON.stringify({name,password}),headers:{'Content-Type':'application/json'}});
  assert.equal(login.status,200);const student=login.headers.get('set-cookie').split(';')[0];
  const principals=[{name:'student',cookie:student}];
  for(const principal of ['class-bank-teacher:g2516-manager','class-bank-teacher:g25s12-manager']){
    const token=randomUUID()+randomUUID(),digest=createHash('sha256').update(token).digest('hex');
    // A local fixture for the existing preview principal, not a new auth route.
    await db.prepare('INSERT INTO sessions(token,name,expires) VALUES(?,?,?)').bind(digest,principal,Date.now()+60000).run();
    const cookie='sls_session='+token,me=await request('/api/me',{cookie});assert.equal(me.status,200);assert.equal((await me.json()).bankPreviewTeacher,true);
    principals.push({name:principal,cookie});
  }
  for(const method of ['GET','HEAD']){
    const anonymous=await request('/api/media/'+added[0][0],{method});assert.equal(anonymous.status,401);assert.equal(anonymous.headers.get('Location'),null);
    const stale=await request('/api/media/'+added[0][0],{method,cookie:student,headers:{'X-SLS-Page-Account':'wrong-owner'}});assert.equal(stale.status,409);assert.equal(stale.headers.get('Location'),null);
  }
  for(const principal of principals){
    for(const [key,info] of [...added,existing])for(const method of ['GET','HEAD']){
      const response=await request('/api/media/'+key,{method,cookie:principal.cookie});
      assert.equal(response.status,307,principal.name+' '+method+' '+key);
      assert.equal(response.headers.get('Location'),info.source);assert.match(response.headers.get('Cache-Control')||'',/no-store/);assert.equal((await response.arrayBuffer()).byteLength,0);
    }
    for(const invalid of ['listening/jiufendaren7/missing.mp3','listening/jiufendaren7/jfd7-test-1-part-1.mp3.extra','listening%2fjiufendaren7%2fjfd7-test-1-part-1.mp3','listening/jiufendaren7/%2e%2e/private/example.mp3']){
      const response=await request('/api/media/'+invalid,{cookie:principal.cookie});assert.equal(response.status,404);assert.equal(response.headers.get('Location'),null);
    }
    const protectedResponse=await request('/api/media/'+protectedEntry[0],{cookie:principal.cookie});assert.equal(protectedResponse.status,404,'student-attempt assets retain their owner/preview restrictions');
    const forbiddenWrite=await request('/api/media/'+added[0][0],{method:'PUT',cookie:principal.cookie,body:'invalid'});assert.equal(forbiddenWrite.status,403);
  }
  console.log('PASS actual media/classroom auth: anonymous and stale accounts denied, student and both existing teacher previews GET/HEAD all 24 exact fallback URLs, old listening fallback unchanged, invalid/protected paths denied');
  const [key,info]=added[0],audioPath=process.env.JFD7_TEST_AUDIO||path.resolve(root,'../03-配套资源/listening/jiufendaren7/jfd7-test-1-part-1.mp3'),bytes=await readFile(audioPath);
  assert.equal(bytes.length,info.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256);
  await bucket.put('classroom/v1/'+info.sha256,bytes,{sha256:info.sha256,customMetadata:{sha256:info.sha256},httpMetadata:{contentType:info.mime}});
  const head=await request('/api/media/'+key,{method:'HEAD',cookie:student});assert.equal(head.status,200);assert.equal(head.headers.get('Content-Length'),String(bytes.length));assert.equal((await head.arrayBuffer()).byteLength,0);
  const range=await request('/api/media/'+key,{cookie:student,headers:{Range:'bytes=0-31'}});assert.equal(range.status,206);assert.equal(range.headers.get('Content-Range'),'bytes 0-31/'+bytes.length);assert.deepEqual(Buffer.from(await range.arrayBuffer()),bytes.subarray(0,32));
  assert.equal(outbound.length,0);
  console.log('PASS actual verified MP3 in local target R2 uses authenticated HEAD/Range without redirect; zero remote calls or production writes');
}finally{await mf.dispose();}

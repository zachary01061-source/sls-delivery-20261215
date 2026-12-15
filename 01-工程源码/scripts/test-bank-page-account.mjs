// Run with Node from this project's installed dependencies. Set PLAYWRIGHT_MODULE
// to a Playwright ESM entry to also exercise actual same-profile Chrome tabs.
import assert from 'node:assert/strict';
import {pbkdf2Sync,randomBytes,randomUUID} from 'node:crypto';
import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

const root=fileURLToPath(new URL('../',import.meta.url)),assets=path.resolve(root,'public');
const bundled=await build({stdin:{resolveDir:root,contents:`
  import {classroom} from './lib/classroom';
  import {POST as recording} from './app/api/recordings/[id]/route.ts';
  export default {fetch(r,e){
    const path=new URL(r.url).pathname;
    if(path.startsWith('/api/recordings/'))return recording(r);
    return path.startsWith('/api/')?classroom(r,e):e.ASSETS.fetch(r);
  }}`},bundle:true,write:false,platform:'browser',format:'esm',external:['cloudflare:workers']});
const mime={'.html':'text/html;charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const mf=new Miniflare({modules:true,script:bundled.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],serviceBindings:{ASSETS:async req=>{
  let file=path.resolve(assets,'.'+decodeURIComponent(new URL(req.url).pathname));
  if(!file.startsWith(assets+path.sep))return new Response(null,{status:404});
  try{
    if((await stat(file)).isDirectory())file=path.join(file,'index.html');
    return new Response(await readFile(file),{headers:{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}});
  }catch{return new Response(null,{status:404});}
}}});
const base=(await mf.ready).origin,db=await mf.getD1Database('DB');
const users=['测试甲','测试乙'].map(name=>({name,password:randomBytes(24).toString('hex')}));
const api=(url,options={})=>fetch(base+'/api/'+url,options);
const post=(body,headers={})=>({method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
async function login(user){
  const r=await api('login',post(user));assert.equal(r.status,200);
  return {cookie:r.headers.get('set-cookie').split(';')[0],owner:r.headers.get('X-SLS-Page-Account')};
}
try{
  for(const f of (await readdir(path.join(root,'drizzle'))).filter(f=>f.endsWith('.sql')).sort()){
    const sql=await readFile(path.join(root,'drizzle',f),'utf8');
    for(const stmt of sql.split(';').map(s=>s.replace(/--> statement-breakpoint/g,'').trim()).filter(Boolean))await db.prepare(stmt).run();
  }
  for(const [i,u] of users.entries()){
    const salt=randomBytes(16);
    await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(u.name,salt.toString('hex'),pbkdf2Sync(u.password,salt,100000,32,'sha256').toString('hex')).run();
    await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(u.name,randomUUID(),i+1).run();
  }
  const [a,b]=await Promise.all(users.map(login));assert.match(a.owner,/^[a-f0-9]{64}$/);assert.notEqual(a.owner,b.owner);
  assert.equal((await login(users[0])).owner,a.owner,'same student keeps own open exercises on a renewed session');
  const contested={cookie:b.cookie,'X-SLS-Page-Account':a.owner,'Sec-Fetch-Mode':'cors'};
  for(const [endpoint,opts] of [['attempts',post({},contested)],['review',post({},contested)],['recordings/oral',post('sample',contested)],['events',{headers:contested}],['class',{headers:contested}],['logout',post({},contested)]]){
    const r=await api(endpoint,opts);assert.equal(r.status,409,endpoint);assert.equal(r.headers.get('X-SLS-Account-Changed'),'1');
  }
  const unbound=await api('attempts',post({},{cookie:b.cookie,'Sec-Fetch-Mode':'cors'}));assert.equal(unbound.status,428);
  assert.equal((await api('me',{headers:{cookie:b.cookie}})).status,200);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM activity').first()).n,0);
  const unitId='zj-L01-01-ce',unit=await (await api('zhenjing?unit='+unitId,{headers:{cookie:b.cookie}})).json();
  const attempt={id:randomUUID(),unitId,type:'vocabulary',title:unit.title,durationSec:68,items:unit.questions.map(q=>({questionId:q.id,answer:'example'}))};
  const good=await api('attempts',post(attempt,{cookie:b.cookie,'X-SLS-Page-Account':b.owner,'Sec-Fetch-Mode':'cors'}));
  assert(good.ok,await good.text());
  const rows=(await db.prepare("SELECT name FROM activity WHERE kind='attempt'").all()).results;assert.deepEqual(rows,[{name:users[1].name}]);
  console.log('PASS server: bound reads and submissions, stale review/recording/logout, refresh, old-page refusal, exactly one real owner.');
  if(process.env.PLAYWRIGHT_MODULE){
    const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const ctx=await browser.newContext();
      assert.equal((await ctx.request.post(base+'/api/login',{data:users[0]})).status(),200);
      const paths=['/reading/#library','/vocab/zhenjing.html#'+unitId,'/writing/week.html','/speaking/week.html'];
      const tabs=await Promise.all(paths.map(async path=>{
        const p=await ctx.newPage();
        await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/me'&&r.status()===200),p.goto(base+path,{waitUntil:'domcontentloaded'})]);
        return p;
      }));
      const book=tabs[1],privateDraft='a-private-answer-for-A';
      await book.locator('form .q input').first().fill(privateDraft);
      await book.reload({waitUntil:'domcontentloaded'});
      assert.equal(await book.locator('form .q input').first().inputValue(),privateDraft);
      const times=await Promise.all(tabs.map(p=>p.evaluate(()=>performance.timeOrigin)));
      const switchPage=await ctx.newPage();
      await switchPage.goto(base+'/vocab/zhenjing.html');
      await switchPage.getByRole('heading',{name:'单词练习'}).waitFor();
      await switchPage.evaluate(async creds=>{
        const {bankFetch}=await import('/portal/bank-session.mjs');
        const r=await bankFetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(creds)});
        if(!r.ok)throw Error('login '+r.status);
      },users[1]);
      await Promise.all(tabs.map((p,i)=>p.waitForFunction(time=>performance.timeOrigin!==time,times[i],{timeout:15000})));
      await book.goto(base+paths[1]);
      assert.equal(await book.locator('form .q input').first().inputValue(),'');
      console.log('PASS Chrome: reading, writing, speaking and vocabulary open simultaneously; ordinary refresh preserves own draft, sign-in switches all tabs, new student sees an empty sheet.');
    }finally{await browser.close();}
  }
}finally{await mf.dispose();}

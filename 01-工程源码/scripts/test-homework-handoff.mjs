// Browser -> authentic class endpoint -> disposable D1 and R2.
// No live class, account credentials, stored answers or microphone input.
import assert from 'node:assert/strict';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {readFile,readdir,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {writingSections,writingAssignment} from '../public/reading/writing-sections.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),dir=path.join(root,process.env.BUILT?'dist/client':'public');
const s12=JSON.parse(await readFile(path.join(root,'private/class25s12-students.json')))[0];
const bank16='示例学员01';
const target='section/intro/textbook:writing-topic-037-fulltask';
assert.equal(writingSections('w1').length,0);
assert.equal(writingSections('textbook:writing-topic-037').length,0);
assert.equal(writingAssignment(target).section,'intro');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const bundle=await build({stdin:{resolveDir:root,contents:`
import {classroom} from './lib/classroom';
import {POST} from './app/api/recordings/[id]/route';
export default {fetch(req,env){return req.url.includes('/api/recordings/')?POST(req):classroom(req,env)}};
`},bundle:true,write:false,format:'esm',platform:'browser',external:['cloudflare:workers']});
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],outboundService:()=>new Response(null,{status:503})});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
try{
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir(path.join(root,'drizzle'))).filter(n=>n.endsWith('.sql')).sort())
  for(const sql of (await readFile(path.join(root,'drizzle',name),'utf8')).split(/;\s*(?:--> statement-breakpoint)?/).filter(s=>s.trim()))await db.prepare(sql).run();
 const accounts=new Map();
 for(const [ix,person] of ['zac','test',bank16,s12,'教学主管','25-S1/2教务'].entries()){
  if(ix>0&&ix<4)await db.prepare('INSERT INTO student_accounts VALUES(?,?,?)').bind(person,'local-'+ix,ix).run();
  const password=randomBytes(14).toString('hex'),salt=randomBytes(16),hash=pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex');
  await db.prepare('INSERT INTO login_passwords VALUES(?,?,?,1)').bind(person,salt.toString('hex'),hash).run();
  const r=await mf.dispatchFetch('https://local.test/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:person,password})});
  assert.equal(r.status,200,'local login '+ix);
  accounts.set(person,{cookie:r.headers.get('set-cookie').split(';')[0],'X-SLS-Page-Account':r.headers.get('X-SLS-Page-Account')});
 }
 const call=async(person,route,body)=>{
  const r=await mf.dispatchFetch('https://local.test/api/'+route,{headers:{...accounts.get(person),'content-type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
  assert.equal(r.status,200,route);return r.json();
 };
 const day=(await call('test','me')).today;
 const week='2026-12-12:weekend',oral='textbook:speaking-topic-087';
 const d=await call('zac','class-homework',{day,channel:'daily',revision:0,unitIds:[target,oral],targets:{[target]:['test'],[oral]:['test']}});
 for(const [person,label,teacher] of [[bank16,'25-16','教学主管'],[s12,'25-S1/2','25-S1/2教务'],['test','25-17',null]]){
  const page=await browser.newPage({viewport:{width:person===bank16?385:1150,height:880}});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.origin!=='https://local.test')return route.abort();
   if(u.pathname.startsWith('/api/')){
    const headers={...r.headers(),cookie:accounts.get(person).cookie};
    if(u.pathname.startsWith('/api/recordings/'))console.log('upload',r.postDataBuffer()?.length,(await r.allHeaders())['content-length']);
    const response=await mf.dispatchFetch(u.href,{headers,method:r.method(),body:r.postDataBuffer()||undefined});
    if(!response.ok)console.log('api',u.pathname,response.status,(await response.clone().text()).slice(0,140));
    const output=Buffer.from(await response.arrayBuffer());
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),...(response.status===204?{}:{body:output})});return;
   }
   let file=path.resolve(dir,'.'+u.pathname);
   if(!file.startsWith(dir+path.sep))return route.abort();
   try{
    if((await stat(file)).isDirectory())file=path.join(file,'index.html');
    const contentType={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'}[path.extname(file)];
    await route.fulfill({body:await readFile(file),contentType});
   }catch{await route.fulfill({status:404});}
  });
  try{
   for(const [subject,unitId] of [['writing',target],['speaking',oral]]){
    const jump=teacher?'/reading/?homework='+encodeURIComponent(week)+'#'+subject+'/'+encodeURIComponent(unitId):d.assignments.find(t=>t.unitId===unitId).url;
    await page.goto('https://local.test'+jump);
    const form=page.locator('#g-work');await form.waitFor();
    assert.equal(await form.getAttribute('data-unit'),unitId);
    assert.ok(await form.getAttribute('data-assignment'));
    if(teacher)assert.doesNotMatch(await page.locator('body').innerText(),/25-17/);
    if(subject==='writing'){
     const text=await page.locator('body').innerText();
     assert.match(text,/只写开头段/);assert.doesNotMatch(text,/undefined|写一个段落|250 词/);
     await form.locator('textarea[name=response]').fill('Oil exploration in remote parts of the world can create jobs, but the risks to local habitats outweigh those benefits.');
    }else{
     await page.click('[data-g-action="record-start"]');await page.locator('[data-g-action="record-stop"]:enabled').waitFor();
     await page.waitForTimeout(780);await page.click('[data-g-action="record-stop"]');await page.waitForSelector('#g-record-playback audio');
    }
    await form.locator('button[type=submit]').click();
    await page.waitForSelector('#g-homework-status strong');
    assert.match(await page.locator('#g-homework-status').innerText(),/已交/);
    if(teacher){
      const source=await call(teacher,'attempts?receipts=1&name='+encodeURIComponent(person));
      const evidence=source.excludedHomeworkReceipts.find(x=>x.unitId===unitId);
      assert.equal(evidence?.homework,week);
      if(subject==='speaking')assert.ok(evidence.audioReceived||evidence.recording?.bytes);
    }else{
      const sheet=await call(person,'class-homework?day='+day+'&channel=daily');
      assert.ok(sheet.assignments.find(t=>t.unitId===unitId).done);
    }
    console.log('PASS',label,subject,'receipt and class evidence');
   }
   if(teacher){
     await page.goto('https://local.test/reading/?homework='+week+'#writing/'+encodeURIComponent('section/overview/figure-12'));
     await page.waitForSelector('#g-work');
     assert.equal(await page.locator('#g-work').getAttribute('data-unit'),'section/overview/figure-12');
     await page.waitForFunction(()=>document.querySelector('img[src*="figure-12"]')?.naturalWidth>0);
     assert.match(await page.locator('body').innerText(),/只写概述段/);
   }
   await page.goto('https://local.test/reading/#writing/topic/writing-topic-037');
   await page.waitForSelector('.wb-prompt');
   assert.doesNotMatch(await page.locator('body').innerText(),/写一个段落|练一条逻辑链/);
   assert.deepEqual(errors,[]);
  }catch(e){console.error(label,errors,(await page.locator('body').innerText()).slice(-620));throw e}
  finally{await page.close({runBeforeUnload:false})}
 }
}finally{await browser.close();await mf.dispose();}

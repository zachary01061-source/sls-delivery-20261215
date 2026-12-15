import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {classNameFor,returnToClass} from '../public/portal/bank-brand.mjs';
import {validBankDestination,withHomework} from '../public/portal/bank-destination.mjs';
const source=fileURLToPath(new URL('..',import.meta.url));
const users=[{name:'local',role:'student'},...['25-16','25-S1/2'].flatMap((growthClass,i)=>[
  {name:'student'+i,role:'student',growthClass,bankOnly:true},
  {name:'教务主管',role:'teacher',growthClass,bankPreviewTeacher:true}
])];
const expected=['25-17','25-16','25-16','25-S1/2','25-S1/2'];
for(const [i,user] of users.entries()){
  assert.equal(classNameFor(user),expected[i]);
  const url=returnToClass(user,'?homework=2026-12-13%3Aweekend&owner=nope');
  assert.equal(url,i?'https://sls'+(i<=2?'2516':'25s12')+'growth.b-cdn.net/portal/?homework=2026-12-13%3Aweekend':'');
}
assert.equal(classNameFor({bankOnly:true,name:'unlinked'}),'SLS');
for(const bad of ['?homework=2026-02-31','?homework=2026-12-09&homework=2026-12-08','?homework=2026-12-09&next=bad','?homework=2026-12-10:evil']){
  assert.equal(validBankDestination('/reading/'+bad+'#library'),false);
}
assert.equal(validBankDestination('//invalid.example/?homework=2026-12-13#library'),false);
const tasks=['/reading/#library','/reading/#listening','/vocab/zhenjing.html#zj-L01-01-ec','/reading/#unit/nineband-6-test-2-listening-4','/reading/#writing/'+encodeURIComponent('section/intro/textbook:writing-topic-009-fulltask'),'/reading/#speaking/'+encodeURIComponent('textbook:speaking-topic-001')];
for(const key of ['2026-12-11','2026-12-12:weekend'])for(const task of tasks){
  const dest=withHomework(task,key);
  assert.ok(validBankDestination(dest),dest);
  assert.ok(dest.includes('?homework='+encodeURIComponent(key)),dest);
}
console.log('PASS class isolation, dated homework, weekly and daily targets, writing sections.');
if(process.env.PLAYWRIGHT_MODULE){
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const root=path.resolve(source,'public');
  try{
    await Promise.all(users.map(async(user,i)=>{
      const page=await browser.newPage({viewport:{width:i===1?375:1270,height:845}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.origin!=='https://local.test')return route.abort();
        if(url.pathname.startsWith('/api/')){
          const json=url.pathname==='/api/me'?user:{attempts:[],tasks:[],books:[]};
          return route.fulfill({json,headers:{'X-SLS-Page-Account':'a'.repeat(64)}});
        }
        let file=path.resolve(root,'.'+url.pathname);
        if(!file.startsWith(root+path.sep))return route.abort();
        try{
          if((await stat(file)).isDirectory())file=path.join(file,'index.html');
          const contentType={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'}[path.extname(file)];
          await route.fulfill({body:await readFile(file),contentType});
        }catch{await route.fulfill({status:404});}
      });
      const label=expected[i];
      const verify=async()=>{
        await page.waitForSelector('html[data-bank-class]',{state:'attached',timeout:12000});
        assert.equal(await page.locator('html').getAttribute('data-bank-class'),label);
        assert.ok((await page.title()).includes(label),await page.title());
        if(i)assert.doesNotMatch(await page.locator('body').innerText(),/25-17/);
      };
      try{
        await page.goto('https://local.test/portal/?practice=bank#library');
        await page.waitForURL(/\/reading\//,{timeout:12000});
        await page.waitForSelector('.brand-name',{state:'attached',timeout:12000});
        await verify();
        await page.goto('https://local.test/reading/?homework=2026-12-12%3Aweekend#listening');
        await page.reload();
        await page.waitForSelector('.brand-name',{state:'attached',timeout:12000});
        await verify();
        if(i)assert.equal(await page.locator('.return-to-class').first().getAttribute('href'),returnToClass(user,'?homework=2026-12-12%3Aweekend'));
        for(const hash of ['speaking','writing','library']){
          await page.evaluate(s=>location.hash=s,hash);
          await page.waitForSelector('a.nav-item[href="#'+hash+'"][aria-current="page"]',{state:'attached',timeout:8000});
          await verify();
        }
        await page.goto('https://local.test/vocab/zhenjing.html');
        await verify();
        if(i)assert.equal(await page.locator('[data-class-home]').first().getAttribute('href'),returnToClass(user,''));
        assert.deepEqual(errors,[]);
        console.log('PASS Chrome',label,user.role,'SSO landing, refresh, all skills and return link.');
      }catch(error){console.error(label,user.role,errors,page.url(),(await page.locator('body').innerText()).slice(0,180));throw error;}
      finally{await page.close();}
    }));
  }finally{await browser.close();}
}

// Local-only demo. No account files, environment secrets or remote bindings are used.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, sep, extname } from 'node:path';
import assert from 'node:assert/strict';

const args=process.argv.slice(2);
if(args.some(x=>!['--check','--use-local-r2'].includes(x)))throw Error('可选参数 --check 或 --use-local-r2');
const keep=args.includes('--use-local-r2');
const base=fileURLToPath(new URL('../',import.meta.url));
const project=join(base,'01-工程源码'), pub=await realpath(join(project,'public'));
const resources=await realpath(join(base,'03-配套资源'));
const require=createRequire(join(project,'package.json'));
let build,Miniflare;
try{
  ({build}=require('esbuild'));
  ({Miniflare}=require('miniflare'));
}catch{
  console.error('请先在 01-工程源码 内执行 npm ci，使用 Node.js 22.13 或更高版本。');
  process.exit(1);
}
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const load=async(rel)=>JSON.parse(await readFile(join(project,rel),'utf8'));
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',
 mjs:'text/javascript; charset=utf-8',json:'application/json; charset=utf-8',svg:'image/svg+xml',png:'image/png',
 gif:'image/gif',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',ico:'image/x-icon',woff2:'font/woff2',
 pdf:'application/pdf',csv:'text/csv; charset=utf-8',txt:'text/plain; charset=utf-8',mp3:'audio/mpeg',
 wav:'audio/wav',m4a:'audio/mp4',zip:'application/zip',webm:'audio/webm',ogg:'audio/ogg'};
const manifests={};
for (const file of ['media-manifest','listening-media-manifest','zhenjing-media'])
 Object.assign(manifests,await load('private/'+file+'.json'));
const folders=['dot-report','offline','pathways','reviews','targets','marking/[id]','media/[...key]','recordings/[id]','[...action]'];
const imports=folders.map((f,i)=>'import * as r'+i+' from "./app/api/'+f+'/route.ts";').join('\n');
const routing=folders.slice(0,-1).map((f,i)=>JSON.stringify(f.split('/')[0])+':r'+i).join(',');
const worker=await build({stdin:{resolveDir:project,contents:imports+'\n'+
  'const routes={'+routing+'}; export default {async fetch(req){'+
  'const u=new URL(req.url),name=u.pathname.split("/")[2];'+
  'if(u.hostname!=="127.0.0.1"||!u.pathname.startsWith("/api/"))return new Response(null,{status:403});'+
  'const route=Object.hasOwn(routes,name)?routes[name]:r8;'+
  'if((route===r6&&!["GET","HEAD"].includes(req.method))||route===r7||route===r5||name.startsWith("bank-"))return new Response(null,{status:403});'+
  'if(!Object.hasOwn(route,req.method))return new Response(null,{status:405});'+
  'return route[req.method](req);}};'},
  bundle:true,write:false,platform:'browser',format:'esm',external:['cloudflare:workers','node:*']});
async function inside(folder,name){
 if(!name||name.includes('\\')||name.includes('\0')||name.split('/').some(n=>!n||n.startsWith('.')||n.includes(':')))return;
 const full=await realpath(join(folder,name)).catch(()=>null);
 if(full?.startsWith(folder+sep)&&(await stat(full)).isFile())return full;
}
async function staticBinding(req){
 const p=new URL(req.url).pathname;
 const file=await inside(pub,decodeURIComponent(p.slice(1)));
 return file?new Response(await readFile(file),{headers:{'Content-Type':types[extname(file).slice(1)]||'application/octet-stream'}}):new Response(null,{status:404});
}
const r2dir=join(project,'.wrangler','state','v3','r2');
if(keep&&!await stat(r2dir).catch(()=>null))throw Error('未找到本地 R2，请先运行 media-local.mjs --write-local 或去掉 --use-local-r2。');
const mf=new Miniflare({cf:false,host:'127.0.0.1',port:0,modules:true,script:worker.outputFiles[0].text,
 compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],d1Persist:false,
 r2Buckets:{BUCKET:'site-creator-r2'},r2Persist:keep?r2dir:false,
 outboundService:()=>new Response(null,{status:503}),serviceBindings:{ASSETS:staticBinding}});
let origin, bucket,server;
const credentials=[];
async function setup(){
 const db=await mf.getD1Database('DB'),dir=join(project,'drizzle');
 const migrations=(await readdir(dir)).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();
 for(const file of migrations){
  const sql=await readFile(join(dir,file),'utf8');
  for(const s of sql.split(';').map(s=>s.replace(/--> statement-breakpoint/g,'').trim()).filter(Boolean))
   await db.prepare(s).run();
 }
 for(const [ix,name] of ['zac','演示学员甲','演示学员乙'].entries()){
  const password=randomBytes(12).toString('base64url'), salt=randomBytes(16);
  if(ix)await db.prepare('INSERT INTO student_accounts(name,key_hash,position) VALUES(?,?,?)').bind(name,sha(randomBytes(32)),ix).run();
  const hash=pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex');
  await db.prepare('INSERT INTO login_passwords(name,salt,verifier,changed) VALUES(?,?,?,1)').bind(name,salt.toString('hex'),hash).run();
  credentials.push({name,password});
 }
 bucket=await mf.getR2Bucket('BUCKET');
 console.log('已在临时 D1 完成 '+migrations.length+' 个迁移。');
}
const loading=new Map();
async function prepareMedia(key){
 const clip=key.match(/^vocab\/clips\/w(\d{2})-\d{2}\.(m4a|wav)$/);
 if(clip)key='vocab/audio/'+clip[1]+'.m4a';
 if(!Object.hasOwn(manifests,key))return;
 const info=manifests[key],object='classroom/v1/'+info.sha256;
 if(loading.has(object))return loading.get(object);
 const job=(async()=>{
  const present=await bucket.head(object);
  if(present?.size===info.bytes&&present.customMetadata?.sha256===info.sha256)return;
  if(keep)throw Error('本地 R2 缺少资源，请重新执行导入或使用默认临时模式。');
  const file=await inside(resources,key);
  if(!file)throw Error('缺少本地资源 '+key);
  const bytes=await readFile(file);
  if(bytes.length!==info.bytes||sha(bytes)!==info.sha256)throw Error('资源校验失败 '+key);
  await bucket.put(object,bytes,{httpMetadata:{contentType:info.mime},customMetadata:{sha256:info.sha256}});
 })();
 loading.set(object,job);
 try{await job}finally{loading.delete(object)}
}
const csp="default-src 'self'; connect-src 'self' blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; frame-src 'self' blob:; object-src 'self' blob:; base-uri 'self'; frame-ancestors 'self'; form-action 'self'";
const guard='<script>for(const eventName of ["click","auxclick"])document.addEventListener(eventName,e=>{const a=e.target.closest?.("a[href]");if(a&&new URL(a.href,location).origin!==location.origin&&!a.href.startsWith("blob:")&&!a.href.startsWith("data:")){e.preventDefault();e.stopImmediatePropagation();alert("本地预览已停用外部链接。")}},true);</script>';
function adapt(str){return str.replaceAll('https://sls-reading-zac.b-cdn.net',origin).replaceAll('https://sls2517growth.b-cdn.net',origin)}
async function serveFile(req,res,file){
 if(!file){res.writeHead(404);res.end();return}
 const ext=extname(file).slice(1).toLowerCase();
 res.setHeader('Content-Type',types[ext]||'application/octet-stream');
 if(['html','js','mjs','css','json'].includes(ext)){
  let source=adapt(await readFile(file,'utf8'));
  if(ext==='html')source=source.replace(/<head>/i,'<head>'+guard);
  res.end(req.method==='HEAD'?undefined:source);return;
 }
 const {size}=await stat(file);let start=0,end=size-1;
 res.setHeader('Accept-Ranges','bytes');
 if(req.headers.range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  start=m?(m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))):size;
  end=m?.[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
  if(start>end||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){
   res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;
  }
  res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
 }
 res.setHeader('Content-Length',end-start+1);
 if(req.method==='HEAD'||size===0){res.end();return}
 await pipeline(createReadStream(file,{start,end}),res);
}
function legacyPath(p){
 if(/^\/media\/listening\/[a-z0-9_-]+\.mp3$/i.test(p))return 'listening/original/'+p.split('/').pop();
 if(/^\/api\/guest\/cambridge\/media\/(audio|images)\/[a-z0-9_.-]+$/i.test(p))return 'cambridge/'+p.split('/').slice(-2).join('/');
 if(/^\/api\/guest\/corpus\/resources\/[a-z0-9_-]+$/i.test(p))return 'corpus/'+p.split('/').pop()+'.mp3';
}
async function handle(req,res){
 const reply=(code,message='')=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8'});res.end(message)};
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',csp);res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-DNS-Prefetch-Control','off');
 if('http://'+req.headers.host!==origin||req.headers.origin&&req.headers.origin!==origin)return reply(403);
 const url=new URL(req.url,origin);if(url.origin!==origin)return reply(403);
 const p=decodeURIComponent(url.pathname);
 const readOnly=['GET','HEAD'].includes(req.method);
 const headers=new Headers();
 for(const k of ['cookie','content-type','origin','x-sls-page-account','range','if-range','sec-fetch-site','sec-fetch-mode'])
  if(req.headers[k])headers.set(k,req.headers[k]);
 const legacy=legacyPath(p);
 if(legacy||p.startsWith('/api/media/')){
  if(!readOnly)return reply(405);
  const auth=await mf.dispatchFetch(origin+'/api/me',{headers,redirect:'manual'});
  await auth.arrayBuffer();if(!auth.ok)return reply(auth.status);
  if(legacy)return serveFile(req,res,await inside(resources,legacy));
  await prepareMedia(p.slice('/api/media/'.length));
 }
 if(!p.startsWith('/api/')){
  if(!readOnly)return reply(405);
  if(['/','/portal','/reading','/vocab'].includes(p)){res.writeHead(302,{Location:p==='/'?'/portal/':p+'/'+url.search});res.end();return}
  return serveFile(req,res,await inside(pub,p.slice(1)+(p.endsWith('/')?'index.html':'')));
 }
 const chunks=[];let total=0;
 if(!readOnly)for await(const chunk of req){total+=chunk.length;if(total>2_000_000)return reply(413);chunks.push(chunk)}
 const result=await mf.dispatchFetch(url.href,{method:req.method,headers,body:readOnly?undefined:Buffer.concat(chunks),redirect:'manual'});
 if(result.status>=300&&result.status<400&&result.headers.has('location'))return reply(503,'本地演示已停用远程跳转。');
 res.statusCode=result.status;
 for(const k of ['content-type','content-range','accept-ranges','set-cookie','x-sls-page-account','x-sls-account-changed'])
  if(result.headers.has(k))res.setHeader(k,result.headers.get(k));
 if(req.method==='HEAD'){if(result.headers.has('content-length'))res.setHeader('Content-Length',result.headers.get('content-length'));res.end();return}
 if(result.headers.get('content-type')?.includes('application/json'))return res.end(adapt(await result.text()));
 res.end(Buffer.from(await result.arrayBuffer()));
}
async function selfTest(){
 const request=(p,opts={})=>fetch(origin+p,{...opts,redirect:'manual'});
 const html=await request('/portal/');
 assert.equal(html.status,200);assert((await html.text()).includes('/portal/portal.mjs'));
 assert.equal((await request('/api/media/materials/w01-01.pdf')).status,401);
 const catalog=await (await request('/reading/catalog.json')).json();
 assert.equal(catalog.length,1503);
 for(const account of credentials.slice(0,2)){
  const result=await request('/api/login',{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(account)});
  assert.equal(result.status,200);
  assert.equal((await result.json()).role,account.name==='zac'?'admin':'student');
  const headers={cookie:result.headers.get('set-cookie').split(';')[0],'X-SLS-Page-Account':result.headers.get('X-SLS-Page-Account')};
  for(const p of ['me','class','events?limit=128&after=0','week','targets','pathways','class-homework']){
   const result=await request('/api/'+p,{headers});
   assert.equal(result.status,200,p+' → '+result.status);await result.json();
  }
  const first=catalog.find(d=>d.type==='listening');
  const unit=await (await request(first.file)).json();assert.equal(unit.id,first.id);
  const paths=[new URL(unit.audio.src,origin).pathname,'/api/media/materials/w01-01.pdf',
   '/api/guest/cambridge/media/audio/6620.mp3','/api/media/listening/jiufendaren7/jfd7-test-1-part-1.mp3'];
  for(const p of paths){
   const result=await request(p,{headers:{...headers,Range:'bytes=0-31'}});
   assert.equal(result.status,206,p+' → '+result.status);assert.equal((await result.arrayBuffer()).byteLength,32);
  }
  await request('/api/logout',{method:'POST',headers:{...headers,'content-type':'application/json'},body:'{}'});
 }
 console.log('通过本地自检。已核对演示师生登录、门户接口、1,503 个题库单元的目录、听力音频与 PDF 分段读取。');
}
try{
 await setup();
 server=createServer((req,res)=>handle(req,res).catch(err=>{
  if(err.code==='ERR_STREAM_PREMATURE_CLOSE'||res.destroyed)return;
  console.error(err.message);if(!res.headersSent)res.writeHead(500);res.end();
 }));
 await new Promise((ok,fail)=>server.on('error',fail).listen(0,'127.0.0.1',ok));
 origin='http://127.0.0.1:'+server.address().port;
 if(args.includes('--check'))await selfTest();
 else{
  console.log('本机班级门户 '+origin+'/portal/');
  console.log('登录后进入题库 '+origin+'/reading/#library');
  for(const {name,password} of credentials)console.log([name==='zac'?'教师':'学生',name,password].join('  '));
  console.log('随机演示密码只在本次启动期间有效。按 Ctrl+C 结束，释放临时数据。');
  await new Promise(ok=>{process.once('SIGINT',ok);process.once('SIGTERM',ok)});
 }
}finally{
 server?.close();server?.closeAllConnections();await mf.dispose();
}

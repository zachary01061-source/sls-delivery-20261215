import {bankStudents,s12Bank} from './bank-access';
import {mainClassExclusionsJson} from './preview-student';
import {readBankGrowth} from './bank-source.mjs';
import catalog from '../private/report-catalog.json';
const origins={
 '25-16':'https://sls2516growth.b-cdn.net','25-s12':'https://sls25s12growth.b-cdn.net',
 '25-12':'https://sls2512growth.b-cdn.net'
};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Vary':'Cookie'}});
let signingKey;
async function fromSite(env,site){
 if(!env.SCHOOL_GROWTH_SIGNING_JWK)throw Error('未配置报告读取权限');
 signingKey??=crypto.subtle.importKey('jwk',JSON.parse(env.SCHOOL_GROWTH_SIGNING_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const issued=Date.now();
 const message=new TextEncoder().encode(['read-student-growth-v1',site,issued].join('\n'));
 const buffer=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},await signingKey,message);
 const signature=Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
 const response=await fetch(origins[site]+'/api/school-growth-source',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body:JSON.stringify({target:site,issued,signature}),signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('班级数据源暂不可用');
 const data=await response.json();
 if(!Array.isArray(data.classes)||!Array.isArray(data.students)||!Array.isArray(data.points))throw Error('班级数据格式异常');
 return data;
}
function joinBank(native,bank){
 const byName=new Map(native.students.map(s=>[s.name,s]));
 const receiptKey=(id,subject,seq)=>JSON.stringify([id,subject,seq]);
 const bankKeys=new Map(native.points.filter(p=>p.seq).map(p=>[receiptKey(p.student,p.subject,p.seq),p]));
 const points=native.points.filter(p=>!p.seq);
 for(const row of bank.points){
  const member=byName.get(row.student);
  if(!member)continue;
  const key=receiptKey(member.id,row.subject,row.seq);
  const scored=bankKeys.get(key);
  // A locally published review takes precedence over a bank submission awaiting marking.
  if(scored)bankKeys.delete(key);
  if(scored&&Number.isFinite(scored.band)&&(row.state==='pending'||row.state==='scored'&&scored.localReview))points.push({...scored,id:row.id});
  else points.push({...row,student:member.id});
 }
 points.push(...bankKeys.values());
 return {...native,points};
}
export async function schoolGrowth(req,env,name){
 if(name!=='zac')return json({error:'仅 Zac 可查看 25 级成长报告'},403);
 if(req.method!=='GET')return json({error:'仅支持读取'},405);
 const site=new URL(req.url).searchParams.get('site');
 if(site==='25-17'){
  const {results}=await env.DB.prepare('SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?)) ORDER BY position').bind(mainClassExclusionsJson).all();
  return json(await readBankGrowth(env.DB,results.map(r=>r.name),site,catalog));
 }
 if(!Object.hasOwn(origins,site))return json({error:'请选择 25 级报告班级'},400);
 if(site==='25-16'||site==='25-s12'){
  const id=site==='25-16'?'25-16':'25-S1/2',names=site==='25-16'?bankStudents:s12Bank.students;
  const [source,bank]=await Promise.allSettled([fromSite(env,site),readBankGrowth(env.DB,names,id,catalog)]);
  if(source.status==='fulfilled'&&bank.status==='fulfilled')return json(joinBank(source.value,bank.value));
  if(source.status==='fulfilled')return json({...source.value,warning:'共享题库的最新提交暂时无法读取，当前显示班级档案中的记录。'});
  if(bank.status==='fulfilled')return json({...bank.value,warning:'班级档案暂时无法读取，当前仅显示共享题库记录。'});
  return json({error:'班级档案和题库暂时未能连接，请刷新重试'},503);
 }
 try{return json(await fromSite(env,site));}catch{return json({error:'班级档案暂时未能连接，请刷新重试'},503);}
}

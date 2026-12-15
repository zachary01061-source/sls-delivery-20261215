import {bankStudents,bankTeacher,s12Bank} from './bank-access';
import manifest from '../private/import-manifest.json';
import {PREVIEW_STUDENT,isPreviewStudent} from './preview-student';
import {admissionsAdmin,isPlatformAdmin} from './platform-admin';

const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const passwordRow=(db,name)=>db.prepare('SELECT salt,verifier,changed FROM login_passwords WHERE name=?').bind(name).first();
function fail(message,status){throw Object.assign(new Error(message),{status});}
async function verifier(password,salt){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bytes=Uint8Array.from(salt.match(/../g),pair=>parseInt(pair,16));
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes,iterations:100000,hash:'SHA-256'},key,256));
}
export async function authenticate(db,request,body){
  const {name,password,key}=body||{};
  const invalid=()=>fail('姓名或密码不正确，请重新输入。',401);
  if(typeof name!=='string'||name.length>100||!name.trim()||typeof password!=='string'||password.length>128)invalid();
  // A whole classroom may share an IP; count each account separately.
  const bucket=await digest((request.headers.get('CF-Connecting-IP')||'local')+'|'+name);
  const now=Date.now();
  const [,window]=await db.batch([
    db.prepare('DELETE FROM login_windows WHERE until<=?').bind(now),
    db.prepare('INSERT INTO login_windows(bucket,attempts,until) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts').bind(bucket,now+300000)
  ]);
  if(window.results[0].attempts>20)fail('连续尝试次数较多，请五分钟后再登录。',429);
  const record=await passwordRow(db,name);
  let allowed=false;
  if(name!==admissionsAdmin&&manifest.legacyLoginEnabled===true&&password===manifest.legacyPassword&&typeof key==='string'&&key.length>=24&&key.length<=120&&!record?.changed){
    const expected=name==='zac'?manifest.adminKeyHash:await db.prepare('SELECT key_hash FROM student_accounts WHERE name=?').bind(name).first('key_hash');
    allowed=expected===await digest(key);
  }else{
    const supplied=await verifier(password,record?.salt||'00000000000000000000000000000000');
    allowed=Boolean(record&&supplied===record.verifier);
  }
  if(!allowed)invalid();
  await db.prepare('DELETE FROM login_windows WHERE bucket=?').bind(bucket).run();
  return {name,salt:record?.salt||null};
}
export async function initializePasswords(db,raw){
  const rows=JSON.parse(raw);
  await db.prepare(`INSERT INTO login_passwords(name,salt,verifier)
    SELECT json_extract(value,'$.name'),json_extract(value,'$.salt'),json_extract(value,'$.verifier') FROM json_each(?)
    WHERE json_extract(value,'$.name')='zac' OR json_extract(value,'$.name') IN (SELECT name FROM student_accounts)
    ON CONFLICT(name) DO NOTHING`).bind(raw).run();
  const count=await db.prepare("SELECT count(*) AS n FROM login_passwords WHERE name IN (SELECT json_extract(value,'$.name') FROM json_each(?))").bind(raw).first('n');
  if(count!==rows.length)fail('学生名单尚未完全导入。',409);
  return {ok:true,count};
}
export async function initializePreviewStudent(db,body){
  const name=body?.name===undefined?PREVIEW_STUDENT:body.name;
  if(!isPreviewStudent(name))fail('请选择已登记的体验账号。',422);
  return initializeLogin(db,name,body?.password);
}
export async function initializePlatformAdmin(db,body){
  if(body?.name!==admissionsAdmin)fail('请选择已登记的管理账号。',422);
  return initializeLogin(db,admissionsAdmin,body.password);
}
async function initializeLogin(db,name,password){
  if(typeof password!=='string'||password.length<10||password.length>128||password!==password.trim())fail('密码须为 10 至 128 个字符，首尾不能有空格。',422);
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash=await verifier(password,salt);
  // Authentication is separate from the class roster. Never replace a password on a retry.
  const [insert,read]=await db.batch([
    db.prepare('INSERT INTO login_passwords(name,salt,verifier,changed) VALUES(?,?,?,1) ON CONFLICT(name) DO NOTHING').bind(name,salt,hash),
    db.prepare('SELECT salt,verifier FROM login_passwords WHERE name=?').bind(name)
  ]);
  if(!insert.meta.changes){
    const existing=read.results[0];
    if(!existing||await verifier(password,existing.salt)!==existing.verifier)fail('账号已设置密码。可通过管理员的修改密码页面管理。',409);
  }
  return {ok:true,name};
}
export async function changePassword(db,actor,sessionHash,body){
  const {name,currentPassword,newPassword}=body||{};
  if(typeof name!=='string'||!name||(actor!==name&&!isPlatformAdmin(actor)))fail('你只能修改自己的密码。',403);
  if(typeof currentPassword!=='string'||currentPassword.length>128)fail('请填写当前登录账号的密码。',422);
  if(typeof newPassword!=='string'||newPassword.length<10||newPassword.length>128||newPassword!==newPassword.trim())fail('新密码需要 10 至 128 个字符，首尾不能有空格。',422);
  const owner=await passwordRow(db,actor),target=actor===name?owner:await passwordRow(db,name);
  if(!owner||!target)fail('账号尚未完成初始化。',409);
  if(await verifier(currentPassword,owner.salt)!==owner.verifier)fail('当前登录账号的密码不正确。',403);
  const salt=hex(crypto.getRandomValues(new Uint8Array(16))),next=await verifier(newPassword,salt);
  const fence='EXISTS(SELECT 1 FROM login_passwords WHERE name=? AND salt=?)';
  const keep=actor===name?sessionHash:'';
  const [changed]=await db.batch([
    db.prepare('UPDATE login_passwords SET salt=?,verifier=?,changed=1 WHERE name=? AND salt=? AND '+fence).bind(salt,next,name,target.salt,actor,owner.salt),
    db.prepare('DELETE FROM sessions WHERE name=? AND token<>? AND '+fence).bind(name,keep,name,salt)
  ]);
  if(!changed.meta.changes)fail('账号刚刚发生变化，请重新登录后再试。',409);
  return {ok:true};
}


export async function initializeBankAccounts(db,accounts){
  const allowed=[...bankStudents,bankTeacher];
  if(!Array.isArray(accounts)||accounts.length!==allowed.length||
     new Set(accounts.map(a=>a?.name)).size!==allowed.length||
     accounts.some(a=>!allowed.includes(a?.name)||typeof a.password!=='string'||
       a.password.length<12||a.password.length>128||a.password.trim()!==a.password))
    fail('请核对名单和初始密码。',422);
  const names=JSON.stringify(allowed);
  const collision=await db.prepare('SELECT 1 FROM student_accounts WHERE name IN (SELECT value FROM json_each(?)) LIMIT 1').bind(names).first();
  if(collision)fail('名单中有已登记的正式学生账号。',409);
  const existing=await db.prepare('SELECT name,salt,verifier FROM login_passwords WHERE name IN (SELECT value FROM json_each(?))').bind(names).all();
  const previous=new Map(existing.results.map(r=>[r.name,r]));
  const rows=[];
  for(const {name,password} of accounts){
    const row=previous.get(name);
    const salt=row?.salt||hex(crypto.getRandomValues(new Uint8Array(16)));
    const derived=await verifier(password,salt);
    if(row&&row.verifier!==derived)fail('账号已存在，原密码已保留。',409);
    rows.push({name,salt,verifier:derived});
  }
  const payload=JSON.stringify(rows);
  const [_,verified]=await db.batch([
    db.prepare(`WITH incoming AS (SELECT json_extract(value,'$.name') AS name,json_extract(value,'$.salt') AS salt,json_extract(value,'$.verifier') AS verifier FROM json_each(?))
      INSERT INTO login_passwords(name,salt,verifier,changed)
      SELECT name,salt,verifier,1 FROM incoming WHERE NOT EXISTS (
        SELECT 1 FROM login_passwords p JOIN incoming i ON i.name=p.name WHERE p.verifier<>i.verifier OR p.salt<>i.salt)
      ON CONFLICT(name) DO NOTHING`).bind(payload),
    db.prepare(`SELECT count(*) AS n FROM login_passwords p JOIN json_each(?) i
       ON p.name=json_extract(i.value,'$.name') AND p.verifier=json_extract(i.value,'$.verifier') AND p.salt=json_extract(i.value,'$.salt')`).bind(payload)
  ]);
  if(verified.results[0]?.n!==accounts.length)fail('账号正在更新，请重新核对。',409);
  return {ok:true,count:accounts.length};
}


export async function initializeS12BankAccounts(db,accounts){
  const allowed=[...s12Bank.students,s12Bank.teacher];
  if(!Array.isArray(accounts)||accounts.length!==allowed.length||
      new Set(accounts.map(row=>row?.name)).size!==allowed.length||
      accounts.some(row=>!allowed.includes(row?.name)||typeof row.password!=='string'||
        row.password.length<12||row.password.length>128||row.password.trim()!==row.password)){
    fail('请核对本班完整名单和初始密码。',422);
  }
  const names=JSON.stringify(allowed);
  const ownership=` FROM json_each(?) i
    LEFT JOIN bank_enrollment e ON e.name=i.value
    LEFT JOIN login_passwords p ON p.name=i.value
    LEFT JOIN student_accounts s ON s.name=i.value`;
  const conflicts=ownership+` WHERE s.name IS NOT NULL OR e.class_key<>?
    OR (e.name IS NULL AND p.name IS NOT NULL) OR (e.name IS NOT NULL AND p.name IS NULL)`;
  const scope=s12Bank.scope;
  const check=await db.prepare('SELECT i.value AS name,e.class_key AS classKey,p.name AS login,s.name AS student'+ownership).bind(names).all();
  const enrolled=new Set();
  for(const {name,classKey,login,student} of check.results){
    if(student||(classKey&&classKey!==scope)||Boolean(classKey)!==Boolean(login)){
      fail('现有账号与本班名单冲突，未开通本批账号。',409);
    }
    if(classKey===scope)enrolled.add(name);
  }
  const fresh=[];
  for(const {name,password} of accounts){
    if(enrolled.has(name))continue;
    const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
    fresh.push({name,salt,verifier:await verifier(password,salt)});
  }
  // D1 batches are transactional. Recheck ownership inside that transaction so
  // concurrent provisioners cannot take over an existing/common login.
  const [created,,verified]=await db.batch([
    db.prepare(`INSERT INTO bank_enrollment(name,class_key)
      SELECT value,? FROM json_each(?) WHERE NOT EXISTS(SELECT 1`+conflicts+`)
      ON CONFLICT(name) DO NOTHING`).bind(scope,names,names,scope),
    db.prepare(`INSERT INTO login_passwords(name,salt,verifier,changed)
      SELECT json_extract(i.value,'$.name'),json_extract(i.value,'$.salt'),json_extract(i.value,'$.verifier'),1
      FROM json_each(?) i JOIN bank_enrollment e ON e.name=json_extract(i.value,'$.name') AND e.class_key=?
      WHERE (SELECT count(*) FROM bank_enrollment e JOIN json_each(?) wanted ON wanted.value=e.name WHERE e.class_key=?)=?
      ON CONFLICT(name) DO NOTHING`).bind(JSON.stringify(fresh),scope,names,scope,allowed.length),
    db.prepare('SELECT count(*) AS n'+ownership+' WHERE e.class_key=? AND p.name IS NOT NULL AND s.name IS NULL').bind(names,scope)
  ]);
  if(verified.results[0]?.n!==allowed.length)fail('账号归属发生变化，请重新核对。',409);
  return {ok:true,count:allowed.length,created:created.meta.changes};
}

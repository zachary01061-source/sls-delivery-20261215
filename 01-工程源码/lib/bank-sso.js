import keys from '../private/bank-sso-issuers.json';
import {bankStudents,s12Bank} from './bank-access';

import {defaultBankDestination as destination,validBankDestination} from '../public/portal/bank-destination.mjs';
const audience='https://sls2517growth.b-cdn.net/api/bank-sso';
const logoutAudience='https://sls2517growth.b-cdn.net/api/bank-logout';
const classes=new Map([
  ['25-16',{students:bankStudents,teachers:new Map([['g2516-manager','教务主管'],['g2516-observer','教学主管']]),origins:['https://sls2516growth.b-cdn.net','https://sls-class2516-growth.nicecream33.chatgpt.site']}],
  ['25-S1/2',{students:s12Bank.students,teachers:new Map([['g25s12-manager','教务主管'],['g25s12-observer','教学主管'],['g25s12-zhai','教师甲'],['g25s12-han','教师乙']]),origins:['https://sls25s12growth.b-cdn.net','https://sls-class25s12-growth.nicecream33.chatgpt.site']}]
]);
const previewTeachers=new Map();
// Keep a distinct preview session per teacher and issuer. Never redeem an
// external ticket as a native supervisor or administrator, even for a namesake.
const previewPrincipal=id=>'class-bank-teacher:'+id;
for(const [classId,group] of classes){
  for(const [id,name] of group.teachers){
    previewTeachers.set(previewPrincipal(id),{name,role:'teacher',bankPreviewTeacher:true,growthClass:classId,growthUrl:group.origins[0]+'/portal/'});
  }
}
export const bankPreviewIdentity=name=>previewTeachers.get(name);

const genericError=(status=403)=>new Response('暂时无法进入题库，请返回成长站重新打开。',{status,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}});
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const decodeJson=s=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(s)));
const imported=new Map();
function publicKey(issuer){
  if(!imported.has(issuer))imported.set(issuer,crypto.subtle.importKey('jwk',keys[issuer],{name:'ECDSA',namedCurve:'P-256'},false,['verify']));
  return imported.get(issuer);
}
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');

async function verifiedTicket(req,action,confirm=false){
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/x-www-form-urlencoded')return genericError(415);
  if(Number(req.headers.get('content-length'))>4800)return genericError(413);
  const raw=await req.text();if(raw.length>4800)return genericError(413);
  const form=new URLSearchParams(raw),token=form.get('token');
  if(!token||form.getAll('token').length!==1)return genericError();
  const parts=token.split('.');
  if(parts.length!==3||parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p)))return genericError();
  let header,ticket,signature;
  try{header=decodeJson(parts[0]);ticket=decodeJson(parts[1]);signature=decode(parts[2]);}catch{return genericError();}
  if(!header||header.alg!=='ES256'||header.typ!=='JWT'||Object.keys(header).some(k=>!['alg','typ'].includes(k))||signature.length!==64||!ticket)return genericError();
  const group=classes.get(ticket.iss),now=Math.floor(Date.now()/1000);
  const origin=req.headers.get('origin');
  const acceptedOrigin=confirm
    ?origin===new URL(logoutAudience).origin||origin===new URL(req.url).origin
    :group?.origins.includes(origin);
  const teacher=group&&ticket.role==='teacher'&&group.teachers.has(ticket.staffId)&&ticket.sub===group.teachers.get(ticket.staffId);
  const student=group&&(ticket.role===undefined||ticket.role==='student')&&ticket.staffId===undefined&&group.students.includes(ticket.sub);
  if(!group||!acceptedOrigin||(!teacher&&!student)||ticket.aud!==(action==='logout'?logoutAudience:audience)||
     typeof ticket.jti!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticket.jti)||
     !Number.isSafeInteger(ticket.iat)||!Number.isSafeInteger(ticket.exp)||ticket.iat>now+5||ticket.exp<=now||
     ticket.exp<=ticket.iat||ticket.exp-ticket.iat>60)return genericError();
  if(action==='logout'?ticket.purpose!=='logout':!validBankDestination(ticket.dest??destination))return genericError();
  const signed=new TextEncoder().encode(parts[0]+'.'+parts[1]);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await publicKey(ticket.iss),signature,signed))return genericError();
  return {ticket,token,group,now,teacher,principal:teacher?previewPrincipal(ticket.staffId):ticket.sub};
}

export async function redeemBankSso(req,db){
  const verified=await verifiedTicket(req,'login');
  if(verified instanceof Response)return verified;
  const {ticket,now,teacher,principal}=verified;
  const tokenId=crypto.randomUUID()+crypto.randomUUID(),ttl=14*86400;
  const hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(tokenId)));
  const ticketId=ticket.iss+'|'+ticket.jti;
  const accountCheck=ticket.iss==='25-S1/2'
    ?"SELECT 1 FROM login_passwords p JOIN bank_enrollment e ON e.name=p.name WHERE p.name=? AND e.class_key='25-s12'"
    :"SELECT 1 FROM login_passwords WHERE name=?";
  const eligible=teacher?'1':'EXISTS('+accountCheck+')';
  const time=Date.now();
  const [,,consumed,created]=await db.batch([
    db.prepare('DELETE FROM bank_sso_redemptions WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM sessions WHERE expires<=?').bind(time),
    db.prepare('INSERT INTO bank_sso_redemptions(ticket,session_hash,expires) SELECT ?,?,? WHERE '+eligible+' ON CONFLICT(ticket) DO NOTHING').bind(ticketId,hash,ticket.exp,...(teacher?[]:[principal])),
    db.prepare('INSERT INTO sessions(token,name,expires) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM bank_sso_redemptions WHERE ticket=? AND session_hash=?)').bind(hash,principal,time+ttl*1000,ticketId,hash)
  ]);
  if(consumed.meta.changes!==1||created.meta.changes!==1)return genericError();
  return new Response(null,{status:303,headers:{Location:ticket.dest??destination,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
    'Set-Cookie':'sls_session='+tokenId+'; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age='+ttl}});
}

export async function logoutBankSso(req,db){
  const confirm=new URL(req.url).searchParams.get('confirm')==='1';
  const verified=await verifiedTicket(req,'logout',confirm);
  if(verified instanceof Response)return verified;
  const {ticket,token,group,now,principal}=verified;
  if(!confirm){
    // A SameSite=Lax session accompanies the second, same-origin navigation.
    const nonce=crypto.randomUUID();
    return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>退出考试题库</title><form method="post" action="/api/bank-logout?confirm=1"><input type="hidden" name="token" value="'+token+'"><noscript><button>退出题库并返回班级</button></noscript></form><p>正在返回班级登录页…</p><small>Created By Zac</small><script nonce="'+nonce+'">document.forms[0].submit()</script></html>',{
      headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'strict-origin','Content-Security-Policy':"default-src 'none'; form-action 'self' "+group.origins[0]+"; base-uri 'none'; frame-ancestors 'none'; script-src 'nonce-"+nonce+"'"}
    });
  }
  const current=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)sls_session=([a-z0-9-]{72})(?:;|$)/)?.[1];
  const hash=current&&hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(current)));
  const receipt='logout|'+ticket.iss+'|'+ticket.jti;
  const claim=crypto.randomUUID();
  await db.batch([
    db.prepare('DELETE FROM bank_sso_redemptions WHERE expires<=?').bind(now),
    db.prepare('INSERT INTO bank_sso_redemptions(ticket,session_hash,expires) VALUES(?,?,?) ON CONFLICT(ticket) DO NOTHING').bind(receipt,claim,ticket.exp),
    db.prepare('DELETE FROM sessions WHERE token=? AND name=? AND EXISTS(SELECT 1 FROM bank_sso_redemptions WHERE ticket=? AND session_hash=?)').bind(hash||'',principal,receipt,claim)
  ]);
  // Invalidate only the matching server session. A late response must never clear a different student's new cookie.
  return new Response(null,{status:303,headers:{Location:group.origins[0]+'/portal/','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}

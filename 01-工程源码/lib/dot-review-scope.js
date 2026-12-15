import {bankClasses,s12Bank} from './bank-access';
import {PREVIEW_STUDENT,trialStudents} from './preview-student';
import {admissionsAdmin} from './platform-admin';

// This scope belongs only to the owner-authenticated marking connector. Classroom APIs
// retain their own roster and permission checks.
const excluded=JSON.stringify([PREVIEW_STUDENT,'zac',admissionsAdmin,...bankClasses.map(c=>c.teacher)]);
const external=JSON.stringify([...trialStudents,...bankClasses.flatMap(c=>c.students)]);
export const dotStudentsSQL=`a.name NOT IN (SELECT value FROM json_each(?)) AND
  (a.name IN (SELECT name FROM student_accounts) OR a.name IN (SELECT value FROM json_each(?)))`;
export const dotStudentParams=[excluded,external];

const origins=['https://sls25s12growth.b-cdn.net','https://sls-class25s12-growth.nicecream33.chatgpt.site'];
export const needsLocalCheck=row=>s12Bank.students.includes(row.name);

export async function localReviewStates(env,action,rows){
  if(!rows.length)return new Map();
  if(!env.SCHOOL_GROWTH_SIGNING_JWK)throw Error('暂不能核对本班人工批改。');
  const key=await crypto.subtle.importKey('jwk',JSON.parse(env.SCHOOL_GROWTH_SIGNING_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const items=rows.map(r=>({seq:r.attemptSeq,eventId:r.attemptId,name:r.name}));
  const issued=Date.now();
  const message=['s12-bank-review-v1','25-s12',action,issued,JSON.stringify(items.map(i=>[i.seq,i.eventId,i.name]))].join('\n');
  const hash=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(message));
  const signature=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  const body=JSON.stringify({action,issued,items,signature});
  for(const origin of origins){
    try{
      const resp=await fetch(origin+'/api/bank-review-coordination',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(7000)});
      if(!resp.ok)continue;
      const data=await resp.json(),states=new Map();
      if(!Array.isArray(data.items)||data.items.length!==items.length)continue;
      for(const item of data.items){
        if(!['open','source','local','invalid'].includes(item.state)||!items.some(i=>i.seq===item.seq)||states.has(item.seq))throw Error();
        states.set(item.seq,item.state);
      }
      return states;
    }catch{/* Retry only the other official origin, including after an uncertain claim. */}
  }
  throw Error('暂不能核对本班人工批改。');
}

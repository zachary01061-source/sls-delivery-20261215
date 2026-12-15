import units from '../private/wanglu-units.json';
import {gradeWanglu,taskOrders} from '../private/wanglu-grade.mjs';

const tasks=new Map(units.map(task=>[task.id,task]));
const printedOrder=unit=>{const orders=taskOrders(unit);return orders.includes('printed')?'printed':orders[0];};
const fail=(message,status=422)=>{throw Object.assign(new Error(message),{status});};
export const wangluTasks=units.map(task=>({
 unitId:task.id,source:'wanglu',subject:'listening',chapter:task.chapter,title:task.title,
 detail:'第 '+task.chapter+' 章 · 页段听写 · 自动评分',url:'/vocab/wanglu.html#'+task.id
}));
export function wangluPublicTask(id,showPages=false){
 const task=tasks.get(id);if(!task)return null;
 return {id:task.id,title:task.title,chapter:task.chapter,
   audio:'/api/media/wanglu-audio/'+task.id+'.mp3',recordings:task.recordings,
   pages:showPages?task.pages.map(p=>({page:p.page,url:'/api/media/wanglu/'+p.sha+'.webp'})):[]};
}
export function assessWanglu(body){
 if(body.type!=='listening'||!tasks.has(body.unitId)||!body.classAssignmentId||body.items.length||body.mode==='mock'||body.trialDay||body.weeklyAssignmentWeek||body.listeningMockId)fail('请从今日作业进入本次听写。');
 if(!Number.isFinite(body.durationSec)||body.durationSec<30)fail('在线作答满 30 秒后可以提交本次听写。');
 if(typeof body.transcription!=='string'||body.transcription.length>48000||!body.transcription.trim())fail('请填写本次听写后再交卷。');
 const task=tasks.get(body.unitId),order=printedOrder(task.id);
 let score;
 try{score=gradeWanglu(task.id,body.transcription,{order});}
 catch(error){if(error instanceof RangeError)fail(error.message);throw error;}
 const details=score.details.filter(row=>row.state!=='extra');
 if(!details.length||details.length!==score.total||!Number.isInteger(score.correct)||score.correct!==details.filter(row=>row.correct).length)fail('本页段的评分依据暂时不可用。',503);
 return {type:'listening',unitId:task.id,title:task.title,wangluGraded:true,wangluPercent:score.percent,practiceSkill:'王陆词组听写',wangluOrder:score.order,
   transcription:body.transcription.trim(),wangluExtras:score.details.filter(r=>r.state==='extra').map(r=>r.answer),
   items:details.map(row=>({questionId:'dict-'+row.number,number:row.number,prompt:'第 '+row.number+' 个词或词组',answer:row.answer||'',expected:row.expected,correct:row.correct,state:row.state,skill:'词组听写'}))};
}
export async function wangluPageAllowed(db,name,key){
 const sha=/^wanglu\/([0-9a-f]{64})\.webp$/.exec(key)?.[1];
 if(!sha)return false;
 const unitIds=units.filter(t=>t.pages.some(p=>p.sha===sha)).map(t=>t.id);
 if(!unitIds.length)return false;
 const row=await db.prepare(`SELECT 1 FROM activity WHERE name=? AND kind='attempt'
   AND json_extract(payload,'$.unitId') IN (SELECT value FROM json_each(?))
   AND json_extract(payload,'$.wangluGraded')=1 AND json_extract(payload,'$.dailyHomeworkEligible')=1
   AND json_extract(payload,'$._verificationCleanup') IS NULL LIMIT 1`).bind(name,JSON.stringify(unitIds)).first();
 return Boolean(row);
}
export async function latestWangluAttempt(db,name,unitId,assignment){
 if(!tasks.has(unitId)||typeof assignment!=='string'||assignment.length>80)return null;
 const row=await db.prepare(`SELECT event_id,created_at,payload FROM activity WHERE name=? AND kind='attempt'
   AND json_extract(payload,'$.unitId')=? AND json_extract(payload,'$.dailyHomeworkId')=?
   AND json_extract(payload,'$.wangluGraded')=1 AND json_extract(payload,'$.dailyHomeworkEligible')=1
   AND json_extract(payload,'$._verificationCleanup') IS NULL ORDER BY seq DESC LIMIT 1`).bind(name,unitId,assignment).first();
 return row?{...JSON.parse(row.payload),id:row.event_id,createdAt:row.created_at}:null;
}

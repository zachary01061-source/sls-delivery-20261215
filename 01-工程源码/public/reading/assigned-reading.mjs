import {nov30Homework as assignment} from '../portal/nov30-homework.mjs';
import {savedAttempt, settledAttempt, weeklyQuota} from '../portal/weekly-receipt.mjs';

export {assignment};
export const assignmentRoute=assignment.url.split('#')[1];
export function assignedExam(draft){return draft?.readingAssignment===assignment.id;}

function verifyReceipt(row,unitId){
  if(!row?.id||row.type!=='reading'||row.unitId!==unitId||
    !Array.isArray(row.items)||!row.items.length||!Number.isInteger(row.correct)||row.total!==row.items.length||
    (row.weeklyAssignmentWeek&&row.weeklyAssignmentWeek!==assignment.week)||
    row.practiceContext==='independent'){
    throw Error('没有收到这篇阅读的提交回执，请重新同步。');
  }
  return row;
}

export async function assignmentReceipts(){
  const rows=await Promise.all(assignment.unitIds.map(async unitId=>{
    const quota=await weeklyQuota('reading',unitId,assignment.week);
    if(!quota||quota.unitId!==unitId||quota.weekKey!==assignment.week)throw Error('未能确认本次作业，请重新打开。');
    return quota.lastAttemptId?verifyReceipt(await savedAttempt(quota.lastAttemptId),unitId):null;
  }));
  return Object.fromEntries(rows.filter(Boolean).map(row=>[row.unitId,row]));
}

export async function postAssignedPassage(post,body){
  let row;
  try{
    row=await post(body);
    if(row?.id!==body.id)throw Error('未收到这篇阅读的提交回执，请重新同步。');
  }catch(error){
    row=await settledAttempt(error);
    if(!row)throw error;
  }
  return verifyReceipt(row,body.unitId);
}

// Keep the actual time spent on each passage, including work after the suggested limit.
export function assignedReadingClock(now=()=>performance.now()){
  let active=null;
  function checkpoint(draft){
    if(!active||active.draft!==draft)return;
    const time=now(),times=draft.passageTimeMs;
    times[active.id]=(times[active.id]||0)+Math.max(0,time-active.at);
    active.at=time;
  }
  function pause(draft){checkpoint(draft);active=null;}
  function begin(draft){
    if(!assignedExam(draft))return;
    pause(draft);
    const id=draft.passageIds[draft.activePart];
    if(!draft.readingReceipts[id])active={draft,id,at:now()};
  }
  return {checkpoint,pause,begin};
}

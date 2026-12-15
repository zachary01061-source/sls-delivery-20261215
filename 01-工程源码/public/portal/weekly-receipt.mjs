import {bankFetch as fetch} from './bank-session.mjs';
async function get(path) {
  const response=await fetch('/api/'+path,{cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw Object.assign(Error(data.error||'暂时无法读取作业记录，请重试。'),{status:response.status});
  return data;
}

export async function weeklyQuota(type, unitId, week) {
  const data=await get('weekly-quota?'+new URLSearchParams({type,unitId,week}));
  return data.quota;
}

export async function savedAttempt(id) {
  if(!id)return null;
  const {attempt}=await get('attempts?'+new URLSearchParams({id}));
  if(attempt?.id!==id)throw Error('提交回执没有载入，请刷新重试。');
  return attempt;
}

// For a conflict between two tabs, show the actual saved work, including a submission
// filtered out of score statistics. A transport failure still leaves the draft retryable.
export async function settledAttempt(error) {
  if(error?.code==='weekly_limit')return savedAttempt(error.quota?.lastAttemptId);
  if(error?.excludedReason&&error.attempt?.id)return error.attempt;
  return null;
}

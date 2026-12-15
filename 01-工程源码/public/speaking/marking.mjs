import {bankFetch as fetch} from '../portal/bank-session.mjs';
export const receiptLink=(id,entry)=>'/speaking/week.html?attempt='+encodeURIComponent(id)+(entry?'&entry='+encodeURIComponent(entry):'');
export async function markingRequest(id,{entry}={}){
  const url='/api/marking/'+encodeURIComponent(id)+(entry?'?entry='+encodeURIComponent(entry):'');
  const response=await fetch(url,{cache:'no-store'});
  if(response.status===401){location.assign('/');throw Error('请先登录');}
  const result=await response.json().catch(()=>({}));
  if(!response.ok && !['unavailable','failed','pending','processing','queued'].includes(result.status))throw Error(result.error||'暂时无法读取评分，请重试。');
  return result;
}

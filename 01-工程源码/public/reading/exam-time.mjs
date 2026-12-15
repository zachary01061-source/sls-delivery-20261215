// Only time spent on the visible answer sheet counts. Persist a duration, not a deadline.
export function examTime(storage,key){
 let runningId='',start=0,initial=0,lastWrite=0;
 function saved(s){
  if(!s)return 0;
  const limit=s.duration*1000;
  // Old drafts only recorded a wall-clock deadline. Use the last known activity if available.
  const legacy=Number(s.endAt)-Math.max(Number(s.startedAt)||0,Number(s.audioUpdatedAt)||0);
  let left=Number.isFinite(s.remainingMs)?s.remainingMs:Number.isFinite(legacy)?legacy:limit;
  try{const point=JSON.parse(storage.getItem(key));if(point?.id===s.id&&Number.isFinite(point.left))left=Math.min(left,point.left);}catch{}
  return Math.max(0,Math.min(limit,left));
 }
 function remaining(s){return runningId&&s?.id===runningId?Math.max(0,initial-(performance.now()-start)):saved(s);}
 function begin(s){if(!s||runningId===s.id)return;initial=saved(s);s.remainingMs=initial;start=performance.now();runningId=s.id;lastWrite=0;}
 function checkpoint(s,force=false){
  if(!s||runningId!==s.id)return;
  s.remainingMs=remaining(s);
  if(force||performance.now()-lastWrite>=3000){try{storage.setItem(key,JSON.stringify({id:s.id,left:s.remainingMs}));}catch{}lastWrite=performance.now();}
 }
 function pause(s){checkpoint(s,true);runningId='';}
 return {remaining,begin,checkpoint,pause};
}

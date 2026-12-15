export function weeklyQuotaPath(type,unitId,week){
  return 'weekly-quota?'+new URLSearchParams({type,unitId,week});
}
export function rightCount(record){
  return record?.items?.filter(item=>item.correct===true).length??0;
}
export function bestWeeklyRecord(attempts,quota){
  if(!attempts.length)return null;
  const official=attempts.find(row=>row.id===quota?.bestAttemptId);
  return official||attempts.reduce((best,row)=>rightCount(row)>rightCount(best)?row:best);
}
export function quotaText(quota){
  return quota?'已提交 '+quota.used+' / '+quota.limit+' 次，还可提交 '+quota.remaining+' 次。':'';
}

export const trialStart='2026-11-30';
export function shanghaiDay(time=Date.now()){
  return new Date(Number(time)+8*3600000).toISOString().slice(0,10);
}
export function trialDateOK(day,today=shanghaiDay()){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<trialStart||day>today)return false;
  const time=Date.parse(day+'T00:00:00Z');
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===day;
}

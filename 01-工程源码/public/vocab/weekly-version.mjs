// A student who started the chapter paper during rollout can finish that same paper.
export const firstAdvancedWeek='2026-11-23';

export function activeWeeklyVersion(weekKey){
  return weekKey<firstAdvancedWeek?'v1':'v2';
}

export function weeklyTitle(info,version=activeWeeklyVersion(info.weekKey)){
  return version==='v2'?'B2–C2 词汇打卡':'第 '+info.chapter+' 章 · 本周单词打卡';
}

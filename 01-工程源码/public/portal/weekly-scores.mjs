import {advancedForWeek} from '../vocab/weekly-plan.mjs';

const plans=new WeakMap();
function vocabularyWeek(row,catalog){
 if(row.kind!=='attempt'||row.offline||row.practiceContext==='independent')return '';
 if(row.type==='weekly')return row.weeklyAssignmentWeek||row.weekKey||/^weekly-(\d{4}-\d\d-\d\d)$/.exec(row.unitId)?.[1]||'';
 if(row.type!=='vocabulary'||!/^extra-vocab-/.test(row.unitId))return '';
 if(row.weeklyAssignmentWeek)return row.weeklyAssignmentWeek;
 const date=new Date(Date.parse(row.createdAt)+8*3600000);
 if(!Number.isFinite(+date))return '';
 date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 const week=date.toISOString().slice(0,10);
 if(!plans.has(catalog))plans.set(catalog,new Map());
 const weeks=plans.get(catalog);
 if(!weeks.has(week))weeks.set(week,advancedForWeek(catalog,week)?.unitId);
 return weeks.get(week)===row.unitId?week:'';
}
export function bestVocab(rows){
 return rows.reduce((best,row)=>{
  if(!Number.isInteger(row.correct)||!(row.total>0))return best;
  if(!best)return row;
  const difference=row.correct*best.total-best.correct*row.total;
  if(difference)return difference>0?row:best;
  return (row.seq??Infinity)<(best.seq??Infinity)||row.seq===best.seq&&String(row.createdAt)<String(best.createdAt)?row:best;
 },undefined);
}
// Submission history keeps all receipts. Only the best receipt enters grade summaries.
export function weeklyGradeRows(events,catalog=[]){
 const groups=new Map(),keys=new Map();
 for(const row of events){
  const week=vocabularyWeek(row,catalog);if(!week)continue;
  const key=JSON.stringify([row.name,week,row.type,row.unitId]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);keys.set(row,key);
 }
 const selected=new Set([...groups.values()].map(bestVocab));
 return events.filter(row=>!keys.has(row)||selected.has(row));
}

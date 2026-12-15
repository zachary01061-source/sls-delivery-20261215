import {activeWeeklyVersion,weeklyTitle} from '../public/vocab/weekly-version.mjs';

// Week one began on the Monday of the classroom launch week (China Standard Time).
const epoch=Date.UTC(2026,10,23),weekMs=7*86400000;
export function schoolWeek(time=Date.now()){
 const local=new Date(time+8*3600000);
 const day=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate());
 const monday=day-((local.getUTCDay()+6)%7)*86400000;
 const ix=Math.max(0,Math.floor((monday-epoch)/weekMs)),chapter=String(ix%64+1).padStart(2,'0');
 const weekKey=new Date(monday).toISOString().slice(0,10);
 return {weekKey,endDate:new Date(monday+6*86400000).toISOString().slice(0,10),chapter,weeklyVersion:activeWeeklyVersion(weekKey),title:weeklyTitle({weekKey,chapter})};
}
export function assignedWeek(id){
 const m=/^weekly-(\d{4}-\d{2}-\d{2})$/.exec(id);
 if(!m)return null;
 const t=Date.parse(m[1]+'T04:00:00Z');
 if(!Number.isFinite(t)||t<epoch||m[1]>schoolWeek().weekKey)return null;
 const result=schoolWeek(t);return result.weekKey===m[1]?result:null;
}

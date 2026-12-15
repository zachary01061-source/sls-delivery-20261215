import {nov30Homework} from './nov30-homework.mjs';

const bankStart=Date.UTC(2026,10,23),weekMs=7*86400000;
// Slot numbers are stored in the catalog so adding or reordering material cannot move an assignment.
const bankWeeks=101,sectionSizes={reading:[13,13,14],listening:[10,10]};

function bankPlan(catalog,index){
  const slot=index%bankWeeks+1;
  const parts={reading:[],listening:[]};
  for(const item of catalog){
    if(!item.bankEligible||item.weeklySlot!==slot)continue;
    const expected=sectionSizes[item.type]?.[item.part-1];
    if(!expected||expected!==item.questionCount||!item.url||!item.file||!item.title||
        parts[item.type][item.part-1]||item.id.startsWith('cambridge-'))return null;
    parts[item.type][item.part-1]=item;
  }
  if(Object.entries(sectionSizes).some(([type,sizes])=>sizes.some((_,i)=>!parts[type][i])))return null;
  return {label:'班级题库 · 第 '+slot+' 套',source:'bank',...parts};
}

function cambridgePlan(catalog,index){
  const sets=new Map();
  for(const item of catalog){
    const m=/^cambridge-(\d+)-test-(\d+)-(reading|listening)-([1-4])$/.exec(item.id||'');
    if(!m||!item.url||!item.title||!item.questionCount||!item.file||item.type!==m[3]||Number(item.part)!==Number(m[4]))continue;
    const group=m[1]+'/'+m[2];
    if(!sets.has(group))sets.set(group,{book:+m[1],test:+m[2],reading:[],listening:[]});
    sets.get(group)[m[3]][+m[4]-1]=item;
  }
  const complete=[...sets.values()].filter(s=>s.reading[0]&&s.reading[1]&&s.reading[2]&&s.listening[0]&&s.listening[1])
    .sort((a,b)=>a.book-b.book||a.test-b.test);
  if(!complete.length)return {label:'暂无完整套题',reading:[],listening:[]};
  const chosen=complete[((index%complete.length)+complete.length)%complete.length];
  return {label:'剑桥雅思 '+chosen.book+' · Test '+chosen.test,reading:chosen.reading.slice(0,3),listening:chosen.listening.slice(0,2)};
}

export function readingListeningPlan(catalog,weekKey){
  const date=new Date(weekKey+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)||!Number.isFinite(date.getTime())||date.getUTCDay()!==1||date.toISOString().slice(0,10)!==weekKey)throw Error('无效的周次');
  const index=Math.floor((date.getTime()-bankStart)/weekMs);
  const items=catalog||[];
  const plan=index>=0?bankPlan(items,index):null;
  if(weekKey===nov30Homework.week){
    const original=plan||cambridgePlan(items,index);
    // The withdrawn Part 2 still belongs to previously completed two-part reports.
    const current={...original,listening:original.listening.filter(item=>item.part===1),historicalListeningParts:original.listening};
    const reading=nov30Homework.unitIds.map((id,i)=>items.find(item=>item.id===id&&item.type==='reading'&&item.part===i+1));
    if(reading.every(Boolean)){
      return {...current,reading,readingAssignment:nov30Homework,previous:current};
    }
    return current;
  }
  if(!plan)return cambridgePlan(items,index);
  if(index===0){
    const previous=cambridgePlan(items,index);
    if(previous.reading.length)plan.previous=previous;
  }
  return plan;
}

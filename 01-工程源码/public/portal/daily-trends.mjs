import {aggregateListeningBasis,classRawSummary,classroomListeningBasis,classroomReferenceBasis} from './raw-results.mjs';
import {describe} from './class-stats.mjs';
import {hasAnalysisCohort} from './minimum-cohort.mjs';
import {observedSection} from './reading-report.mjs';
import {rubricKind,rubricKinds,rubricItems,rubricNames} from './rubric-feedback.mjs';
import {bankSkill} from './bank-recommendations.mjs';

export const subjects={reading:'阅读',listening:'听力',writing:'写作',speaking:'口语'};

function addSkills(buckets,name,result,subject){
  function add(label,earned,possible){
    if(!label||!Number.isFinite(earned)||!Number.isFinite(possible)||possible<=0||earned<0||earned>possible)return;
    if(!buckets.has(label))buckets.set(label,{names:new Set(),earned:0,possible:0});
    const b=buckets.get(label);b.names.add(name);b.earned+=earned;b.possible+=possible;
  }
  if(!result)return;
  if(subject==='writing'||subject==='speaking'){
    for(const item of rubricItems(result.marking))add(rubricNames[item.name||item.key],item.score,9);
  }else if(result.skills?.length){
    for(const skill of result.skills)add(bankSkill(subject,skill.skill),skill.correct,skill.total);
  }else{
    const items=(result.items||[]).filter(q=>typeof q.correct==='boolean');
    // Some historical sheets list only missed items; their denominators are unknown.
    if(items.length!==result.total||items.filter(q=>q.correct).length!==result.correct)return;
    for(const item of items)add(bankSkill(subject,item.skill),Number(item.correct),1);
  }
}

function measure(group,row,subject,catalog){
  if(group.series.startsWith('mock-')){
    // A reading-only mock also has a raw-score group for the same pupils.
    if(row.result)return null;
    return {label:'模考单科分',unit:'分',value:row.value};
  }
  if(group.unit==='分'){
    const kind=rubricKind(row.result)||row.result?.marking?.taskKind;
    const label=(rubricKinds[kind]||subjects[subject])+'批改分';
    return {label,unit:'分',value:row.value};
  }
  const total=row.result?.total;
  if(!Number.isInteger(total)||total<1)return null;
  const parts=(row.result.parts?.length?row.result.parts:[row.result]).map(p=>observedSection(p,subject,catalog));
  let label;
  if(total===40&&(row.grade?.basis||row.result.readingFullSet||row.result.listeningFullSet))label='整卷';
  else if(row.grade?.basis===aggregateListeningBasis)label='Part 1 + 2 + 4 合计';
  else if(row.grade?.basis===classroomReferenceBasis)label=row.grade.trainingLabel||'课堂训练';
  else if(parts.every(Boolean)){
    const prefix=subject==='reading'?'Passage ':'Part ';
    const counts=parts.flatMap(p=>Array(p.repeatPart1Count===2?2:1).fill(p.part)).sort();
    label=prefix+counts.join(' + ');
  }else label=group.series.includes('set-')?'组合练习':'其他练习';
  return {label:label+' · '+total+' 题',unit:'%',value:row.value/total*100};
}

// Form a daily sample for each paper first, then weight participating pupils equally.
export function dailyTrends(model,catalog=[]){
  const lanes=new Map();
  for(const group of model.groups){
    const subject=group.series.match(/^(?:mock-)?(reading|listening|writing|speaking)(?:set)?(?:-|$)/)?.[1];
    if(!subject)continue;
    const paperDays=new Map();
    for(const [name,row] of group.rows){
      if(!Number.isFinite(row.value)||!/^\d{4}-\d\d-\d\d$/.test(row.date))continue;
      const metric=measure(group,row,subject,catalog);
      if(!metric)continue;
      const key=row.date+'|'+metric.label;
      if(!paperDays.has(key))paperDays.set(key,{...metric,date:row.date,values:new Map()});
      paperDays.get(key).values.set(name,{value:metric.value,result:row.result});
    }
    for(const paper of paperDays.values()){
      if(!hasAnalysisCohort(paper.values.size))continue;
      const key=subject+'|'+paper.label;
      if(!lanes.has(key))lanes.set(key,{key,subject,label:paper.label,unit:paper.unit,dates:new Map()});
      const {dates}=lanes.get(key);
      if(!dates.has(paper.date))dates.set(paper.date,{date:paper.date,scores:new Map(),papers:[],skills:new Map()});
      const point=dates.get(paper.date);
      for(const [name,{value,result}] of paper.values){
        if(!point.scores.has(name))point.scores.set(name,[]);
        point.scores.get(name).push(value);
        addSkills(point.skills,name,result,subject);
      }
      const scored=[...paper.values.values()];
      const grades=[aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis].includes(group.meanGrade?.basis)?classRawSummary(scored.map(r=>r.result),catalog):null;
      point.papers.push({...(grades?{meanGrade:grades.meanGrade,medianGrade:grades.medianGrade}:{}),title:[group.title,group.variant].filter(Boolean).join(' · '),n:paper.values.size,...describe(scored.map(r=>r.value))});
    }
  }
  return [...lanes.values()].map(({dates,...lane})=>({...lane,points:[...dates.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(point=>{
    const students=new Map([...point.scores].map(([name,values])=>[name,describe(values).mean]));
    const skills=[...point.skills].filter(([,s])=>hasAnalysisCohort(s.names.size)).map(([label,s])=>({
      label,n:s.names.size,earned:s.earned,possible:s.possible,value:s.earned/s.possible*(lane.unit==='%'?100:9)
    })).sort((a,b)=>a.value-b.value||b.n-a.n);
    return {date:point.date,papers:point.papers,skills,students,n:students.size,...describe([...students.values()])};
  })}));
}

export function pairedChange(previous,current){
  if(!previous||!current)return null;
  const deltas=[];
  for(const [name,value] of current.students)if(previous.students.has(name))deltas.push(value-previous.students.get(name));
  return hasAnalysisCohort(deltas.length)?{n:deltas.length,change:describe(deltas).mean}:null;
}

import {bankRecommendations,evidence} from './analysis.mjs';
import {formatCount,classroomListeningBasis,classroomReferenceBasis,gradeSummaryText} from './raw-results.mjs';
import {personalGoal,rawTarget} from './growth-goal.mjs';
import {isWeek13Reading,observedSection,week13ReadingGrade} from './reading-report.mjs';
import {hasAnalysisCohort,MIN_COHORT_SIZE} from './minimum-cohort.mjs';

const finite=Number.isFinite;
const rubricNames={TA:'任务完成情况',TR:'任务回应',CC:'连贯与衔接',LR:'词汇资源',GRA:'语法多样性与准确性',FC:'流利度与连贯性',P:'发音'};
const mockNames={overall:'四科取整总分',average:'四科原始均分',listening:'模考听力',reading:'模考阅读',writing:'模考写作',speaking:'模考口语'};
const subjectName={reading:'阅读',listening:'听力',writing:'写作',speaking:'口语'};

function bandNumber(n){return Number.isInteger(n*2)?n.toFixed(1):String(n);}
function difference(value,other,unit){
  const delta=value-other;
  return Math.abs(delta)<0.000001?'持平':(delta>0?'高 ':'低 ')+formatCount(Math.abs(delta))+' '+unit;
}
function distance(band,target){
  if(!finite(band))return '这次成绩还不能换算精确分差。';
  return band>=target?'已达到 '+target.toFixed(1)+' 分。':'距 '+target.toFixed(1)+' 还差 '+bandNumber(target-band)+' 分。';
}
function schoolReadingThreshold(goal){
  for(let correct=0;correct<=40;correct++)if(week13ReadingGrade(correct)?.band>=goal)return correct;
  return null;
}
function rawGap(value,target){
  return value<target?'还需多答对 '+(target-value)+' 题':'已达到该题数';
}
function sectionLayout(row,subject,catalog){
  const sections=(row.parts?.length?row.parts:[row]).map(p=>observedSection(p,subject,catalog));
  return sections.every(Boolean)?sections.sort((a,b)=>a.part-b.part):[];
}
export function comparableFormat(group,row,catalog){
  const record=row.result;
  if(group.series.startsWith('mock-'))return group.series;
  if(!record)return '';
  if(['writing-reference','speaking-reference'].includes(group.series)){
    const kind=record.marking?.taskKind||record.taskKind;
    return kind?group.series+'-'+kind:'';
  }
  if(group.unit!=='题'||!record.total)return '';
  if(row.grade?.basis===classroomReferenceBasis&&!row.grade.fullPaper)
    return JSON.stringify([row.grade.subject,row.grade.referenceId||record.unitId,record.total]);
  if(row.grade?.basis==='分段预估'||row.grade?.basis===classroomListeningBasis){
    const layout=sectionLayout(record,row.grade.subject,catalog);
    return layout.length?JSON.stringify(layout.map(s=>[s.part,s.total,s.repeatPart1Count||1])):'';
  }
  if(row.grade&&record.total===40)return '整卷40';
  // For other exercises, equal item counts alone do not identify a comparable task.
  return record.unitId?record.unitId+'-'+record.total:'';
}
function targetFor(group,row,catalog,goal){
  const grade=row.grade,result=row.result;
  const readingPaper=group.series==='mock-reading'&&result?.total===40&&finite(result.correct)&&grade;
  const value=readingPaper?result.correct:row.value;
  if(group.unit==='分'&&!readingPaper){
    const subject=group.series.replace('mock-','');
    const label=mockNames[subject]||(group.series==='writing-reference'?'本次写作评分':'本次口语评分');
    const threshold=rawTarget(subject,goal);
    return {current:label+' '+bandNumber(value)+' 分。',target:distance(value,goal)+(threshold?' 常规整卷参考线 '+threshold+'/40，本次仅登记分数。':'')};
  }
  const raw='答对 '+value+' / '+(readingPaper?40:group.total)+' 题';
  if(!grade){
    const needsPaper=/^(reading|listening)/.test(group.series);
    return {current:raw+'。',target:needsPaper?'需有考段信息或整卷成绩，才能估算分差。':'这项练习记录答对题数。请用四科成绩查看与目标的分差。'};
  }
  const title=subjectName[grade.subject],regular=rawTarget(grade.subject,goal);
  if(grade.basis===classroomListeningBasis)return {current:'Part 4 '+raw+'。'+gradeSummaryText(grade)+'。',target:grade.method};
  if(grade.basis===classroomReferenceBasis){
    const total=result?.total||group.total;
    const needed=finite(regular)&&Number.isInteger(total)&&total>0?Math.ceil(regular*total/40):null;
    const line=needed===null?'':' 本次卷面参考线 '+needed+'/'+total+'，'+rawGap(value,needed)+'。';
    const equivalent=grade.fullPaper?'':' 本次按比例折合 '+formatCount(grade.raw40)+'/40，仅供课堂参考。';
    return {current:raw+'，'+gradeSummaryText(grade)+'。',target:'按本次课堂参考口径，'+distance(grade.band,goal)+line+equivalent};
  }
  if(grade.basis==='分段预估'){
    const parts=sectionLayout(result,grade.subject,catalog);
    const ids=[...new Set(parts.map(p=>p.part))];
    const label=parts.length?((grade.subject==='listening'?'Part ':'Passage ')+ids.join('、')+
      (parts.some(p=>p.repeatPart1Count===2)||ids.length<parts.length?'（两套）':'')+' '):'';
    return {current:label+raw+'。'+title+'整卷模型预估 '+grade.label+' 分，参考范围 '+grade.lowLabel+' 至 '+grade.highLabel+' 分。',
      target:'按模型预估，'+distance(grade.band,goal)+' 折合约 '+grade.raw40+'/40，目标参考线 '+regular+'/40。下次用整卷核对。'};
  }
  if(isWeek13Reading(result)){
    const school=schoolReadingThreshold(goal);
    return {current:raw+'，本卷校内估分 '+grade.label+' 分。常规阅读参考分 '+grade.referenceLabel+'。',
      target:'本卷按校内难度估分，'+distance(grade.band,goal)+' 本卷参考线 '+school+'/40。常规卷参考线 '+regular+'/40，'+rawGap(value,regular)+'。'};
  }
  return {current:raw+'，'+title+(grade.basis==='原报告'?'报告分':'参考分')+' '+grade.label+'。',
    target:distance(grade.band,goal)+' 常规整卷参考线 '+regular+'/40，'+rawGap(value,regular)+'。'};
}
function observations(record,catalog,completed,goal){
  if(!record)return {training:[]};
  const criteria=record.marking?.criteria?.filter(c=>finite(c.score)&&c.score<goal).sort((a,b)=>a.score-b.score);
  if(criteria?.length)return {training:criteria.slice(0,2).map(c=>(rubricNames[c.name]||c.name)+' '+bandNumber(c.score)+' 分，'+distance(c.score,goal)+(c.suggestion||''))};
  const skills=evidence([record]).filter(s=>s.total>s.correct).sort((a,b)=>(b.total-b.correct)-(a.total-a.correct));
  const top=skills.slice(0,2),training=[];
  if(top.length)training.push('本次失分集中在'+top.map(s=>'「'+s.skill+'」'+s.total+' 题中错 '+(s.total-s.correct)+' 题').join('、')+'。');
  const usedIds=new Set(),usedTitles=new Set();
  for(const row of completed){
    for(const part of [row,...(row.parts||[])]){
      usedIds.add(part.unitId);
      for(const item of part.items||[])if(item.passageId)usedIds.add(item.passageId);
      if(part.title)usedTitles.add(part.title);
      for(const title of part.passages||[])usedTitles.add(title);
    }
  }
  const remaining=catalog.filter(unit=>!usedIds.has(unit.id)&&!usedTitles.has(unit.title));
  const practice=bankRecommendations([record],catalog,remaining)[0];
  if(practice&&top.length)training.push('下一篇练《'+practice.title+'》。'+(practice.questionNumbers?.length?'优先做第 '+practice.questionNumbers.join('、')+' 题。':''));
  if(record.type==='listening'&&record.total<40&&sectionLayout(record,'listening',catalog).length)
    training.push('下一次限时完成一套 40 题听力，分别记录四个 Part 的答对数，核实后几段的失分。');
  else if(!training.length&&practice)training.push('下一篇练《'+practice.title+'》，记录这次比上次多答对了哪几题。');
  return {training,practice:practice?{title:practice.title,url:practice.drillUrl||practice.url}:null};
}

export function buildStudentSeven(groups,name,series,catalog=[],selectedPoint,completed=[],registeredTarget){
  const goal=personalGoal(registeredTarget);
  const goalLabel=(goal===registeredTarget?'校内目标 ':'校内参考目标 ')+goal.toFixed(1)+' 分';
  const entries=groups.filter(g=>g.series===series&&finite(g.rows.get(name)?.value))
    .map(g=>({group:g,row:g.rows.get(name)}))
    .sort((a,b)=>String(b.row.date||'').localeCompare(String(a.row.date||''))||String(b.row.stamp||'').localeCompare(String(a.row.stamp||'')));
  if(!entries.length)return {empty:true,goal,goalLabel,date:'',title:'',current:'所选范围内还没有这名学生的有效成绩。',target:'取得成绩后可查看与本人目标的差距。',comparison:'',change:'',training:[]};
  const index=selectedPoint?entries.findIndex(e=>e.group===selectedPoint):0;
  const {group,row}=entries[Math.max(0,index)],unit=group.unit,format=comparableFormat(group,row,catalog);
  const previous=format&&entries.slice(Math.max(0,index)+1).find(e=>comparableFormat(e.group,e.row,catalog)===format);
  const change=previous?'与 '+previous.row.date+'《'+previous.group.title+'》相比，'+(unit==='题'?'答对题数':'成绩')+'从 '+formatCount(previous.row.value)+' 变为 '+formatCount(row.value)+' '+unit+'，'+difference(row.value,previous.row.value,unit)+'。':'所选范围内只有这一次可用于同口径比较的成绩。';
  const comparison=hasAnalysisCohort(group.n)&&finite(group.mean)&&finite(group.median)?'同卷 '+group.n+' 人有成绩。均值 '+formatCount(group.mean)+' '+unit+'，个人与均值相比'+difference(row.value,group.mean,unit)+'。中位数 '+formatCount(group.median)+' '+unit+'，个人与中位数相比'+difference(row.value,group.median,unit)+'。':'同卷至少 '+MIN_COHORT_SIZE+' 人有有效成绩时显示班级对照。';
  return {empty:false,goal,goalLabel,date:row.date,title:group.title,...targetFor(group,row,catalog,goal),comparison,change,...observations(row.result,catalog,completed,goal)};
}

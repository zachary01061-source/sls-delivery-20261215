import {vocabularySheet,vocabularySeries} from './vocabulary-growth.mjs';
import {aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis,gradeSummaryText} from './raw-results.mjs';
import {personalGoal} from './growth-goal.mjs';
import {fullPaperBand} from './reading-band.mjs';
import {week13ReadingGrade} from './reading-report.mjs';
import {buildClassStats,seriesNames,inSeries} from './class-stats.mjs';
import {buildRubricGroups} from './rubric-trends.mjs';
import {comparableFormat} from './student-seven.mjs';
import {rubricGoal,rubricKinds,rubricNames} from './rubric-feedback.mjs';
import {MIN_COHORT_SIZE,hasAnalysisCohort} from './minimum-cohort.mjs';

const finite=Number.isFinite;
const number=value=>finite(value)?value:null;
const gap=(value,target)=>finite(value)?Math.max(0,target-value):null;
const difference=(value,baseline)=>finite(value)&&finite(baseline)?value-baseline:null;
const subjectSeries=new Set(['reading-count','readingset-count','listening-count','listeningset-count']);
const rawReference=new Map();
function target65(subject,adjusted){
  const key=subject+(adjusted?'adjusted':'');
  if(!rawReference.has(key)){
    const cut=Array.from({length:41},(_,i)=>i).find(i=>(adjusted?week13ReadingGrade(i):fullPaperBand(subject,i))?.band>=6.5);
    rawReference.set(key,cut??null);
  }
  return rawReference.get(key);
}
const colors={personal:'2D5891',mean:'26674F',median:'B16A30',graduate:'717183',classGoal:'8B5273'};
const paperTitle=g=>g.title+(g.variant?' · '+g.variant:'');
function chartLabel(date,index,title){
  const text=String(title||'').replace(/^(?:本周(?:小作文|大作文|口语)|第\s*\d+\s*周阅读考试)\s*[·：:]\s*/,'').trim();
  const limit=/[\u3400-\u9fff]/.test(text)?8:16;
  return date.slice(5)+' · '+String(index+1).padStart(2,'0')+' '+(text.length>limit?text.slice(0,limit-1)+'…':text);
}
const signed=value=>(value>0?'+':'')+Number(value.toFixed(2));

function datedPapers(groups,student){
  return groups.map(g=>{
    const own=g.rows.get(student);
    const sample=own??[...g.rows.values()].filter(r=>finite(r.value)).sort((a,b)=>a.stamp.localeCompare(b.stamp))[0];
    return {g,sample,date:own?.date||g.sort,stamp:sample?.stamp||''};
  }).sort((a,b)=>a.date.localeCompare(b.date)||a.stamp.localeCompare(b.stamp)||paperTitle(a.g).localeCompare(paperTitle(b.g),'zh-CN'));
}

function matchesType(series,type){
  if(!type)return true;
  if(type==='reading'||type==='listening')return series===type+'-count'||series===type+'set-count'||series==='mock-'+type;
  if(type==='writing'||type==='speaking')return series===type+'-reference'||series==='mock-'+type;
  return series===type+'-count';
}

function collectMetrics(groups,filter,catalog,student){
  const metrics=new Map();
  function add(group,mode){
    const sample=[...group.rows.values()].find(r=>finite(r.value));
    let section='';
    if(mode==='count'&&subjectSeries.has(group.series)&&group.total!==40&&sample){
      const record=sample.result;
      if(sample.grade?.basis==='分段预估'||sample.grade?.basis===classroomListeningBasis){
        const layout=JSON.parse(comparableFormat(group,sample,catalog)||'[]');
        section=layout.map(([part,,repeats])=>'Part '+part+(repeats>1?' × '+repeats:'')).join(' + ');
      }else if(sample.grade?.basis===aggregateListeningBasis)section='Part 1 + 2 + 4 合计';
      else if(record.practiceOnly||record.practiceSkill)section='专项训练';
    }
    const key=[group.series,mode,mode==='count'?group.total:'',section].join('/');
    if(!metrics.has(key)){
      const seriesTitle=seriesNames[group.series]||group.series;
      const subject=seriesTitle.replace(/ · 答对题数$/,'');
      const title=mode==='count'?subject+'答对题数（'+(section?section+' · ':'')+group.total+'题卷）':
        mode==='band'?subject+'对应雅思分':seriesTitle;
      metrics.set(key,{title,mode,series:group.series,unit:mode==='count'?'题':'分',
        max:mode==='count'?group.total:9,groups:[],goals:['mock-average','mock-overall'].includes(group.series)});
    }
    metrics.get(key).groups.push(group);
  }
  for(const g of groups){
    if(!g.sort||!matchesType(g.series,filter.recordType))continue;
    if(filter.series&&!inSeries(g,filter.series)||filter.paper&&filter.paper!==g.id)continue;
    if(filter.format){
      const sample=student?g.rows.get(student):[...g.rows.values()].find(r=>finite(r.value));
      if(!sample||comparableFormat(g,sample,catalog)!==filter.format)continue;
    }
    if(g.unit!=='题'){add(g,'score');continue;}
    if((!filter.series||filter.axis!=='band')&&Number.isInteger(g.total)&&g.total>0)add(g,'count');
    if((!filter.series||filter.axis==='band')&&subjectSeries.has(g.series))add(g,'band');
  }
  return [...metrics.values()];
}

function personalValue(g,metric,student){
  const row=g.rows.get(student);
  return number(metric.mode==='band'?row?.grade?.band:row?.value);
}

function comparison(g,metric,context){
  const band=metric.mode==='band';
  if(context.classComparisons){
    return {mean:number(band?g.meanGrade?.band:g.mean),median:number(band?g.medianGrade?.band:g.median),n:g.n};
  }
  const match=context.benchmarks.get(g.comparisonKey);
  if(!hasAnalysisCohort(match?.n))return {mean:null,median:null,n:match?.n??null};
  return {mean:number(band?match.meanBand:match.mean),median:number(band?match.medianBand:match.median),n:match.n};
}

function orderedMetrics(metrics,student,context){
  const ranked=[];
  for(const metric of metrics){
    const groups=metric.groups.filter(g=>hasAnalysisCohort(g.n)||student&&finite(personalValue(g,metric,student)));
    const dates=new Set(),sharedDates=new Set();
    for(const group of groups){
      const reference=comparison(group,metric,context);
      const scored=student?finite(personalValue(group,metric,student)):finite(reference.mean)||finite(reference.median);
      if(!scored)continue;
      dates.add(group.sort);
      if(reference.n>1&&finite(reference.mean)&&finite(reference.median))sharedDates.add(group.sort);
    }
    if(dates.size)ranked.push({metric:{...metric,groups},dates:dates.size,sharedDates:sharedDates.size});
  }
  // Multiple variants on the same date are one observation date, even if many pupils practiced.
  const priority=m=>m.mode==='count'&&subjectSeries.has(m.series)&&m.max===40?3:
    m.mode==='count'&&subjectSeries.has(m.series)?2:m.mode==='score'&&m.series!=='mock-reading'?1:0;
  ranked.sort((a,b)=>priority(b.metric)-priority(a.metric)||b.sharedDates-a.sharedDates||b.dates-a.dates||Number(b.metric.goals)-Number(a.metric.goals)||
    Number(b.metric.mode==='band')-Number(a.metric.mode==='band')||a.metric.title.localeCompare(b.metric.title,'zh-CN'));
  return ranked.map(entry=>entry.metric);
}

function chartSheet({name,title,metrics,student,context}){
  const cols=[];
  function column(key,label,width){
    cols.push({key,label,width});
  }
  const registered=context.profiles[student]?.target;
  const personalTarget=student&&finite(registered)&&registered===personalGoal(registered)&&metrics.some(m=>m.series==='mock-overall')?registered:null;
  const bandOnly=metrics.every(m=>m.mode==='band'),hasGoals=metrics.some(m=>m.goals);
  column('date','卷次日期',17);
  if(student)column('personal',student+'成绩',15);
  column('mean',bandOnly?'均值对应雅思分':'班级均值',17);
  column('median',bandOnly?'中位数对应雅思分':'班级中位数',20);
  if(student){
    column('vsMean','本人减班级均值',19);
    column('vsMedian','本人减班级中位数',21);
  }
  column('paper','试卷或练习',46);
  column('point','图中卷次',34);
  if(student){column('previous','本人上次同规格试卷',42);column('change','本人较上次变化',20);}
  column('classPrevious','班级上次同规格试卷',42);
  column('meanChange','班均较上次变化',18);column('medianChange','中位数较上次变化',20);
  if(metrics.length>1)column('metric','统计指标',32);
  column('n','有效人数（人）',17);
  column('scale','量尺上限',12);
  if(student){column('status','个人状态',18);column('taken','个人作答日期',18);}
  column('basis','得分依据',26);
  if(metrics.some(m=>m.mode==='band')){
    if(student)column('actualCount','本人原始答对题数',20);
    column('meanCount','同卷班级平均答对题数',24);column('medianCount','同卷班级中位答对题数',24);column('countTotal','本卷实做题数',17);
  }
  const hasBand=metrics.some(m=>m.mode!=='count'||subjectSeries.has(m.series));
  if(hasBand){
    const hasClassroomProjection=metrics.some(m=>m.groups.some(g=>[...g.rows.values()].some(r=>r.grade?.basis===classroomReferenceBasis&&!r.grade.fullPaper)));
    column('converted',student?'本人雅思分（含预估）':'班均对应雅思分',21);
    if(student)column('meanBand','同卷班均对应雅思分',22);
    column('medianBand','同卷中位数对应雅思分',24);
    column('gap65',student?'本人距 6.5 参考线（分）':'班均距 6.5 参考线（分）',20);
    column('raw40','校内整卷参考线（题）',19);column('gap30','距 30 / 40 参考线（题）',23);
    column('cut65','本卷 6.5 参考门槛（题）',24);column('rawGap65','整卷距 6.5 门槛（题）',23);
    column('projected',hasClassroomProjection?'预估或等值答对（/40题）':'分段模型预计整卷答对（题）',27);
    column('projectedGap',hasClassroomProjection?'预估/等值距 30 / 40 参考线（题）':'模型预计距 30 / 40 参考线（题）',25);
    column('gap60','口写距单科 6.0 参考线（分）',22);
  }
  if(hasGoals){
    column('graduate','四科参考线 6.5',16);column('classGoal','原始均分参考线 7.5',19);
    column('gap75',student?'本人距 7.5 参考线':'班均距 7.5 参考线',16);
  }
  if(personalTarget!==null){
    column('personalTarget','已登记个人总分目标',22);
    column('personalGap','距个人总分目标（分）',23);
  }
  let summary='';
  const rows=[],charts=[],index=Object.fromEntries(cols.map((c,i)=>[c.key,i]));
  for(const m of metrics){
    const start=rows.length,allBand=m.mode==='band';
    const ownPrevious=new Map(),classPrevious=new Map(),priorForGroup=new Map();
    for(const {g,sample,date} of datedPapers(m.groups,'')){
      const format=sample?comparableFormat(g,sample,context.catalog):'';
      const {mean,median}=comparison(g,m,context);
      if(!format||!finite(mean)||!finite(median))continue;
      priorForGroup.set(g,classPrevious.get(format));
      classPrevious.set(format,{label:date+' · '+paperTitle(g),mean,median});
    }
    for(const [i,{g,sample,date}] of datedPapers(m.groups,student).entries()){
      const person=g.rows.get(student),personal=personalValue(g,m,student);
      const {mean,median,n}=comparison(g,m,context);
      const format=sample?comparableFormat(g,sample,context.catalog):'';
      const prev=format?ownPrevious.get(format):null,prevClass=priorForGroup.get(g);
      const paper=paperTitle(g),point=chartLabel(date,i,paper);
      const priorLabel=date+' · '+paper;
      // Keep one row per dated paper, including a blank cell when the pupil missed it.
      const goalScore=student?personal:mean;
      const bases=student?[person?.grade?.basis]:[g.meanGrade?.basis,g.medianGrade?.basis];
      const basis=allBand?[...new Set(bases.filter(Boolean))].join(' / '):
        m.mode==='count'?(bases.includes(classroomListeningBasis)?'Part 4 实得题数 · '+classroomListeningBasis:bases.includes(classroomReferenceBasis)?'原始答对题数；'+classroomReferenceBasis:bases.includes(aggregateListeningBasis)?'原始答对题数；'+aggregateListeningBasis:'原始答对题数'):m.series==='mock-reading'&&[...g.rows.values()].some(r=>r.result?.readingFullSet)?'完整阅读单科校内模考':
        m.series.startsWith('mock-')?'完整四科模考':'已发布作业评分';
      const referenceBand=comparison(g,{mode:'band'},context);
      const converted=m.mode==='count'||allBand?(student?number(person?.grade?.band):referenceBand.mean):goalScore;
      const scaleGrade=person?.grade||g.meanGrade||[...g.rows.values()].find(r=>r.grade)?.grade;
      const isFull=g.total===40&&subjectSeries.has(g.series)&&(['参考换算','原报告','校内难度估分'].includes(scaleGrade?.basis)||
        scaleGrade?.basis===classroomReferenceBasis&&scaleGrade.fullPaper===true);
      const rawComparison=allBand?comparison(g,{mode:'count'},context):null;
      const referenceGrade=student?person?.grade:g.meanGrade;
      const cut65=isFull&&referenceGrade?.basis!=='原报告'?target65(g.series.startsWith('listen')?'listening':'reading',referenceGrade?.basis==='校内难度估分'):null;
      const projected=referenceGrade?.basis==='分段预估'||referenceGrade?.basis===classroomReferenceBasis&&!referenceGrade.fullPaper?number(referenceGrade.raw40):null;
      const scoredCount=isFull?(student?person?.value:comparison(g,{mode:'count'},context).mean):null;
      const row={date,point,personal,mean,median,vsMean:n>1?difference(personal,mean):null,vsMedian:n>1?difference(personal,median):null,
        previous:finite(personal)?prev?.label:null,change:difference(personal,prev?.value),classPrevious:finite(mean)?prevClass?.label:null,
        meanChange:difference(mean,prevClass?.mean),medianChange:difference(median,prevClass?.median),
        meanBand:m.mode==='score'?mean:referenceBand.mean,medianBand:m.mode==='score'?median:referenceBand.median,
        paper,metric:m.title,n,scale:m.max,status:person?.status||'未见记录',
        taken:person?.date,basis:[classroomListeningBasis,classroomReferenceBasis].includes(referenceGrade?.basis)?basis+'。'+referenceGrade.method:basis,
        personalTarget:m.series==='mock-overall'?personalTarget:null,
        personalGap:m.series==='mock-overall'&&personalTarget!==null?gap(personal,personalTarget):null,
        graduate:m.goals?6.5:null,classGoal:m.series==='mock-average'?7.5:null,
        actualCount:allBand?number(person?.value):null,meanCount:rawComparison?.mean,medianCount:rawComparison?.median,countTotal:allBand?g.total:null,
        converted,cut65,rawGap65:finite(cut65)?gap(scoredCount,cut65):null,projected,projectedGap:gap(projected,30),gap65:gap(converted,6.5),raw40:isFull?30:null,gap30:gap(scoredCount,30),
        gap60:/^(?:mock-)?(?:writing|speaking)(?:-reference)?$/.test(m.series)?gap(goalScore,6):null,
        gap75:m.series==='mock-average'&&finite(goalScore)?Math.max(0,7.5-goalScore):null};
      if(metrics.length===1&&finite(goalScore)){
        const fmt=v=>Number(v.toFixed(2));
        const whole=m.mode==='count'?' / '+m.max:'';
        const cohort=finite(mean)&&finite(median)?'　班均 '+fmt(mean)+whole+'，中位数 '+fmt(median)+whole+'（'+n+' 人）':'　暂无同卷班级数据';
        const headlines=student?'本人 '+fmt(goalScore)+whole+' '+m.unit+cohort:cohort.trim();
        const targets=[];
        if(allBand&&finite(row.countTotal)){
          const raw=student&&finite(row.actualCount)?'本人 '+fmt(row.actualCount)+'/'+row.countTotal+' 题':'';
          const peer=finite(row.meanCount)&&finite(row.medianCount)?'同卷班均 '+fmt(row.meanCount)+'、中位数 '+fmt(row.medianCount)+' 题':'';
          if(raw||peer)targets.push([raw,peer].filter(Boolean).join('，'));
        }
        if(finite(row.gap30))targets.push('距校内 30/40 参考线 '+fmt(row.gap30)+' 题');
        if(finite(row.projected))targets.push((referenceGrade?.basis===classroomReferenceBasis?'按比例等值 ':'分段模型预计整卷 ')+fmt(row.projected)+'/40');
        if([classroomListeningBasis,classroomReferenceBasis].includes(referenceGrade?.basis))targets.push(gradeSummaryText(referenceGrade)+'，'+referenceGrade.method);
        else if(finite(row.gap65))targets.push((referenceGrade?.basis==='分段预估'?'预估 ':'')+fmt(converted)+' 分，距 6.5 参考线还差 '+fmt(row.gap65)+' 分');
        if(finite(row.gap60))targets.push('距口写单科 6.0 参考线还差 '+fmt(row.gap60)+' 分');
        if(finite(row.personalGap))targets.push('个人总分目标 '+row.personalTarget+'，'+(row.personalGap?'还差 '+fmt(row.personalGap)+' 分':'已达到'));
        const movement=student?row.change:row.meanChange;
        if(finite(movement))targets.push((student?'本人':'班均')+'较上次同规格 '+signed(movement)+' '+m.unit);
        summary='最近一次有分　'+date+'　'+paper+'\n'+headlines+(targets.length?'\n'+targets.join('　·　'):'');
      }
      if(format&&finite(personal))ownPrevious.set(format,{label:priorLabel,value:personal});
      rows.push(cols.map(c=>row[c.key]??null));
    }
    const series=[];
    function line(key,label,dash=false){
      series.push({column:index[key],label,color:colors[key],dash,labels:!['graduate','classGoal'].includes(key)});
    }
    if(student)line('personal',student);
    if(rows.slice(start).some(row=>finite(row[index.mean]))){
      line('mean',allBand?'班级均值对应分':'班级均值');
      line('median',allBand?'班级中位数对应分':'班级中位数',true);
    }
    if(m.mode==='count'&&m.max===40&&subjectSeries.has(m.series)&&rows.slice(start).some(r=>finite(r[index.raw40]))){
      series.push({column:index.raw40,label:'校内参考线 30 题',color:colors.graduate,dash:true,labels:false});
    }
    if(m.goals&&!(m.series==='mock-overall'&&personalTarget===6.5))line('graduate',m.series==='mock-overall'?'四科总分参考线 6.5':'均分参考线 6.5',true);
    if(m.series==='mock-overall'&&personalTarget!==null)series.push({column:index.personalTarget,label:'个人总分目标 '+personalTarget,color:'75539D',dash:true,labels:false});
    if(m.series==='mock-average')line('classGoal','均分参考线 7.5',true);
    // Connect recorded observations in date order; blank grades remain blank cells.
    charts.push({title:m.title+' · '+(student||'全班'),categories:index.point,series,connectGaps:true,
      start,end:rows.length-1,unit:m.unit,min:0,max:m.max});
  }
  const note=metrics.some(m=>m.mode==='band')?'雅思换算线取同卷答对数的均值、中位数分别换算。':'';
  const numericFormats={personal:metrics.every(m=>m.mode==='count')?'integer':'0.0##',
    mean:'0.00',median:'0.00',vsMean:'+0.##;-0.##;0',vsMedian:'+0.##;-0.##;0',change:'+0.##;-0.##;0',meanChange:'+0.##;-0.##;0',medianChange:'+0.##;-0.##;0',meanBand:'band',medianBand:'band',graduate:'band',classGoal:'band',
    personalTarget:'band',personalGap:'0.0##',converted:'0.0##',gap60:'0.0##',gap30:'0.##',rawGap65:'0.##',projected:'0.##',projectedGap:'0.##',gap65:'0.0##',gap75:'0.00#',n:'integer',scale:'integer'};
  return {name,title,subtitle:'横轴日期后的序号对应下表「图中卷次」。曲线连接已有成绩，缺失成绩不补零。同规格卷比较变化，首份或缺少数据时留空。'+note,
    summary,columns:cols.map(({key,label,width})=>({label,width,format:numericFormats[key]})),rows,charts};
}

export function rubricSheet(model,student,filter,mayCompare){
  const groups=model.groups.filter(g=>matchesType(g.series,filter.recordType)&&
    (!filter.series||filter.series===g.series)&&(!filter.paper||filter.paper===g.id));
  const sections=new Map();
  for(const group of buildRubricGroups(groups,false,student)){
    if(filter.rubricKind&&filter.rubricKind!==group.kind)continue;
    const label=rubricKinds[group.kind]+' · '+rubricNames[group.code]+' ('+group.code+')';
    if(!sections.has(label))sections.set(label,[]);
    sections.get(label).push(group);
  }
  if(!sections.size)return null;
  const rows=[],details=[],charts=[];
  for(const [label,points] of sections){
    const start=rows.length;
    const preceding=new Map(),latestOwn=new Map();
    for(const name of student?[student]:model.names){
      for(const {g} of datedPapers(points,name)){
        const value=g.rows.get(name)?.value;
        if(!finite(value))continue;
        if(!preceding.has(g))preceding.set(g,new Map());
        preceding.get(g).set(name,latestOwn.get(name));latestOwn.set(name,{value,title:paperTitle(g),date:g.rows.get(name).date});
      }
    }
    const priorClass=new Map();
    let previousGroup;
    for(const {g} of datedPapers(points,'')){
      if(!finite(g.mean))continue;
      priorClass.set(g,previousGroup);previousGroup=g;
    }
    for(const [i,{g,date}] of datedPapers(points,student).entries()){
      const paper=paperTitle(g),category=chartLabel(date,i,paper),previous=priorClass.get(g);
      const makeRow=name=>{
        const personal=g.rows.get(name)?.value??null;
        const prev=preceding.get(g)?.get(name);
        return [g.sort,paper,label,name||'全班',personal,mayCompare?g.mean:null,mayCompare?g.median:null,
          gap(personal,6),6,mayCompare?g.n:null,gap(personal,rubricGoal),rubricGoal,mayCompare?gap(g.mean,rubricGoal):null,
          category,g.rows.get(name)?.date||null,prev?[prev.date,prev.title].filter(Boolean).join(' · '):null,difference(personal,prev?.value),
          mayCompare&&previous?previous.sort+' · '+paperTitle(previous):null,
          mayCompare?difference(g.mean,previous?.mean):null,mayCompare?difference(g.median,previous?.median):null,
          mayCompare&&g.n>1?difference(personal,g.mean):null,mayCompare&&g.n>1?difference(personal,g.median):null];
      };
      rows.push(makeRow(student));
      if(!student)for(const name of g.rows.keys())details.push(makeRow(name));
    }
    const series=[];
    if(student)series.push({column:4,label:'本人',color:colors.personal});
    if(mayCompare&&points.some(g=>finite(g.mean)))series.push({column:5,label:'同题班均',color:colors.mean},{column:6,label:'同题中位数',color:colors.median,dash:true});
    series.push({column:11,label:'评分参考线 6.5',color:colors.graduate,dash:true,labels:false});
    charts.push({title:label+' · '+(student||'全班'),categories:13,start,end:rows.length-1,unit:'分',min:0,max:9,series});
  }
  rows.push(...details);
  const labels=['作业周','题目','评分维度','姓名','本人分项','同题班均','同题中位数','距 6.0 参考线（分）','单科基础参考线','已计分人数','本人距 6.5 参考线','评分参考线 6.5','班均距 6.5 参考线',
    '图中卷次','个人作答日期','本人上次同类作业','本人分项较上次','班级上次同类作业','班均分项较上次','中位数分项较上次','本人减同题班均','本人减同题中位数'];
  const observed=datedPapers([...sections.values()].flat(),student).filter(({g})=>finite(student?g.rows.get(student)?.value:g.mean));
  const latest=observed.at(-1);
  const scores=latest?observed.filter(({g})=>g.id===latest.g.id&&g.kind===latest.g.kind).map(({g})=>g.code+' '+Number((student?g.rows.get(student).value:g.mean).toFixed(2))):[];
  const summary=latest?'最近一次有分　'+latest.date+'　'+paperTitle(latest.g)+'\n'+(student?'个人四项':'同题班均')+'　'+scores.join('　')+(mayCompare?'　（'+latest.g.n+' 人已评分）':''):'';
  return {name:'口写四项评分',title:(student||'全班')+' · 口语与写作四项评分',
    summary,subtitle:'小作文、大作文与口语分别统计。每个点对应一份同周同题的作业，只计已发布的有效评分。仅一次有分时，显示单点。',columns:labels.map((label,i)=>({label,
      width:[16,40,32,15,16,16,16,19,16,16,18,18,18,34,17,42,19,42,20,22,20,21][i],format:i>=4?(i===9?'integer':[16,18,19,20,21].includes(i)?'+0.##;-0.##;0':'0.0##'):undefined})),rows,charts};
}

function scopedDetail(sheet,student){
  if(!sheet||!student)return sheet;
  const field=sheet.columns.findIndex(c=>c.label==='姓名'||c.label==='学生');
  if(field<0||sheet.rows.every(r=>r[field]===student))return sheet;
  return {...sheet,rows:sheet.rows.filter(r=>r[field]===student)};
}

export function gradeTrendSheets({data,student='',classComparisons=true,filter=null,detailSheet=null}){
  const active=filter||data.filter||{};
  const who=student||data.student||active.student||(!classComparisons&&data.names?.length===1?data.names[0]:'');
  const names=classComparisons?data.names:(who?[who]:[]);
  if(active.series===vocabularySeries)return [vocabularySheet({...data,names},who,active)];
  const model=buildClassStats({...data,names,filter:active},{includePersonal:true});
  const records=Array.isArray(data.benchmarks)?data.benchmarks:data.benchmarks?.benchmarks||[];
  const context={classComparisons,profiles:model.profiles,catalog:data.catalog||[],benchmarks:new Map(records.filter(r=>typeof r.key==='string').map(r=>[r.key,r]))};
  const metrics=collectMetrics(model.groups,active,context.catalog,who);
  const sheets=[];
  for(const m of orderedMetrics(metrics,who,context)){
    sheets.push(chartSheet({name:m.title,title:(who||'全班')+' · '+m.title,metrics:[m],student:who,context}));
  }
  if(!sheets.length){
    sheets.push({name:'成绩趋势',title:(who||'全班')+' · 成绩趋势',columns:[{label:'成绩记录',width:76}],
      rows:[['所选范围暂时没有可绘图的带日期成绩。']],charts:[]});
  }
  if(sheets.length){
    const first=sheets[0];
    first.name='成绩分析';first.title=(who||'全班')+' · 成绩分析';
    const metric=first.charts?.[0]?.title?.split(' · ').slice(0,-1).join(' · ');
    first.subtitle=(metric?metric+'。':'')+'同卷满 '+MIN_COHORT_SIZE+' 人有有效成绩后计算班均和中位数。个人成绩按日期、卷次排列。听读整卷的校内参考线为 30/40，口写单科基础参考线为 6.0。';
  }
  if(!who&&classComparisons){
    for(const person of model.names){
      const available=orderedMetrics(metrics,person,context);
      if(available.length)sheets.push(chartSheet({name:'个人-'+person,title:person+' · 各项成绩变化',metrics:available,student:person,context}));
    }
  }
  if(!active.series&&(!active.recordType||['vocabulary','weekly','dictation','synonym'].includes(active.recordType))){
    const vocabulary=vocabularySheet({...data,names},who,active);
    if(vocabulary.rows.length)sheets.push(vocabulary);
  }
  const rubrics=rubricSheet(model,who,active,classComparisons);
  if(rubrics)sheets.push(rubrics);
  const detail=scopedDetail(detailSheet,who);
  if(detail)sheets.push(detail);
  return sheets;
}

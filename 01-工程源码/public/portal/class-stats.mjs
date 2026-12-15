import {renderVocabularyGrowth,vocabularySeries} from './vocabulary-growth.mjs';
import {isPublishedRubric} from './rubric-feedback.mjs';
import {paperObservations,renderPaperTrend} from './paper-trend.mjs';
import {weeklyGradeRows} from './weekly-scores.mjs';
import {validResultEvents,isExcludedResult} from './result-policy.mjs';
import {mockScores} from './mock-scores.mjs';
import {readingReportGrade} from './reading-report.mjs';
import {classroomListeningBasis,classroomListeningGrade} from './classroom-listening.mjs';
import {rawResult,gradeForResult,classRawSummary,gradeSummaryText,formatCount,classroomReferenceBasis} from './raw-results.mjs';
import {classroomReferenceGrade} from './classroom-reference.mjs';
import {buildStudentSeven} from './student-seven.mjs';
import {personalGoal} from './growth-goal.mjs';
import {buildTrainingPath,renderTrainingPath} from './training-path.mjs';
import {MIN_COHORT_SIZE,hasAnalysisCohort,analysisRecordKey} from './minimum-cohort.mjs';
const types={readingset:'整套阅读',listeningset:'听力套题',reading:'阅读',listening:'听力',writing:'写作',speaking:'口语',weekly:'每周词汇打卡',vocabulary:'词汇量',dictation:'听写',synonym:'同义替换',ideas:'每周观点复习'};
const mockSections={average:'四科原始均分',overall:'四科取整总分',listening:'听力',reading:'阅读',writing:'写作',speaking:'口语'};
export const seriesNames={
  'reading-history':'阅读全程','listening-history':'听力全程',[vocabularySeries]:'词汇全程 · 正确率',
  ...Object.fromEntries(Object.entries(mockSections).map(([key,title])=>['mock-'+key,'模考 · '+title])),
  ...Object.fromEntries(Object.entries(types).filter(([key])=>!['writing','speaking'].includes(key)).map(([key,title])=>[key+'-count',title+' · 答对题数'])),
  'writing-reference':'写作 · 批改参考分','speaking-reference':'口语 · 批改参考分',
};
const finite=Number.isFinite;
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const shown=n=>finite(n)?String(Number(n.toFixed(3))):'—';
const signed=n=>finite(n)?(n>0?'+':'')+shown(n):'—';
const gap=(value,goal)=>finite(value)&&finite(goal)?Math.max(0,goal-value):null;
const subtract=(left,right)=>finite(left)&&finite(right)?left-right:null;
const band=n=>finite(n)&&n>=0&&n<=9;
const metricUnit=series=>series.endsWith('-count')?'题':'分';
const byDate=(a,b)=>a.sort.localeCompare(b.sort)||a.title.localeCompare(b.title,'zh-CN');
function dateOf(value){
  if(typeof value!=='string'||!value)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const stamp=Date.parse(value);
  return finite(stamp)?new Date(stamp+8*3600000).toISOString().slice(0,10):'';
}
function monday(date){
  if(!date)return '';
  const day=new Date(date+'T00:00:00Z');
  return new Date(Number(day)-((day.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);
}
function inPeriod(date,options){return (!options.from||date>=options.from)&&(!options.to||Boolean(date)&&date<=options.to);}
function sourceKey(source){return String(source||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();}
export function describe(values){
  if(!values.length)return {mean:null,median:null};
  const sorted=[...values].sort((x,y)=>x-y),middle=Math.floor(sorted.length/2);
  return {mean:values.reduce((a,b)=>a+b,0)/values.length,median:sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2};
}
function recordedStatus(row){
  if(row.offline&&row.status==='completed')return '已完成，无分数';
  if(row.absent===true||row.status==='absent')return '缺考';
  return row.status==='submitted'||row.markingStatus==='pending'||row.marking?.status==='queued'?'已交待评分':'有记录，无有效分';
}
export function testVariant(row,historical){
  if(historical||row.offline)return '';
  const items=(row.items||[]).map(i=>i.questionId);
  if(items.length&&items.every(i=>typeof i==='string'||typeof i==='number'))return JSON.stringify(items.map(String).sort());
  // Random vocab sets without item IDs cannot be compared between pupils.
  if(['dictation','vocabulary','synonym'].includes(row.type))return JSON.stringify([row.name,row.id]);
  return '';
}
function publicId(i){return 'paper-'+(i+1);}
export function buildClassStats(data,{includePersonal=false}={}){
  const names=[...new Set(data.names||[])],roster=new Set(names),groups=new Map(),profiles=data.targetsData?.profiles||{};
  const options=data.filter||data;
  function add({series,key,title,date,period,name,value,status,source,stamp,id,result,exam,grade,preferLatest=false}){
    if(!roster.has(name)||!inPeriod(date,options))return;
    const distinct=JSON.stringify([series,...key]);
    let group=groups.get(distinct);
    if(!group){group={comparisonKey:distinct,series,title,period,sort:date,through:date,rows:new Map(),sources:new Set()};groups.set(distinct,group);}
    if(source)group.sources.add(source);
    if(date<group.sort)group.sort=date;
    if(date>group.through)group.through=date;
    const prior=group.rows.get(name),next={value:finite(value)?value:null,status:finite(value)?'已评分':status||'无有效成绩',date,source,stamp:stamp||'',id:id||'',result,exam,grade};
    // Practice uses the first scored attempt. A later teacher entry corrects a previous mock entry.
    if(!prior||finite(next.value)&&!finite(prior.value))group.rows.set(name,next);
    else if(finite(next.value)===finite(prior.value)){
      const order=next.stamp.localeCompare(prior.stamp);
      if(preferLatest?order>0:order<0)group.rows.set(name,next);
    }
  }
  const paperTotals=new Map(),withoutTotal=[];
  function addCount(entry,total){
    const paper=JSON.stringify([entry.series,...entry.key]);
    if(!Number.isInteger(total)||total<=0){withoutTotal.push({entry,paper});return}
    if(!paperTotals.has(paper))paperTotals.set(paper,new Set());
    paperTotals.get(paper).add(total);
    add({...entry,key:[...entry.key,total]});
  }
  function addPractice(row,historical){
    if(!row.unitId||!types[row.type]||historical&&isExcludedResult({...row,source:'历史报告'},data.catalog||[]))return;
    const date=row.trainingDate||dateOf(row.createdAt),week=monday(date),assigned=String(row.unitId).match(/(?:^|-)(\d{4}-\d{2}-\d{2})(?:-|$)/)?.[1];
    const period=historical||row.offline?(date||'日期未登记'):(assigned||week||'日期未登记');
    const setParts=['readingset','listeningset'].includes(row.type)&&row.parts?.length&&row.parts.every(p=>p.unitId)?row.parts.map(p=>p.unitId).sort():null;
    const base={key:[historical?'历史测评':row.offline?'线下训练':'线上练习',setParts||row.unitId,...(row.practiceContext==='independent'&&row.type==='vocabulary'?['自主练习']:[]),period,setParts?'':testVariant(row,historical)],name:row.name,title:row.title||row.unitId,date,period,source:historical?'已导入测评':row.offline?'线下训练 · '+row.sourceDetail:'线上练习',stamp:String(row.createdAt||'')+'|'+String(row.seq||0).padStart(12,'0'),id:row.id,status:recordedStatus(row)};
    if(row.type==='writing'||row.type==='speaking'){
      const value=row.marking?.overall;
      add({...base,series:row.type+'-reference',result:row,value:band(value)&&isPublishedRubric(row.marking)?value:null});
      return;
    }
    const result=historical?{...row,source:'历史报告'}:row,raw=rawResult(result);
    const type=readingReportGrade(result)?'readingset':result.listeningFullSet?'listeningset':row.type;
    const total=Number.isInteger(result.total)&&result.total>0?result.total:raw?.total;
    const grade=gradeForResult(result,data.catalog||[]);
    addCount({...base,series:type+'-count',value:raw?.correct,result,grade},total);
    if(isTeacherReadingMock(result)){
      add({...base,key:['阅读单科模考',...base.key,total],series:'mock-reading',value:grade?.band,result,grade});
    }

  }
  for(const row of data.history||[])addPractice(row,true);
  const events=validResultEvents(data.events||[],data.catalog||[]);
  const scoreUpdates=new Map();
  for(const e of events)if(e.kind==='marking'&&e.marking)scoreUpdates.set(JSON.stringify([e.name,e.attemptId]),e.marking);
  for(const e of weeklyGradeRows(events,data.catalog||[]))if(e.kind==='attempt')addPractice({...e,marking:scoreUpdates.get(JSON.stringify([e.name,e.id]))||e.marking},false);
  for(const {entry,paper} of withoutTotal){
    const totals=paperTotals.get(paper),total=totals?.size===1?[...totals][0]:null;
    add({...entry,key:[...entry.key,total]});
  }
  const latest=new Map();
  for(const name of names){
    const exams=profiles[name]?.exams||[];
    exams.forEach((exam,index)=>{
      const scores=mockScores(exam);
      const date=dateOf(exam.date);
      if(!date||!inPeriod(date,options))return;
      const batch=sourceKey(exam.batch),key=batch?['统一批次',batch]:['考试日期及来源',date,sourceKey(exam.source)];
      const title=exam.batch||exam.source||'四科模考',period=batch?'统一批次':'同日同来源';
      const stamp=date+'|'+String(exams.length-index).padStart(12,'0');
      for(const [component,value] of Object.entries({...scores.validSections,average:scores.average,overall:scores.overall})){
        if(value!==null)add({series:'mock-'+component,key,title,date,period,name,value,source:exam.source,stamp,id:exam.id,exam,preferLatest:true});
      }
    });
  }
  // A student session holds only that student's rows. Its class counts come
  // from the authenticated same-paper benchmarks, including during exports.
  const benchmarks=Array.isArray(data.benchmarks)?new Map(data.benchmarks.map(b=>[b.key,b])):null;
  const list=[...groups.values()].sort(byDate);
  const variants=new Map();
  for(const group of list){
    const variantKey=JSON.stringify([group.series,group.period,group.title]);
    if(!variants.has(variantKey))variants.set(variantKey,[]);
    variants.get(variantKey).push(group);
  }
  for(const variant of variants.values())if(variant.length>1)variant.forEach((group,i)=>{group.variant='题组 '+(i+1)});
  list.forEach((group,i)=>{
    const values=[...group.rows.values()].map(r=>r.value).filter(finite);
    Object.assign(group,describe(values),{id:publicId(i),n:values.length,missing:names.length-values.length,unit:metricUnit(group.series)});
    if(group.unit==='题'){
      const entries=[...group.rows.values()];
      const summary=classRawSummary(entries.filter(r=>finite(r.value)).map(r=>r.result), data.catalog||[]);
      group.total=summary?.total??entries.find(r=>r.result?.total>0)?.result.total;
      group.meanGrade=summary?.meanGrade;
      group.medianGrade=summary?.medianGrade;
    }
    if(group.series==='mock-reading'&&isReadingMock(group)){
      const records=[...group.rows.values()].filter(r=>finite(r.value)).map(r=>r.result);
      const summary=classRawSummary(records,data.catalog||[]);
      group.mean=summary?.meanGrade?.band??null;
      group.median=summary?.medianGrade?.band??null;
    }
    group.lacking=names.filter(n=>!finite(group.rows.get(n)?.value));
    group.absent=group.lacking.filter(n=>group.rows.get(n)?.status==='缺考').length;
    group.unrecorded=group.lacking.filter(n=>!group.rows.has(n)).length;
  });
  const allGroups=benchmarks?withBenchmarks(list,benchmarks):list;
  for(const group of allGroups){
    if(!hasAnalysisCohort(group.n))Object.assign(group,{mean:null,median:null,meanGrade:null,medianGrade:null});
  }
  const eligibleGroups=includePersonal?allGroups:allGroups.filter(g=>hasAnalysisCohort(g.n));
  const records=new Set(), mockSectionsByExam=new Map();
  for(const group of eligibleGroups){
    for(const [name,row] of group.rows){
      if(!finite(row.value))continue;
      if(row.result)records.add(analysisRecordKey(row.result));
      if(!row.exam)continue;
      const sections=mockSectionsByExam.get(row.exam)||new Set();
      sections.add(group.series.slice(5));
      mockSectionsByExam.set(row.exam,sections);
      if(group.series==='mock-overall'&&(!latest.has(name)||row.stamp>latest.get(name).stamp)){
        latest.set(name,{...row.exam,...mockScores(row.exam),stamp:row.stamp,title:group.title});
      }
    }
  }
  return {names,profiles,groups:eligibleGroups,latest,records,mockSectionsByExam};
}

export function analysisData(data,model=buildClassStats(data)){
  const includes=r=>model.records.has(analysisRecordKey(r));
  const profiles=Object.fromEntries(Object.entries(model.profiles).map(([name,profile])=>[name,{
    ...profile,exams:(profile.exams||[]).flatMap(exam=>{
      const present=model.mockSectionsByExam.get(exam);
      if(!present)return [];
      const sections=Object.fromEntries(components.map(key=>[key,present.has(key)?exam[key]:null]));
      return [{...exam,...sections,validSections:sections,analysisOverallEligible:present.has('overall')}];
    })
  }]));
  return {...data,history:(data.history||[]).filter(includes),
    events:(data.events||[]).filter(row=>row.kind!=='attempt'||includes(row)),
    targetsData:{...data.targetsData,profiles},eligibleRecords:model.records};
}
function rangeTitle(group){
  if(group.sort===group.through)return group.sort||'日期未登记';
  return [group.sort,group.through].filter(Boolean).join(' 至 ')||'日期未登记';
}
function titleOf(group){return group.title+(group.variant?' · '+group.variant:'');}
function isTeacherReadingMock(row){return row?.type==='reading'&&(row.readingMock===true||row.offline&&row.readingFullSet===true);}
function isReadingMock(group){return [...group.rows.values()].some(r=>isTeacherReadingMock(r.result));}
function subjectTitle(group){return (isReadingMock(group)?'阅读单科模考 · ':'')+titleOf(group);}
function statusOf(group,name){return group.rows.get(name)?.status||'未见记录';}
function selectedValue(group,name){return group.rows.get(name)?.value??null;}
function cell(value){return '<td>'+escapeHtml(value)+'</td>';}
function table(headers,rows){
  return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+escapeHtml(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(cell).join('')+'</tr>').join('')+'</tbody></table></div>';
}
function optionsFor(items,selected){
  return items.map(([key,label])=>'<option value="'+escapeHtml(key)+'"'+(selected===key?' selected':'')+'>'+escapeHtml(label)+'</option>').join('');
}
const shortGap=(value,goal)=>shown(gap(value,goal));
const components=['listening','reading','writing','speaking'];
function goalsTable(data,model,name,privateView,range){
  const names=name?[name]:model.names;
  const averages=model.names.map(n=>model.latest.get(n)?.average).filter(finite);
  const {mean,median}=describe(averages);
  const paths=names.map(n=>({n,path:buildTrainingPath(data,n,range)}));
  const goalLabel=path=>path.target.toFixed(1)+(path.target===path.registered?'':'（参考）');
  const count=name?'':('<p>'+paths.filter(x=>x.path.passed===4).length+' / '+names.length+' 人达到本人的四项目标。</p>');
  const skillTable=table(['学生','校内目标','听力','阅读','写作','口语'],paths.map(({n,path})=>[n,goalLabel(path),...path.subjects.map(s=>{
    const line=s.counts?s.goal+'/40':s.goal.toFixed(1)+' 分';
    if(!finite(s.value))return '待测 · 目标 '+line;
    const actual=s.counts?s.value+'/40':s.value.toFixed(1)+' 分';
    return actual+' · '+(s.met?'达标':'差 '+formatCount(s.goal-s.value)+(s.counts?' 题':' 分'));
  })]));
  const advanced=privateView||name||!hasAnalysisCohort(averages.length)?'':'<p>班级四科原始均分 '+shown(mean)+'，中位数 '+shown(median)+'。</p>';
  const basis='<details class="goal-overall"><summary>查看计算依据</summary><p>目标取自每位学生的校内登记，未登记时参考 6.5。听读用完整 40 题的实测题数，参照 IDP 听力与学术类阅读换算表。口写用已发布的评分或模考成绩。四科原始均分另列，模考总分按半分取整。</p></details>';
  return '<section class="panel" data-class-goals><h2>'+(name?'四科目标进度':'全班个人目标进度')+'</h2>'+count+skillTable+basis+
    '<details class="goal-overall"><summary>最近四科模考与个人目标</summary>'+advanced+
    table(['学生','最近模考','原始均分','取整总分','校内目标','总分距目标'],paths.map(({n,path})=>{
      const exam=model.latest.get(n);
      return [n,exam?exam.date+' · '+exam.title:'待登记',shown(exam?.average),shown(exam?.overall),goalLabel(path),shortGap(exam?.overall,path.target)];
    }))+'</details></section>';
}
export function trend(groups,name,target=null,targetLabel=''){
  if(!groups.length)return '<p class="subtle">所选范围内尚无这项成绩。</p>';
  const recent=groups.slice(-24),width=760,height=214,left=40,right=32,top=14,bottom=36;
  const counts=groups[0].unit==='题',max=counts?Math.max(1,...recent.map(g=>g.total||0)):9;
  const ticks=counts?[...new Set([0,1,2,3,4].map(i=>Math.round(max*i/4)))]:[0,3,6,9];
  const x=i=>recent.length===1?(width+left-right)/2:left+i*(width-left-right)/(recent.length-1);
  const y=v=>top+(height-top-bottom)*(1-v/max);
  const converted=groups[0].unit==='分'&&groups[0].series.endsWith('-count');
  const palette=[[converted?'均值对应雅思分':'班级均值','#2f775e','',g=>g.mean],[converted?'中位数对应雅思分':'班级中位数','#96631f','6 4',g=>g.median]];
  if(name)palette.push([name,'#345d9d','',g=>selectedValue(g,name)]);
  const grid=ticks.map(v=>'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#dbe3da"/><text x="'+(left-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>').join('');
  const reference=finite(target)?'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(target)+'" y2="'+y(target)+'" stroke="#85566c" stroke-dasharray="2 5" stroke-width="2"/>':'';
  const lines=palette.map(([label,color,dash,get],index)=>{
    let path='',continuation=false;
    recent.forEach((g,i)=>{const v=get(g);if(!finite(v)){continuation=false;return}
      path+=(continuation&&(!counts||g.total===recent[i-1].total)?' L':' M')+x(i)+' '+y(v);continuation=true;});
    const dots=recent.map((g,i)=>{const v=get(g);return finite(v)?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(finite(target)?5.5-index*1.35:3.5)+'" fill="'+color+'"><title>'+escapeHtml([rangeTitle(g),titleOf(g),label+' '+(counts?countText(v,g.total):shown(v)+' 分'),'有效样本 '+g.n].join(' · '))+'</title></circle>':''}).join('');
    return '<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-dasharray="'+dash+'"/>'+dots;
  }).join('');
  const labelIndexes=[...new Set([0,...(recent.length>4?[Math.floor((recent.length-1)/2)]:[]),recent.length-1])];
  const axis=labelIndexes.map(i=>'<text x="'+x(i)+'" y="'+(height-11)+'" text-anchor="middle">'+escapeHtml(recent[i].sort?.slice(5)||'—')+'</text>').join('');
  return '<figure style="margin:12px 0 4px"><svg role="img" aria-label="'+escapeHtml((counts?'答对题数':'分数')+'变化，详见下表')+'" viewBox="0 0 '+width+' '+height+'" style="display:block;width:100%;max-height:280px;font:12px system-ui;fill:#55675e">'+grid+reference+lines+axis+'</svg><figcaption>'+
    [...palette,...(finite(target)?[[targetLabel||'目标 '+target,'#85566c','2 5']]:[])].map(([label,color,dash])=>'<span style="display:inline-flex;gap:5px;align-items:center;margin:0 16px 5px 0;font-size:13px"><i style="width:18px;border-top:3px '+(dash?'dashed':'solid')+' '+color+'"></i>'+escapeHtml(label)+'</span>').join('')+'</figcaption></figure>'+
    '<p class="subtle">'+(groups.length>recent.length?'图中显示最近 24 组。':'')+'每一点对应下表的一份试卷或练习。'+(counts?'总题数不同时，题数曲线分段显示。':'')+'</p>';
}
function countText(value,total){
  return finite(value)&&finite(total)?formatCount(value)+' / '+total+' 题':'—';
}
function correspondingGrade(grade){
  return grade?.label&&grade.label!=='待登记'?gradeSummaryText(grade):'—';
}
export function inSeries(group,series){
  if(!series.endsWith('-history'))return group.series===series;
  const skill=series.split('-')[0];
  if(group.series!==skill+'-count'&&group.series!==skill+'set-count')return false;
  const sample=[...group.rows.values()].find(r=>r.result)?.result;
  // Weekly totals assembled from separately submitted passages have their own detail view.
  return !/^(set-(?:bank-)?\d{4}-|listening-mock-)/.test(sample?.unitId||'');
}
function viewControls(model,state,fixed,privateView){
  const allSeries=[...new Set([vocabularySeries,...model.groups.map(g=>g.series),...Object.keys(mockSections).map(k=>'mock-'+k),...['reading-history','listening-history'].filter(s=>model.groups.some(g=>inSeries(g,s))),state.series])];
  const choices=Object.entries(seriesNames).filter(([s])=>allSeries.includes(s));
  const chosen=model.groups.filter(g=>inSeries(g,state.series));
  return '<div class="filters" style="align-items:end;margin:12px 0;gap:10px;flex-wrap:wrap">'+
    (fixed?'':'<label>对照学生<select data-class-stat="student">'+optionsFor([['','全班'],...model.names.map(n=>[n,n])],state.student)+'</select></label>')+
    '<label>统计项目<select data-class-stat="series">'+optionsFor(choices,state.series)+'</select></label>'+
    ((hasSubjectGrade({series:state.series})||state.series.endsWith('-history'))&&chosen.some(g=>g.meanGrade||g.medianGrade||g.rows.get(state.student)?.grade)?'<label>曲线指标<select data-class-stat="axis">'+optionsFor([['raw','答对题数'],['band','对应雅思分']],state.axis)+'</select></label>':'')+
    (state.series===vocabularySeries?'':'<label>试卷或模考<select style="max-width:17em" data-class-stat="paper">'+optionsFor([['','全部卷次'],...chosen.map(g=>[g.id,rangeTitle(g)+' · '+subjectTitle(g)])],state.paper)+'</select></label>')+
    '<label>起始日期<input class="field" type="date" data-class-stat="from" value="'+escapeHtml(state.from)+'"></label>'+
    '<label>截止日期<input class="field" type="date" data-class-stat="to" value="'+escapeHtml(state.to)+'"></label>'+
    (privateView?'':'<button type="button" data-class-xlsx>导出折线图 Excel</button><button class="soft" type="button" data-class-export>导出全科学期分析 Excel</button>')+'</div><p data-export-error role="status"></p>';
}
function drilldown(group,model,name){
  const choices=name?[name]:model.names,counts=group.unit==='题';
  const bands=counts&&hasSubjectGrade(group);
  const headers=['学生','记录状态','作答日期',counts?'答对 / 总题数':'成绩'];
  if(bands)headers.push('对应雅思分');
  headers.push('与均值之差（'+group.unit+'）','与中位数之差（'+group.unit+'）');
  if(!counts||bands)headers.push('距 6.0（分）','距 6.5（分）','距 7.0（分）','距 7.5（分）');
  return '<section class="panel"><h2>'+escapeHtml(subjectTitle(group))+'</h2><p class="subtle">'+escapeHtml(rangeTitle(group)+' · '+[...group.sources].join('、'))+'</p>'+
    table(headers,choices.map(n=>{
      const v=selectedValue(group,n),r=group.rows.get(n),row=[n,statusOf(group,n),r?.date||'—',counts?countText(v,group.total):shown(v)];
      if(bands)row.push(correspondingGrade(r?.grade));
      row.push(signed(subtract(v,group.mean)),signed(subtract(v,group.median)));
      if(!counts||bands)row.push(...[6,6.5,7,7.5].map(t=>shortGap(counts?r?.grade?.band:v,t)));
      return row;
    }))+'</section>';
}
function hasSubjectGrade(group){
  return ['reading-count','readingset-count','listening-count','listeningset-count'].includes(group.series);
}
function initialState(data,model){
  const f=data.filter||{},available=model.groups.map(g=>g.series);
  const historySubject=['reading-history','listening-history'].find(series=>model.groups.some(g=>inSeries(g,series)));
  const preferred=historySubject||['readingset-count','listeningset-count','reading-count','listening-count','mock-average'].find(s=>available.includes(s))||available[0]||'mock-average';
  return {student:data.student||f.student||'',series:f.series||preferred,format:'',point:'',paper:f.paper||'',axis:f.axis||((f.series||preferred).endsWith('-history')?'band':'raw'),from:f.from||data.from||'',to:f.to||data.to||''};
}
function withBenchmarks(groups,byPaper){
  return groups.map(group=>{
    const b=byPaper.get(group.comparisonKey);
    const grade=(value,local,count)=>{
      if(!finite(value))return null;
      if(local?.basis===classroomListeningBasis)return classroomListeningGrade(count);
      if(local?.basis===classroomReferenceBasis){
        const sample=[...group.rows.values()].find(row=>row.result)?.result;
        const reference=classroomReferenceGrade(sample,count,{classStatistic:true});
        if(reference)return {...reference,band:value,label:value.toFixed(1)};
      }
      return {...local,band:value,label:value.toFixed(1)};
    };
    return {...group,n:b?.n??null,mean:b?.mean??null,median:b?.median??null,
      meanGrade:grade(b?.meanBand,group.meanGrade,b?.mean),medianGrade:grade(b?.medianBand,group.medianGrade,b?.median)};
  });
}
export function renderStudentSeven(groups,name,series,catalog=[],selectedPoint,completed=[],registeredTarget){
  if(!name)return '';
  const insight=buildStudentSeven(groups,name,series,catalog,selectedPoint,completed,registeredTarget);
  const heading='<h2>'+escapeHtml(name)+'的成绩与目标差距</h2>';
  if(insight.empty)return '<section class="panel seven-panel" data-student-seven>'+heading+'<p>'+escapeHtml(insight.current)+'</p></section>';
  const group=selectedPoint||groups.find(g=>g.title===insight.title&&g.rows.get(name)?.date===insight.date);
  const paper=group?subjectTitle(group):insight.title;
  const label=(seriesNames[series]||series).split(' · 答对题数')[0];
  const source='<p class="seven-source">'+escapeHtml([label,insight.date,paper].filter(Boolean).join(' · '))+'</p>';
  const url=insight.practice?.url;
  const link=typeof url==='string'&&/^\/(?!\/)/.test(url)&&!url.includes('\\')?'<a class="linkbtn" href="'+escapeHtml(url)+'">去练《'+escapeHtml(insight.practice.title)+'》 →</a>':'';
  const training=insight.training.length?'<div class="seven-training"><h3>下一次练什么</h3>'+insight.training.map(t=>'<p>'+escapeHtml(t)+'</p>').join('')+link+'</div>':'';
  return '<section class="panel seven-panel" data-student-seven>'+heading+source+
    '<div class="seven-score"><div><h3>本次成绩</h3><p>'+escapeHtml(insight.current)+'</p></div><div><h3>'+escapeHtml(insight.goalLabel)+'</h3><p>'+escapeHtml(insight.target)+'</p></div></div>'+
    '<div class="seven-context"><div><h3>同卷比较</h3><p>'+escapeHtml(insight.comparison)+'</p></div><div><h3>与上次相比</h3><p>'+escapeHtml(insight.change)+'</p></div></div>'+training+'</section>';
}
function trainingOverview(model,selected){
  const bySeries=new Map();
  for(const g of model.groups){
    if(!g.n||g.series.startsWith('mock-')&&isReadingMock(g))continue;
    const list=bySeries.get(g.series)||[];
    list.push(g);bySeries.set(g.series,list);
  }
  const items=[...bySeries.entries()].sort((a,b)=>b[1].at(-1).through.localeCompare(a[1].at(-1).through));
  return '<section class="panel training-index"><h2>全班训练记录</h2><div>'+items.map(([series,groups])=>{
    const latest=groups.at(-1), students=new Set(groups.flatMap(g=>[...g.rows].filter(([,r])=>finite(r.value)).map(([n])=>n)));
    const label=(seriesNames[series]||series).replace(/ · (答对题数|批改参考分)$/,'');
    return '<button type="button" data-training-series="'+escapeHtml(series)+'" aria-pressed="'+(series===selected)+'"><strong>'+escapeHtml(label)+'</strong><small>'+groups.length+' 份卷次 · '+students.size+' 人有成绩</small></button>';
  }).join('')+'</div></section>';
}
function pointRoster(group,model){
  if(!group)return '';
  return '<details class="panel paper-roster"><summary>查看这次全班 '+model.names.length+' 人的成绩 · '+escapeHtml(titleOf(group))+'</summary><div class="table-wrap"><table><thead><tr><th>学生</th><th>这次成绩</th><th>与平均相比</th><th>与中位数相比</th></tr></thead><tbody>'+model.names.map(n=>{
    const row=group.rows.get(n),value=row?.value;
    const result=!finite(value)?statusOf(group,n):group.unit==='题'?countText(value,group.total)+(row.grade?' · '+correspondingGrade(row.grade):''):shown(value)+' 分';
    return '<tr><th><button type="button" class="paper-row-link" data-trace-student="'+escapeHtml(n)+'">'+escapeHtml(n)+'</button></th>'+[result,...[group.mean,group.median].map(base=>finite(value)&&finite(base)?signed(value-base)+' '+group.unit:'—')].map(cell).join('')+'</tr>';
  }).join('')+'</tbody></table></div></details>';
}
function body(data,model,state){
  const privateView=Array.isArray(data.benchmarks);
  if(state.student)model={...model,groups:model.groups.filter(g=>finite(g.rows.get(state.student)?.value))};
  const name=state.student;
  const selected=model.groups.filter(g=>inSeries(g,state.series)&&(!state.paper||g.id===state.paper));
  const classSize=privateView?data.classSize:model.names.length;
  const pool=model.groups.filter(g=>inSeries(g,state.series));
  const points=paperObservations(pool,name,data.catalog||[]);
  const label=(seriesNames[state.series]||state.series).replace(/ · (答对题数|批改参考分)$/,'');
  const available=points.filter(p=>(!state.paper||p.group.id===state.paper)&&(!state.format||p.format===state.format));
  const hasBand=p=>[p.group.meanGrade?.band,p.group.medianGrade?.band,name?p.own?.grade?.band:null].some(finite);
  if(state.axis==='band'&&available.length&&!available.some(hasBand))state.axis='raw';
  const controls=viewControls(model,state,Boolean(data.student),privateView);
  if(state.from&&state.to&&state.from>state.to)return controls+'<p role="status">截止日期应当晚于或等于起始日期。</p>';
  if(state.series===vocabularySeries)return controls+renderVocabularyGrowth(data,name,state);
  const active=available.find(p=>p.group.id===state.point)||(state.axis==='band'?available.findLast(hasBand):null)||available.at(-1);
  const report=renderPaperTrend(points,name,state.paper,state.axis,active?.group.id,classSize,label,state.format,data.targetsData?.profiles?.[name]?.target);
  const throughActive=points.slice(0,points.indexOf(active)+1).filter(p=>!state.format||p.format===state.format).map(p=>p.group);
  const priorWork=name?[...(data.history||[]),...(data.events||[]).filter(e=>e.kind==='attempt')].filter(r=>r.name===name):[];
  const scoped=data.pathOnProfile||data.homeOverview?null:name?data:analysisData(data,model);
  return (data.homeOverview&&!name?trainingOverview(model,state.series):'')+controls+'<p class="subtle">个人成绩按实际作答记录。班级平均和中位数只统计同卷有 '+MIN_COHORT_SIZE+' 人及以上取得有效成绩的训练。</p>'+report+
    (!name&&!privateView?pointRoster(active?.group,model):'')+
    (active?renderStudentSeven(throughActive,name,active.group.series,data.catalog,active.group,priorWork,data.targetsData?.profiles?.[name]?.target):'')+
    (state.paper&&selected[0]&&name?drilldown(selected[0],model,name):'')+(scoped?renderTrainingPath(scoped,name,state)+goalsTable(scoped,model,name,privateView,state):'');
}
const savedState=new Map();
export function prepareStats(data){
  const scope=JSON.stringify([data.student||'',[...new Set(data.names||[])]]);
  const saved=savedState.get(scope);
  const model=buildClassStats(saved?{...data,filter:saved}:data,{includePersonal:Boolean(data.student||saved?.student||data.filter?.student)});
  const state={...initialState(data,model),...saved};
  const heading=data.homeOverview?'':'<h2>'+(data.pathOnProfile?'个人与同卷班级成绩':'班级成绩统计')+'</h2>';
  return {data,scope,model,state,heading,html:'<section data-class-stats>'+heading+body(data,model,state)+'</section>'};
}
export function renderStats(data){return prepareStats(data).html;}
function csvCell(value){
  if(value==null)return '';
  if(typeof value==='number')return finite(value)?String(Number(value.toFixed(4))):'';
  const text=String(value);
  return '"'+(/^[\s]*[=+\-@\t\r]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
}
export function statsCsv(data){
  const name=data.student||data.filter?.student,model=buildClassStats(data,{includePersonal:Boolean(name)}),names=name?[name]:model.names;
  const headers=['统计类型','开始日期','结束日期','试卷或批次','成绩来源','科目及指标','单位','学生','考核日期','状态','成绩','有效学生数','班级人数','无有效成绩人数','班级平均数','班级中位数','个人减班级均值','个人减中位数','距参考线 6.0','距参考线 6.5','距参考线 7.5','个人总分目标','取整总分距个人目标','四科原始均分','原始均分距 6.5','四科取整总分','取整总分距 6.5','已确认缺考人数','未见记录人数','班级四科原始均分距参考线 7.5','个人答对题数','题目总数','个人对应雅思分','个人分数依据','班级平均答对题数','均值对应雅思分','班级中位数答对题数','中位数对应雅思分','班级对应分数依据','个人雅思分减均值对应分','个人雅思分减中位数对应分','该成绩距校内目标（分）','校内目标来源'];
  const currentClassMean=name?null:describe([...model.latest.values()].map(exam=>exam.average).filter(finite)).mean;
  const rows=[headers];
  for(const g of model.groups){
    if(name&&!finite(g.rows.get(name)?.value))continue;
    for(const n of names){
      const r=g.rows.get(n),v=r?.value,registered=model.profiles[n]?.target,goal=personalGoal(registered),valueBand=g.unit==='分'?v:r?.grade?.band;
      rows.push(['同卷次比较',g.sort,g.through,titleOf(g),r?.source||[...g.sources].join(' / '),seriesNames[g.series],g.unit,n,r?.date,statusOf(g,n),v,g.n,model.names.length,g.missing,g.mean,g.median,subtract(v,g.mean),subtract(v,g.median),...[6,6.5,7.5].map(t=>gap(valueBand,t)),goal,g.series==='mock-overall'?gap(v,goal):null,g.series==='mock-average'?v:null,g.series==='mock-average'?gap(v,6.5):null,g.series==='mock-overall'?v:null,g.series==='mock-overall'?gap(v,6.5):null,g.absent,g.unrecorded,g.series==='mock-average'?gap(g.mean,7.5):null,g.unit==='题'?v:null,g.total,r?.grade?.label,r?.grade?.basis,g.unit==='题'?g.mean:null,g.meanGrade?.label,g.unit==='题'?g.median:null,g.medianGrade?.label,g.meanGrade?.basis||g.medianGrade?.basis,subtract(r?.grade?.band,g.meanGrade?.band),subtract(r?.grade?.band,g.medianGrade?.band),gap(valueBand,goal),registered===goal?'个人登记':'默认参考']);
    }
  }
  for(const n of names){
    const e=model.latest.get(n),registered=model.profiles[n]?.target,goal=personalGoal(registered),opts=data.filter||data;
    rows.push(['期间最近四科模考',opts.from||'',opts.to||'',e?.title,e?.source,'四科目标跟踪','分',n,e?.date,e?'已评分':'未登记四科成绩',e?.overall,null,model.names.length,null,null,null,null,null,gap(e?.overall,6),gap(e?.overall,6.5),gap(e?.overall,7.5),goal,gap(e?.overall,goal),e?.average,gap(e?.average,6.5),e?.overall,gap(e?.overall,6.5),null,null,gap(currentClassMean,7.5),...Array(11).fill(null),gap(e?.overall,goal),registered===goal?'个人登记':'默认参考']);
  }
  return rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
export function mountStats(container,data,prepared){
  const panel=container?.matches?.('[data-class-stats]')?container:container?.querySelector('[data-class-stats]');
  if(!panel)return;
  let {model,state,heading,scope}=prepared||prepareStats(data);
  function revealActivePoint(){
    const scroller=panel.querySelector('.paper-plot-scroll');
    const current=scroller?.querySelector('[aria-pressed="true"] rect');
    if(!current||scroller.scrollWidth<=scroller.clientWidth)return;
    const mark=current.getBoundingClientRect(),box=scroller.getBoundingClientRect();
    if(mark.left<box.left||mark.right>box.right)scroller.scrollLeft+=mark.left-box.left+(mark.width-box.width)/2;
  }
  revealActivePoint();
  function redraw(){
    savedState.set(scope,{...state});
    panel.innerHTML=heading+body(data,model,state);
    revealActivePoint();
  }
  function selectPoint(id,focus=false){
    state.point=id;
    const previousTop=panel.querySelector('.paper-trend')?.getBoundingClientRect().top;
    redraw();
    if(focus)panel.querySelector('svg [data-paper-point="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
    const nextTop=panel.querySelector('.paper-trend')?.getBoundingClientRect().top;
    if(Number.isFinite(previousTop)&&Number.isFinite(nextTop))window.scrollBy(0,nextTop-previousTop);
  }
  panel.onkeydown=e=>{
    const mark=e.target.closest('svg [data-paper-point]');
    if(mark&&['Enter',' '].includes(e.key)){e.preventDefault();selectPoint(mark.dataset.paperPoint,true);}
  };
  panel.onchange=e=>{
    if(e.target.hasAttribute('data-paper-choice')){selectPoint(e.target.value);panel.querySelector('[data-paper-choice]')?.focus({preventScroll:true});return;}
    const key=e.target.dataset.classStat;
    if(!Object.hasOwn(state,key))return;
    state[key]=e.target.value;
    if(key!=='axis')state.point='';
    if(['from','to','series','student'].includes(key)){state.paper='';state.format='';}
    if(key==='series'){state.axis=state.series.endsWith('-history')?'band':'raw';state.format='';}
    if(['from','to','student'].includes(key))model=buildClassStats({...data,filter:state},{includePersonal:Boolean(state.student)});
    redraw();
  };
  panel.onclick=async e=>{
    const groupButton=e.target.closest('[data-training-series]');
    if(groupButton){state.series=groupButton.dataset.trainingSeries;state.paper='';state.format='';state.point='';state.axis='raw';redraw();panel.querySelector('.paper-trend')?.scrollIntoView({block:'start'});return;}
    const pupil=e.target.closest('[data-trace-student]');
    if(pupil&&model.names.includes(pupil.dataset.traceStudent)){state.student=pupil.dataset.traceStudent;state.paper='';state.point='';state.format='';model=buildClassStats({...data,filter:state},{includePersonal:true});redraw();panel.querySelector('.paper-trend')?.scrollIntoView({block:'start'});return;}
    const mark=e.target.closest('[data-paper-point]');
    if(mark){selectPoint(mark.dataset.paperPoint,true);return;}
    const button=e.target.closest('[data-class-export],[data-class-xlsx]');
    if(!button)return;
    if(state.from&&state.to&&state.from>state.to)return;
    const filter={...state},xlsx=button.hasAttribute('data-class-xlsx');
    const filename=String(data.classId||'SLS').replace('/','-')+'班_'+(filter.student||'全班')+'_'+(filter.from||'开始')+'至'+(filter.to||'最新');
    const message=panel.querySelector('[data-export-error]');message.textContent='';button.disabled=true;
    try{
      const {gradeWorkbook,gradeWorkbookMime}=await import('./export.mjs');
      const selected=xlsx?filter:{from:filter.from,to:filter.to};
      const blob=new Blob([gradeWorkbook({data,student:filter.student,classComparisons:true,filter:selected})],{type:gradeWorkbookMime});
      const suffix='_'+(xlsx?(seriesNames[filter.series]||'学期统计'):'全科学期分析')+'_折线图.xlsx';
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=filename+suffix;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2500);
    }catch(error){message.textContent=error.message||'导出失败，请重试。';}
    finally{button.disabled=false;}
  };
}

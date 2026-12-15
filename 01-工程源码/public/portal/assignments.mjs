import {resolveAudioSource} from '../reading/audio-source.mjs';
import {weekendAssignments} from './weekend-plan.mjs';
import {isPublishedRubric} from './rubric-feedback.mjs';
import {bestVocab} from './weekly-scores.mjs';
import {validResultEvents,isExcludedResult,resultPolicyText} from './result-policy.mjs';
import {readingBand,readingBandLabel,projectSections} from './reading-band.mjs';
import {projectionText,observedSection} from './reading-report.mjs';
import {classRawSummary,gradeSummaryText,formatCount} from './raw-results.mjs';
import {readingListeningPlan} from './week-plan.mjs';
import {weeklyWriting} from '../writing/tasks.mjs';
import {speakingWeek} from '../speaking/tasks.mjs';
import {advancedForWeek} from '../vocab/weekly-plan.mjs';
import {weeklyHomework, weeklyOverview} from './weekly-homework.mjs';
import {testVariant} from './class-stats.mjs';
import {MIN_COHORT_SIZE,hasAnalysisCohort} from './minimum-cohort.mjs';
export {weeklyOverview};
const epoch=Date.UTC(2026,10,23),interval=604800000;
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=v=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(v));
function sectionTask(source,type){
 const reading=type==='reading',links=source[type];
 const task={type,label:reading?'阅读':'听力',title:source.label+(reading?' · 完整阅读':links.length?' · Part '+links.map(p=>p.part).join('、'):''),links,units:links.map(k=>k.id)};
 if(reading&&source.readingAssignment){
   task.label='11 月 30 日阅读';
   task.title=links.map(item=>'Passage '+item.part+' · '+item.title).join(' / ');
   task.note='共 '+links.reduce((n,item)=>n+item.questionCount,0)+' 题，重点练段落信息匹配和人名匹配。两篇全部作答后交卷。';
   task.assignment=source.readingAssignment;
   task.featuredDate=source.readingAssignment.week;
 }
 if(source.previous&&source.previous[type]!==links)task.previous=sectionTask(source.previous,type);
 return task;
}
export function assignmentPlan(catalog,w){
 const source=readingListeningPlan(catalog,w),writing=weeklyWriting(w),essay=writing.task1.required?writing.task1:writing.task2,oral=speakingWeek(w);
 const advanced=advancedForWeek(catalog,w);
 const components=[{id:'weekly-'+w,type:'weekly',label:'常规词',count:9}];
 if(advanced)components.push({id:advanced.unitId,type:'vocabulary',label:'高阶词',count:advanced.count,url:advanced.url});
 return [
  {label:'词汇打卡',title:advanced?'常规词与高阶词 · '+advanced.title:'常规词',url:source.readingAssignment?'/vocab/weekly.html?week='+w:'/vocab/weekly.html',components,units:components.map(c=>c.id),type:'weekly',allowMakeup:Boolean(source.readingAssignment),featuredDate:source.readingAssignment?.week},
  sectionTask(source,'reading'),sectionTask(source,'listening'),
  {label:'口语',title:oral.title,url:'/speaking/week.html',units:[oral.unitId],type:'speaking'},
  {label:essay===writing.task1?'小作文':'大作文',title:essay.title,url:'/writing/week.html',units:[essay.id],type:'writing'},
  {label:'观点库',title:'每周观点复习',url:'/ideas/week.html',units:['ideas-'+w],type:'ideas'},
  {label:'同义替换',title:'本周同义替换复习 · 12 组',type:'synonym',units:['paraphrases-'+w],url:'/paraphrases/'},
  ...weekendAssignments(catalog,w)
 ];
}
function marked(row){
 return row && Number.isInteger(row.correct) && Number.isInteger(row.total) && row.total>0 && row.correct>=0 && row.correct<=row.total;
}
// Require all three passages from the same assigned paper, in exam order.
function fullReading(parts,rows){
 return parts?.length===3 && rows.length===3 &&
   parts.every((part,i)=>part.part===i+1 && !rows[i]?.practiceOnly && marked(rows[i]) && rows[i].unitId===part.id && rows[i].total===part.questionCount) &&
   rows.reduce((sum,row)=>sum+row.total,0)===40;
}
export function assignmentResults(person,plan,w,events,catalog=[]){
 const end=new Date(Date.parse(w)+interval).toISOString().slice(0,10);
 const personal=events.filter(e=>e.name===person);
 const eligible=new Map(validResultEvents(personal,catalog).filter(e=>e.kind==='attempt').map(e=>[e.id,e]));
 const attempts=personal.filter(e=>e.kind==='attempt'&&!e.offline&&e.practiceContext!=='independent');
 function submissions(task){
  return task.units.map((id,i)=>{
   const type=task.components?.[i]?.type||task.type;
   const timed=['listening','reading','vocabulary'].includes(type);
   return attempts.filter(r=>r.unitId===id&&r.type===type&&(!task.weekend||r.weeklyAssignmentWeek===w)&&(type!=='speaking'||r.recording)&&
     (!r.practiceOnly||(task.links?.[i]?.questionCount>0&&r.total===task.links[i].questionCount&&!r.practiceSkill))&&
     (r.weeklyAssignmentWeek?r.weeklyAssignmentWeek===w:!timed||(Number.isFinite(Date.parse(r.createdAt))&&day(r.createdAt)>=w&&day(r.createdAt)<end)))
     .sort((a,b)=>(a.seq||0)-(b.seq||0)||String(a.createdAt).localeCompare(String(b.createdAt)));
  });
 }
 return plan.map(task=>{
  let t=task,groups=submissions(task);
  if(task.previous&&!task.assignment){
   const old=submissions(task.previous);
   if(old.filter(rows=>rows.length).length>groups.filter(rows=>rows.length).length){t=task.previous;groups=old;}
  }
  const valid=groups.map(rows=>rows.map(r=>eligible.get(r.id)).filter(Boolean));
  const matches=valid.map(rows=>t.components?bestVocab(rows):rows[0]);
  const received=groups.map((rows,i)=>t.components?matches[i]:rows[0]);
  const attemptsUsed=valid.map(rows=>Math.min(3,Number(rows.some(r=>!r.weeklyAssignmentWeek))+rows.filter(r=>r.weeklyAssignmentWeek).length));
  const present=matches.filter(Boolean),graded=present.filter(marked);
  const correct=graded.length?graded.reduce((sum,row)=>sum+row.correct,0):null;
  const gradedTotal=graded.length?graded.reduce((sum,row)=>sum+row.total,0):null;
  const done=t.units.length>0 && received.filter(Boolean).length===t.units.length;
  const full=t.type==='reading' && done && fullReading(t.links,matches);
  const mark=present.at(-1)?.marking;
  const band=full?readingBand(correct,gradedTotal):isPublishedRubric(mark)&&Number.isFinite(mark.overall)?mark.overall:null;
  let partProjection=null;
  if(!full&&['reading','listening'].includes(t.type)&&gradedTotal>0&&gradedTotal<40){
   const sections=matches.flatMap((row,i)=>{
    const link=t.links[i];
    if(!marked(row)||row.total!==link.questionCount)return [];
    const section=observedSection(row,t.type,[{...link,type:t.type}]);
    return section?.part===link.part?[section]:[];
   });
   if(sections.length===present.length){
    const estimate=projectSections(t.type,sections);
    if(estimate)partProjection={...estimate,subject:t.type};
   }
  }
  return {...t,usingPrevious:t!==task,matches,received,attemptsUsed,count:received.filter(Boolean).length,total:t.units.length,done,correct,gradedTotal,
   score:done&&graded.length===matches.length&&gradedTotal?Math.round(1000*correct/gradedTotal)/10:null,
   band,readingBandLabel:full?readingBandLabel(correct,gradedTotal):null,
   partProjection};
 })
}
export function weeklyMatrix(names,events,catalog,week){const plan=assignmentPlan(catalog,week);return names.map(name=>({name,tasks:assignmentResults(name,plan,week,events,catalog)}))}
// A dated assignment stays available for make-up after its featured day.
export function assignmentQueue(rows,week,date,teacherPlan) {
 const active=[],archived=[];
 const weekEnd=new Date(Date.parse(week)+6*86400000).toISOString().slice(0,10);
 for(const [index,task] of (teacherPlan||rows[0]?.tasks||[]).entries()){
  const pending=rows.filter(row=>!row.tasks[index].done);
  const entry={index,task,pending};
  if(!task.units.length||!pending.length||date<week||date>weekEnd||(task.featuredDate&&(task.weekend?date<task.featuredDate:task.featuredDate!==date)))archived.push(entry);
  else active.push(entry);
 }
 // A partially submitted assignment resumes before the next untouched one.
 const priority=entry=>Number(entry.task.featuredDate===date)*2+
   Number(entry.pending.some(row=>row.tasks[entry.index].count>0));
 active.sort((a,b)=>priority(b)-priority(a));
 return {active,archived};
}

function assignedLink(url,week) {
 const target=new URL(url,'https://classroom.invalid');
 target.searchParams.set('assignmentWeek',week);
 return target.pathname+target.search+target.hash;
}

export function nextAssignmentLink(task,week) {
 if(task.assignment)return {title:task.title,url:task.assignment.url};
 const next=task.received.findIndex(row=>!row);
 if(next<0)return null;
 if(task.links){
   const part=task.links[next];
   if(task.weekend)return {title:task.title,url:assignedLink(part.url,week)};
   return {title:'Part '+part.part+' · '+part.title,url:assignedLink(part.url,week)};
 }
 if(task.components){
   const group=task.components[next];
   return {title:group.label,url:group.url||task.url+'#practice'};
 }
 return {title:task.title,url:task.url};
}

// Compare only students who answered the same units. A completed section also
// contributes to its own cohort when another pupil has finished the whole paper.
export function weeklyClassSummaries(rows,catalog){
 const groups=new Map();
 function add(name,taskIndex,task,ids,title,sample,order=0){
  const variant=sample.parts?sample.parts.map(part=>testVariant(part,false)):testVariant(sample,false);
  const key=JSON.stringify([taskIndex,ids,variant,sample.total]);
  if(isExcludedResult(sample,catalog))return;
  if(!groups.has(key))groups.set(key,{taskIndex,type:task.type,title,order,samples:new Map()});
  const samples=groups.get(key).samples;
  if(!samples.has(name))samples.set(name,sample);
 }
 for(const {name,tasks} of rows){
  tasks.forEach((task,i)=>{
   if(task.components){task.matches.forEach((row,j)=>{if(marked(row))add(name,i,task,[task.units[j]],task.components[j].label,row,j)});return;}
   if(!task.links){
    if(task.done && task.matches.length===1 && marked(task.matches[0]))add(name,i,task,task.units,task.title,task.matches[0]);
    return;
   }
   const parts=[];
   task.matches.forEach((row,j)=>{
    if(!marked(row))return;
    const paper=task.links[j],isReading=task.type==='reading';
    const part={...row,subjectQuestionCount:paper.questionCount,[isReading?'readingPart':'listeningPart']:paper.part};
    if(isExcludedResult(part,catalog))return;
    add(name,i,task,[paper.id],'Part '+paper.part+' · '+paper.title,part,paper.part);
    parts.push(part);
   });
   if(!task.weekend && task.links.length>1 && task.done && parts.length===task.links.length && parts.every(part=>!part.practiceOnly&&part.total===part.subjectQuestionCount)){
    add(name,i,task,task.units,task.title,{type:task.type+'set',correct:task.correct,total:task.gradedTotal,parts},task.links.length+1);
   }
  });
 }
 return [...groups.values()].filter(g=>hasAnalysisCohort(g.samples.size)).sort((a,b)=>a.taskIndex-b.taskIndex || a.order-b.order || a.title.localeCompare(b.title)).map(({taskIndex,type,title,samples})=>({taskIndex,type,title,...classRawSummary([...samples.values()],catalog)})).filter(g=>hasAnalysisCohort(g.n));
}
function classSummaryTable(groups){
 if(!groups.length)return '<p class="subtle">同一份作业满 '+MIN_COHORT_SIZE+' 人有有效成绩后，会显示班级平均和中位数。</p>';
 return '<details open class="week-class-summary"><summary>班级平均答对题数与中位数</summary><p class="subtle">同卷满 '+MIN_COHORT_SIZE+' 人计入班级统计。词汇每组取最高分，整组统计只计交齐该组的学生。</p><div class="table-wrap"><table><thead><tr><th>作业</th><th>已计分</th><th>平均答对</th><th>中位数</th></tr></thead><tbody>'+
  groups.map(g=>{
   const cell=(value,grade)=>'<td>'+h(formatCount(value))+' / '+g.total+' 题'+(grade?'<br>'+h(gradeSummaryText(grade)):'')+'</td>';
   return '<tr><th scope="row">'+h(g.title)+'</th><td>'+g.n+' 人</td>'+cell(g.mean,g.meanGrade)+cell(g.median,g.medianGrade)+'</tr>';
  }).join('')+'</tbody></table></div></details>';
}
export function renderAssignments({names,events,catalog,current,selected,admin,me,date=day(Date.now()),personalPractice=''}){
 const w=selected||current.weekKey,n=Math.max(1,Math.round((Date.parse(current.weekKey)-epoch)/interval)+1);
 const options=Array.from({length:n},(_,k)=>new Date(epoch+k*interval).toISOString().slice(0,10)).reverse().map(k=>'<option '+(k===w?'selected':'')+'>'+k+'</option>').join('');
 const rows=weeklyMatrix(admin?names:names.filter(name=>name===me),events,catalog,w);
 function progress(task){
  const status=task.done?'已交':task.count+' / '+task.total+' 已交';
  if(task.components)return task.components.map((c,i)=>c.label+' '+(task.matches[i]?task.matches[i].correct+'/'+task.matches[i].total+' 题':'未交')+'（已用 '+task.attemptsUsed[i]+'/3 次）').join(' · ');
  if(task.readingBandLabel)return status+' · 答对 '+task.correct+' / '+task.gradedTotal+' 题 · 阅读雅思参考 '+task.readingBandLabel;
  if(task.partProjection){
   return status+' · 答对 '+task.correct+' / '+task.gradedTotal+' 题 · '+projectionText(task.partProjection);
  }
  if(task.gradedTotal)return status+' · 答对 '+task.correct+' / '+task.gradedTotal+' 题';
  const score=task.band!=null?task.band+' 分':'';
  return score?status+' · '+score:status;
 }
 const active=w===current.weekKey;
 const queue=assignmentQueue(rows,w,date,admin?assignmentPlan(catalog,w):null);
 function card({task:t,index:i,pending},isNext=false){
  const result=admin?null:t;
  const singleListening=t.type==='listening'&&t.links?.length===1;
  const next=isNext&&result?nextAssignmentLink(result,w):null;
  const links=singleListening&&next?'':t.assignment?'<a class="linkbtn" href="'+h(t.assignment.url)+'">'+(admin?'预览阅读试卷':result.done?'查看阅读成绩':'进入阅读作业')+' →</a>':
    (t.links||[{url:t.url,title:t.title}]).map((k,j)=>'<a class="linkbtn" href="'+h(t.links?assignedLink(k.url,w):k.url)+'">'+(t.links?'Part '+h(k.part)+' · '+h(k.title):'打开练习')+' →</a>').join('');
  let note='';
  if(t.components)note='常规词和高阶词各可提交 3 次，每组取最高分。';
  if(t.type==='reading')note=t.note||'每篇可提交一次。完成三篇并计满 40 题后，显示整卷参考分。';
  const action=next?'<p><a class="btn" href="'+h(next.url)+'">'+(singleListening?'开始听力练习':'继续 · '+h(next.title))+'</a></p>':'';
  const outstanding=admin&&pending.length&&active?'<details><summary>'+pending.length+' 人待交</summary><p>'+h(pending.map(row=>row.name).join('、'))+'</p></details>':'';
  return '<section class="panel" data-weekly-task="'+h(t.type)+'">'+(isNext?'<small>'+(admin?'下一项待跟进':'下一步')+'</small>':'')+'<h3>'+h(t.label)+'</h3><p>'+h(t.title)+'</p>'+(singleListening&&next?'<p>'+h(t.links[0].title)+'</p>':'')+(result?.usingPrevious?'<p class="subtle">你已开始这份练习，可以继续完成。</p>':'')+(note?'<p class="subtle">'+h(note)+'</p>':'')+action+'<div class="list">'+(active||t.assignment||t.allowMakeup?links:'')+'</div><p class="subtle">'+(admin?rows.filter(row=>row.tasks[i].done).length+' / '+names.length+' 人已交':progress(result))+'</p>'+outstanding+'</section>';
 }
 function weekendPanel(entries){
  if(!entries.length)return '';
  const dates=[...new Set(entries.map(e=>e.task.featuredDate))].sort();
  const dayBlocks=dates.map(date=>{
   const dayName=new Intl.DateTimeFormat('zh-CN',{weekday:'long',timeZone:'Asia/Shanghai'}).format(new Date(date+'T00:00:00Z'));
   const dateLabel=Number(date.slice(5,7))+' 月 '+Number(date.slice(8))+' 日 · '+dayName;
   const dayEntries=entries.filter(e=>e.task.featuredDate===date);
   const render=({index,task,pending})=>{
    const part=task.links[0],result=admin?null:rows[0]?.tasks[index],receipt=result?.received[0];
    const url=receipt?'/reading/index.html#weekly-receipt/'+encodeURIComponent(receipt.id):assignedLink(part.url,w);
    const status=admin?(rows.length-pending.length)+' / '+rows.length+' 人已交':receipt?progress(result):'待完成';
    const roster=admin&&pending.length?'<details><summary>查看待交名单</summary><p>'+h(pending.map(row=>row.name).join('、'))+'</p></details>':'';
    const replaySource=task.replayUrl&&resolveAudioSource(task.replayUrl,globalThis.location?.origin||'https://sls2517growth.b-cdn.net/');
    const audio=replaySource&&(receipt||admin)?'<div class="weekend-audio"><span>原声复听</span><audio controls preload="none" aria-label="'+h(part.title)+' 原声" data-replay-src="'+h(replaySource)+'"></audio><details data-replay-script="'+h(part.file)+'"><summary>对照听力原文</summary><div class="replay-script" aria-live="polite"></div></details></div>':'';
    return '<article data-weekly-task="'+h(task.taskKey)+'"><div><small>'+h(task.label)+' · '+h(status)+'</small><h4>'+h(part.title)+'</h4><p>'+h(task.note)+'</p>'+audio+roster+'</div><a class="linkbtn" href="'+h(url)+'">'+(admin?'预览题目':receipt?'查看作答':'开始练习')+'</a></article>';
   };
   const done=dayEntries.filter(e=>!e.pending.length),pending=dayEntries.filter(e=>e.pending.length);
   return '<section class="weekend-day"><h3>'+h(dateLabel)+'</h3>'+pending.map(render).join('')+(done.length?'<details><summary>已交作业与复听（'+done.length+'）</summary>'+done.map(render).join('')+'</details>':'')+'</section>';
  });
  return '<section class="panel weekend-plan"><h2>周末作业</h2>'+dayBlocks.join('')+'</section>';
 }
 const weekend=weekendPanel([...queue.active,...queue.archived].filter(e=>e.task.weekend).sort((a,b)=>a.index-b.index));
 const standardActive=queue.active.filter(e=>!e.task.weekend),standardArchived=queue.archived.filter(e=>!e.task.weekend);
 const grid=entries=>'<div class="train-grid weektasks">'+entries.map((entry)=>card(entry,entry===queue.active[0])).join('')+'</div>';
 const cards=weekend+(standardActive.length?grid(standardActive):'')+(standardArchived.length?
  '<details class="profile-trends weekly-archive"'+(active?'':' open')+'><summary>'+(active?'已交与往日任务':'本周任务记录')+'（'+standardArchived.length+' 项）</summary>'+grid(standardArchived)+'</details>':'');
 const classTable=admin?classSummaryTable(weeklyClassSummaries(rows,catalog)):'';
 const overview=weeklyHomework(rows,{admin,events,catalog,week:w,current:active});
 return '<div class="section-head"><h2>'+(admin?'班级作业':'每周任务')+'</h2><div class="filters"><label>周一日期 <select id="assignment-week">'+options+'</select></label>'+(admin?'<button class="soft" data-action="export-week">导出本周记录</button>':'')+'</div></div><p class="subtle">'+h(resultPolicyText)+'</p>'+cards+(admin?overview:'')+classTable+(admin?'':overview)+personalPractice;

}
// Aggregate the first marked attempt per passage for comparison of complete weekly sets.
export function completedSets(events,catalog){
 const eligible=validResultEvents(events,catalog);
 const groups=new Map(),plans=new Map();
 const reportedSets=new Set(eligible.filter(row=>row.kind==='attempt' && row.type==='readingset' && marked(row) && row.total===40 && row.parts?.length===3)
   .map(row=>partKey(row.name,row.parts.map(part=>part.attemptId))));
 for(const r of eligible){
  if(r.practiceContext==='independent'||r.offline||r.practiceOnly||r.practiceSkill||r.kind!=='attempt'||!['reading','listening'].includes(r.type)||!marked(r)||!r.createdAt||!r.total)continue;
  const local=day(r.createdAt),d=new Date(local+'T00:00:00Z'),week=new Date(+d-(d.getUTCDay()+6)%7*86400000).toISOString().slice(0,10);
  if(!plans.has(week))plans.set(week,readingListeningPlan(catalog,week));
  const primary=plans.get(week);
  const reportParts=p=>r.type==='listening'&&p.historicalListeningParts?p.historicalListeningParts:p[r.type];
  const plan=[primary,primary.previous].find(p=>p&&reportParts(p).some(item=>item.id===r.unitId));
  if(!plan||!marked(r))continue;
  if(r.type==='reading'&&plan.readingAssignment)continue;
  const parts=reportParts(plan),part=parts.find(item=>item.id===r.unitId);
  if(r.type==='listening'&&(parts.length!==2||parts[0].part!==1||parts[1].part!==2))continue;
  if((r.type==='reading'||plan.source==='bank')&&r.total!==part.questionCount)continue;
  const setId=(plan.source==='bank'?'set-bank-':'set-')+week+'-'+r.type;
  const key=JSON.stringify([r.name,setId]),g=groups.get(key)||{records:new Map(),parts,label:plan.label,setId,name:r.name,type:r.type};
  const prior=g.records.get(r.unitId);
  if(!prior||prior.createdAt>r.createdAt||(prior.createdAt===r.createdAt&&(prior.seq||0)>(r.seq||0)))g.records.set(r.unitId,r);
  groups.set(key,g);
 }
 const aggregates=[];
 for(const g of groups.values()){
  if(g.records.size!==g.parts.length)continue;
  const rows=g.parts.map(part=>g.records.get(part.id));
  const isReading=g.type==='reading';
  if(isReading&&(!fullReading(g.parts,rows)||reportedSets.has(partKey(g.name,rows.map(row=>row.id)))))continue;
  const parts=rows.map((row,i)=>({unitId:row.unitId,title:row.title,attemptId:row.id,correct:row.correct,total:row.total,
    [isReading?'readingPart':'listeningPart']:g.parts[i].part,subjectQuestionCount:g.parts[i].questionCount}));
  const total=rows.reduce((n,r)=>n+r.total,0),correct=rows.reduce((n,r)=>n+r.correct,0);
  aggregates.push({kind:'attempt',id:g.setId+'-'+g.name,name:g.name,type:g.type+'set',unitId:g.setId,createdAt:rows.map(r=>r.createdAt).sort().at(-1),title:g.label+(g.type==='reading'?' · 阅读整套':' · 听力 Part 1+2'),correct,total,score:100*correct/total,parts,...(isReading?{band:readingBand(correct,total)}:{})});
 }
 return aggregates.filter(row=>!isExcludedResult(row,catalog));
}

function partKey(name,ids){
 return JSON.stringify([name,...ids.sort()]);
}

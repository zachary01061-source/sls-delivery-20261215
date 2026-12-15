import {bankFetch} from './bank-session.mjs';
import {buildProgress,renderStudentProgress,studentPriority} from './school-progress.mjs';
import {buildTeachingEvidence,hasFourCriteria} from './teaching-evidence.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sites={'25-17':['25-17'],'25-16':['25-16'],'25-s12':['25-S1/2'],'25-12':['25-12']};
const labels={vocabulary:'词汇',listening:'听力',reading:'阅读',writing:'写作',speaking:'口语',all:'全部五科'};
const subjectKeys=['vocabulary','listening','reading','writing','speaking'];
const names={improved:'有进步',support:'有回落',mixed:'有升有降',stable:'持平',unpaired:'还不能比较'};
const stateNames={scored:'已评分',absent:'缺测',pending:'待评分',unscored:'未评分',excluded:'未计入成绩'};
const criterionNames={TA:'任务完成',TR:'任务回应',CC:'连贯与衔接',LR:'词汇',GRA:'语法',FC:'流利度与连贯性',P:'发音',PR:'发音'};
const sources=new Map(),identities=new Map(),idsByToken=new Map();
let selected='',searchPage=0,casePage=0,loading=false,showNames=true,model,evidence,people=[],updated='',recordView=null;
let redactions=[];
const fmt=value=>Number.isFinite(value)?String(Math.round(value*10)/10):'—';
const deltaText=(value,metric)=>value===0?'持平':(value>0?'+':'−')+fmt(Math.abs(value))+' '+(metric==='band'?'分':'个百分点');
const scoreText=(value,metric)=>fmt(value)+(metric==='band'?' 分':'%');
const shortDate=value=>new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Shanghai'}).format(value).replaceAll('/','-');
function localDay(offset=0){return shortDate(new Date(Date.now()+offset*86400000));}
function bounds(){
 const period=$('period').value;
 if(period==='all')return {from:'',to:''};
 if(period==='custom')return {from:$('from').value,to:$('to').value};
 return {from:localDay(1-Number(period)),to:localDay()};
}
function sourceStates(){return [...sources.values()].filter(s=>!$('class').value||sites[s.key].includes($('class').value));}
function refreshTimes(items){return items.filter(s=>s.data?.at).map(s=>new Date(s.data.at)).filter(d=>Number.isFinite(+d));}
function rebuildIdentities(){
 identities.clear();idsByToken.clear();redactions=[];
 for(const [siteIndex,key] of Object.keys(sites).entries()){
  const data=sources.get(key)?.data;if(!data)continue;
  data.students.forEach((p,index)=>{
   const id=key+':'+p.id,token='s'+siteIndex+'-'+index,alias='学生 '+String(index+1).padStart(2,'0');
   identities.set(id,{token,alias,index});idsByToken.set(token,id);
   if(p.name)redactions.push([String(p.name),alias]);
  });
 }
 redactions.sort((a,b)=>b[0].length-a[0].length);
}
function displayName(person){return showNames?person.name:identities.get(person.id)?.alias||'学生';}
function tokenFor(id){return identities.get(id)?.token||'';}
function privateText(value){
 let text=String(value??'');if(showNames)return text;
 for(const [name,alias] of redactions)text=text.split(name).join(alias);
 return text;
}
const safe=value=>esc(privateText(value));
function privateHtml(value){
 if(showNames)return value;
 for(const [name,alias] of redactions)value=value.split(esc(name)).join(esc(alias));
 return value;
}
function visibleModel(){
 const students=model.students.map(person=>({...person,name:displayName(person)}));
 return {...model,students,byStudent:new Map(students.map(person=>[person.id,person]))};
}
function metricButton(label,value,unit,note,action){
 return '<div><button type="button" class="metric-link" '+action+'><span>'+label+'</span><b>'+value+'<small> '+unit+'</small></b><p>'+note+'</p><em>查看对应记录 </em></button></div>';
}
function stats(){
 const c=evidence.coverage,r=evidence.records;
 return '<div class="numbers">'+
 metricButton('记录覆盖学生',c.active+'<small class="metric-denominator"> / '+c.total+'</small>','人','至少一条有效成绩 / 本次已读取在册','data-roster-filter="scored"')+
 metricButton('有效成绩记录',r.scored,'条','保留已评分记录，缺测与已排除项不计','data-record-kind="scored"')+
 metricButton('口写四项评分记录',r.fourCriteria,'份','包含本题对应的四项评分','data-record-kind="rubric"')+
 metricButton('可作同类对照',c.paired,'人','不同日期 · 同规格新题','data-roster-filter="paired"')+'</div>';
}
function statusButtons(subject){
 const statusCounts={improved:subject.rising,support:subject.falling,mixed:subject.mixed,stable:subject.stable,unpaired:subject.unpaired};
 return '<div class="status-counts">'+Object.entries(statusCounts).map(([status,count])=>'<button type="button" data-subject-filter="'+subject.key+'" data-roster-filter="'+status+'"><i class="status-dot '+status+'" aria-hidden="true"></i><span>'+names[status]+'</span><b>'+count+'</b></button>').join('')+'</div>';
}
function subjectEvidence(){
 return '<div class="subject-grid">'+evidence.subjects.map(subject=>{
  const group=subject.representative;
  let comparison='<div class="subject-empty"><strong>本期暂无同类训练对照</strong><p>需要不同日期、同规格的新题成绩。</p></div>';
  if(group){
   const eligible=group.eligible&&group.n>=5;
   const measure=eligible?'<strong class="change '+(group.deltaMedian>0?'positive':group.deltaMedian<0?'negative':'neutral')+'">'+deltaText(group.deltaMedian,group.metric)+'</strong><span>个人首末变化的中位数</span>':'<strong class="small-sample">已有 '+group.n+' 人可对照</strong><span>不足 5 人，仅列个人记录</span>';
   const pair=eligible?'<p class="median-pair">各人首日成绩中位数 '+scoreText(group.firstMedian,group.metric)+' <span aria-hidden="true">→</span> 各人末日 '+scoreText(group.lastMedian,group.metric)+'</p>':'';
   comparison='<button type="button" class="comparison-summary" data-group-subject="'+subject.key+'" data-group-index="0"><span class="comparison-label">本期主要训练对照</span>'+measure+pair+'<p class="group-label">'+safe(group.label)+'</p><p class="group-meta">'+group.n+' 人 · '+esc(group.firstDate)+' 至 '+esc(group.lastDate)+'</p><p class="group-meta">'+safe(group.source||'来源未登记')+(group.denominator?' · 每份 '+group.denominator+' 题':'')+'</p><em>核对首末成绩 </em></button>';
  }
  const more=subject.groups.length>1?'<details class="other-groups"><summary>其余 '+(subject.groups.length-1)+' 组同类对照</summary>'+subject.groups.slice(1).map((g,i)=>'<button type="button" data-group-subject="'+subject.key+'" data-group-index="'+(i+1)+'"><span>'+safe(g.label)+'</span><b>'+g.n+' 人</b></button>').join('')+'</details>':'';
  return '<article class="subject-card"><header><h3>'+subject.label+'</h3><button class="link" type="button" data-subject-filter="'+subject.key+'" data-roster-filter="paired">'+subject.paired+' 人可对照</button></header>'+comparison+statusButtons(subject)+more+'</article>';
 }).join('')+'</div><p class="evidence-footnote">同规格按科目、题型、题数、来源和评分依据分组；不同学生的首末日期可以不同。同题重做可在档案中查看，不纳入新题对照。</p>';
}
function countLink(value,label,attrs){return '<button type="button" class="link" '+attrs+'>'+value+' '+label+'</button>';}
function renderPath(){
 $('path-practice').innerHTML='<p>'+countLink(evidence.records.total,'条训练记录','data-record-kind="all"')+'；其中 '+countLink(evidence.records.pending,'条待评分','data-record-kind="pending"')+'。</p>';
 $('path-feedback').innerHTML='<p>'+countLink(evidence.records.fourCriteria,'份口写四项评分','data-record-kind="rubric"')+'。具体评语在原作业中查看。</p>';
 $('path-growth').innerHTML='<p>'+countLink(evidence.coverage.paired,'名学生已有同类对照','data-roster-filter="paired"')+'，可逐人查看成绩变化。</p>';
}
function latestComparison(person){
 const keys=model.subject==='all'?subjectKeys:[model.subject];
 return keys.flatMap(key=>person.subjects[key].comparisons.map(comparison=>({key,comparison}))).sort((a,b)=>b.comparison.last.date.localeCompare(a.comparison.last.date)||subjectKeys.indexOf(a.key)-subjectKeys.indexOf(b.key)||a.comparison.group.localeCompare(b.comparison.group))[0];
}
function registeredTarget(person){
 const raw=person.target;
 const value=typeof raw==='number'?raw:typeof raw==='string'&&/^\d(?:\.\d)?$/.test(raw.trim())?Number(raw):null;
 return Number.isFinite(value)&&value>0&&value<=9?value:null;
}
function scoringFocus(person){
 const rows=person.records.filter(record=>record.metric&&['writing','speaking'].includes(record.subject)&&Object.keys(record.criteria).length).sort((a,b)=>b.date.localeCompare(a.date)||(b.order||0)-(a.order||0));
 const record=rows[0];if(!record)return null;
 const values=Object.entries(record.criteria),lowest=Math.min(...values.map(([,score])=>score));
 const items=values.filter(([,score])=>score===lowest).map(([key])=>criterionNames[key]||key);
 return {record,lowest,items,note:values.length===1?'该次仅记录这一项评分':items.length===values.length?'该次各项同分':'该次较低分项'};
}
function focusMarkup(person){
 const focus=scoringFocus(person);
 if(!focus)return '<div class="case-focus"><span class="case-field-label">本次评分关注项</span><p class="muted">当前筛选下暂无口写分项评分。</p></div>';
 return '<div class="case-focus"><span class="case-field-label">本次评分关注项</span><p><strong>'+safe(focus.items.join('、'))+' '+fmt(focus.lowest)+' 分</strong></p><p class="case-focus-note">'+esc(focus.record.date)+' · '+labels[focus.record.subject]+' · '+esc(focus.note)+'</p><p class="case-focus-source">'+safe(focus.record.title||focus.record.paper||'练习')+'</p></div>';
}
function profileFacts(person){
 const target=registeredTarget(person);
 return '<div class="profile-facts"><div><span>已登记学习目标</span><strong>'+(target===null?'尚未登记':'雅思 '+fmt(target)+' 分')+'</strong></div><div><span>本期有效成绩</span><strong>'+person.scoredCount+' 条</strong></div><div><span>同类训练对照</span><strong>'+person.pairedCount+' 组</strong></div></div>';
}
function renderCases(){
 const candidates=people,size=3,registered=people.filter(person=>registeredTarget(person)!==null).length;
 $('goals-summary').innerHTML='<button type="button" class="link" data-roster-filter="targeted">已登记学习目标 '+registered+' / '+people.length+' 人</button><span>按已保存的个人目标统计</span>';
 casePage=Math.max(0,Math.min(casePage,Math.ceil(candidates.length/size)-1));
 const rows=candidates.slice(casePage*size,(casePage+1)*size);
 $('cases').innerHTML=rows.length?'<div class="case-grid">'+rows.map(person=>{
  const latest=latestComparison(person),record=person.latest,identity=identities.get(person.id),target=registeredTarget(person);
  let detail='';
  if(latest){
   const c=latest.comparison;
   detail='<div class="case-comparison"><span class="case-field-label">最近同类训练对照</span><p class="case-subject">'+labels[latest.key]+' · '+safe(c.scope)+'</p><div class="case-values"><span><small>'+esc(c.first.date)+'</small><strong>'+scoreText(c.first.value,c.metric)+'</strong></span><span class="case-arrow" aria-hidden="true">→</span><span><small>'+esc(c.last.date)+'</small><strong>'+scoreText(c.last.value,c.metric)+'</strong></span></div><p class="case-change">'+deltaText(c.delta,c.metric)+'</p><p class="case-source">'+safe(c.source||'来源未登记')+(c.denominator?' · 每份 '+c.denominator+' 题':'')+'</p></div>';
  }else if(record){
   detail='<div class="case-comparison"><span class="case-field-label">最近一次训练成绩</span><p class="case-subject">'+labels[record.subject]+' · '+safe(record.title||record.paper||'练习')+'</p><div class="case-values"><span><small>'+esc(record.date)+'</small><strong>'+scoreText(record.value,record.metric)+'</strong></span></div><p class="case-source">'+safe(record.source||'来源未登记')+'</p><p class="case-unpaired">本期尚无两天的同类新题成绩。</p></div>';
  }else{
   detail='<div class="case-comparison case-no-record"><span class="case-field-label">阶段成绩</span><p>本期暂无有效成绩。</p><p class="case-unpaired">可调整日期查看此前记录。</p></div>';
  }
  return '<button type="button" class="case-card" data-student="'+esc(identity?.token||'')+'" data-open-records><div class="case-top"><span>'+esc(person.classId)+' · 名单序号 '+String((identity?.index||0)+1).padStart(2,'0')+'</span><span class="status-tag '+person.status+'">'+names[person.status]+'</span></div><h3>'+esc(displayName(person))+'</h3><div class="case-registration"><div><span class="case-field-label">已登记学习目标</span><strong>'+(target===null?'尚未登记':'雅思 '+fmt(target)+' 分')+'</strong></div><div><span class="case-field-label">本期有效成绩</span><strong>'+person.scoredCount+' 条</strong></div></div>'+detail+focusMarkup(person)+'<div class="case-bottom"><span>学生培养档案</span><span>查看详细记录</span></div></button>';
 }).join('')+'</div>'+(candidates.length>size?'<div class="pages"><span>按名单顺序 · '+(casePage*size+1)+'—'+Math.min((casePage+1)*size,candidates.length)+' / '+candidates.length+' 人</span><button type="button" data-case-step="-1" '+(!casePage?'disabled':'')+'>上一组</button><button type="button" data-case-step="1" '+((casePage+1)*size>=candidates.length?'disabled':'')+'>下一组</button></div>':''):'<p class="empty-state">当前没有可读取的学生名单。</p>';
}
function renderClasses(){
 $('classes').innerHTML='<div class="table-scroll"><table><thead><tr><th>班级</th><th>在册</th><th>有成绩</th><th>可对照</th><th>有进步</th><th>有回落</th><th>有升有降</th><th>持平</th><th>不能比较</th></tr></thead><tbody>'+model.classes.map(c=>{
  const members=people.filter(p=>p.classId===c.id),counts={all:members.length,scored:members.filter(p=>p.scoredCount>0).length,paired:members.filter(p=>p.pairedCount>0).length,...Object.fromEntries(Object.keys(names).map(key=>[key,members.filter(p=>p.status===key).length]))};
  return '<tr><th><button type="button" class="link" data-class="'+esc(c.id)+'">'+esc(c.id)+'</button></th>'+['all','scored','paired','improved','support','mixed','stable','unpaired'].map(key=>'<td><button type="button" class="number-link" data-class-filter="'+esc(c.id)+'" data-roster-filter="'+key+'">'+counts[key]+'</button></td>').join('')+'</tr>';
 }).join('')+'</tbody></table></div>';
}
function render(){
 const {from,to}=bounds(),classId=$('class').value,subject=$('subject').value;
 const custom=$('period').value==='custom';for(const n of document.querySelectorAll('.date-filter'))n.hidden=!custom;
 const invalid=custom&&(!from||!to||from>to);
 const items=sourceStates(),warnings=items.filter(s=>s.warning);
 $('warnings').innerHTML=invalid?'<p>请填写有效的开始和结束日期。</p>':warnings.map(s=>'<p>'+esc(sites[s.key][0])+' · '+esc(s.warning)+'</p>').join('');
 const dates=refreshTimes(items);
 updated=dates.length?new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hour12:false}).format(new Date(Math.min(...dates.map(d=>+d)))):'';
 $('fresh').textContent=loading?'正在读取各班…':updated?'数据更新于 '+updated:'暂未读到成绩';
 const periodText=$('period').value==='all'?'全部日期':from+' 至 '+to;
 $('period-label').textContent=[classId||'25 级各班',labels[subject],periodText].join(' · ');
 const usable=!invalid&&items.some(s=>s.data);for(const id of ['class-section','subject-section','pathway-section','cases-section','students-section'])$(id).hidden=!usable;
 document.querySelector('.report-nav').hidden=!usable;
 $('print').disabled=!usable||loading;$('refresh').disabled=loading;
 if(!usable){model=null;evidence=null;people=[];$('summary').innerHTML=invalid?'':loading?'<p class="loading-state">正在读取班级记录…</p>':'<p class="empty-state">暂时没有可读取的班级资料。刷新后可重试。</p>';$('sources').textContent='';$('print-note').textContent='';for(const id of ['subject-evidence','cases','goals-summary','classes','students','student-detail','path-practice','path-feedback','path-growth'])$(id).textContent='';delete $('student-detail').dataset.owner;closeRecords();return;}
 rebuildIdentities();
 const students=[],points=[];
 for(const s of items){if(!s.data)continue;const prefix=s.key+':';
  for(const p of s.data.students)students.push({...p,id:prefix+p.id});
  for(const p of s.data.points)points.push({...p,student:prefix+p.student});
 }
 model=buildProgress(students,points,{from,to,subject,...(classId?{classIds:[classId]}:{})});people=model.students;
 evidence=buildTeachingEvidence(model,{subject});
 $('period-label').textContent=[classId||('25 级 '+model.classes.length+' 个班'),people.length+' 名已读取在册学生',labels[subject],periodText].join(' · ');
 $('summary').innerHTML=stats();$('subject-evidence').innerHTML=subjectEvidence();renderPath();renderCases();renderClasses();
 $('sources').innerHTML='<p><strong>覆盖与记录。</strong>记录覆盖指本期至少有一条有效成绩的学生。训练记录不含缺测与已排除项；有效成绩不含待评分。口写四项评分记录只统计本题对应四项分数齐全的有效成绩，不据此推断评语是否完整。</p><p><strong>比较与分组。</strong>比较学生本人在不同日期第一次做同类新题的成绩。词汇区分翻译方向；听读区分题型、题数、来源及评分依据；口写也按题型与评分依据分组。同题重做、缺测、待评分及已排除的记录不参加首末对照。</p><p><strong>变化与人数。</strong>只出现上升归为“有进步”，只出现下降归为“有回落”，同时出现上升和下降归为“有升有降”；有对照且均不变归为“持平”。分科卡片按本科判断，班级表按当前科目筛选判断。样本最多组以人数优先、固定顺序处理并列；不足 5 人只呈现个人记录，不计算班级变化概括。</p><p><strong>中位数。</strong>变化中位数取每名学生首末变化的中位数，不是前后两组中位数相减。各人的首末日期可能不同。不同试卷难度可能不同，这些数据展示训练表现，不能单独证明能力提升由某一种教学方法造成。</p><p><strong>姓名显示。</strong>姓名显示设置仅影响本页；查看权限沿用教师账号规则。打印使用当前姓名显示设置。</p><div class="source-list">'+items.map(s=>'<p><span>'+esc(sites[s.key].join('、'))+'</span><span>'+esc(s.warning||(s.data?'来源已读取':'更新中'))+'</span></p>').join('')+'</div>';
 $('print-note').textContent='统计期间 '+periodText+' · '+(classId||'已读取各班')+' · '+labels[subject]+' · '+(showNames?'显示姓名':'汇报模式：姓名已隐藏')+'。'+(warnings.length?'部分来源暂未完整读取，统计以本次可用记录为准。':'');
 renderRoster();if(recordView)renderRecords(false);
}
function rosterMatches(person,status){return !status||status==='all'||person.status===status||status==='scored'&&person.scoredCount>0||status==='paired'&&person.pairedCount>0||status==='targeted'&&registeredTarget(person)!==null;}
function renderRoster(){
 if(!model)return;
 const detail=$('student-detail'),owner=tokenFor(selected);const keep=detail.dataset.owner===owner?new Set([...detail.querySelectorAll('details[open]')].map(el=>el.querySelector('summary')?.textContent)):new Set();
 const term=$('search').value.trim().toLowerCase(),status=$('status').value;
 const list=people.filter(p=>(displayName(p)+' '+p.classId+' '+String((identities.get(p.id)?.index||0)+1).padStart(2,'0')).toLowerCase().includes(term)&&rosterMatches(p,status));
 const size=12;searchPage=Math.max(0,Math.min(searchPage,Math.ceil(list.length/size)-1));
 const slice=list.slice(searchPage*size,(searchPage+1)*size);
 $('students').innerHTML=slice.length?'<div class="student-list">'+slice.map(s=>'<button type="button" class="student-card" data-student="'+esc(tokenFor(s.id))+'" aria-pressed="'+(s.id===selected)+'"><span><b>'+esc(displayName(s))+'</b><small>'+esc(s.classId)+'</small></span><em class="status-tag '+s.status+'">'+esc(names[s.status]||'还不能比较')+'</em></button>').join('')+'</div>'+'<div class="pages"><span>符合条件 '+list.length+' 人</span>'+(list.length>size?'<button type="button" data-step="-1" '+(!searchPage?'disabled':'')+'>上一页</button><span>'+ (searchPage+1)+' / '+Math.ceil(list.length/size)+'</span><button type="button" data-step="1" '+((searchPage+1)*size>=list.length?'disabled':'')+'>下一页</button>':'')+'</div>':'<p class="empty-state">没有找到符合条件的学生。</p>';
 const member=model.byStudent.get(selected);
 if(!member){selected='';detail.innerHTML='';delete detail.dataset.owner;return;}
 const shown=visibleModel(),priority=studentPriority(shown,member.id);
 detail.innerHTML=privateHtml('<div class="student-head"><div><p class="eyebrow">'+esc(member.classId)+(registeredTarget(member)!==null?' · 已登记目标 '+fmt(registeredTarget(member))+' 分':' · 学习目标尚未登记')+'</p><h2>'+esc(displayName(member))+'的培养档案</h2></div><div class="tools">'+(member.classId==='25-17'?'<a class="button" href="/portal/#homework">查看班级作业</a>':'')+'<button type="button" data-print-student>打印个人报告</button></div></div>'+profileFacts(member)+focusMarkup(member)+renderStudentProgress(shown,selected,priority));
 detail.dataset.owner=tokenFor(selected);for(const el of detail.querySelectorAll('details'))if(keep.has(el.querySelector('summary')?.textContent))el.open=true;
}
function recordScore(record){
 if(!record.metric)return stateNames[record.state]||'未评分';
 const raw=record.raw?fmt(record.raw[0])+' / '+fmt(record.raw[1])+' 题':'';
 return [raw,scoreText(record.value,record.metric)].filter(Boolean).join(' · ');
}
function clearRecordMarkup(){
 for(const id of ['record-title','record-note','record-rows'])$(id).textContent='';
}
function closeRecords(){recordView=null;$('record-evidence').hidden=true;clearRecordMarkup();}
function renderRecords(scroll=true){
 if(!recordView||!model)return;
 const view=recordView;
 if(view.kind==='group'){
  const subject=evidence.subjects.find(s=>s.key===view.subject),group=subject?.groups.find(g=>g.key===view.groupKey);
  if(!group){closeRecords();return;}
  const rows=people.map(person=>({person,comparison:person.subjects[view.subject].comparisons.find(c=>c.group===group.key)})).filter(row=>row.comparison);
  $('record-title').textContent=labels[view.subject]+' · 同规格组首末核对';
  $('record-note').textContent=privateText(group.label)+'。每一行都是同一学生首日与末日的新题记录；点击“查看原记录”可展开个人档案。';
  $('record-rows').innerHTML='<div class="table-scroll"><table><thead><tr><th>学生</th><th>首日记录</th><th>末日记录</th><th>变化</th><th>原记录</th></tr></thead><tbody>'+rows.map(({person,comparison:c})=>'<tr><th>'+esc(displayName(person))+'<small>'+esc(person.classId)+'</small></th><td>'+esc(c.first.date)+'<br><strong>'+scoreText(c.first.value,c.metric)+'</strong><small>'+safe(c.first.records.map(r=>r.title||r.paper||'练习').join('；'))+'</small></td><td>'+esc(c.last.date)+'<br><strong>'+scoreText(c.last.value,c.metric)+'</strong><small>'+safe(c.last.records.map(r=>r.title||r.paper||'练习').join('；'))+'</small></td><td>'+deltaText(c.delta,c.metric)+'</td><td><button type="button" class="link" data-student="'+esc(tokenFor(person.id))+'" data-open-records>查看原记录</button></td></tr>').join('')+'</tbody></table></div>';
 }else{
  const titles={all:'本期训练记录',scored:'本期有效成绩记录',rubric:'本期口写四项评分记录',pending:'本期待评分记录'};
  const rows=people.flatMap(person=>person.records.filter(record=>view.kind==='scored'?!!record.metric:view.kind==='rubric'?hasFourCriteria(record):view.kind==='pending'?record.state==='pending':!['absent','excluded'].includes(record.state)).map(record=>({person,record})));
  const pageSize=40,totalPages=Math.max(1,Math.ceil(rows.length/pageSize));view.page=Math.min(Math.max(0,view.page||0),totalPages-1);
  $('record-title').textContent=titles[view.kind]||'记录核对';$('record-note').textContent='共 '+rows.length+' 条 · '+(showNames?'当前显示姓名':'姓名已隐藏')+' · 点击学生可查看完整成长档案。';
  const visible=rows.slice(view.page*pageSize,(view.page+1)*pageSize);
  $('record-rows').innerHTML=visible.length?'<div class="table-scroll"><table><thead><tr><th>日期</th><th>学生</th><th>练习与科目</th><th>成绩 / 四项评分</th><th>来源与状态</th></tr></thead><tbody>'+visible.map(({person,record:r})=>'<tr><td>'+esc(r.date)+'</td><th><button type="button" class="link" data-student="'+esc(tokenFor(person.id))+'" data-open-records>'+esc(displayName(person))+'</button><small>'+esc(person.classId)+'</small></th><td>'+labels[r.subject]+' · '+safe(r.title||r.paper||'练习')+'<small>'+safe(r.scope)+'</small></td><td>'+esc(recordScore(r))+(Object.keys(r.criteria).length?'<small>'+safe(Object.entries(r.criteria).map(([k,v])=>k+' '+fmt(v)).join(' · '))+'</small>':'')+'</td><td>'+safe(r.source||'来源未登记')+'<small>'+esc(stateNames[r.state]||r.state)+(r.repeat?' · 同题重做':'')+'</small></td></tr>').join('')+'</tbody></table></div>'+(rows.length>pageSize?'<div class="pages"><button type="button" data-record-step="-1" '+(!view.page?'disabled':'')+'>上一页</button><span>'+ (view.page+1)+' / '+totalPages+'</span><button type="button" data-record-step="1" '+(view.page>=totalPages-1?'disabled':'')+'>下一页</button></div>':''):'<p class="empty-state">当前筛选下没有这类记录。</p>';
 }
 $('record-evidence').hidden=false;if(scroll)$('record-evidence').scrollIntoView({block:'start',behavior:'auto'});
}
async function refresh(){
 if(loading)return;loading=true;render();
 await Promise.all(Object.keys(sites).map(async key=>{
  const prev=sources.get(key);
  try{
   const response=await bankFetch('/api/school-growth?site='+key,{cache:'no-store'});
   if(!response.ok)throw Error('未能读取本次数据');
   const data=await response.json();if(!Array.isArray(data.students)||!Array.isArray(data.points))throw Error('班级资料格式异常');
   sources.set(key,{key,data,warning:data.warning||''});
  }catch{sources.set(key,{key,data:prev?.data,warning:prev?.data?'连接中断，保留上次读取的记录。':'暂时无法读取，未计入本次汇总。'});}
 }));
 loading=false;render();
}
function printReport(personal){
 document.body.classList.toggle('personal-print',!!personal);
 if(personal){for(const el of $('student-detail').querySelectorAll('details:not([open])')){el.dataset.openForPrint='1';el.open=true;}}
 else{const method=document.querySelector('.method');if(!method.open){method.dataset.openForPrint='1';method.open=true;}}
 window.print();
}
$('class').insertAdjacentHTML('beforeend',Object.values(sites).flat().map(k=>'<option>'+esc(k)+'</option>').join(''));
const requestedClass=new URLSearchParams(location.search).get('class');
$('class').value=requestedClass==='all'?'':Object.values(sites).flat().includes(requestedClass)?requestedClass:'25-17';
for(const key of Object.keys(sites))sources.set(key,{key});
$('from').value=localDay(-29);$('to').value=localDay();
for(const id of ['period','class','subject','from','to'])$(id).addEventListener('change',()=>{searchPage=0;casePage=0;selected='';closeRecords();render();});
$('refresh').onclick=refresh;$('print').onclick=()=>printReport(false);
$('privacy').onclick=()=>{
 showNames=!showNames;$('privacy').setAttribute('aria-pressed',String(!showNames));$('privacy').textContent=showNames?'显示姓名 · 点击隐藏':'汇报模式 · 已隐藏姓名';
 $('privacy-note').textContent=showNames?'姓名已显示；档案与打印同步显示姓名。':'姓名已隐藏；档案与打印同步使用学生编号。';
 $('search').value='';$('search').placeholder=showNames?'学生姓名或班级':'学生编号或班级';clearRecordMarkup();render();
};
$('close-records').onclick=closeRecords;
window.addEventListener('afterprint',()=>{document.body.classList.remove('personal-print');for(const el of document.querySelectorAll('[data-open-for-print]')){el.open=false;delete el.dataset.openForPrint;}});
$('search').oninput=$('status').onchange=()=>{searchPage=0;selected='';renderRoster();};
$('report').addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 if(button.dataset.rosterFilter){
  if(button.dataset.subjectFilter)$('subject').value=button.dataset.subjectFilter;
  if(button.dataset.classFilter)$('class').value=button.dataset.classFilter;
  $('status').value=button.dataset.rosterFilter==='all'?'':button.dataset.rosterFilter;$('search').value='';selected='';searchPage=0;casePage=0;closeRecords();render();$('students-section').scrollIntoView({block:'start',behavior:'auto'});$('status').focus({preventScroll:true});
 }
 if(button.dataset.class){$('class').value=button.dataset.class;selected='';searchPage=0;casePage=0;closeRecords();render();}
 if(button.dataset.student){
  selected=idsByToken.get(button.dataset.student)||'';renderRoster();
  if(button.hasAttribute('data-open-records')){const details=$('student-detail').querySelector('.school-person-records');if(details)details.open=true;}
  $('student-detail').scrollIntoView({block:'start',behavior:'auto'});
 }
 if(button.dataset.step){searchPage+=Number(button.dataset.step);renderRoster();}
 if(button.dataset.caseStep){casePage+=Number(button.dataset.caseStep);renderCases();}
 if(button.dataset.recordKind){recordView={kind:button.dataset.recordKind,page:0};renderRecords();}
 if(button.dataset.groupSubject){const group=evidence.subjects.find(s=>s.key===button.dataset.groupSubject)?.groups[Number(button.dataset.groupIndex)];if(group){recordView={kind:'group',subject:button.dataset.groupSubject,groupKey:group.key};renderRecords();}}
 if(button.dataset.recordStep&&recordView){recordView.page+=Number(button.dataset.recordStep);renderRecords(false);}
 if(button.hasAttribute('data-print-student'))printReport(true);
});
try{
 const r=await bankFetch('/api/me'),who=r.ok?await r.json():null;
 if(!who||who.name!=='zac'||who.role!=='admin'){
  $('access').innerHTML=who?'此报告仅向 Zac 开放。':'请先使用 Zac 教师账号登录。 <a href="/portal/#home">班级登录</a>';
 }else{
  $('access').hidden=true;$('report').hidden=false;await refresh();
  setInterval(()=>{if(!document.hidden)void refresh();},120000);
 }
}catch{$('access').textContent='暂时无法确认账号，请刷新重试。';}

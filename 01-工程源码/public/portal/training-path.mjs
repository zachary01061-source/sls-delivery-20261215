import {personalGoal,rawTarget} from './growth-goal.mjs';
import {validResultEvents,isExcludedResult,isExcludedBand} from './result-policy.mjs';
import {rawResult,gradeForResult,classroomListeningBasis,classroomReferenceBasis} from './raw-results.mjs';
import {observedSection} from './reading-report.mjs';
import {bankRecommendations} from './bank-recommendations.mjs';
import {weeklyFoundations} from './weekly-foundations.mjs';
import {rubricItems} from './rubric-feedback.mjs';
import {mockScores} from './mock-scores.mjs';

const skills={listening:'听力',reading:'阅读',writing:'写作',speaking:'口语'};
const types={...skills,listeningset:'听力',readingset:'阅读',vocabulary:'词汇',dictation:'听写',weekly:'词汇打卡',synonym:'同义替换',ideas:'观点复习',material:'资料学习',vocab10k:'词汇量'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=n=>Number.isFinite(n)?String(Number(n.toFixed(2))):'—';
const subject=r=>({listeningset:'listening',readingset:'reading'}[r.type]||r.type);
function day(raw){
  if(!raw)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;
  const ms=Date.parse(raw);
  return Number.isFinite(ms)?new Date(ms+8*3600000).toISOString().slice(0,10):'';
}
function offset(d,days){return new Date(Date.parse(d+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);}
function weekStart(d){return offset(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));}
function inRange(d,range){return d&&(!range.from||d>=range.from)&&(!range.to||d<=range.to);}
const descending=(a,b)=>b.date.localeCompare(a.date)||String(b.record.seq||b.record.createdAt||'').localeCompare(String(a.record.seq||a.record.createdAt||''),undefined,{numeric:true});

function observations(data,name,range){
  const events=validResultEvents((data.events||[]).filter(e=>e.name===name),data.catalog);
  const markings=new Map(events.filter(e=>e.kind==='marking'&&e.marking).map(e=>[e.attemptId,e.marking]));
  const attempts=events.filter(e=>e.kind==='attempt').map(r=>({...r,marking:markings.get(r.id)||r.marking}));
  const history=(data.history||[]).filter(r=>r.name===name).map(r=>({...r,source:'历史报告'}));
  const candidates=[...history,...attempts].flatMap(record=>{
    const date=day(record.trainingDate||record.createdAt);
    if(isExcludedResult(record,data.catalog)||!inRange(date,range)||record.absent||record.status==='absent'||!record.type)return [];
    return [{record,date,raw:rawResult(record),grade:gradeForResult(record,data.catalog||[])}];
  }).sort(descending);
  const parts=new Set(candidates.flatMap(({record})=>(record.parts||[]).map(p=>p.attemptId).filter(Boolean)));
  const seen=new Set();
  return candidates.filter(({record:r,date,raw,grade})=>{
    // An assembled paper and the attempts for its constituent passages share one result.
    if(parts.has(r.id))return false;
    const partIds=(r.parts||[]).map(p=>p.attemptId).filter(Boolean).sort();
    const key=partIds.length?'parts/'+partIds.join('|'):r.id||[r.type,r.unitId,r.title,date].join('|');
    if(seen.has(key))return false;
    if(!raw&&!grade&&!['completed','submitted','pending','queued'].includes(r.status)&&!r.submissionText&&!r.recording)return false;
    seen.add(key);return true;
  });
}
function modeOf(row){
  if(!row.grade)return row.raw?'实做题数':row.record.marking?.status==='completed'?'已批改':'已提交';
  if(row.grade.basis===classroomListeningBasis)return classroomListeningBasis;
  if(row.grade.basis===classroomReferenceBasis)return row.grade.trainingLabel+' · '+classroomReferenceBasis;
  if(row.grade.basis==='分段预估')return '分段练习 · 整卷预估';
  if(row.grade.basis==='教师评分')return '单次练习评分';
  return row.grade.basis==='原报告'?'阅读报告分':'整卷实测 · '+row.grade.basis;
}
function inputSummary(row){
  const raw=row.raw?row.raw.correct+'/'+row.raw.total+' 题':'';
  return [raw,row.grade?.label?row.grade.label+' 分':''].filter(Boolean).join(' · ')||'已记录';
}
function comparisonKey(row,catalog){
  if(!row.raw)return '';
  const r=row.record,skill=subject(r);
  if(row.grade?.basis==='分段预估'||row.grade?.basis===classroomListeningBasis){
    const section=observedSection(r,skill,catalog);
    return section?[skill,section.part,section.total,section.repeatPart1Count||1].join('/'):'';
  }
  if(row.raw.total===40&&row.grade)return skill+'/40/'+row.grade.basis;
  return r.unitId?[skill,r.unitId,row.raw.total].join('/'):'';
}
function acrossWeeks(rows,catalog){
  for(const current of rows){
    const key=comparisonKey(current,catalog),week=weekStart(current.date);
    if(!key)continue;
    const previous=rows.find(r=>r.date<week&&comparisonKey(r,catalog)===key);
    if(previous){
      const diff=current.raw.correct-previous.raw.correct;
      return previous.date+'《'+previous.record.title+'》答对 '+previous.raw.correct+'/'+previous.raw.total+' 题，'+
        current.date+'《'+current.record.title+'》答对 '+current.raw.correct+'/'+current.raw.total+' 题，'+
        (diff===0?'两次答对题数相同。':(diff>0?'这次多答对 ':'这次少答对 ')+Math.abs(diff)+' 题。');
    }
  }
  return '';
}
function gapText(value,goal){
  return Number.isFinite(value)?(value>=goal?'已达 '+goal.toFixed(1):'差 '+format(goal-value)+' 分'):'待测';
}
const fullGrade=g=>g&&g.basis!==classroomListeningBasis&&g.basis!=='分段预估'&&g.basis!=='教师评分'&&
  (g.basis!==classroomReferenceBasis||g.fullPaper===true)&&Number.isFinite(g.band);
const rubric={TA:'任务完成',TR:'任务回应',CC:'连贯与衔接',LR:'词汇',GRA:'语法',FC:'流利度与连贯性',P:'发音'};
function relatedMaterial(subject,skill){
  if(!skill)return '';
  const term=String(skill).replace(/题$/,'');
  if(term.length<2)return '';
  for(const week of [...weeklyFoundations].reverse()){
    const item=week.materials.find(m=>m.subject===subject&&(m.title+m.practice+week.bridge).includes(term));
    if(item)return '可回看资料第 '+week.week+' 周《'+item.title+'》。';
  }
  return '';
}

export function buildTrainingPath(data,name,range={}){
  const rows=observations(data,name,range);
  const subjectExams=(data.targetsData?.profiles?.[name]?.exams||[]).filter(e=>inRange(day(e.date),range)).map(e=>({...e,...mockScores({...e,...e.validSections}).validSections}))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const usable=score=>Number.isFinite(score)&&score>=0&&score<=9&&!isExcludedBand(score);
  const mocks=subjectExams.filter(e=>e.analysisOverallEligible!==false&&Object.keys(skills).every(k=>usable(e[k])));
  const mock=mocks[0];
  const overall=mock?Math.round(Object.keys(skills).reduce((s,k)=>s+mock[k],0)/2)/2:null;
  const weeks=new Map();
  const add=(date,item)=>{
    const start=weekStart(date);
    if(!weeks.has(start))weeks.set(start,{start,end:offset(start,6),records:[],mocks:[]});
    weeks.get(start)[item.record?'records':'mocks'].push(item);
  };
  for(const r of rows)add(r.date,r);
  for(const m of mocks)add(day(m.date),m);
  const registered=data.targetsData?.profiles?.[name]?.target;
  const target=personalGoal(registered);
  const subjects=Object.keys(skills).map(key=>{
    const candidates=rows.filter(r=>subject(r.record)===key);
    const single=candidates.find(r=>fullGrade(r.grade)||r.grade?.basis==='教师评分');
    const projection=candidates.find(r=>r.grade?.basis==='分段预估'||r.grade?.basis===classroomListeningBasis||
      r.grade?.basis===classroomReferenceBasis&&!r.grade.fullPaper);
    const subjectMock=subjectExams.find(e=>usable(e[key]));
    const useMock=subjectMock&&(!single||day(subjectMock.date)>=single.date);
    const band=useMock?subjectMock[key]:single?.grade.band;
    const source=useMock?subjectMock.date+' · 模考':single?single.date+' · '+modeOf(single):'';
    const counts=key==='reading'||key==='listening';
    const full=counts?candidates.find(x=>x.raw?.total===40&&!x.record.practiceOnly&&!x.record.practiceSkill&&(x.grade||x.record.readingFullSet||x.record.listeningFullSet||['readingset','listeningset'].includes(x.record.type))):null;
    const value=counts?full?.raw.correct:band,goal=counts?rawTarget(key,target):target;
    return {key,band,source,single,full,projection,latest:candidates[0],counts,value,goal,met:Number.isFinite(value)&&value>=goal};
  });
  const recs=bankRecommendations(rows.map(r=>r.record),data.catalog||[]);
  return {target,registered,rows,weeks:[...weeks.values()].sort((a,b)=>b.start.localeCompare(a.start)),change:acrossWeeks(rows,data.catalog||[]),subjects,mock,passed:subjects.filter(s=>s.met).length,overall,recs};
}

function nextSteps(path){
  const target=path.target;
  return path.subjects.map(s=>{
    const kind=s.key,rec=path.recs.find(r=>r.type===kind),title=skills[kind];
    if(kind==='reading'||kind==='listening'){
      const paperLine=s.goal;
      const unit=rec?(rec.focus||rec.skill):'';
      const task=rec?'先练《'+rec.title+'》的'+(unit||'对应题型')+'。':'先完成一次限时'+title+'整卷。';
      const count=s.full?.raw.correct;
      const checkpoint=count!=null&&count<paperLine?Math.min(paperLine,count+2):paperLine;
      const milestone=count==null?'先做一套 40 题整卷，记录第一次成绩。':count>=paperLine?'下一套整卷争取再次答对至少 '+paperLine+' 题。':'下次整卷可先争取答对 '+checkpoint+' 题，目标是 '+paperLine+' 题。';
      return {title,task,milestone,material:relatedMaterial(kind,rec?.skill),url:rec?.drillUrl||rec?.url||('/reading/index.html#'+(kind==='reading'?'library':'listening')),basis:rec?.wrong?'「'+(rec.skill||unit)+'」已判 '+rec.total+' 题，错 '+rec.wrong+' 题。':''};
    }
    const latestMark=s.single?.record.marking;
    const criteria=rubricItems(latestMark).map(c=>({name:c.name||c.key,score:c.score??c.band})).filter(c=>Number.isFinite(c.score)&&c.score>=0&&c.score<=9).sort((a,b)=>a.score-b.score);
    const weak=criteria[0],criterion=rubric[weak?.name]||weak?.name;
    const task=kind==='writing'?'自选一道写作题，限时完成一篇作文。':'自选一道 Part 1 练习，按题分段录音。';
    const checkpoint=weak?Math.max(weak.score,Math.min(target,weak.score+0.5)):null;
    return {title,task,basis:weak?'最近一次「'+criterion+'」评分 '+weak.score.toFixed(1)+'。':'',
      milestone:weak?'下次练习可先争取「'+criterion+'」达到 '+checkpoint.toFixed(1)+' 分，再按这一项复评。':'提交作业，等批改后查看四项评分和修改意见。',
      url:'/'+kind+'/week.html'};
  });
}
function foundationList(){
  return '<details class="path-foundations"><summary>各资料周的课程如何衔接</summary><p class="subtle">下列周号采用原始课程资料的编号。上方的个人作答按实际日期归周。</p>'+weeklyFoundations.map(w=>'<article><strong>资料第 '+esc(w.week)+' 周　'+esc(w.focus)+'</strong><p>'+esc(w.bridge)+'</p><ul>'+w.materials.map(m=>'<li>'+esc(m.title)+(m.practice?' · '+esc(m.practice):'')+'</li>').join('')+'</ul></article>').join('')+'</details>';
}
export function renderTrainingPath(data,name,range={},showGoals=true){
  if(!name)return '';
  const p=buildTrainingPath(data,name,range);
  const evidence=p.weeks.map(w=>{
    const kinds=new Map();for(const r of w.records){const k=types[r.record.type]||'其他训练';kinds.set(k,(kinds.get(k)||0)+1);}
    const label=[...kinds].map(([k,n])=>k+' '+n).concat(w.mocks.length?['四科模考 '+w.mocks.length]:[]).join(' · ');
    const sourceCounts=new Map();
    for(const {record:r} of w.records){const k=r.source==='历史报告'?'导入报告':r.offline?'线下登记':'线上作答';sourceCounts.set(k,(sourceCounts.get(k)||0)+1);}
    const provenance=[...sourceCounts].map(([k,n])=>k+' '+n+' 次').join(' · ');
    return '<details class="path-week"><summary><strong>'+esc(w.start)+' 至 '+esc(w.end.slice(5))+'</strong><span>'+esc(label)+'</span></summary>'+(provenance?'<p class="subtle">'+esc(provenance)+'</p>':'')+'<ul>'+w.records.map(r=>'<li><strong>'+esc(r.record.title||types[r.record.type]||'训练')+'</strong> · '+esc(r.date.slice(5))+' · '+esc(modeOf(r))+' · '+esc(inputSummary(r))+'</li>').join('')+w.mocks.map(m=>'<li>'+esc(m.date)+' · '+esc(m.batch||m.source||'四科模考')+' · '+Object.keys(skills).map(k=>skills[k]+' '+m[k].toFixed(1)).join(' / ')+'</li>').join('')+'</ul></details>';
  }).join('');
  const goal=p.mock?'最近一次四科模考总分 '+p.overall.toFixed(1)+'，对照 '+p.target.toFixed(1)+' 分，'+gapText(p.overall,p.target)+'。':'四科总分要等四项模考成绩齐全后计算。';
  const state='已达到 '+p.passed+' / 4 项训练目标';
  const statuses=milestoneCards(p);
  const steps=nextSteps(p).map(s=>'<li><strong>'+s.title+'</strong><div>'+(s.basis?'<p>'+esc(s.basis)+'</p>':'')+'<p>'+esc(s.task)+'</p>'+(s.material?'<p class="subtle">'+esc(s.material)+'</p>':'')+'<p class="subtle">'+esc(s.milestone)+'</p>'+(typeof s.url==='string'&&/^\/(?!\/)/.test(s.url)&&!s.url.includes('\\')?'<a class="linkbtn" href="'+esc(s.url)+'">去练习 →</a>':'')+'</div></li>').join('');
  const progress=p.change?'<p>'+esc(p.change)+'</p>':p.weeks.length?'<p class="subtle">还需要两个不同周、同口径的成绩来比较跨周变化。</p>':'';
  return '<section class="panel stage-path" data-training-path>'+(showGoals?'<h2>'+esc(name)+'的训练目标</h2><h3>'+esc(state)+'</h3><div class="path-scores">'+statuses+'</div><p>'+esc(goal)+'</p><h3>下一次练什么</h3>':'<h2>下一次练什么</h2><p>'+esc(goal)+'</p>')+'<ul class="path-steps">'+steps+'</ul><details><summary>各周训练与变化</summary>'+progress+(evidence||'<p>还没有可比较的记录。</p>')+foundationList()+'</details></section>';
}
function milestoneCards(path){
 return path.subjects.map(s=>{
  const current=Number.isFinite(s.value)?(s.counts?s.value+' / 40':s.value.toFixed(1)+' 分'):'待测';
  const missing=s.goal-s.value;
  const gap=!Number.isFinite(s.value)?(s.counts?'完成一套 40 题卷':'等待作业评分'):s.met?'已达到目标':s.counts?'还差 '+missing+' 题':'还差 '+missing.toFixed(1)+' 分';
  const source=s.counts?s.full?.date:s.source;
  const brief=s.counts&&s.projection?.raw&&(!s.full||s.projection.date>s.full.date)?'<small>'+esc(s.projection.date+' 本次实做 '+s.projection.raw.correct+'/'+s.projection.raw.total+' 题，'+([classroomListeningBasis,classroomReferenceBasis].includes(s.projection.grade.basis)?s.projection.grade.basis:'模型估分')+' '+s.projection.grade.label)+'</small>':'';
  return '<div><span>'+skills[s.key]+' · 目标 '+(s.counts?s.goal+'/40':s.goal.toFixed(1))+'</span><strong>'+current+'</strong><small>'+esc(gap)+(source?' · '+esc(source):'')+'</small>'+(Number.isFinite(s.band)?'<small>距 '+path.target.toFixed(1)+' 分：'+esc(gapText(s.band,path.target))+'</small>':'')+brief+'</div>';
 }).join('');
}
export function studentGoalsOverview(data,name,showLink=true){
 const path=buildTrainingPath(data,name);
 if(showLink){
   const score=path.mock&&Number.isFinite(path.overall)?path.overall.toFixed(1)+' 分':'暂无完整模考成绩';
   return '<section class="growth-goal"><div><h2>雅思'+(path.registered?'目标':'参考目标')+' <strong>'+path.target.toFixed(1)+'</strong></h2><p>最近一次完整模考　'+esc(score)+'</p></div><button class="soft" data-page="profile">查看成长档案 →</button></section>';
 }
 return '<section class="panel stage-path"><div class="section-head"><h2>'+esc(showLink?'我的阶段目标':name+'的阶段目标')+' · '+path.target.toFixed(1)+' 分'+(path.registered?'':'（参考）')+'</h2>'+(showLink?'<button class="soft" data-page="profile">查看趋势与训练建议 →</button>':'')+'</div><div class="path-scores">'+milestoneCards(path)+'</div></section>';
}

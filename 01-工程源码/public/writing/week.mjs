import {bankTitle} from '../portal/bank-brand.mjs';
import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {attachPromptPrint} from '../portal/prompt-print.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {trialProductive} from '../portal/trial-productive.mjs';
import {trialDateOK} from '../portal/trial-date.mjs';
import {renderPublishedFeedback} from '../portal/rubric-feedback.mjs';
import {weeklyQuota,savedAttempt,settledAttempt} from '../portal/weekly-receipt.mjs';
import './editor-clipboard.mjs';
import {attachExamHighlights} from '../reading/exam-highlights.mjs';
import {weeklyWriting,writingStatus,writingWordCount as words} from './tasks.mjs';
import {writingHints} from './hints.mjs';
import {writingOutline} from './outlines.mjs';
import {findIdeaHints} from '/ideas/hints.mjs';

const root=document.querySelector('#workspace'),params=new URLSearchParams(location.search),trial=params.get('trial'),requested=params.get('attempt');
const entry=/^\d+$/.test(params.get('entry')||'')?params.get('entry'):null;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=value=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
const kind=query=>query==='task2'?'task2':'task1';
const marks=new Map(),versions=new Map(),inFlight=new Set();
let mobilePane='question',timer=null;
const previewText=new Map();
let me,week,attempts=[],tasks,receipt,key=kind(params.get('task')),renderSeq=0;
const editing=()=>tasks[key];
async function api(path,body,signal){
  const opts={method:body===undefined?'GET':'POST',cache:'no-store',signal};
  if(body!==undefined){opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(body);}
  const res=await fetch('/api/'+path,opts);
  if(res.status===401){
    const requested=new URLSearchParams(location.search).get('task');
    const dest=new URLSearchParams({writing:['task1','task2'].includes(requested)?requested:'week'});
    if(trial)dest.set('trial',trial);
    if(params.has('attempt'))dest.set('attempt',params.get('attempt'));
    if(entry)dest.set('entry',entry);
    location.replace('/portal/index.html?'+dest);
    throw Error('请先登录。');
  }
  let data={};try{data=await res.json();}catch{}
  if(!res.ok)throw Object.assign(Error(data.error||data.message||'服务暂时无法访问，请重试。'),{status:res.status,data});
  return data;
}
function matching(task){
  return attempts.filter(a=>a.type==='writing'&&a.unitId===task.id).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
}
function selectedRecord(){
  if(receipt)return receipt;
  const task=editing(),records=matching(task);
  return records.find(a=>a.id===versions.get(task.id))||records[0]||null;
}
const storage=id=>'sls-week-writing:'+me.name+':'+id;
function draft(task){
  try{return JSON.parse(localStorage.getItem(storage(task.id)))||{};}catch{return {};}
}
function saveDraft(task,text){
  const old=draft(task);
  const row={text,id:old.text===text&&old.id?old.id:crypto.randomUUID(),started:old.started||Date.now()};
  try{localStorage.setItem(storage(task.id),JSON.stringify(row));}catch{}
  return row;
}
const clockKey=task=>'sls-writing-time:'+me.name+':'+task.id;
function storedTime(task){
  try{return Math.max(0,Number(localStorage.getItem(clockKey(task)))||0);}catch{return 0;}
}
function usedTime(){
  return timer?timer.base+(timer.since===null?0:Math.max(0,performance.now()-timer.since)):0;
}
function pauseTimer(){
  if(!timer||timer.since===null)return;
  timer.base=Math.round(usedTime());timer.since=null;
  try{localStorage.setItem(clockKey(timer.task),String(Math.max(storedTime(timer.task),timer.base)));}catch{}
}
function updateClock(){
  const el=document.querySelector('#writing-clock');if(!el||!timer)return;
  const seconds=Math.floor(usedTime()/1000);
  el.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function startClock(task){
  pauseTimer();timer=null;
  const record=selectedRecord(),writing=!record;
  if(me.role!=='admin'){
    const base=writing?storedTime(task):Math.max(0,Number(record.durationSec)||0)*1000;
    timer={task,base,since:writing&&!document.hidden?performance.now():null};updateClock();
  }
}
function countLabel(text,task){
  return words(text)+' 词 / 至少 '+task.minimumWords+' 词';
}
function hintPanel(task){
  const hints=writingHints(task,key);
  const refs=key==='task2'?'<details class="references"><summary>查阅相关观点</summary><div id="idea-hints" aria-live="polite">正在查找…</div></details>':'';
  return '<section class="panel"><h2>'+(key==='task1'?'读图提示':'逻辑链提示')+'</h2>'+hints.map(h=>'<details><summary>'+esc(h.label)+'</summary><p>'+esc(h.text)+'</p></details>').join('')+refs+'</section>';
}
function lesson(task){
  if(key!=='task1')return '';
  return '<section class="panel"><h2>课前学习 · '+esc(task.chart.kind)+'</h2><p>'+esc(task.notes[0])+'</p><h3>本课词汇</h3><dl class="vocabulary">'+task.vocabulary.map(([term,meaning])=>'<div><dt lang="en">'+esc(term)+'</dt><dd>'+esc(meaning)+'</dd></div>').join('')+'</dl></section>';
}
function outlinePanel(task){
  const outline=writingOutline(task);
  if(!outline)return '';
  const paragraphs=outline.map(([heading,prompt,example])=>
    '<li><h3>'+esc(heading)+'</h3><p>'+esc(prompt)+'</p><blockquote lang="en">'+esc(example)+'</blockquote></li>'
  ).join('');
  return '<section class="panel outline"><details><summary>四段范文框架</summary><p class="outline-note">每段附英文示例。'+
    (task.chart?'对照图表，选出支持这一段的细节，用自己的话描述。':'这里展示一种写法。你可以采取不同立场，并为它提供依据。')+
    '</p><ol>'+paragraphs+'</ol></details></section>';
}
function taskPanel(task){
  const figure=key==='task1'?'<figure class="source-chart"><a href="'+esc(task.chart.src)+'" target="_blank" rel="noopener"><img src="'+esc(task.chart.src)+'" alt="'+esc(task.chart.title+' · '+task.chart.kind)+'"></a><figcaption>练习图表 · <a href="'+esc(task.chart.src)+'" target="_blank" rel="noopener">放大查看 ↗</a></figcaption><details><summary>图表文字说明</summary><p lang="en">'+esc(task.chart.facts)+'</p></details></figure>':'';
  return '<section class="panel problem"><p class="task-label" lang="en">Writing Task '+(key==='task1'?1:2)+'</p><h2>'+esc(task.title.split(' · ').at(-1))+'</h2><div class="fact"><span>建议 '+task.minutes+' 分钟</span><span>至少 '+task.minimumWords+' 词</span></div><p class="prompt" lang="en">'+esc(task.prompt)+'</p>'+figure+(key==='task2'?'<p class="metadata">校内原创题目 · <a href="https://www.yaquan.site/writing-select" target="_blank" rel="noopener">公开写作题型目录 ↗</a></p>':'')+'</section>';
}
function markWritingPrompt(task){
  const problem=root.querySelector('.problem');
  const zones=new Map([['prompt',problem.querySelector('.prompt')]]);
  const facts=problem.querySelector('.source-chart details p');
  if(facts)zones.set('chart-text',facts);
  const store=storage(task.id)+':highlights',session={};
  try{session.highlightRanges=JSON.parse(localStorage.getItem(store))||{};}catch{}
  const hint=document.createElement('small');hint.className='prompt-mark-hint';hint.setAttribute('role','status');
  hint.textContent='长按或右键可标记题干。再次长按或右键可取消。';
  zones.get('prompt').after(hint);
  attachExamHighlights(problem,session,task.id,()=>{
    try{localStorage.setItem(store,JSON.stringify(session.highlightRanges));}
    catch{hint.textContent='本机存储不可用，标注只保留在当前页面。';}
  },message=>{hint.textContent=message;},zones);
}
function scoreCard(record){
  const m=marks.get(record.id)||record.marking||{status:'submitted'};
  if(m.status==='completed'&&m.source==='teacher'){
    return '<section class="panel grade"><h2>教师评分</h2>'+renderPublishedFeedback(m)+'</section>';
  }
  const extra=m.status==='unavailable'?'暂时无法同步最新成绩，请稍后刷新。':'';
  return '<section class="panel grade"><h2>教师评分</h2><p role="status">已交卷，等待老师批改。</p>'+(extra?'<p class="notice">'+extra+'</p>':'')+'<button class="btn secondary" type="button" id="retry-mark" '+(inFlight.has(record.id)?'disabled':'')+'>刷新成绩</button></section>';
}
function submissionPanel(task){
  const teacher=me.role==='admin';
  const rec=selectedRecord(),records=matching(task);
  if(rec){
    const options=records.length>1?'<label class="mini">选择提交记录<select class="history" id="version">'+records.map((a,i)=>'<option value="'+esc(a.id)+'" '+(rec.id===a.id?'selected':'')+'>'+esc(date(a.createdAt)+(i===0?' · 最近提交':''))+'</option>').join('')+'</select></label>':'';
    return '<section class="panel"><h2>已交作文</h2>'+options+'<p class="mini">'+esc(date(rec.createdAt))+'　·　'+words(rec.submissionText||'')+' 词</p><div class="saved-text" lang="en">'+esc(rec.submissionText)+'</div><p class="mini">这份作文已提交。</p></section><div id="mark-card">'+scoreCard(rec)+'</div>';
  }
  const d=teacher?{}:draft(task),text=teacher?(previewText.get(task.id)||''):(d.text??'');
  return '<form id="essay" class="panel editor"><header class="editor-heading"><div><h2><label for="response">'+(teacher?'教师预览':rec?'修改作文':'我的作文')+'</label></h2><small data-writing-input-notice role="status">请直接输入英文正文。</small></div><span class="mini" id="draft-status">'+(d.text?'本机草稿':'')+'</span></header>'+
    '<textarea lang="en" id="response" aria-describedby="wordcount" required maxlength="30000" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Write your answer here…">'+esc(text)+'</textarea>'+
    '<footer class="editor-foot"><div><span class="count-label">英文词数</span><output id="wordcount" for="response" aria-live="off">'+countLabel(text,task)+'</output></div><div class="actions">'+
    (teacher?'<a class="btn secondary" href="/reviews/index.html">打开教师批改台 ↗</a>':'<button class="btn" id="submit-essay">提交作文</button>')+
    '</div></footer><p class="notice" role="status" id="submit-status"></p></form>';
}
function tabList(){
  if(trial!==null)return '';
  const state=writingStatus(attempts,week.weekKey);
  return '<nav class="tabs" role="tablist" aria-label="写作任务">'+['task1','task2'].map(k=>{
    const st=state[k],latest=st.attempt,mark=latest&&marks.get(latest.id);
    const label=mark?.source==='teacher'&&mark.status==='completed'?mark.overall+' 分':st.label;
    return '<button type="button" role="tab" data-key="'+k+'" aria-selected="'+(k===key)+'"><span class="tabtext">'+(k==='task1'?'Task 1　小作文':'Task 2　大作文')+'</span><small>'+esc((st.task.required?'本周必做':'选做')+' · '+(me.role==='admin'?'教师预览':label))+'</small></button>';
  }).join('')+'</nav>';
}
async function refreshHints(task,ticket){
  if(key!=='task2')return;
  const slot=document.querySelector('#idea-hints');if(!slot)return;
  try{
    const found=await findIdeaHints(task.title.split(' · ').at(-1),2);
    if(ticket!==renderSeq||!slot.isConnected)return;
    slot.innerHTML=found.length?found.map(idea=>'<article class="related-idea"><h3>'+esc(idea.topic)+'</h3><p><b>论点</b>　'+esc(idea.argument.claim)+'</p><p><b>How · 作用机制</b>　'+esc(idea.reasoning[0].zh)+'</p><p><b>What · 具体情景</b>　'+esc(idea.reasoning[1].zh)+'</p><p><b>Why · 为什么支持论点</b>　'+esc(idea.argument.why)+'</p><a href="/ideas/week.html?topic='+idea.id+'" target="_blank" rel="noopener">看英文表达和适用条件 ↗</a></article>').join(''):'<p>可以用本题的四段范文框架整理思路。</p>';
  }catch{if(slot.isConnected)slot.textContent='暂时无法读取观点库，请使用上面的四步提示。';}
}
function render(){
  const ticket=++renderSeq,task=editing();
  root.dataset.pane=mobilePane;
  root.innerHTML='<div class="exam-bar"><div class="opening"><h1>'+(trial!==null?'每日写作':'本周写作')+'</h1><p>'+esc(week.weekKey)+(trial!==null?'':' 至 '+esc(week.endDate))+'</p></div>'+tabList()+
    '<div class="timing"><span>'+(me.role==='admin'?'教师预览':'本题用时')+'</span><b id="writing-clock" role="timer">'+(me.role==='admin'?'—':'00:00')+'</b></div></div>'+
    '<nav class="pane-switch" aria-label="切换写作区域"><button type="button" data-pane="question" aria-controls="question-pane">题目与图表</button><button type="button" data-pane="answer" aria-controls="work-pane">我的作答</button></nav>'+
    '<div class="columns" role="tabpanel"><section class="scroll-pane question-pane" id="question-pane" tabindex="0" aria-label="题目与学习资料">'+taskPanel(task)+outlinePanel(task)+lesson(task)+hintPanel(task)+'</section><section class="scroll-pane" id="work-pane" tabindex="0" aria-label="作答与教师评分">'+submissionPanel(task)+'</section></div>';
  function switchPane(pane){
    mobilePane=pane;root.dataset.pane=pane;
    root.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===pane)));
  }
  root.querySelectorAll('.pane-switch button').forEach(b=>b.onclick=()=>switchPane(b.dataset.pane));
  if(me.role==='admin'&&!requested){
    attachPromptPrint(root.querySelector('.exam-bar'),{
      title:'Writing Task '+(key==='task1'?'1':'2')+' · '+task.title.split(' · ').at(-1),
      sections:[{paragraphs:['建议 '+task.minutes+' 分钟 · 至少 '+task.minimumWords+' 词',task.prompt]}],
      image:task.chart
    });
  }
  switchPane(mobilePane);startClock(task);markWritingPrompt(task);
  root.querySelectorAll('[data-key]').forEach(button=>button.onclick=()=>{
    key=kind(button.dataset.key);mobilePane='question';history.replaceState(null,'','?task='+key);render();loadSavedGrade();
  });
  const edit=document.querySelector('#response');
  if(edit){
    edit.oninput=()=>{
      if(me.role==='admin')previewText.set(task.id,edit.value);
      else{saveDraft(task,edit.value);document.querySelector('#draft-status').textContent='本机草稿';}
      document.querySelector('#wordcount').textContent=countLabel(edit.value,task);
    };
    document.querySelector('#essay').onsubmit=e=>{e.preventDefault();if(me.role!=='admin')void submitEssay(task,edit);};
  }
  const rec=selectedRecord();
  const version=document.querySelector('#version');if(version)version.onchange=()=>{versions.set(task.id,version.value);render();loadSavedGrade();};
  bindScoreButton();void refreshHints(task,ticket);
}
function bindScoreButton(){
  const button=document.querySelector('#retry-mark');if(!button)return;
  const rec=selectedRecord();if(!rec)return;
  button.onclick=()=>void updateGrade(rec);
}
function refreshGradePanel(record){
  if(selectedRecord()?.id!==record.id)return;
  const card=document.querySelector('#mark-card');if(!card)return;
  card.innerHTML=scoreCard(record);bindScoreButton();
  const tab=document.querySelector('[data-key="'+key+'"] small');
  const m=marks.get(record.id);
  if(tab&&m?.source==='teacher'&&m.status==='completed'&&matching(editing())[0]?.id===record.id)tab.textContent=(editing().required?'本周必做':'选做')+' · '+m.overall+' 分';
}
async function updateGrade(record){
  if(me.role==='admin'||inFlight.has(record.id))return;
  inFlight.add(record.id);
  refreshGradePanel(record);
  try{
    const m=await api('marking/'+encodeURIComponent(record.id)+(receipt&&entry?'?entry='+entry:''),undefined,AbortSignal.timeout(15000));
    marks.set(record.id,m.status==='completed'&&m.source==='teacher'?m:{status:'pending'});
  }catch{
    if(!marks.has(record.id)&&record.marking?.source!=='teacher')marks.set(record.id,{status:'unavailable'});
  }finally{inFlight.delete(record.id);refreshGradePanel(record);}
}
function loadSavedGrade(){
  const record=selectedRecord();if(me.role==='admin'||!record)return;
  void updateGrade(record);
}
async function submitEssay(task,editor){
  const text=editor.value.trim(),button=document.querySelector('#submit-essay'),status=document.querySelector('#submit-status');
  if(selectedRecord()||button.disabled)return;
  if(!text||!words(text)){status.textContent='请先填写英文作文。';editor.focus();return;}
  const previous=draft(task),d=previous.text===editor.value&&previous.id?previous:saveDraft(task,editor.value);
  const durationSec=Math.max(0,Math.floor(usedTime()/1000));
  button.disabled=true;editor.readOnly=true;status.textContent='正在交卷…';
  try{
    const current=await api('me');if(current.name!==me.name){location.replace('/');return;}
    const result=await api('attempts',{id:d.id,accountName:me.name,unitId:task.id,type:'writing',title:task.title,status:'submitted',items:[],submissionText:text,durationSec});
    const record=result.attempt;if(!record||record.id!==d.id)throw Error('未收到交卷回执，请重试。');
    if(!attempts.some(a=>a.id===record.id))attempts.unshift(record);
    versions.set(task.id,record.id);
    if(timer?.task.id===task.id){pauseTimer();timer=null;}
    try{localStorage.removeItem(storage(task.id));localStorage.removeItem(clockKey(task));}catch{}
    render();
  }catch(error){
    try{const prior=await settledAttempt(error.data);if(prior){if(!attempts.some(a=>a.id===prior.id))attempts.unshift(prior);versions.set(task.id,prior.id);render();loadSavedGrade();return;}}catch(failure){error=failure;}
    if(error.data?.retryId){try{localStorage.setItem(storage(task.id),JSON.stringify({...d,id:error.data.retryId}));}catch{}}if(status.isConnected){status.textContent='交卷未完成。'+error.message;button.disabled=false;editor.readOnly=false;}}
}
async function init(){
  try{
    me=await api('me');
    if(requested!==null){
      if(!/^[\w-]{1,180}$/.test(requested))throw Error('提交编号无效。');
      const record=await savedAttempt(requested);
      if(record?.type!=='writing'||(entry&&String(record.seq)!==entry))throw Error('找不到这份作文。');
      receipt=record;document.title=bankTitle(record.title+' · 已交作文');
      const back=document.querySelector('header a[data-class-return]');
      if(hasBankHome(me)){back.href='/trial/index.html#bank';back.textContent='返回自选题库';}
      root.innerHTML='<article class="writing-receipt"><section class="panel"><h1>'+esc(record.title)+'</h1><p class="mini">'+esc(date(record.createdAt))+' · '+words(record.submissionText||'')+' 词</p><h2>已交作文</h2><div lang="en" class="saved-text">'+esc(record.submissionText)+'</div></section><div id="mark-card">'+scoreCard(record)+'</div><p><a class="back" href="/reading/index.html#writing">返回写作题库</a></p></article>';
      bindScoreButton();loadSavedGrade();return;
    }
    if(hasBankHome(me)&&trial===null){location.replace('/reading/index.html#writing');return;}
    if(trial!==null){
      if((!me.dailyPractice&&me.role!=='admin')||!trialDateOK(trial,me.today))throw Error('这项每日写作作业不可用。');
      const task=trialProductive(trial).writing;
      week={weekKey:trial};key=task.taskKind;tasks={[key]:task};
      const back=document.querySelector('header a[data-class-return]');
      back.href='/trial/index.html?day='+trial;back.textContent='返回当日练习';
      document.title=bankTitle('每日写作 · '+trial);
    }else{
      week=await api('week');tasks=weeklyWriting(week.weekKey);
      if(!new URLSearchParams(location.search).has('task'))key=tasks.task1.required?'task1':'task2';
    }
    if(me.role!=='admin'){
      const [history,...quotas]=await Promise.all([api('attempts'),...Object.values(tasks).map(task=>weeklyQuota('writing',task.id,week.weekKey))]);
      attempts=history.attempts||[];
      for(const quota of quotas)if(quota?.lastAttemptId&&!attempts.some(a=>a.id===quota.lastAttemptId))attempts.push(await savedAttempt(quota.lastAttemptId));
    }
    render();loadSavedGrade();
  }catch(error){root.innerHTML='<div class="panel"><h1>写作作业暂未载入</h1><p>'+esc(error.message)+'</p><button class="btn" id="reload">重试</button></div>';document.querySelector('#reload').onclick=()=>location.reload();}
}
window.addEventListener('pagehide',pauseTimer);
setInterval(updateClock,1000);
document.addEventListener('visibilitychange',()=>{
  if(!me||me.role==='admin'||!tasks)return;
  if(document.hidden)pauseTimer();else startClock(editing());
});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&me&&tasks)api('me').then(a=>{if(a.name!==me.name)location.replace('/');else loadSavedGrade();}).catch(()=>{});});
setInterval(()=>{if(document.visibilityState==='visible'&&me&&(tasks||receipt))loadSavedGrade();},15000);
void init();

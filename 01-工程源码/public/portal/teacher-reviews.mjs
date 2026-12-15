import {bankFetch as fetch} from './bank-session.mjs';
import {trialProductiveUnit} from './trial-productive.mjs';
import {weeklyWriting,writingWordCount} from '/writing/tasks.mjs';

const root=document.querySelector('#desk');
const names={TA:'任务完成情况',TR:'任务回应',CC:'连贯与衔接',LR:'词汇资源',GRA:'语法多样性与准确性',FC:'流利度与连贯性',P:'发音'};
const states={pending:'未批改',draft:'草稿',published:'已发布'};
const subjects={writing:'写作',speaking:'口语'};
const url=new URL(location.href);
const filters={name:url.searchParams.get('name')||'',type:url.searchParams.get('type')||'',status:url.searchParams.get('status')||''};
const rows=new Map(), edits=new Map(), requests=new Map();
let visible=[],next=null,active=Number(url.searchParams.get('attemptSeq'))||null,roster=[],loadId=0,actor=null,saving=false;
let previewAccounts=[];
const $=selector=>root.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const formatDate=value=>value?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value)):'';
const opt=(value,label,selected)=>'<option value="'+esc(value)+'" '+(selected===value?'selected':'')+'>'+esc(label)+'</option>';
function badge(status){return '<span class="tag '+esc(status)+'">'+esc(states[status]||'未批改')+'</span>';}
async function api(path,payload){
  const res=await fetch('/api/'+path,{method:payload?'POST':'GET',cache:'no-store',credentials:'same-origin',...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
  if(res.status===401||res.status===403){root.replaceChildren();location.replace('/');throw Error('请使用教师账户登录。');}
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw Object.assign(Error(data.error||'载入失败，请重试。'),{status:res.status});
  return data;
}
function mount(){
  root.innerHTML='<div class="topline"><h1>教师批改台</h1><div><a class="btn secondary" href="/portal/index.html#rubrics">口写评分趋势</a> <button class="btn secondary" id="refresh" type="button">刷新作业</button></div></div>'+
    '<div class="filters"><label>学生<select data-filter="name"></select></label><label>科目<select data-filter="type">'+opt('','全部科目',filters.type)+Object.entries(subjects).map(([v,n])=>opt(v,n,filters.type)).join('')+'</select></label><label>批改状态<select data-filter="status">'+opt('','全部状态',filters.status)+Object.entries(states).map(([v,n])=>opt(v,n,filters.status)).join('')+'</select></label></div>'+
    '<div class="workspace"><aside class="queue"><div class="queue-heading"><h2>作业列表</h2><span class="subtle" id="count"></span></div><div class="queue-list" id="queue"></div><button type="button" id="more" class="btn secondary more" hidden>载入更多</button><p class="subtle" role="status" id="queue-notice"></p></aside><div id="detail"></div></div>';
  showNames();
  root.querySelectorAll('[data-filter]').forEach(el=>el.onchange=()=>{filters[el.dataset.filter]=el.value;active=null;syncUrl();void refresh();});
  $('#refresh').onclick=()=>void refresh();
  $('#more').onclick=()=>void refresh(true);
}
function syncUrl(){
  const query=new URLSearchParams();
  for(const [k,v] of Object.entries(filters))if(v)query.set(k,v);
  if(active)query.set('attemptSeq',String(active));
  history.replaceState(null,'',location.pathname+(query.size?'?'+query:''));
}
function showNames(){
  const el=$('[data-filter="name"]');
  const seen=new Set([...roster,...[...rows.values()].map(r=>r.name),filters.name].filter(n=>n&&!previewAccounts.includes(n)));
  el.innerHTML=opt('','全班学生',filters.name)+[...seen].map(v=>opt(v,v,filters.name)).join('')+
    previewAccounts.map(name=>opt(name,name+'（测试账号）',filters.name)).join('');
}
function matches(row){
  return (!filters.name||row.name===filters.name)&&(!filters.type||row.type===filters.type)&&(!filters.status||(filters.status==='published'?Boolean(row.published):row.status===filters.status));
}
async function refresh(append=false){
  if(saving)return;
  const ticket=++loadId,params=new URLSearchParams();
  Object.entries(filters).forEach(([key,value])=>{if(value)params.set(key,value);});
  if(append&&next!=null)params.set('before',String(next));
  const notice=$('#queue-notice');notice.textContent='正在读取…';
  $('#more').disabled=true;
  try{
    const data=await api('reviews?'+params);
    if(ticket!==loadId)return;
    const entries=data.reviews||[];
    entries.forEach(row=>rows.set(row.attemptSeq,row));
    visible=append?[...new Set([...visible,...entries.map(row=>row.attemptSeq)])]:entries.map(row=>row.attemptSeq);
    next=data.next??null;
    if(active&&!visible.includes(active)&&!append){
      const detail=await api('reviews?attemptSeq='+active);
      if(ticket!==loadId)return;
      const row=detail.reviews?.[0];
      if(row&&previewAccounts.includes(row.name)&&!filters.name){
        filters.name=row.name;return refresh();
      }
      if(row&&matches(row)){rows.set(row.attemptSeq,row);visible.unshift(row.attemptSeq);}else active=null;
    }
    active=active||visible[0]||null;
    showNames();queue();showDetail();notice.textContent='';syncUrl();
  }catch(error){if(ticket===loadId)notice.textContent=error.message;}
  finally{if(ticket===loadId)$('#more').disabled=false;}
}
function queue(){
  $('#count').textContent=visible.length+' 份'+(next==null?'':'已载入');
  $('#more').hidden=next==null;
  $('#queue').innerHTML=visible.length?visible.map(seq=>{
    const r=rows.get(seq);
    return '<button type="button" class="task" data-seq="'+seq+'" aria-current="'+(seq===active)+'"><span class="item-head"><strong>'+esc(r.name)+'</strong>'+badge(r.status)+'</span><span class="title">'+esc(r.title)+'</span><span class="subtle">'+esc(subjects[r.type])+' · '+esc(formatDate(r.createdAt))+(r.exclusionReason==='band'?' · 低于 2.5，未计入统计':'')+(edits.has(seq)?' · 尚未保存':'')+'</span></button>';
  }).join(''):'<p class="empty">这个筛选条件下暂无作业。</p>';
  $('#queue').querySelectorAll('[data-seq]').forEach(el=>el.onclick=()=>{
    if(saving)return;
    active=Number(el.dataset.seq);syncUrl();queue();showDetail();
    if(matchMedia('(max-width:760px)').matches)$('#detail').scrollIntoView({block:'start'});
  });
}
function codes(r){
  if(Array.isArray(r.criteriaCodes)&&r.criteriaCodes.length===4)return r.criteriaCodes;
  return r.type==='speaking'?['FC','LR','GRA','P']:[r.taskKind==='task1'?'TA':'TR','CC','LR','GRA'];
}
function publishedDetails(pub){
  return '<details class="published-summary"><summary>学生当前可见 · '+esc(pub.overall)+' 分'+(pub.publishedAt?' · '+esc(formatDate(pub.publishedAt)):'')+'</summary><ol>'+pub.criteria.map(c=>'<li>'+esc(names[c.name]||c.name)+'　'+esc(c.score)+(c.evidence?'<p class="summary-read">'+esc(c.evidence)+'</p>':'')+(c.suggestion?'<p class="summary-read">'+esc(c.suggestion)+'</p>':'')+'</li>').join('')+'</ol>'+(pub.summary?'<p class="summary-read">'+esc(pub.summary)+'</p>':'')+'</details>';
}
function workPanel(r){
  const wk=/^weekly-writing-(\d{4}-\d{2}-\d{2})-(task[12])$/.exec(r.unitId);
  const task=wk?weeklyWriting(wk[1])[wk[2]]:trialProductiveUnit(r.type,r.unitId);
  const chart=task?.chart, prompt=r.taskPrompt||task?.prompt||'';
  const recording=r.recording?.url;
  const playback=typeof recording==='string'&&recording.startsWith('/api/recordings/')?'<audio controls preload="none" src="'+esc(recording)+'"></audio>':'';
  return '<article class="panel"><div class="identity"><b>'+esc(r.name)+'</b>'+badge(r.status)+'</div><h2>'+esc(r.title)+'</h2><p class="time">'+esc(subjects[r.type])+' · '+esc(formatDate(r.createdAt))+' 提交'+(r.type==='writing'?' · '+writingWordCount(r.submissionText)+' 词':'')+'</p>'+
    (prompt||chart?'<details class="source" open><summary>查看题目'+(chart?'与图表':'')+'</summary><p class="prompt" lang="en">'+esc(prompt)+'</p>'+(chart?'<a href="'+esc(chart.src)+'" target="_blank" rel="noopener"><img src="'+esc(chart.src)+'" alt="'+esc(chart.title)+'">放大题图 ↗</a>':'')+'</details>':'')+
    '<section class="response"><h3>'+ (r.type==='speaking'?'口语作答':'学生原文')+'</h3>'+playback+(r.submissionText?'<div class="copy" lang="en">'+esc(r.submissionText)+'</div>':(!playback?'<p class="unwritten">这份作业没有可读取的正文或录音。</p>':''))+'</section></article>';
}
function showDetail(message=''){
  const r=rows.get(active),slot=$('#detail');
  if(!r){slot.innerHTML='<div class="panel empty">选择一份作业开始批改。</div>';return;}
  const edit=edits.get(active)||r.draft||r.published||{criteria:[],summary:''};
  const fields=codes(r).map(code=>{
    const c=edit.criteria?.find(c=>c.name===code)||{};
    const detailsOpen=c.evidence||c.suggestion;
    return '<div class="criterion"><label for="score-'+code+'">'+esc(names[code]||code)+' · '+esc(code)+'</label><input id="score-'+code+'" type="number" inputmode="decimal" min="0" max="9" step="0.5" placeholder="0–9" data-code="'+esc(code)+'" value="'+esc(c.score??'')+'"><details '+(detailsOpen?'open':'')+'><summary>分项评语</summary><label>作答依据<textarea id="evidence-'+code+'" maxlength="4000">'+esc(c.evidence||'')+'</textarea></label><label>修改建议<textarea id="suggestion-'+code+'" maxlength="4000">'+esc(c.suggestion||'')+'</textarea></label></details></div>';
  }).join('');
  slot.innerHTML=workPanel(r)+'<section class="panel editor"><div class="topline"><h2>教师评分</h2><p class="overall">总分　<b id="overall">—</b> / 9</p></div><p class="subtle scale">每项可打 0 至 9 分，按 0.5 分递增。</p>'+
    (r.published?publishedDetails(r.published):'')+
    '<form id="grade" novalidate><div class="grades">'+fields+'</div><label>总评<textarea id="summary" maxlength="8000" placeholder="写下反馈或下一次训练建议（选填）">'+esc(edit.summary||'')+'</textarea></label><div class="buttons"><button class="btn secondary" type="submit" value="draft">保存草稿</button><button class="btn" type="submit" value="publish">'+(r.published?'重新发布成绩':'发布成绩')+'</button></div><div class="status-line" role="status"><span id="result"></span><button type="button" id="load-latest" class="btn secondary" hidden>读取最新版本</button></div></form></section>';
  const form=$('#grade');
  updateOverall();
  $('#result').textContent=message||(edits.has(active)?'有尚未保存的修改。':r.draft?'这份草稿仅老师可见。':'');
  form.oninput=()=>{
    const prev=edits.get(active);
    edits.set(active,{...values(),version:prev?.version??r.version});
    updateOverall();$('#result').textContent='有尚未保存的修改。';
  };
  form.onsubmit=e=>{e.preventDefault();void save(e.submitter?.value||'draft',r);};
}
function values(){
  return {criteria:[...root.querySelectorAll('[data-code]')].map(input=>{
    const name=input.dataset.code;
    return {name,score:input.value===''?null:Number(input.value),evidence:$('#evidence-'+name).value.trim(),suggestion:$('#suggestion-'+name).value.trim()};
  }),summary:$('#summary').value.trim()};
}
function updateOverall(){
  const list=values().criteria.map(c=>c.score);
  $('#overall').textContent=list.length===4&&list.every(v=>Number.isFinite(v)&&v>=0&&v<=9&&Number.isInteger(v*2))?Math.round(list.reduce((a,b)=>a+b,0)/4*2)/2:'—';
}
function interactionLock(lock){
  root.querySelectorAll('button,select,#grade input,#grade textarea').forEach(el=>el.disabled=lock);
}
async function save(action,r){
  if(saving)return;
  const inputs=[...root.querySelectorAll('[data-code]')];
  for(const input of inputs){
    input.required=action==='publish';
    if(!input.checkValidity()){input.reportValidity();$('#result').textContent=action==='publish'?'请填写全部四项分数，每项为 0 至 9 分的整数或半分。':'请检查分数范围和间隔。';return;}
  }
  const data=values();
  saving=true;interactionLock(true);$('#result').textContent=action==='publish'?'正在发布…':'正在保存…';
  try{
    const payload={attemptSeq:r.attemptSeq,action,...data,version:edits.get(active)?.version??r.version};
    const signature=JSON.stringify(payload);
    const savedRequest=requests.get(active);
    const requestId=savedRequest?.signature===signature?savedRequest.id:crypto.randomUUID();
    requests.set(active,{signature,id:requestId});
    const result=await api('reviews',{...payload,requestId});
    const fresh=result.review;
    if(!fresh||fresh.attemptSeq!==r.attemptSeq)throw Error('没有收到保存回执，请刷新后查看。');
    rows.set(active,fresh);edits.delete(active);requests.delete(active);
    if(!matches(fresh))visible=visible.filter(seq=>seq!==active);
    queue();showDetail(action==='publish'?'成绩已发布，学生现在可以查看。':'草稿已保存，仅老师可见。');
  }catch(error){
    $('#result').textContent=error.status===409?'其他窗口更新了这份批改。请核对最新版本，再提交修改。':error.message;
    if(error.status===409){
      const b=$('#load-latest');b.hidden=false;
      b.onclick=async()=>{
        try{
          const latest=(await api('reviews?attemptSeq='+r.attemptSeq)).reviews?.[0];
          if(!latest)return;
          rows.set(r.attemptSeq,latest);edits.delete(r.attemptSeq);queue();showDetail('已读取服务器上的最新版本。');
        }catch(error){$('#result').textContent=error.message;}
      };
    }
  }finally{saving=false;interactionLock(false);}
}
async function init(){
  try{
    actor=await api('me');if(actor.role!=='admin'){location.replace('/');return;}
    mount();
    const rosterRequest=api('class').then(c=>{roster=c.names||[];previewAccounts=c.previewAccounts||[];showNames();}).catch(()=>{});
    if(active&&!filters.name)await rosterRequest;
    await Promise.all([refresh(),rosterRequest]);
  }catch(error){root.innerHTML='<h1>教师批改台</h1><p role="alert">'+esc(error.message)+'</p><a class="back" href="/reviews/index.html">重新打开</a>';}
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden){root.hidden=true;return;}
  try{const who=await api('me');if(!actor||who.role!=='admin'||who.name!==actor.name)location.replace('/');else root.hidden=false;}
  catch{root.replaceChildren();location.replace('/');}
});
window.addEventListener('beforeunload',e=>{if(edits.size){e.preventDefault();e.returnValue='';}});
void init();

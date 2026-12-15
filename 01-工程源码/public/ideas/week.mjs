import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {weeklyQuota,savedAttempt,settledAttempt} from '../portal/weekly-receipt.mjs';
import {loadIdeas} from './hints.mjs';
import {ideaReview} from './grade.mjs';

import {practiceClock} from '../portal/practice-clock.mjs';

const main=document.querySelector('#ideas');
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let user,book,topic,questions,unitId,storageKey,mode='week',query='',category='',selected,answers={},attemptId,result;
async function api(endpoint,body){
  const r=await fetch('/api/'+endpoint,{method:body?'POST':'GET',cache:'no-store',
    headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
  if(r.status===401){const topic=new URLSearchParams(location.search).get('topic');location.replace('/portal/index.html?practice=ideas'+(/^\d{1,2}$/.test(topic)?'&topic='+topic:''));throw Error('请先登录班级账号。');}
  const data=await r.json();
  if(!r.ok)throw Object.assign(Error(data.error||'暂时无法读取资料。'),{retryId:data.retryId,...data});
  return data;
}
let clock;
function startClock(){clock?.close();clock=practiceClock(localStorage,storageKey+':time',()=>mode==='week'&&!result); }
function saveDraft(){
  try{localStorage.setItem(storageKey,JSON.stringify({answers,attemptId}));}catch{}
}
function sheet(t){
  const [how,what,limit]=t.reasoning;
  const stages=[['How · 作用机制',how.zh,how.en],['What · 具体情景',what.zh,what.en],['Why · 为什么支持论点',t.argument.why,t.argument.whyEn]];
  return '<article class="idea-sheet"><div class="category">'+esc(t.category)+'</div><h2>'+esc(t.topic)+'</h2><p class="idea-claim"><strong>论点</strong>'+esc(t.argument.claim)+'</p>'+
    '<div class="reasoning"><ol>'+stages.map(([title,zh,en])=>'<li><h3>'+esc(title)+'</h3><p>'+esc(zh)+'</p><blockquote lang="en">'+esc(en)+'</blockquote></li>').join('')+'</ol></div>'+
    '<details><summary>什么情况下结论会不同？</summary><p>'+esc(limit.zh)+'</p><blockquote lang="en">'+esc(limit.en)+'</blockquote></details>'+
    '<p class="phrase" lang="en">'+esc(t.expressions[0])+'<span lang="zh-CN">'+esc(t.gloss)+'</span></p></article>';
}
function task(){
  const admin=user.role==='admin';
  if(result){
    const legacy=result.items.length===3, correct=result.items.filter(q=>q.correct).length;
    const title=legacy?'本周已交 · 答对 '+correct+' / '+result.items.length:'本周已交 · '+(correct?'推导成立':'再看看这一步');
    return '<section class="idea-task results"><h2>'+title+'</h2>'+result.items.map(q=>
      '<div class="result-row">'+(legacy?'<strong>'+esc(q.prompt)+'</strong>':'')+'<p class="submitted-argument">'+esc(q.answer)+'</p><p>'+esc(legacy?(q.correct?'答对了。':'参考答案：'+q.expected):q.explanation)+'</p></div>').join('')+
      '<p class="source-note">本周观点作业已提交。</p></section>';
  }
  const q=questions[0],prior=Object.entries(answers).filter(([id,value])=>id!==q.questionId&&typeof value==='string'&&value);
  return '<form id="idea-form" class="idea-task"><h2>本周逻辑链写作</h2><label for="idea-answer">'+esc(q.prompt)+'</label><p id="idea-instruction">用中文或英文解释这个观点。写清中间发生了什么、怎样带来结果。可以换一个例子。</p>'+
    (prior.length?'<details><summary>改版前已选的内容</summary><ul>'+prior.map(([,answer])=>'<li>'+esc(answer)+'</li>').join('')+'</ul></details>':'')+
    '<textarea id="idea-answer" name="'+esc(q.questionId)+'" aria-describedby="idea-instruction" rows="6" maxlength="4000" '+(admin?'disabled':'required')+'>'+esc(answers[q.questionId]||'')+'</textarea>'+
    (admin?'<p class="source-note">教师预览</p>':'<button type="submit">提交本周复习</button><span role="status" class="notice"></span>')+'</form>';
}
function cards(){
  const q=query.trim().toLowerCase();
  const rows=book.filter(t=>(!category||t.category===category)&&(!q||[t.topic,t.category,t.chain,...t.keywords,...t.expressions,...t.points,...t.reasoning.flatMap(part=>[part.zh,part.en])].join(' ').toLowerCase().includes(q)));
  return rows.map(t=>'<article><small>'+esc(t.category)+'</small><button data-topic="'+t.id+'">'+esc(t.topic)+' →</button><p>'+esc(t.steps[0])+'</p></article>').join('')||'<p>没有找到匹配的话题。</p>';
}
function library(){
  if(selected)return '<p><button id="back-library" class="soft">← 话题目录</button></p><br>'+sheet(selected);
  return '<label for="idea-search">搜索主题、观点或英语表达</label><div class="filters-bar"><input class="field" type="search" id="idea-search" placeholder="例如：图书馆、食品浪费、housing" value="'+esc(query)+'">'+
    '<select id="idea-category" aria-label="题材"><option value="">全部题材</option>'+[...new Set(book.map(t=>t.category))].map(g=>'<option'+(g===category?' selected':'')+'>'+esc(g)+'</option>').join('')+'</select></div>'+
    '<div class="library-list" id="idea-cards">'+cards()+'</div>';
}
function draw(){
  clock?.sync();
  main.innerHTML='<div class="idea-head"><div><small>WRITING / ARGUMENT BANK</small><h1>写作观点库</h1><p class="faded">'+
    (mode==='week'?'本周从 '+esc(unitId.slice(6))+' 开始':book.length+' 个写作话题')+'</p></div>'+
    '<nav class="idea-switch" aria-label="观点库"><button data-mode="week" aria-current="'+(mode==='week')+'">本周复习</button><button data-mode="library" aria-current="'+(mode==='library')+'">全部话题</button></nav></div>'+
    (mode==='week'?sheet(topic)+task():library());
  const search=main.querySelector('#idea-search'),select=main.querySelector('#idea-category');
  if(search)search.oninput=()=>{query=search.value;main.querySelector('#idea-cards').innerHTML=cards()};
  if(select)select.onchange=()=>{category=select.value;main.querySelector('#idea-cards').innerHTML=cards()};
  const form=main.querySelector('#idea-form');
  if(form && user.role!=='admin'){
    form.oninput=()=>{Object.assign(answers,Object.fromEntries(new FormData(form)));saveDraft()};
    form.onsubmit=async e=>{
      e.preventDefault();const button=form.querySelector('[type=submit]');if(button.disabled)return;
      Object.assign(answers,Object.fromEntries(new FormData(form)));saveDraft();button.disabled=true;
      try{
        const data=await api('attempts',{type:'ideas',id:attemptId,unitId,durationSec:clock.seconds(),accountName:user.name,title:'每周观点复习 · '+topic.topic,items:questions.map(q=>({questionId:q.questionId,answer:answers[q.questionId]}))});
        result=data.attempt;clock.finish();saveDraft();draw();
      }catch(error){
        try{const prior=await settledAttempt(error);if(prior){result=prior;clock.finish();draw();return;}}catch(failure){error=failure;}
        if(error.retryId){attemptId=error.retryId;saveDraft();}button.disabled=false;form.querySelector('[role=status]').textContent=error.message;}
    };
  }
}
main.onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.dataset.mode){mode=btn.dataset.mode;selected=null;draw();}
  else if(btn.dataset.topic){selected=book.find(t=>String(t.id)===btn.dataset.topic);draw();window.scrollTo(0,0);}
  else if(btn.id==='back-library'){selected=null;draw();}
};
async function init(){
  [user,book]=await Promise.all([api('me'),loadIdeas()]);
  if(hasBankHome(user)){
    const id=new URLSearchParams(location.search).get('topic');
    const direct=book.find(t=>String(t.id)===id);
    location.replace('/reading/index.html#writing/ideas'+(direct?'/ideas-topic-'+id.padStart(3,'0'):''));
    return;
  }
  const day=Date.parse(user.today+'T00:00:00Z');
  const monday=new Date(day-((new Date(day).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);
  unitId='ideas-'+monday;
  ({topic,questions}=ideaReview(book,unitId,day+5*3600000));storageKey='ideas:'+user.name+':'+monday;
  let stored;try{stored=JSON.parse(localStorage.getItem(storageKey)||sessionStorage.getItem(storageKey)||'null')}catch{}
  attemptId=stored?.attemptId||crypto.randomUUID();answers=stored?.answers||{};
  if(user.role!=='admin'){
    const [history,quota]=await Promise.all([api('attempts'),weeklyQuota('ideas',unitId,monday)]);
    if(history.excludedIds?.includes(attemptId)){attemptId=crypto.randomUUID();saveDraft();}
    const matching=history.attempts.filter(a=>a.unitId===unitId&&a.type==='ideas');
    result=matching.find(a=>a.id===quota?.lastAttemptId)||matching[0]||await savedAttempt(quota?.lastAttemptId);
  }
  const direct=book.find(t=>String(t.id)===new URLSearchParams(location.search).get('topic'));
  if(direct){selected=direct;mode='library';}
  if(user.role!=='admin'&&!result)startClock();
  draw();
}
init().catch(error=>{main.textContent=error.message;const back=document.createElement('button');back.textContent='重新载入';back.onclick=()=>location.reload();main.append(' ',back);});

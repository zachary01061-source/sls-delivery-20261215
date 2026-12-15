import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {setVocabularyHome,vocabSignIn} from './sign-in.mjs';
import {spellingHint} from './spelling.mjs';
import {chapterClip,createClipPlayer} from './clip-player.mjs';
import {gradeVocabAttempt,canTestMeaning} from './grade.mjs';

import {practiceClock} from '../portal/practice-clock.mjs';

const main = document.querySelector('#main');
const params = new URLSearchParams(location.search);
const test = params.get('mode') === 'test';
if (test) {
  document.querySelector('[data-vocab-nav="chapters"]').removeAttribute('aria-current');
  document.querySelector('[data-vocab-nav="test"]').setAttribute('aria-current', 'page');
}
const chapterParam = params.get('chapter');
const pad = n => String(n).padStart(2,'0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (label,url,style='link') => '<a class="'+style+'" href="'+url+'">'+label+'</a>';
const click = (id,fn) => document.getElementById(id)?.addEventListener('click',fn);
const homeLink = link('← 章节目录','/vocab/');
const questions = new Map();
let bank, chapter, user, eligible, draft, draftKey, filter = '全部', chosenRange = '全章';
const player=createClipPlayer();
let busy=false,result=null,clock;
function startClock(){clock?.close();clock=practiceClock(sessionStorage,draftKey+':time');}
function shuffle(values) {
  const pool = [...values];
  for (let i=pool.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool;
}
function remember() {
  if (!draftKey) return;
  try {sessionStorage.setItem(draftKey,JSON.stringify(draft));} catch {}
}
function catalogue() {
  const tiles=bank.filter(c=>filter==='全部'||c.subject===filter).map(c=>
    '<a class="tile" href="/vocab/?chapter='+c.id+'"><div class="tilehead"><h3>第 '+c.id+' 章</h3><span>'+c.subject+'</span></div><p lang="en">'+c.words.slice(0,3).map(w=>esc(w.word)).join(' · ')+'</p><small>'+c.words.length+' 个词条</small></a>').join('');
  main.innerHTML='<section class="hero"><div><h1>词汇练习</h1><p>听力与阅读词表，共 64 章、3,175 词。</p></div>'+link('词汇量测试　→','/vocab/?mode=test','button')+'</section><div class="section"><h2>章节目录</h2><div class="controls">'+['全部','听力','阅读'].map(k=>'<button class="chip '+(filter===k?'active':'')+'" data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+k+'</button>').join('')+'</div></div><section class="tiles">'+tiles+'</section><div class="section"><div class="subnav">'+link('原版词表（PDF）','/api/media/vocab/wordlist.pdf')+link('词表来源与许可','/vocab/wordlist-notes-and-licenses.txt')+'</div></div>';
  main.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;catalogue();});
}
function startSession() {
  let chosen;
  if (test) {
    let pool=eligible.filter(r=>!chapter||r.cid===chapter.id);
    chosen=shuffle(pool).slice(0,chapter?12:32);
  } else {
    chosen=Array.from(questions.values()).filter(q=>q.cid===chapter.id);
    if (chosenRange!=='全章') {
      const start=Number(chosenRange);
      chosen=chosen.slice(start,start+10);
    }
  }
  const focus=(params.get('words')||'').split(',').filter(id=>questions.has(id)&&questions.get(id).cid===chapter?.id&&(!test||canTestMeaning(questions.get(id))));
  if(focus.length)chosen=[...new Set(focus)].slice(0,12).map(id=>questions.get(id));
  draft={format:'recall',id:crypto.randomUUID(),started:Date.now(),answers:{},index:0,ids:chosen.map(q=>q.id),options:{},submitted:false};

  startClock();remember();practice();
}
function unitTitle() {
  return chapter ? chapter.subject+'词表 · 第 '+chapter.id+' 章'+(test?'中译英':'听写') : 'SLS 词汇量测试';
}
function intro() {
  const focus=Array.from(new Set((params.get('words')||'').split(',').filter(id=>questions.has(id)&&questions.get(id).cid===chapter?.id&&(!test||canTestMeaning(questions.get(id))))));
  const limit=focus.length?Math.min(focus.length,12):chapter?Math.min(12,eligible.filter(q=>q.cid===chapter.id).length):32;
  main.innerHTML=homeLink+'<div class="title"><h1>'+esc(unitTitle())+'</h1></div><section class="panel settings"><h2>'+(test?'看中文写英文':'选择听写范围')+'</h2><p>'+(test?(chapter?(focus.length?'重练选中的 ':'本章随机抽 ')+limit+' 题。':'从 '+eligible.length.toLocaleString()+' 个课程词条中随机抽 32 题。')+'根据中文释义填写英文单词或短语。':'点播放键听当前词，写下听到的英文。需要时可以重听。')+'</p>'+
    (!test?'<div class="controls" id="ranges">'+['全章',...Array.from({length:Math.ceil(chapter.words.length/10)},(_,i)=>String(i*10))].map(k=>'<button class="range '+(chosenRange===k?'active':'')+'" data-range="'+k+'">'+(k==='全章'?'全章 '+chapter.words.length+' 词':(Number(k)+1)+'–'+Math.min(chapter.words.length,Number(k)+10)+' 词')+'</button>').join('')+'</div>':'')+
    '<button id="start" class="button primary">开始'+(test?'测试':'听写')+'　→</button></section>'+
    (chapter?'<div class="section"><div class="subnav">'+link(test?'练本章听写':'练本章词义','/vocab/?chapter='+chapter.id+(test?'':'&mode=test'))+link('查看本章原版词表','/api/media/vocab/wordlist.pdf#page='+Number(chapter.id))+'</div></div><section class="panel"><details><summary>本章词表和录音</summary><audio controls preload="none" src="/api/media/vocab/audio/'+chapter.id+'.m4a"></audio><div class="tablewrap"><table><thead><tr><th>序号</th><th>词汇 / 音标</th><th>词性与释义</th></tr></thead><tbody>'+chapter.words.map((w,i)=>'<tr><td>'+pad(i+1)+'</td><td lang="en">'+esc(w.word)+' <small>'+esc(w.ipa)+'</small></td><td>'+esc(w.pos+' '+w.meaning)+'</td></tr>').join('')+'</tbody></table></div></details></section>':'');
  click('start',startSession);
  main.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{chosenRange=b.dataset.range;intro();});
}
function answered(id) {return Boolean((draft.answers[id]||'').trim());}
function go(i) {player.stop();draft.index=i;remember();practice();document.querySelector('#practiceTitle')?.focus();}
function practice() {
  const recall=test&&draft.format==='recall';
  const ids=draft.ids, idx=draft.index, id=ids[idx], q=questions.get(id), answeredN=ids.filter(answered).length;
  main.innerHTML=homeLink+'<div class="title"><h1>'+esc(unitTitle())+'</h1></div><div class="layout"><section class="panel practice"><div class="bet"><div class="eyebrow">'+(recall?'看中文写英文':test?'选择词义':'单词听写')+'</div><small>第 '+(idx+1)+' / '+ids.length+' 题</small></div><div class="progress"><i style="width:'+Math.round((idx+1)/ids.length*100)+'%"></i></div><h2 id="practiceTitle" tabindex="-1" class="'+(test?'word':'')+'">'+esc(recall?q.pos+' '+q.meaning:test?q.word:'听音写出英文')+'</h2>'+
    (test&&!recall?draft.options[id].map((o,i)=>'<button class="opt '+(draft.answers[id]===o?'sel':'')+'" aria-pressed="'+(draft.answers[id]===o)+'" data-opt="'+i+'"><b>'+('ABCD?'[i])+'</b>'+esc(o)+'</button>').join(''): (recall?'<details><summary>拼写提示</summary>'+esc(spellingHint(q.word))+'</details>':'<div class="audio"><button class="play" id="play" aria-label="播放当前词语">▶</button><small id="audioMsg" aria-live="polite">第 '+q.cid+' 章 · 第 '+q.num+' 个词</small></div>')+'<label class="entry" for="answer">你的拼写</label><input type="text" class="answer" id="answer" value="'+esc(draft.answers[id]||'')+'" placeholder="输入单词或短语" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" lang="en">')+
    '<div class="actions"><button id="prev" class="button" '+(idx===0?'disabled':'')+'>← 上一题</button><button id="next" class="button primary">'+(idx===ids.length-1?'交卷':'下一题　→')+'</button></div></section><aside class="panel"><h3>答题卡</h3><small id="counter">已答 '+answeredN+' / '+ids.length+' 题</small><div class="numgrid">'+ids.map((k,i)=>'<button data-jump="'+i+'" aria-label="第 '+(i+1)+' 题" class="'+(answered(k)?'done ':'')+(idx===i?'here':'')+'">'+(i+1)+'</button>').join('')+'</div><button class="button" id="finish">交卷</button><div id="status" role="status"></div></aside></div>';
  click('play',()=>player.toggle(chapterClip(q.id),document.querySelector('#play'),document.querySelector('#audioMsg')));
  function changed() {
    remember();
    document.querySelector('#counter').textContent='已答 '+ids.filter(answered).length+' / '+ids.length+' 题';
    document.querySelector('[data-jump="'+idx+'"]').classList.toggle('done',answered(id));
    document.querySelector('#status').replaceChildren();
  }
  const inp=document.querySelector('#answer');
  if (inp) {
    inp.oninput=()=>{draft.answers[id]=inp.value;changed();};
    inp.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();document.querySelector('#next').click();}};
  }
  main.querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>{
    draft.answers[id]=draft.options[id][Number(b.dataset.opt)];changed();
    main.querySelectorAll('[data-opt]').forEach(x=>{x.classList.toggle('sel',x===b);x.setAttribute('aria-pressed',String(x===b));});
  });
  main.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>go(Number(b.dataset.jump)));
  click('prev',()=>go(Math.max(0,idx-1)));click('next',()=>idx+1<ids.length?go(idx+1):confirmFinish());click('finish',confirmFinish);
}
function confirmFinish() {
  player.stop();
  const missing=draft.ids.filter(id=>!answered(id));
  const status=document.querySelector('#status');
  if(missing.length && ((test&&draft.format!=='recall') || missing.length===draft.ids.length)) {
    status.innerHTML='<p class="flag">'+(test&&draft.format!=='recall'?'请先完成剩余 '+missing.length+' 题，可选「不认识」。':'请先填写至少一个英文答案。')+'</p><button class="button" id="missing">继续答题</button>';
    click('missing',()=>go(draft.ids.indexOf(missing[0])));return;
  }
  status.innerHTML='<p>'+(missing.length?'还有 '+missing.length+' 题未答，将计为错误。':'已答完，确认交卷吗？')+'</p><button class="button primary" id="confirm">确认交卷</button>';
  click('confirm',()=>{draft.submitted=true;draft.finished=Date.now();draft.durationSec=clock.seconds();remember();submit();});
  status.scrollIntoView({block:'nearest'});
}
async function submit() {
  if(busy)return;
  busy=true;player.stop();
  main.innerHTML='<section class="panel" role="status">正在保存成绩…</section>';
  try {
    const attempt={id:draft.id,type:test?'vocabulary':'dictation',unitId:chapter?(test?'test-':'dict-')+chapter.id:'test-all',durationSec:draft.durationSec??Math.max(0,Math.floor((draft.finished-draft.started)/1000)),items:draft.ids.map(id=>({questionId:test&&draft.format==='recall'?'en-'+id:id,answer:draft.answers[id]||''}))};
    let graded=gradeVocabAttempt(bank,attempt);
    const payload={...attempt,...graded,accountName:user.name};
    if(user.role!=='admin'){
      const response=await fetch('/api/attempts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(response.status===401){vocabSignIn('vocab');return;}
      if(!response.ok) { const detail=await response.json().catch(()=>({})); throw Object.assign(Error(detail.error||'成绩暂未保存，请恢复连接后重试。'),{retryId:detail.retryId}); }
      const receipt=(await response.json()).attempt;
      if(receipt?.id!==draft.id||receipt.unitId!==attempt.unitId||receipt.items?.length!==draft.ids.length)
        throw Error('未收到这次练习的完整回执，请重新提交。');
      graded=receipt;
    }
    result=graded;clock.finish();try{sessionStorage.removeItem(draftKey);}catch{}
    results();
  } catch(err) {
    if(err.retryId){draft.id=err.retryId;draft.submitted=false;delete draft.finished;delete draft.durationSec;remember();practice();document.querySelector('#status').textContent=err.message;return;}
    const saveFailure=err.message||'成绩未能保存';
    main.innerHTML='<section class="panel"><h2>成绩尚未保存</h2><p class="flag">'+esc(saveFailure)+'</p><button class="button primary" id="retry">重新提交</button></section>';
    click('retry',submit);
  } finally {busy=false;}
}
function results() {
  const correct=result.items.filter(i=>i.correct).length;
  const count=result.items.length;
  const mistakes=result.items.filter(i=>!i.correct);
  const guesses=mistakes.filter(i=>i.answer!=='不认识').length;
  const estimated=Math.max(0,Math.round(eligible.length*(correct-guesses/3)/count));
  main.innerHTML=homeLink+'<div class="title"><h1>练习结果</h1><p>'+esc(result.title)+(user.role==='admin'?' · 教师预览':' · 已保存至学习档案')+'</p></div><section class="panel results"><div class="score">'+correct+' / '+count+'</div><p>答对题数 / 本次题数</p>'+
    (test&&!chapter?'<hr class="divider"><h3>估计认识 '+estimated.toLocaleString()+' 个课程词条</h3><details><summary>怎么算的？</summary><p class="muted">本次从 '+eligible.length.toLocaleString()+' 个词条抽出 32 题。每答对一题加 1 分，选错扣三分之一分，选「不认识」计 0 分。用得分比例估算整份词表里认识的词数，每次抽测会有差异。</p></details>':'')+
    '<div class="actions"><div class="controls"><button class="button primary" id="again">再练一次</button>'+link(hasBankHome(user)?'返回自选题库':'回到学习中心',hasBankHome(user)?'/trial/index.html#bank':'/','button')+'</div></div></section><div class="section"><h2>逐题回顾</h2><small>'+mistakes.length+' 道错题</small></div><div class="review">'+result.items.map(i=>'<article class="rev"><div class="bet"><strong>'+esc(i.prompt)+'</strong><small>'+(i.correct?'答对':'答错')+'</small></div><p>你的答案　'+esc(i.answer||'未作答')+'</p><p>参考答案　'+esc(i.expected)+'</p><small>'+esc(i.skill)+'</small>'+(!test?'<div class="actions"><button class="button" type="button" data-review-play="'+esc(i.questionId)+'">重听发音</button><small aria-live="polite"></small></div>':'')+'</article>').join('')+'</div>';
  main.querySelectorAll('[data-review-play]').forEach(button=>button.onclick=()=>player.toggle(chapterClip(button.dataset.reviewPlay),button,button.nextElementSibling));
  click('again',()=>{player.stop();draft=null;intro();window.scrollTo(0,0);});
}
async function init(){
  const auth=await fetch('/api/me',{cache:'no-store'});
  if(auth.status===401||auth.status===403){vocabSignIn('vocab');return;}
  if(!auth.ok)throw new Error('无法读取登录状态');
  user=await auth.json();
  setVocabularyHome(user);
  if(!user.name){vocabSignIn('vocab');return;}
  if(test&&!chapterParam){const {openWordGoal}=await import('./ten-thousand.mjs');await openWordGoal(main,user);return;}
  const response=await fetch('/vocab/words.json');if(!response.ok)throw new Error('无法读取词表');
  bank=await response.json();
  bank.forEach(c=>c.words.forEach((r,i)=>{const q={...r,id:'w'+c.id+'-'+pad(i+1),cid:c.id,num:i+1};questions.set(q.id,q);}));
  eligible=Array.from(questions.values()).filter(canTestMeaning);
  chapter=chapterParam?bank.find(c=>c.id===pad(chapterParam)):null;
  if(chapterParam&&!chapter){main.innerHTML='<div class="panel"><h1>未找到该章节</h1>'+homeLink+'</div>';return;}
  if(!chapter&&!test){catalogue();return;}
  draftKey='sls.vocab.2:'+user.name+':'+(test?'vocab':'dict')+':'+(chapter?.id||'all')+(params.get('words')?':'+params.get('words'):'');
  try{draft=JSON.parse(sessionStorage.getItem(draftKey));}catch{}
  if(draft && Array.isArray(draft.ids) && draft.ids.length && draft.ids.every(id=>questions.has(id)) && Number.isInteger(draft.index) && draft.index>=0 && draft.index<draft.ids.length){
    if(test&&!draft.format&&!draft.submitted&&!Object.values(draft.answers||{}).some(Boolean))draft.format='recall';
    startClock();if(draft.submitted){submit();return;} practice();return;
  }
  intro();
}
window.addEventListener('pagehide',()=>player.stop());
init().catch(err=>{main.innerHTML='<section class="panel"><h2>练习未能载入</h2><p>'+esc(err.message)+'</p><button id="reload" class="button">重新载入</button></section>';click('reload',()=>location.reload());});

import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {weeklyQuotaPath,bestWeeklyRecord,rightCount,quotaText} from './weekly-results.mjs';
import {advancedForWeek} from './weekly-plan.mjs';
import {spellingHint} from './spelling.mjs';
import {createClipPlayer} from './clip-player.mjs';
import {weeklyQuestions,gradeWeekly} from './weekly-grade.mjs';
import {weeklyStudyCards} from './weekly-study.mjs';
import {activeWeeklyVersion,weeklyTitle} from './weekly-version.mjs';
import {setVocabularyHome,weeklyVocabQuery} from './sign-in.mjs';

import {practiceClock} from '../portal/practice-clock.mjs';

const root=document.querySelector('#weekly');
const weekQuery=weeklyVocabQuery(new URLSearchParams(location.search));
document.querySelector('[data-vocab-nav="weekly"]').href='/vocab/weekly.html'+weekQuery;
function signIn(){
  const params=new URLSearchParams(weekQuery);
  params.set('practice','weekly-vocab');
  location.replace('/portal/index.html?'+params+(['#cards','#practice'].includes(location.hash)?location.hash:''));
}
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const labels={dictation:'听写',cloze:'语境填空',recall:'中译英',meaning:'词义选择'};
const teacherPreview=()=>user.role==='admin'||user.bankPreviewTeacher===true;
let user,week,bank,questions,key,draft,version,submitting=false;
let clock,quota=null,receipts=[],lastReceipt=null;
const player=createClipPlayer();
let advanced=null,advancedRecord=null,format='recall';
let excludedIds=new Set(),completed=null,cards=null,cardIndex=0,revealed=false;
async function get(url){
  const response=await fetch(url,{cache:'no-store'});
  if(response.status===401){signIn();throw new Error('请先登录');}
  if(!response.ok)throw new Error('本周练习暂时无法载入，请重试。');
  return response.json();
}
function saveDraft(){try{localStorage.setItem(key,JSON.stringify(draft));}catch{}}
function storedDraft(k){try{return JSON.parse(localStorage.getItem(k)||sessionStorage.getItem(k));}catch{return null;}}
function clearDraft(){try{localStorage.removeItem(key);sessionStorage.removeItem(key);sessionStorage.removeItem(key+':time');}catch{}draft=null;}
function recordReceipts(rows){
  receipts=rows.filter(a=>a.type==='weekly'&&a.unitId==='weekly-'+week.weekKey&&a.items?.length===9);
  completed=bestWeeklyRecord(receipts,quota);
  lastReceipt=receipts.find(row=>row.id===quota?.lastAttemptId)||receipts[0]||null;
}
function nextTry(){
  if(!quota?.remaining||submitting)return;
  completed=null;draft={id:crypto.randomUUID(),started:Date.now(),answers:{},retry:true};saveDraft();
  clock?.close();clock=null;draw();window.scrollTo(0,0);
}
function stop(){player.stop();}
function play(q,button){player.toggle(q.audio,button,button.nextElementSibling);}
function section(kind){
  const group=questions.filter(q=>q.kind===kind);
  if(!group.length)return '';
  const note=kind==='cloze'&&format==='choice'?'<p class="wordbank">备选词　'+group.map(q=>q.expected).sort((a,b)=>a.localeCompare(b,'en')).map(esc).join('　/　')+'</p>':'';
  const rows=group.map(q=>{
    const num=questions.indexOf(q)+1,answer=draft.answers[q.questionId]||'',id=q.questionId;
    const level=q.level?'<small class="word-level">'+esc(q.level)+'</small>':'';
    const heading='<p id="label-'+id+'" class="weekhead"><span>'+String(num).padStart(2,'0')+'</span>'+esc(q.prompt)+level+'</p>';
    if(kind==='meaning'){
      const choices=q.options.map(item=>'<label class="opt"><input required type="radio" name="'+id+'" value="'+esc(item)+'" '+(answer===item?'checked':'')+'>'+esc(item)+'</label>').join('');
      return '<div class="weekrow" role="group" aria-labelledby="label-'+id+'">'+heading+choices+'</div>';
    }
    const source=kind==='dictation'?'<div class="weekplayer"><button type="button" class="button" data-play="'+id+'">▶ 播放</button><small aria-live="polite"></small></div>':'';
    return '<div class="weekrow">'+heading+(kind==='cloze'&&format==='recall'?'<p class="muted">'+esc(q.meaning)+'</p>':'')+source+'<input class="answer" aria-labelledby="label-'+id+'" required maxlength="300" name="'+id+'" value="'+esc(answer)+'" placeholder="'+(kind==='dictation'?'输入听到的英文':'输入英文单词或短语')+'" lang="en" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off">'+(kind==='recall'?'<details><summary>拼写提示</summary>'+esc(spellingHint(q.word))+'</details>':'')+'</div>';
  }).join('');
  return '<section class="panel weekgroup"><h2>'+labels[kind]+'</h2>'+note+rows+'</section>';
}
function header(record){
  const title=record?.title||weeklyTitle(week,version);
  const advanced=record?record.weeklyVersion==='v2':version==='v2';
  return '<div class="title"><h1>'+esc(title)+'</h1><div class="weekmeta"><span>'+esc(week.weekKey)+' 至 '+esc(week.endDate)+'</span>'+(advanced?'<a href="/vocab/wordlist-notes-and-licenses.txt" target="_blank" rel="noopener">词汇分级依据</a>':'')+'</div></div>';
}
function viewLinks(studying) {
  return '<nav class="week-views" aria-label="本周词汇"><a href="#week">本周词汇</a><a href="#cards"'+(studying?' aria-current="page"':'')+'>本周词卡</a><a href="#practice"'+(studying?'':' aria-current="page"')+'>'+(completed?'打卡成绩':'打卡练习')+'</a></nav>';
}

function study() {
  cards ??= weeklyStudyCards(questions, bank);
  const card = cards[cardIndex];
  const details = [card.level, card.pos, card.ipa].filter(Boolean).map(esc).join(' · ');
  const answer = revealed ? '<div class="study-answer"><p>'+esc(card.meaning)+'</p>'+
    (card.gloss?'<p class="study-gloss" lang="en">'+esc(card.gloss)+'</p>':'')+
    (card.example?'<blockquote lang="en">'+esc(card.example)+'</blockquote>':'')+'</div>' : '';
  root.innerHTML = header(completed)+viewLinks(true)+'<section class="week-study panel" aria-label="本周词卡">'+
    '<div class="study-top"><h2>本周九词</h2><span>'+(cardIndex+1)+' / '+cards.length+'</span></div>'+
    '<div class="study-word"><p>'+details+'</p><h3 lang="en" id="study-word" tabindex="-1">'+esc(card.word)+'</h3>'+
    (card.audio?'<div class="weekplayer"><button type="button" data-play class="button">▶ 播放</button><small aria-live="polite"></small></div>':'')+'</div>'+
    '<button class="button study-reveal" type="button" aria-expanded="'+revealed+'" aria-controls="study-meaning">'+(revealed?'收起释义':'查看释义')+'</button><div id="study-meaning">'+answer+'</div>'+
    '<div class="study-step"><button class="button" data-step="-1" '+(cardIndex===0?'disabled':'')+'>← 上一词</button>'+
    (cardIndex===cards.length-1?'<a class="button primary" href="#practice">'+(completed?'查看打卡成绩':'去做本周打卡')+' →</a>':'<button class="button primary" data-step="1">下一词 →</button>')+'</div></section>';
  const reveal = root.querySelector('.study-reveal');
  reveal.onclick = () => {stop();revealed=!revealed;study();root.querySelector('.study-reveal').focus({preventScroll:true});};
  root.querySelectorAll('[data-step]').forEach(button => {
    button.onclick = () => {stop();cardIndex+=Number(button.dataset.step);revealed=false;study();root.querySelector('#study-word').focus({preventScroll:true});};
  });
  const playButton = root.querySelector('[data-play]');
  if (playButton) playButton.onclick = () => play(card,playButton);
}

function weekHome(){
  const task=(title,detail,record,url,count,studyUrl)=>{
    const found=record?.items;
    const status=Array.isArray(found)?'已完成 · 最高 '+found.filter(i=>i.correct).length+' / '+found.length+' 题':'待完成 · '+count+' 题';
    return '<article class="panel"><h2>'+esc(title)+'</h2><p>'+esc(detail)+'</p><p>'+status+'</p><div class="controls">'+
      (studyUrl?'<a class="button" href="'+esc(studyUrl)+'">先背词</a>':'')+'<a class="button primary" href="'+esc(url)+'">'+(found?'查看成绩':'进入练习')+'</a></div></article>';
  };
  root.innerHTML='<div class="title"><h1>本周词汇</h1><p>'+esc(week.weekKey)+' 至 '+esc(week.endDate)+'</p></div><section class="week-decks">'+
    task('常规词汇','B2–C2 · 听写、语境填空和中译英',bestWeeklyRecord(receipts,quota)||completed,'#practice',9,'#cards')+
    (advanced?task('高阶背词',advanced.title,advancedRecord,advanced.url,advanced.count,advanced.url.replace('mode=test','mode=cards')):'')+'</section>';
}

function renderView() {
  if (!questions || submitting) return;
  clock?.sync();stop();
  if(!['#cards','#practice'].includes(location.hash)){weekHome();return;}
  if (location.hash === '#cards') study();
  else if (completed) showResults(completed,teacherPreview());
  else draw();
}
function draw(){
  if(!draft?.answers || !draft.id || !Number.isFinite(draft.started)){const initialId="checkin-"+week.weekKey+"-"+version;draft={id:excludedIds.has(initialId)?crypto.randomUUID():initialId,started:Date.now(),answers:{}};saveDraft();}
  clock??=practiceClock(localStorage,key+':time',()=>location.hash==='#practice'&&!completed);
  const intro=version==='v2'?
    ['B2','C1','C2'].map(level=>level+' '+questions.filter(q=>q.level===level).length+' 题').join('，')+'。'+(format==='recall'?'听写、语境填空、中译英各 3 题。':'听写、语境填空、词义选择各 3 题。'):
    '听写、语境填空与词汇练习各 3 题。';
  root.innerHTML=header()+viewLinks(false)+'<p>'+intro+'本周全班同题，每周一换词。</p>'+(quota?'<p class="muted">'+quotaText(quota)+' 本周取最高分。</p>':'')+'<form id="weekform" novalidate>'+Object.keys(labels).map(section).join('')+'<div class="wksubmit"><div class="actions"><strong id="counter"></strong><button id="send" class="button primary" type="submit">'+(teacherPreview()?'查看预览成绩':'交卷并打卡')+'</button></div><p id="status" role="status" class="weekstatus"></p></div></form>';
  const form=document.querySelector('#weekform');
  const count=()=>{document.querySelector('#counter').textContent='已答 '+questions.filter(q=>draft.answers[q.questionId]?.trim()).length+' / 9 题';};
  form.addEventListener('input',e=>{if(e.target.name){draft.answers[e.target.name]=e.target.value;delete draft.finished;delete draft.durationSec;document.querySelector('#status').textContent='';saveDraft();count();}});
  form.onsubmit=e=>{e.preventDefault();submit(false);};
  root.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>play(questions.find(q=>q.questionId===b.dataset.play),b));
  count();
}
function showResults(record,preview){
  stop();
  const best=bestWeeklyRecord(receipts,quota)||record,correct=rightCount(best);
  const review=lastReceipt||record,items=review.items;
  const parts=Object.entries(labels).map(([kind,label])=>{const rows=items.filter(i=>i.kind===kind||i.questionId?.startsWith('wk-'+kind+'-'));if(!rows.length)return '';return '<span>'+label+' <b>'+rows.filter(i=>i.correct).length+' / '+rows.length+'</b></span>';}).join('');
  const reviewCards=weeklyStudyCards(items,bank);
  root.innerHTML=header(record)+viewLinks(false)+'<section class="panel"><h2>'+(preview?'教师预览成绩':'本周已打卡')+'</h2><div class="score">'+correct+' / 9</div>'+(quota?'<p>本周最高分 · '+quotaText(quota)+'</p><p>最近一次答对 '+rightCount(review)+' / 9 题。</p>':'')+
    (quota?.remaining?'<button type="button" class="button primary" data-weekly-retry>再次提交</button>':'')+'</section><div class="section"><h2>最近一次逐题回顾</h2><div class="weekscore">'+parts+'</div></div><div class="review">'+items.map(i=>'<article class="rev"><strong>'+esc(i.prompt)+'</strong><p>你的答案　'+esc(i.answer||'未作答')+'</p><p>参考答案　'+esc(i.expected)+'</p>'+(i.level?'<p class="word-review"><b>'+esc(i.level)+'</b> · '+esc(i.word)+'　'+esc(i.meaning)+'</p>':'')+'<small>'+ (i.correct?'答对':'答错')+'</small><div class="weekplayer"><button type="button" class="button" data-review-play="'+esc(i.questionId)+'">重听发音</button><small aria-live="polite"></small></div></article>').join('')+'</div><div class="section"><a class="button" href="'+(hasBankHome(user)?'/trial/index.html#bank':'/')+'">'+(hasBankHome(user)?'返回自选题库':'返回学习中心')+'</a></div>';
  root.querySelector('[data-weekly-retry]')?.addEventListener('click',nextTry);
  root.querySelectorAll('[data-review-play]').forEach(button=>{
    const card=reviewCards.find(c=>c.questionId===button.dataset.reviewPlay);
    button.onclick=()=>play(card,button);
  });
  window.scrollTo(0,0);
}
async function submit(acceptBlanks){
  if(submitting)return;
  const form=document.querySelector('#weekform'),status=document.querySelector('#status');
  const values=new FormData(form);
  draft.answers=Object.fromEntries(questions.map(q=>[q.questionId,String(values.get(q.questionId)||'').trim()]));
  saveDraft();
  const blank=questions.filter(q=>!draft.answers[q.questionId]);
  if(blank.length===questions.length){status.textContent='请先作答至少一题，再交卷。';return;}
  if(blank.length&&!acceptBlanks){
    status.innerHTML='还有 '+blank.length+' 题未答，交卷后按答错计。 <button type="button" class="button" data-finish>按当前答案交卷</button> <button type="button" class="button" data-back>继续作答</button>';
    status.querySelector('[data-finish]').onclick=()=>submit(true);
    status.querySelector('[data-back]').onclick=()=>{status.textContent='';form.querySelector('[name="'+blank[0].questionId+'"]').focus();};
    return;
  }
  stop();submitting=true;
  const controls=[...form.querySelectorAll('input,button')];controls.forEach(el=>el.disabled=true);
  document.querySelector('#send').disabled=true;status.textContent='正在核对成绩…';
  draft.durationSec??=draft.finished?Math.max(0,Math.floor((draft.finished-draft.started)/1000)):clock.seconds();
  draft.finished=draft.finished||Date.now();saveDraft();
  const body={id:draft.id,submitUnanswered:blank.length>0,accountName:user.name,type:'weekly',weeklyAssignmentWeek:week.weekKey,unitId:'weekly-'+week.weekKey,title:week.title||'本周词汇打卡',durationSec:draft.durationSec,items:questions.map(q=>({questionId:q.questionId,answer:draft.answers[q.questionId]}))};
  try{
    let graded;
    if(teacherPreview()){graded=gradeWeekly(bank,week,body);}
    else{
      const response=await fetch('/api/attempts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(response.status===401){signIn();return;}
      const data=await response.json();
      if(data.quota)quota=data.quota;
      if(!response.ok&&data.code==='weekly_limit'){
        const history=await get('/api/attempts');recordReceipts(history.attempts||[]);
        if(completed){clock?.finish();clock=null;clearDraft();showResults(completed,false);return;}
      }
      if(!response.ok){if(data.retryId){draft.id=data.retryId;delete draft.finished;delete draft.durationSec;saveDraft();}throw new Error(data.error||'成绩尚未保存，请重试。');}
      graded=data.attempt;
      if(graded?.id!==body.id || graded.name!==user.name || graded.unitId!==body.unitId || graded.items?.length!==9)throw new Error('未收到判分结果，请重新打开本周练习。');
    }
    clearDraft();recordReceipts([graded,...receipts.filter(a=>a.id!==graded.id)]);completed??=graded;clock.finish();clock=null;
    if(location.hash==='#cards')history.replaceState(null,'','#practice');
    showResults(graded,teacherPreview());
  }catch(e){status.textContent=(e.message||'暂时无法连接服务器')+'。答案已保留，可再次交卷。';controls.forEach(el=>el.disabled=false);}
  finally{submitting=false;}
}
async function init(){
  user=await get('/api/me');
  setVocabularyHome(user);
  const [info,words,catalog]=await Promise.all([get('/api/week'+weekQuery),get('/vocab/words.json'),get('/extra-vocab/catalog.json')]);week=info;bank=words;advanced=advancedForWeek(catalog,week.weekKey);
  version=activeWeeklyVersion(week.weekKey);
  if(!teacherPreview()){
    const regular=weeklyQuotaPath('weekly','weekly-'+week.weekKey,week.weekKey);
    const [history,regularState,highState]=await Promise.all([get('/api/attempts'),get('/api/'+regular),
      advanced?get('/api/'+weeklyQuotaPath('vocabulary',advanced.unitId,week.weekKey)):null]);
    quota=regularState.quota;excludedIds=new Set(history.excludedIds||[]);
    const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'});
    const dated=a=>a.createdAt&&Number.isFinite(Date.parse(a.createdAt))?day.format(new Date(a.createdAt)):'';
    const sameWeek=a=>a.practiceContext!=='independent'&&((a.weeklyAssignmentWeek||a.weekKey)?(a.weeklyAssignmentWeek||a.weekKey)===week.weekKey:dated(a)>=week.weekKey&&dated(a)<=week.endDate);
    advancedRecord=bestWeeklyRecord((history.attempts||[]).filter(a=>a.unitId===advanced?.unitId&&a.items?.length===advanced?.count&&sameWeek(a)),highState?.quota);
    recordReceipts(history.attempts||[]);
    if(lastReceipt){
      version=lastReceipt.weeklyVersion||(lastReceipt.items[0].questionId.includes('v2-')?'v2':'v1');
      format=lastReceipt.items[0].questionId.startsWith('wk-en-')?'recall':'choice';
    }
  }
  key='sls-weekly-'+version+':'+user.name+':'+week.weekKey;
  draft=storedDraft(key);
  if(!lastReceipt&&!Object.values(draft?.answers||{}).some(Boolean)&&week.weekKey==='2026-11-23'){
    const olderKey='sls-weekly-v1:'+user.name+':'+week.weekKey;
    const older=storedDraft(olderKey);if(Object.values(older?.answers||{}).some(Boolean)){key=olderKey;draft=older;version='v1';}
  }
  if(draft&&!localStorage.getItem(key+':time')&&sessionStorage.getItem(key+':time'))localStorage.setItem(key+':time',sessionStorage.getItem(key+':time'));
  if(draft&&excludedIds.has(draft.id)){draft.id=crypto.randomUUID();delete draft.finished;delete draft.durationSec;saveDraft();}
  if(completed&&draft){
    if(quota?.remaining&&draft.retry&&!receipts.some(a=>a.id===draft.id))completed=null;
    else clearDraft();
  }
  if(draft?.answers&&Object.entries(draft.answers).some(([id,value])=>!id.startsWith('wk-en-')&&String(value).trim()))format='choice';
  questions=weeklyQuestions(bank,week,version,format);
  renderView();
}
window.addEventListener('hashchange',renderView);
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
init().catch(err=>{root.innerHTML='<section class="panel"><h2>本周练习未能载入</h2><p>'+esc(err.message)+'</p><button class="button" id="reload">重试</button></section>';document.querySelector('#reload').onclick=()=>location.reload();});

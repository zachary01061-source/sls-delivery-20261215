import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {weeklyQuotaPath,rightCount,bestWeeklyRecord,quotaText} from '../vocab/weekly-results.mjs';
import {advancedForWeek} from '../vocab/weekly-plan.mjs';
import {setVocabularyHome,vocabSignIn,weeklyVocabQuery} from '../vocab/sign-in.mjs';
import {spellingHint} from '../vocab/spelling.mjs';
import {extraUnitId,extraReview,spokenForms,gradeExtraVocab} from './grade.mjs';
import {wordAudioUrl} from './word-audio.mjs';
import {practiceClock} from '../portal/practice-clock.mjs';

const root=document.querySelector('#vocab-room');
const weeklyHome='/vocab/weekly.html'+weeklyVocabQuery(new URLSearchParams(location.search));
document.querySelector('[data-vocab-nav="weekly"]').href=weeklyHome;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let user,book,group,batch=1,card=0,turned=false,mode='cards',query='',kind='all',id,answers={},latest=null,history=[],storageKey,markKey,marked=[];
const pages=g=>Math.ceil(g.words.length/10);
const unit=()=>extraUnitId(group.id,batch,mode);
const current=()=>group.words.slice((batch-1)*10,batch*10);
function get(key,fallback){try{return JSON.parse(sessionStorage.getItem(key))||fallback}catch{return fallback}}
function put(key,data){try{sessionStorage.setItem(key,JSON.stringify(data))}catch{}}
async function api(path,options){
 const r=await fetch('/api/'+path,{cache:'no-store',...options});
 if(r.status===401){vocabSignIn('extra-vocab');throw Error('请先登录班级账号。')}
 const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'暂时无法同步，请重试。'),{retryId:d.retryId,quota:d.quota,code:d.code});return d;
}
const supportedMode=m=>['test','dictation'].includes(m)?m:'cards';
let playing=null,clock,excludedIds=new Set(),assignment=null,weeklyQuota=null;
function forWeek(){return mode!=='cards'&&assignment?.unitId===unit();}
function weekRows(){
 const start=assignment.weekKey,end=new Date(Date.parse(start)+604800000).toISOString().slice(0,10);
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'});
 return history.filter(a=>{
   if(a.unitId!==assignment.unitId||a.practiceContext==='independent')return false;
   const explicit=a.weeklyAssignmentWeek||a.weekKey;
   if(explicit)return explicit===start;
   const day=a.createdAt&&Number.isFinite(Date.parse(a.createdAt))?calendar.format(new Date(a.createdAt)):'';
   return day>=start&&day<end;
 });
}
function readAttempt(k){try{return forWeek()?JSON.parse(localStorage.getItem(k)||sessionStorage.getItem(k)):get(k,null);}catch{return null;}}
function storeAttempt(){
 const value={id,answers};
 try{(forWeek()?localStorage:sessionStorage).setItem(storageKey,JSON.stringify(value));}catch{}
}

function startClock(){clock?.close();clock=practiceClock(forWeek()?localStorage:sessionStorage,storageKey+':time',()=>mode!=='cards'&&!latest&&user.role!=='admin');}
function silence(){
 if(!playing)return;
 const {audio,button,notice,timer}=playing;
 playing=null;
 clearTimeout(timer);
 audio.pause();
 audio.removeAttribute('src');
 audio.load();
 button.classList.remove('ev-speaking');
 notice.textContent='';
}
function voiceNotice(){
 return '<p class="ev-speech" role="status"></p>';
}
function pronounce(word,button){
 silence();
 const notice=root.querySelector('.ev-speech');
 const audio=new Audio(wordAudioUrl(word));
 const current={audio,button,notice,timer:0};
 playing=current;
 notice.textContent='正在载入发音…';
 function finish(message){
  if(playing!==current)return;
  silence();
  notice.textContent=message;
 }
 audio.onplaying=()=>{
  if(playing!==current)return;
  clearTimeout(current.timer);
  button.classList.add('ev-speaking');
  notice.textContent='正在播放。';
 };
 audio.onended=()=>finish('播放完毕，可再次点播。');
 audio.onerror=()=>finish('发音载入失败，请点播放重试。');
 current.timer=setTimeout(()=>finish('载入时间较长，请点播放重试。'),20000);
 audio.play().catch(()=>finish('未能开始播放，请点播放重试。'));
}
function loadAttempt(direct=false){
 const requestedWeek=forWeek()?assignment.weekKey:new URL(location.href).searchParams.get('week');
 const taskWeek=/^\d{4}-\d{2}-\d{2}$/.test(requestedWeek)&&Number.isFinite(Date.parse(requestedWeek))?requestedWeek:null;
 const dated=value=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(value)):'';
 const inWeek=a=>{if(!taskWeek)return true;const d=dated(a.createdAt);return (a.weeklyAssignmentWeek||a.weekKey)?(a.weeklyAssignmentWeek||a.weekKey)===taskWeek:(d>=taskWeek&&d<new Date(Date.parse(taskWeek)+604800000).toISOString().slice(0,10));};
 const oldKey='ev-attempt:'+user.name+':'+unit();storageKey=taskWeek?oldKey+':'+taskWeek:oldKey;
 let restored=readAttempt(storageKey)||{};
 if(taskWeek&&!restored.id){const old=get(oldKey,{});const saved=history.find(a=>a.id===old.id);
   if(old.id&&(!saved||saved.practiceContext!=='independent'&&inWeek(saved)))restored=old;}
 if(forWeek()&&history.some(a=>a.id===restored.id&&a.practiceContext==='independent'))restored={};
 id=restored.id&&!excludedIds.has(restored.id)?restored.id:crypto.randomUUID();answers=restored.answers||{};
 latest=(forWeek()?weekRows():history).find(a=>a.unitId===unit()&&inWeek(a)&&(!restored.id||a.id===restored.id))||null;
 if(forWeek()&&weeklyQuota?.remaining===0)latest=weekRows().find(a=>a.id===weeklyQuota.lastAttemptId)||weekRows()[0]||latest;
 if(direct&&latest&&!forWeek()&&!new URL(location.href).searchParams.has('week')){latest=null;id=crypto.randomUUID();answers={};}
 else if(latest)id=latest.id;
 storeAttempt();startClock();
}
function choose(g,n=1,index=0,back=false,destination='cards',direct=false){
 clock?.close();silence();group=g;batch=g?Math.min(pages(g),Math.max(1,Math.trunc(Number(n)||1))):1;card=index;turned=false;mode=supportedMode(destination);latest=null;
 const url=new URL(location.href);const week=url.searchParams.get('week');url.search='';if(week)url.searchParams.set('week',week);
 if(g){
  url.searchParams.set('group',g.id);url.searchParams.set('batch',String(batch));
  if(mode!=='cards'){url.searchParams.set('mode',mode);loadAttempt(direct);}
 }
 if(!back&&url.href!==location.href)window.history.pushState(null,'',url);
 render();
}
function fromUrl(event){
 const params=new URL(location.href).searchParams;
 const direct=!event&&params.has('mode')&&performance.getEntriesByType('navigation')[0]?.type!=='reload';
 choose(book.groups.find(g=>g.id===params.get('group')),params.get('batch'),0,true,params.get('mode'),direct);
}
function results(){
 const quota=forWeek()?weeklyQuota:null,best=quota?bestWeeklyRecord(weekRows(),quota):null;
 return '<article class="ev-surface ev-results"><h2>'+(best?'本周最高 '+rightCount(best):'本组答对 '+rightCount(latest))+' / '+latest.items.length+'</h2><p class="ev-sub">'+(user.role==='admin'?'教师预览':quota?quotaText(quota)+' 最近一次答对 '+rightCount(latest)+' / '+latest.items.length+' 题。':'这次成绩已存入学习档案。')+'</p>'+

 latest.items.map(i=>'<article><strong>'+esc(i.prompt)+'</strong> · '+(i.correct?'答对':'答错')+'<small>'+(mode==='dictation'||i.questionId.startsWith('en-')?'你的拼写':'你的选择')+'　'+esc(i.answer)+'</small>'+(!i.correct?'<small>'+(mode==='dictation'||i.questionId.startsWith('en-')?'参考拼写':'参考释义')+'　'+esc(i.expected)+'</small>':'')+'</article>').join('')+
 '<div class="ev-actions"><a class="soft" href="'+weeklyHome+'">返回本周词汇</a>'+(quota?.remaining===0?'':'<button data-ev="retry">'+(quota?'再次提交':'重测本组')+'</button>')+'</div></article>';
}
function quiz(){
 if(latest)return results();
 const oldChoice=mode==='test'&&Object.entries(answers).some(([k,v])=>!k.startsWith('en-')&&String(v).trim());
 const review=extraReview(book,unit(),oldChoice?'choice':'recall'),teacher=user.role==='admin',dictation=mode==='dictation';
 const body=review.questions.map((q,i)=>{
  if(dictation)return '<fieldset class="ev-fieldset ev-dict-field"><legend>第 '+(i+1)+' 词</legend><button type="button" data-sound="'+i+'" class="soft ev-listen" aria-label="播放第 '+(i+1)+' 词英文发音">播放 ↻</button><label><span class="ev-visually-hidden">第 '+(i+1)+' 词的拼写</span><input type="text" name="'+esc(q.questionId)+'" value="'+esc(answers[q.questionId]||'')+'" required pattern=".*\\S.*" maxlength="300" autocapitalize="off" autocomplete="off" spellcheck="false" lang="en" '+(teacher?'disabled':'')+' placeholder="输入英文"></label></fieldset>';
  if(!oldChoice)return '<fieldset class="ev-fieldset"><legend>'+String(i+1)+'. '+esc(q.prompt)+'</legend><label><span class="ev-visually-hidden">英文答案</span><input type="text" name="'+esc(q.questionId)+'" value="'+esc(answers[q.questionId]||'')+'" required maxlength="180" lang="en" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" placeholder="输入英文单词或短语"></label><details><summary>拼写提示</summary>'+esc(spellingHint(q.word))+'</details></fieldset>';
  return '<fieldset class="ev-fieldset"'+''+'><legend>'+String(i+1)+'. '+esc(q.word)+'</legend>'+q.options.map(o=>'<label><input type="radio" required name="'+esc(q.questionId)+'" value="'+esc(o)+'"'+(answers[q.questionId]===o?' checked':'')+'>'+esc(o)+'</label>').join('')+'</fieldset>';
 }).join('');
 return '<form id="ev-test" class="ev-surface"><h2>'+(dictation?'本组听写':'本组中译英练习')+'</h2>'+(forWeek()&&weeklyQuota?'<p class="ev-sub">'+quotaText(weeklyQuota)+' 本周取最高分。</p>':'')+(dictation?'<p class="ev-sub">每次播放一个词或短语，听清后写下拼写。</p>'+voiceNotice():'')+body+
  (teacher?'<button type="submit">查看预览成绩</button><span role="status" class="ev-status"></span>':'<button type="submit">交卷并记录成绩</button><span role="status" class="ev-status"></span>')+'</form>';
}
function flashcards(){
 const cards=current(),row=cards[card];
 return '<section class="ev-surface"><p class="ev-sub">'+esc(row.section)+'　·　'+(card+1)+' / '+cards.length+(row.number?'　·　原编号 '+esc(row.numbers?.join('–')||row.number):'')+'</p>'+
 '<button class="ev-card" data-ev="flip" aria-label="翻转词卡"><b lang="en">'+esc(row.word)+'</b>'+(turned?'<em>'+esc(row.recallMeaning||row.meaning)+'</em>':'<small>轻点查看释义</small>')+'</button>'+
 '<div class="ev-actions"><button class="soft ev-listen" data-ev="speak">英文发音 ↻</button><button class="soft" data-ev="prev" '+(card===0?'disabled':'')+'>上一词</button><button data-ev="'+(card===cards.length-1?'test':'next')+'">'+(card===cards.length-1?'进入中译英练习 →':'下一词 →')+'</button><button class="soft" data-ev="mark" aria-pressed="'+marked.includes(row.id)+'">'+(marked.includes(row.id)?'已加本机复习':'加入本机复习')+'</button></div>'+voiceNotice()+'</section>';
}
function nav(){
 return '<div class="ev-filters"><label>词表<select id="ev-group">'+book.groups.map(g=>'<option value="'+g.id+'"'+(g===group?' selected':'')+'>'+esc(g.title)+'</option>').join('')+'</select></label>'+
 '<label>词卡组<select id="ev-batch">'+Array.from({length:pages(group)},(_,i)=>'<option value="'+(i+1)+'"'+(batch===i+1?' selected':'')+'>第 '+(i+1)+' 组</option>').join('')+'</select></label>'+
 '<button class="soft" data-ev="all">全部词表</button></div><nav class="ev-actions"><button data-ev="cards" class="soft" aria-pressed="'+(mode==='cards')+'">翻卡背词</button><button data-ev="test" class="soft" aria-pressed="'+(mode==='test')+'">中译英练习</button><button data-ev="dictation" class="soft" aria-pressed="'+(mode==='dictation')+'">整组听写</button></nav>';
}
function showList(){
 const key=query.trim().toLowerCase();
 if(key||kind==='star'){
  const hits=book.groups.flatMap(g=>g.words.map((row,i)=>({g,row,i}))).filter(({row,g})=>(kind!=='star'||marked.includes(row.id))&&(!['scene','freq'].includes(kind)||(kind==='freq')===g.id.startsWith('freq'))&&(!key||(row.word+' '+row.meaning+' '+row.section).toLowerCase().includes(key)));
  return '<p class="ev-count">'+hits.length+' 个匹配词条</p><div class="ev-search-list">'+hits.slice(0,150).map(({g,row,i})=>'<button class="soft" data-jump="'+g.id+'" data-index="'+i+'">'+esc(row.word)+'<small>'+esc(row.recallMeaning||row.meaning)+' · '+esc(g.title)+'</small></button>').join('')+'</div>'+
   (hits.length>150?'<p class="ev-sub">显示前 150 条，可继续输入以缩小范围。</p>':'');
 }
 const groups=book.groups.filter(g=>kind==='all'||(kind==='freq')===g.id.startsWith('freq'));
 return '<div class="ev-tiles">'+groups.map(g=>'<button class="ev-tile" data-group="'+g.id+'">'+esc(g.title)+'<span>'+g.words.length+' 张词卡　·　'+pages(g)+' 组</span></button>').join('')+'</div>';
}
function render(){
 const count=book.groups.reduce((n,g)=>n+g.words.length,0);
 root.innerHTML='<a href="'+weeklyHome+'">← 本周词汇</a><header class="ev-head"><span class="ev-eyebrow">听力词汇</span><h1>'+esc(group?group.title:book.title)+'</h1><p class="ev-sub">'+(group?'每组最多 10 个词。中译英练习和听写成绩会分别记入学习档案。':count.toLocaleString('zh-CN')+' 张词卡，覆盖 16 个场景及原书编号高频词。')+'</p></header>'+
 (group?nav()+(mode==='cards'?flashcards():quiz()):'<div class="ev-filters"><label>查找词条<input class="field" type="search" id="ev-search" value="'+esc(query)+'" placeholder="英文、中文或场景"></label><label>显示范围<select id="ev-filter">'+[['all','全部词表'],['scene','场景词汇'],['freq','编号高频词'],['star','本机复习词']].map(([k,v])=>'<option value="'+k+'"'+(kind===k?' selected':'')+'>'+v+'</option>').join('')+'</select></label></div><div id="ev-list">'+showList()+'</div>');
}
root.oninput=e=>{
 if(e.target.form?.id==='ev-test'&&e.target.type==='text'){answers[e.target.name]=e.target.value;storeAttempt();}
 if(e.target.id==='ev-search'){query=e.target.value;root.querySelector('#ev-list').innerHTML=showList();}
};
root.onchange=e=>{
 if(e.target.id==='ev-filter'){kind=e.target.value;root.querySelector('#ev-list').innerHTML=showList();}
 if(e.target.id==='ev-group')choose(book.groups.find(g=>g.id===e.target.value),1,0,false,mode);
 if(e.target.id==='ev-batch')choose(group,e.target.value,0,false,mode);
 if(e.target.form?.id==='ev-test'){answers=Object.fromEntries(new FormData(e.target.form));storeAttempt();}
};
root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.group){choose(book.groups.find(g=>g.id===b.dataset.group));return;}
 if(b.dataset.jump){const i=Number(b.dataset.index);choose(book.groups.find(g=>g.id===b.dataset.jump),1+Math.floor(i/10),i%10);return;}
 if(b.hasAttribute('data-sound')){
  const row=current()[Number(b.dataset.sound)];if(row)pronounce(spokenForms(row.word)[0],b);return;
 }
 const what=b.dataset.ev;if(!what)return;
 if(what==='speak'){pronounce(spokenForms(current()[card].word)[0],b);return;}
 if(what==='all'){choose(null);return;}
 if(what==='flip')turned=!turned;
 if(what==='prev'||what==='next'){silence();card+=what==='prev'?-1:1;turned=false;}
 if(['cards','test','dictation'].includes(what)){choose(group,batch,card,false,what);return;}
 if(what==='mark'){const key=current()[card].id;marked=marked.includes(key)?marked.filter(x=>x!==key):[...marked,key];try{localStorage.setItem(markKey,JSON.stringify(marked))}catch{}}
 if(what==='retry'){if(forWeek()&&weeklyQuota?.remaining===0)return;latest=null;answers={};id=crypto.randomUUID();startClock();storeAttempt();}
 render();
};
root.onsubmit=async e=>{
 if(e.target.id!=='ev-test')return;
 e.preventDefault();const form=e.target,submit=form.querySelector('button[type=submit]');if(!submit||submit.disabled)return;
 answers=Object.fromEntries(new FormData(form));storeAttempt();submit.disabled=true;
 const currentClock=clock;
 const ticket={id,...(forWeek()?{weeklyAssignmentWeek:assignment.weekKey}:{}),durationSec:currentClock.seconds(),accountName:user.name,type:mode==='dictation'?'dictation':'vocabulary',unitId:unit(),title:book.title,items:Object.entries(answers).map(([questionId,answer])=>({questionId,answer}))};
 try{const result=user.role==='admin'?{attempt:{...gradeExtraVocab(book,ticket),id:ticket.id}}:await api('attempts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ticket)});currentClock.finish();if(result.quota&&ticket.weeklyAssignmentWeek===assignment?.weekKey)weeklyQuota=result.quota;history=history.filter(a=>a.id!==result.attempt.id);history.unshift(result.attempt);if(group&&unit()===ticket.unitId&&id===ticket.id){latest=result.attempt;render();}}
 catch(error){
  if(error.code==='weekly_limit'&&error.quota&&ticket.weeklyAssignmentWeek===assignment?.weekKey){
   weeklyQuota=error.quota;
   try{history=(await api('attempts')).attempts;
    if(group&&unit()===ticket.unitId&&id===ticket.id){
      latest=weekRows().find(a=>a.id===weeklyQuota.lastAttemptId)||weekRows()[0];
      if(latest){id=latest.id;answers={};storeAttempt();currentClock.finish();render();return;}
    }
   }catch{}
  }
  if(error.retryId&&group&&unit()===ticket.unitId&&id===ticket.id){id=error.retryId;storeAttempt();}submit.disabled=false;form.querySelector('[role=status]').textContent=error.message;}
};
try{
 [user,book]=await Promise.all([api('me'),fetch('./words.json').then(r=>{if(!r.ok)throw Error('词表载入失败。');return r.json()})]);
  setVocabularyHome(user);
 markKey='ev-review:'+user.name;try{marked=JSON.parse(localStorage.getItem(markKey))||[]}catch{}
 const requestedWeek=new URL(location.href).searchParams.get('week');
 const [weekInfo,data]=await Promise.all([api('week'),user.role==='admin'?null:api('attempts')]);
 const weekKey=/^\d{4}-\d{2}-\d{2}$/.test(requestedWeek)&&Number.isFinite(Date.parse(requestedWeek))?requestedWeek:weekInfo.weekKey;
 const deck=advancedForWeek(book.groups.map(g=>({id:'extra-vocab-'+g.id,title:g.title,count:g.words.length})),weekKey);
 if(deck&&requestedWeek===weekKey)assignment={unitId:deck.unitId,weekKey};
 if(data){
  history=data.attempts;excludedIds=new Set(data.excludedIds||[]);
  if(assignment)weeklyQuota=(await api(weeklyQuotaPath('vocabulary',assignment.unitId,weekKey))).quota;
 }

 window.onpopstate=fromUrl;window.addEventListener('pagehide',silence);window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 fromUrl();
}catch(error){root.textContent=error.message;const b=document.createElement('button');b.textContent='重新载入';b.onclick=()=>location.reload();root.append(' ',b);}

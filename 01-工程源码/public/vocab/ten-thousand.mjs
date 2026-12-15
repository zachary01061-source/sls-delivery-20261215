import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {vocabSignIn} from './sign-in.mjs';
import {spellingHint} from './spelling.mjs';
import {wordGoal,wordUnit,writtenPrefix,questionPrefix,progressCounts,gradeWordRound} from './ten-thousand-grade.mjs';
import {practiceClock} from '../portal/practice-clock.mjs';
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sample(arr,n){
  const pool=[...arr];
  for(let i=0;i<Math.min(n,pool.length);i++){
    const j=i+Math.floor(Math.random()*(pool.length-i));[pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool.slice(0,n);
}
export async function openWordGoal(main,user){
  const api=async(path,options)=>{
    const r=await fetch('/api/'+path,{cache:'no-store',...options});
    if(r.status===401){vocabSignIn('vocab');throw Error('请重新登录。');}
    const data=await r.json();
    if(!r.ok)throw Object.assign(Error(data.error||'读取失败，请刷新重试。'),{retryId:data.retryId});return data;
  };
  const [bank,tracked]=await Promise.all([fetch('/vocab/ten-thousand.json').then(r=>{if(!r.ok)throw Error('词库加载失败。');return r.json();}),api('word-progress')]);
  if(tracked.owner!==user.name)throw Error('当前账号已切换，请刷新。');
  const latest=new Map(tracked.known),meanings=new Map(bank),storageKey=wordUnit+'|'+user.name;
  let draft=null,busy=false,stage='all',clock;
  function startClock(){clock?.close();clock=practiceClock(sessionStorage,storageKey+':time');}
  const btn=(id,fn)=>main.querySelector('#'+id)?.addEventListener('click',fn);
  function persist(){try{if(draft)sessionStorage.setItem(storageKey,JSON.stringify(draft));else sessionStorage.removeItem(storageKey);}catch{}}
  function drawIntro(){
    const counts=progressCounts(latest);
    main.innerHTML='<section class="hero"><div><h1>一万词计划</h1><p>每组 20 题。看中文写英文，再复习上次答错的词。</p></div></section>'+
      '<section class="panel settings"><h2>我的词库进度</h2><p><strong>'+counts.correct.toLocaleString()+' / 10,000</strong> 个词最近一次答对</p><progress max="10000" value="'+counts.correct+'" style="width:min(100%,32rem);accent-color:#185c4b"></progress><p>累计练过 '+counts.seen.toLocaleString()+' 词 · 待复习 '+counts.review.toLocaleString()+' 词 · 未练 '+counts.remaining.toLocaleString()+' 词</p>'+
      '<label>选词范围 <select id="scope"><option value="all">全部 10,000 词</option>'+Array.from({length:5},(_,i)=>'<option value="'+i+'">第 '+(i*2000+1)+'–'+((i+1)*2000)+' 词</option>').join('')+'</select></label><div class="controls"><button class="button primary" id="start">开始下一组</button>'+(counts.review?'<button class="button" id="mistakes">只练错词</button>':'')+'</div><p>词表按常用程度排列。每个词只计一次，进度取自实际提交。'+(user.role==='admin'?'当前为教师预览。':'')+'</p><a href="/vocab/wordlist-notes-and-licenses.txt">词表来源与许可</a></section>';
    const select=main.querySelector('#scope');select.value=stage;select.onchange=()=>stage=select.value;
    btn('start',()=>start(false));btn('mistakes',()=>start(true));
  }
  function start(reviewOnly){
    const source=reviewOnly||stage==='all'?bank:bank.slice(Number(stage)*2000,(Number(stage)+1)*2000);
    const missed=source.filter(([w])=>latest.get(w)===false),fresh=source.filter(([w])=>!latest.has(w));
    const review=sample(missed,reviewOnly?20:Math.min(4,missed.length));
    const chosen=[...review,...(reviewOnly?[]:sample(fresh,20-review.length))];
    if(!reviewOnly&&chosen.length<20){
      const used=new Set(chosen.map(x=>x[0]));
      chosen.push(...sample(source.filter(([w])=>!used.has(w)),20-chosen.length));
    }
    if(!chosen.length){drawIntro();return;}
    draft={format:'recall',id:crypto.randomUUID(),start:Date.now(),pos:0,answers:{},items:sample(chosen,20).map(([word])=>({word}))};startClock();persist();question();
  }
  function question(){
    const item=draft.items[draft.pos],selected=draft.answers[item.word];
    const recall=draft.format==='recall';
    const input=recall?'<h1>'+esc(meanings.get(item.word))+'</h1><label for="written">写出英文</label><input id="written" class="answer" maxlength="180" lang="en" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" value="'+esc(selected||'')+'"><details><summary>拼写提示</summary>'+esc(spellingHint(item.word))+'</details><button class="button" id="skip">不记得，计为错词</button>':'<h1 lang="en">'+esc(item.word)+'</h1><h2>选择这个词的一项常见释义</h2><div class="controls">'+item.options.map((m,i)=>'<button class="range '+(selected===m?'active':'')+'" data-choice="'+i+'">'+esc(m)+'</button>').join('')+'</div>';
    main.innerHTML='<section class="panel settings"><p>一万词计划　·　第 '+(draft.pos+1)+' / '+draft.items.length+' 题</p>'+input+'<div class="controls">'+(draft.pos?'<button id="prev" class="button">上一题</button>':'')+'<button id="next" class="button primary" '+(selected===undefined?'disabled':'')+'>'+(draft.pos===draft.items.length-1?'提交本组':'下一题')+'</button></div><p role="status" id="message"></p></section>';
    const field=main.querySelector('#written');
    if(field){
      field.oninput=()=>{draft.answers[item.word]=field.value;main.querySelector('#next').disabled=!field.value.trim();persist();};
      field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)main.querySelector('#next').click();};
      btn('skip',()=>{draft.answers[item.word]='';persist();if(draft.pos===draft.items.length-1){submit();return;}draft.pos++;question();});
    }
    main.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{draft.answers[item.word]=item.options[Number(b.dataset.choice)];persist();question();});
    btn('prev',()=>{draft.pos--;persist();question();});
    btn('next',()=>{if(draft.pos===draft.items.length-1){submit();return;}draft.pos++;persist();question();});
  }
  async function submit(){
    if(busy)return;busy=true;
    const buttons=main.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
    main.querySelector('#message').textContent='正在保存…';
    try{
      const body={id:draft.id,accountName:user.name,type:'vocabulary',title:'一万词计划 · 词义训练',unitId:wordUnit,durationSec:clock.seconds(),items:draft.items.map(({word})=>({questionId:(draft.format==='recall'?writtenPrefix:questionPrefix)+word,answer:draft.answers[word]}))};
      let result;
      if(user.role==='admin')result=gradeWordRound(bank,body);
      else result=(await api('attempts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).attempt;
      if(result.unitId!==wordUnit||result.items.length!==draft.items.length)throw Error('提交记录不符，请刷新核对。');
      for(const q of result.items)latest.set(q.word,q.correct);
      const missed=result.items.filter(q=>!q.correct),stats=progressCounts(latest);
      clock.finish();draft=null;persist();
      main.innerHTML='<section class="panel settings"><h1>本组答对 '+(result.items.length-missed.length)+' / '+result.items.length+' 题</h1><p>'+ (user.role==='admin'?'教师预览':'已记入个人学习档案')+' · 累计练过 '+stats.seen+' 词，最近答对 '+stats.correct+' 词。</p><div class="controls"><button id="again" class="button primary">继续下一组</button><button id="progress" class="button">看学习进度</button></div>'+(missed.length?'<h2>本组错词</h2>'+missed.map(q=>'<p><b lang="en">'+esc(q.word)+'</b>　'+esc(q.meaning||q.expected)+'</p>').join(''):'')+'</section>';
      btn('again',()=>start(false));btn('progress',drawIntro);
    }catch(e){if(e.retryId){draft.id=e.retryId;persist();}buttons.forEach(b=>b.disabled=false);main.querySelector('#message').textContent=e.message+' 可以重新提交本组。';}finally{busy=false;}
  }
  try{
    const stored=JSON.parse(sessionStorage.getItem(storageKey));
    if(stored&&typeof stored.id==='string'&&stored.items?.length>0&&stored.items.length<=20&&Number.isInteger(stored.pos)&&stored.pos>=0&&stored.pos<stored.items.length&&stored.answers&&stored.items.every(q=>meanings.has(q.word)&&(stored.format==='recall'||(Array.isArray(q.options)&&q.options.includes(meanings.get(q.word))))))draft=stored;
  }catch{}
  if(draft&&!draft.format&&!Object.keys(draft.answers).length)draft.format='recall';
  if(draft){startClock();question();}else if(new URLSearchParams(location.search).get('scope')==='mistakes'&&[...latest.values()].some(v=>v===false))start(true);else drawIntro();
}

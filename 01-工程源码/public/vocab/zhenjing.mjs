import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {assignedAttempt,leftHomework,openedHomework} from '../reading/class-homework.mjs?v=20261213-periods';
const homework=openedHomework();
const screen=document.getElementById('screen');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modeLabel={ce:'中译英',ec:'英译中'};
let user,catalog,renderId=0,chosenList=1,chosenMode='ce',lastAttempt=null;
async function api(path,body){
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const result=await r.json();if(!r.ok)throw Object.assign(Error(result.error||'请求未完成，请重试。'),{status:r.status,retryId:result.retryId});return result;
}
function draft(key){
 try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data));}catch{}}
function showResult(r){
 lastAttempt=r;screen.innerHTML='<p><a href="#">返回目录</a></p><section class="panel"><h2>'+esc(r.title)+'</h2><strong>答对 '+r.correct+' / '+r.total+' 词 · 正确率 '+Math.round(100*r.correct/r.total)+'%</strong><ol>'+r.items.map(q=>'<li class="'+(q.correct?'':'incorrect')+'">'+esc(q.prompt)+' · '+esc(q.answer)+' · '+(q.correct?'正确':'参考答案 '+esc(q.expected))+'</li>').join('')+'</ol><button type="button" id="redo">再练一次</button></section>';
 document.querySelector('#redo').onclick=()=>{lastAttempt=null;void route();};
}
function directory(){
 const lists=[...new Set(catalog.tasks.map(t=>t.list))];
 screen.innerHTML='<details><summary>阅读原书与练习册 · 321 页</summary><div class="docs">'+catalog.books.map(b=>'<a target="_blank" rel="noopener" href="'+esc(b.url)+'">'+esc(b.label)+'</a>').join('')+'</div></details><section class="panel"><h2>单词练习</h2><p>'+catalog.wordCount+' 个词条 · '+lists.length+' 个 List</p><div class="filters"><label>词表 <select id="list">'+lists.map(k=>'<option '+(k===chosenList?'selected':'')+'>'+k+'</option>').join('')+'</select></label><label>练习方向 <select id="mode">'+Object.entries(modeLabel).map(([k,v])=>'<option value="'+k+'" '+(k===chosenMode?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div><div class="sets"></div></section>';
 function sets(){screen.querySelector('.sets').innerHTML=catalog.tasks.filter(t=>t.list===chosenList&&t.mode===chosenMode).map(t=>'<a href="#'+t.id+'">List '+t.list+' · 第 '+t.first+'–'+t.last+' 词 · '+modeLabel[t.mode]+'</a>').join('');}
 screen.querySelector('#list').onchange=e=>{chosenList=Number(e.target.value);sets();};screen.querySelector('#mode').onchange=e=>{chosenMode=e.target.value;sets();};sets();
}
async function route(){
 const n=++renderId,id=location.hash.slice(1);
 const currentUrl=new URL(location.href);
 if(leftHomework(homework,currentUrl)){location.replace(currentUrl.href);return;}
 try{
  user??=await api('me');catalog??=await api('zhenjing');if(n!==renderId)return;
  if(!id){lastAttempt=null;directory();return;}
  if(lastAttempt?.unitId===id){showResult(lastAttempt);return;}
  const task=catalog.tasks.find(t=>t.id===id);if(!task)throw Error('找不到这组练习。');
  chosenList=task.list;chosenMode=task.mode;
  const unit=await api('zhenjing?unit='+id);if(n!==renderId)return;
  const params=new URLSearchParams(location.search),day=params.get('day'),assignment=params.get('assignment');
  const assigned=/^20\d{2}-\d{2}-\d{2}$/.test(day||'')&&assignment===day+':'+id;
  const key='sls-zhenjing:'+user.name+':'+id+(homework?':'+homework.id:assigned?':'+assignment:''), saved=draft(key);
  const entry={id:saved.id||crypto.randomUUID(),start:saved.start||Date.now(),answers:saved.answers||{}};
  screen.innerHTML='<p><a href="#">返回目录</a></p><form class="panel"><h2>'+esc(unit.title)+'</h2>'+unit.questions.map(q=>'<label class="q"><b>'+esc(q.id)+'</b><span>'+esc(q.prompt)+'</span><input name="'+q.id+'" autocomplete="off" maxlength="280" required value="'+esc(entry.answers[q.id])+'"></label>').join('')+'<button type="submit">提交练习</button><p role="status"></p></form>';
  const form=screen.querySelector('form');
  if(user.role!=='student'){form.querySelector('button').remove();for(const input of form.querySelectorAll('input'))input.disabled=true;form.querySelector('[role=status]').textContent='教师预览';return;}
  form.oninput=()=>{entry.answers=Object.fromEntries(new FormData(form));save(key,entry);};
  form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;const btn=form.querySelector('button');btn.disabled=true;form.oninput();
   try{const body={id:entry.id,accountName:user.name,...(assigned?{zjAssignmentId:assignment}:{}),type:'vocabulary',unitId:id,title:unit.title,durationSec:Math.max(0,Math.floor((Date.now()-entry.start)/1000)),items:unit.questions.map(q=>({questionId:q.id,answer:entry.answers[q.id]||''}))};
    const data=await api('attempts',assignedAttempt(homework,body));localStorage.removeItem(key);if(n===renderId)showResult(data.attempt);
   }catch(error){if(error.retryId){entry.id=error.retryId;save(key,entry);}form.querySelector('[role=status]').textContent=error.message;btn.disabled=false;}
  };
 }catch(error){if(n===renderId)screen.innerHTML=error.status===401?'<p>请先登录班级账号。</p><a href="'+esc(homework?'/portal/?'+new URLSearchParams({classAssignment:homework.id}):'/portal/?'+new URLSearchParams({practice:'zhenjing',day:new URLSearchParams(location.search).get('day')||'',assignment:new URLSearchParams(location.search).get('assignment')||''})+location.hash)+'">进入班级登录</a>':'<p>'+esc(error.message)+'</p><a href="#">返回目录</a>';}
}
window.addEventListener('hashchange',route);void route();

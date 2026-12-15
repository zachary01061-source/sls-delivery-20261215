import {bankFetch} from '../portal/bank-session.mjs';

const screen=document.getElementById('screen');
const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const id=location.hash.slice(1),assignment=new URLSearchParams(location.search).get('classAssignment');
const sourcePath='wanglu?'+new URLSearchParams({unit:id,...(assignment?{assignment}:{})});
const retryText=()=>'<a href="/portal/#homework">返回今日作业</a>';
async function api(path,body){
 const r=await bankFetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const info=await r.json();
 if(!r.ok)throw Object.assign(new Error(info.error||'暂时无法提交，请再试一次。'),{status:r.status,retryId:info.retryId});
 return info;
}
function pageImages(task){
 if(!task.pages.length)return '';
 return '<details><summary>核对原书页</summary>'+task.pages.map(p=>'<figure><figcaption>PDF 第 '+escape(p.page)+' 页</figcaption><img loading="lazy" alt="王陆语料库，第 '+escape(p.page)+' 页" src="'+escape(p.url)+'"></figure>').join('')+'</details>';
}
function players(task){
 return '<label>本页段词表练习音（合成朗读）<audio controls preload="none" src="'+escape(task.audio)+'"></audio></label>'+
  (task.recordings.length?'<details><summary>扩展练习 · 出版社原录音</summary><p>原录音覆盖完整 Test 或训练单元。提交本次作业时请使用上方的页段练习音。</p>'+task.recordings.map(r=>'<label>'+escape(r.title)+'<audio controls preload="none" src="'+escape(r.url)+'"></audio></label>').join('')+'</details>':'');
}
function result(task,attempt){
 const rows=attempt.items||[],mistakes=rows.filter(r=>!r.correct),extras=attempt.wangluExtras||[];
 const table=values=>'<table><thead><tr><th>序号</th><th>你的听写</th><th>参考拼写</th></tr></thead><tbody>'+values.map(q=>'<tr><td>'+escape(q.number)+'</td><td class="'+(q.correct?'':'miss')+'">'+escape(q.answer||'未写')+'</td><td>'+escape(q.expected)+'</td></tr>').join('')+'</tbody></table>';
 screen.innerHTML='<section class="panel"><h2>'+escape(task.title)+'</h2><div class="metrics"><strong>'+escape(attempt.correct)+' / '+escape(attempt.total)+'</strong><span>正确率 '+escape(attempt.score)+'%</span></div>'+
 (mistakes.length?'<h3>需要复习的词</h3>'+table(mistakes):'<p>本次词条全部写对。</p>')+
 (extras.length?'<p>多写了 '+extras.length+' 项，正确率按参考词条与多写词条的总数计算。　'+extras.map(escape).join('、')+'</p>':'')+
 '<details><summary>全部词条</summary>'+table(rows)+'</details>'+pageImages(task)+retryText()+'</section>';
}
function exercise(task,user,preview){
 screen.innerHTML='<section class="panel"><h2>'+escape(task.title)+'</h2>'+players(task)+
 (preview?pageImages(task):'<form><label>听写内容<textarea name="text" spellcheck="false" autocomplete="off" maxlength="48000" placeholder="按录音顺序，每行写一个词或词组。听不清的那一行可以填 ?。" required></textarea></label><button type="submit">交卷并查看结果</button><p role="status"></p></form>')+'</section>';
 if(preview)return;
 const form=screen.querySelector('form'),area=form.elements.text,btn=form.querySelector('button'),status=form.querySelector('[role=status]');
 const key='sls-wanglu-v1:'+encodeURIComponent(user.name)+':'+id+':'+assignment;
 let draft;
 try{draft=JSON.parse(localStorage.getItem(key));}catch{}
 if(!draft||typeof draft.text!=='string'||!Number.isFinite(draft.start))draft={text:'',start:Date.now(),id:crypto.randomUUID()};
 area.value=draft.text;
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(draft));}catch{}};
 save();area.addEventListener('input',()=>{draft.text=area.value;save();});
 form.onsubmit=async event=>{
  event.preventDefault();if(btn.disabled||!area.value.trim())return;
  btn.disabled=true;status.textContent='正在核对词条…';
  try{
   const receipt=await api('attempts',{id:draft.id,unitId:id,type:'listening',title:task.title,mode:'practice',classAssignmentId:assignment,items:[],transcription:area.value,durationSec:Math.max(0,Math.floor((Date.now()-draft.start)/1000)),practiceContext:'independent'});
   const fresh=await api(sourcePath);try{localStorage.removeItem(key);}catch{}
   result(fresh.task,receipt.attempt);
  }catch(error){if(error.retryId){draft.id=error.retryId;save();}btn.disabled=false;status.textContent=error.message;}
 };
}
async function openTask(){
 try{
  const user=await api('me'),data=await api(sourcePath);
  if(data.attempt)result(data.task,data.attempt);else exercise(data.task,user,data.preview);
 }catch(error){
  screen.innerHTML=error.status===401?'<p>请登录后继续这份作业。</p><a href="/portal/?'+escape(new URLSearchParams({classAssignment:assignment||''}).toString())+'">进入班级登录</a>':'<p>'+escape(error.message)+'</p>'+retryText();
 }
}
window.addEventListener('hashchange',()=>location.reload());
void openTask();

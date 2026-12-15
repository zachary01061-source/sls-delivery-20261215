import {bankTitle} from '../portal/bank-brand.mjs';
import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {attachPromptPrint} from '../portal/prompt-print.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {trialProductive} from '../portal/trial-productive.mjs';
import {trialDateOK} from '../portal/trial-date.mjs';
import {renderPublishedFeedback} from '../portal/rubric-feedback.mjs';
import {pendingRecording,saveRecording,forgetRecording} from './draft.mjs';
import {requireAccount,sendAttempt,sendRecording} from '../reading/classroom.mjs';
import {speakingWeek} from './tasks.mjs';
import {markingRequest} from './marking.mjs';

import {recordedSeconds} from '../reading/marking-audio.mjs';
import {practiceClock} from '../portal/practice-clock.mjs';
import {weeklyQuota} from '../portal/weekly-receipt.mjs';

const root=document.querySelector('#speaking'),params=new URLSearchParams(location.search);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const entry=/^\d+$/.test(params.get('entry')||'')?params.get('entry'):undefined;
const requested=params.get('attempt'),trial=params.get('trial');
const clipOwner=()=>trial===null?account.name:account.name+':daily:'+trial;
const maxBytes=5*1024*1024;
const allowed=['audio/webm','audio/mp4','audio/ogg'];
const statuses={pending:'待教师批改',failed:'未能读取教师反馈'};
let account,task,submittedText='',attemptId,recorded=false,attemptSaved=false,blob=null,previewUrl='',stream=null,recorder=null,timeTimer=null,pollTimer=null,busy=false,markBusy=false;
let clock,key='',alive=true,generation=0,clipVersion='',savedClip=false;
const $=s=>root.querySelector(s);
function stopTracks(){stream?.getTracks().forEach(t=>t.stop());stream=null;}
function dispose(){alive=false;generation++;clearInterval(timeTimer);clearTimeout(pollTimer);if(recorder?.state==='recording')recorder.stop();stopTracks();if(previewUrl)URL.revokeObjectURL(previewUrl);}
function recURL(){return '/api/recordings/'+encodeURIComponent(attemptId)+(entry?'?entry='+entry:'');}
async function keepClip(){
  if(!blob||!key)return;
  const version=clipVersion;
  try{
    await saveRecording(clipOwner(),{week:task.weekKey,id:attemptId,version,blob});
    if(clipVersion===version)savedClip=true;
  }catch{if(clipVersion===version)savedClip=false;}
}
function setBlob(next,restored=''){
  if(!next||next.size===0||next.size>maxBytes||!allowed.includes(next.type.split(';')[0]))throw Error('请选择 5 MiB 以内的 WebM、M4A 或 Ogg 录音。');
  blob=next;clipVersion=restored||crypto.randomUUID();savedClip=Boolean(restored);if(!restored)void keepClip();if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(next);$('#clip').innerHTML='<audio controls preload="metadata" src="'+esc(previewUrl)+'"></audio>';
  $('#status').textContent='已就绪，可先试听。';$('#submit-sp').disabled=false;
}
function top(){return '<div class="title"><h1>'+(requested?'口语评分':trial!==null?'每日口语':'每周口语')+'</h1>'+(task?'<p>'+esc(task.weekKey)+(trial!==null?' · ':' 起 · ')+esc(task.title.replace('本周口语 · ',''))+'</p>':'')+'</div>';}
function prompts(){
  if(!task)return '';
  return task.parts.map(p=>'<section class="panel speakpart"><h2>'+esc(p.label)+'<small>'+esc(p.type)+'</small></h2>'+(p.lead?'<p class="lead" lang="en">'+esc(p.lead)+'</p>':'')+'<ul lang="en">'+p.lines.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul></section>').join('');
}
async function startMic(){
  if(busy||recorder?.state==='recording')return;
  try{
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('此浏览器无法录音，可在设备上录音后选择文件。');
    $('#rec-start').disabled=true;$('#status').textContent='请允许浏览器使用麦克风。';
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(!alive){stopTracks();return;}
    const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(x=>MediaRecorder.isTypeSupported(x));
    if(!mime)throw Error('此浏览器无法录制支持的格式，请选择录音文件。');
    recorder=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:40000});
    const chunks=[];let size=0;const start=Date.now(),local=recorder;
    local.ondataavailable=e=>{if(e.data.size){size+=e.data.size;chunks.push(e.data);}if((size>maxBytes-160000||Date.now()-start>=298500)&&local.state==='recording')local.stop();};
    local.onstop=()=>{stopTracks();clearInterval(timeTimer);if(!alive)return;$('#rec-stop').disabled=true;$('#rec-start').disabled=false;$('#pick').disabled=false;$('#time').textContent='';try{setBlob(new Blob(chunks,{type:local.mimeType}));}catch(e){$('#status').textContent=e.message;$('#submit-sp').disabled=!blob;}};
    local.onerror=()=>{stopTracks();if(alive)$('#status').textContent='录音中断，请重新录制。';};
    local.start(750);$('#rec-stop').disabled=false;$('#pick').disabled=true;$('#submit-sp').disabled=true;$('#status').textContent='正在录音，答完本组 Part 1 问题后点「结束录音」。';
    timeTimer=setInterval(()=>{const t=Math.floor((Date.now()-start)/1000);$('#time').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');},300);
  }catch(e){stopTracks();if(alive){$('#rec-start').disabled=false;$('#status').textContent=e.name==='NotAllowedError'?'麦克风未获授权，可选择设备上的录音文件。':e.message;}}
}
function teacherPreview(){return account.role==='admin'||account.bankPreviewTeacher===true;}
function inputPage(){
  root.innerHTML=top()+prompts()+'<p><a class="link" href="/reading/index.html#speaking">去原口语题库选练 Part 2 / 3</a></p><section class="panel recbox"><h2>提交录音</h2><p>用一段英文录音依次回答上面的 Part 1 问题。每题先直接回答，再补充一个理由或细节。</p><p class="muted">老师会听录音，从流利度与连贯性、词汇、语法和发音四项给分。</p>'+(teacherPreview()?'<p class="wkfoot">教师预览，可在学生作答记录中收听和查看评分。</p>':'<div class="speaktools"><button class="button" id="rec-start">开始录音</button><button class="button" id="rec-stop" disabled>结束录音</button><span id="time" class="timer"></span><label class="button audiofile">选择录音文件<input type="file" id="pick" accept="audio/webm,audio/mp4,audio/ogg,.m4a,.ogg,.webm" aria-label="选择录音文件"></label></div><small>WebM、M4A 或 Ogg，最多 5 分钟，原文件最大 5 MiB。</small><div class="speakaudio" id="clip"></div><p role="status" class="speakstatus" id="status"></p><button id="submit-sp" class="button primary" disabled>提交录音</button>')+'</section>';
  if(teacherPreview()){
    attachPromptPrint(root.querySelector('.title'),{title:task.title,
      sections:task.parts.map(part=>({title:part.label,paragraphs:[part.lead],questions:part.lines}))});
    return;
  }
  $('#rec-start').onclick=startMic;$('#rec-stop').onclick=()=>{if(recorder?.state==='recording')recorder.stop();};
  $('#pick').onchange=e=>{
    const file=e.target.files[0];if(!file)return;
    const ext=file.name.split('.').at(-1)?.toLowerCase();
    const mime=allowed.includes(file.type.split(';')[0])?file.type:({webm:'audio/webm',ogg:'audio/ogg',m4a:'audio/mp4'})[ext];
    try{setBlob(file.slice(0,file.size,mime||'application/octet-stream'));}catch(err){$('#status').textContent=err.message;}e.target.value='';
  };
  $('#submit-sp').onclick=submit;
}
function resultPage(){
  const audio=recorded?'<audio controls preload="none" src="'+esc(recURL())+'"></audio>':'<p>还没有已提交的录音。</p>';
  const text=submittedText?'<section class="panel"><h2>我的文字回答</h2><p lang="en" style="white-space:pre-wrap">'+esc(submittedText)+'</p></section>':'';
  root.innerHTML=top()+text+(recorded||!text?'<section class="panel"><h2>作答录音</h2>'+audio+'</section>':'')+'<section class="panel markbox"><h2>评分反馈</h2><div id="mark" role="status"></div><div class="speaktools" id="marktools"></div></section>'+(task?'<details><summary>查看作业题目</summary>'+prompts()+'</details>':'');
}
function showMark(data){
  const el=$('#mark'),tools=$('#marktools');tools.replaceChildren();clearTimeout(pollTimer);
  if(data.status==='completed'&&data.source==='teacher'){
    el.innerHTML=renderPublishedFeedback(data);return;
  }
  el.innerHTML='<p><strong>'+esc(statuses[data.status]||'待教师批改')+'</strong></p>'+(data.error||data.summary?'<p>'+esc(data.error||data.summary)+'</p>':'');
  if(recorded){const refresh=document.createElement('button');refresh.className='button';refresh.textContent='刷新教师反馈';refresh.onclick=()=>loadMark();tools.append(refresh);}
  if(data.status==='pending'){const note=document.createElement('p');note.textContent='录音已交。老师发布后，四项分数和评语会显示在这里。';el.append(note);}
}
async function loadMark(){
  if(!recorded||markBusy)return;markBusy=true;const v=generation;
  try{
    const latest=await markingRequest(attemptId,{entry});
    if(alive&&v===generation)showMark(latest);
  }
  catch(err){if(alive&&v===generation)showMark({status:'failed',error:err.message});}
  finally{markBusy=false;}
}
async function showReceipt(id){
  attemptId=id;attemptSaved=true;recorded=true;
  clock?.finish();
  if(clipVersion)void forgetRecording(clipOwner(),clipVersion).catch(()=>{});
  if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}
  blob=null;resultPage();await loadMark();
}
async function submit(){
  if(busy||!blob||teacherPreview())return;
  busy=true;['#submit-sp','#rec-start','#pick'].forEach(id=>$(id).disabled=true);
  try{
    $('#status').textContent='正在保存作答并上传录音…';
    if(!attemptSaved){
      await sendAttempt(account,{id:attemptId,type:'speaking',unitId:task.unitId,title:task.title,status:'submitted',items:[],durationSec:Math.max(clock.seconds(),await recordedSeconds(blob))});
      attemptSaved=true;
    }
    await sendRecording(account,attemptId,blob);clock.finish();recorded=true;blob=null;void forgetRecording(clipOwner(),clipVersion).catch(()=>{});
    if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}
    if(!alive)return;
    resultPage();$('#mark').textContent='录音已提交，待教师批改。';await loadMark();
  }catch(e){
    if(!alive)return;
    let quota=e.quota;
    if(e.status===409&&!quota)try{quota=await weeklyQuota('speaking',task.unitId,task.weekKey);}catch{}
    if(quota?.lastAttemptId){await showReceipt(quota.lastAttemptId);return;}
    if(quota?.pendingAttemptId||e.retryId){
      attemptSaved=Boolean(quota?.pendingAttemptId);attemptId=quota?.pendingAttemptId||e.retryId;
      try{sessionStorage.setItem(key,attemptId);}catch{}await keepClip();
    }
    if($('#status')){$('#status').textContent=(e.message||'录音未传完。')+(savedClip?' 录音已保存在这台设备上，可以继续提交。':' 请保留此页再试。');['#submit-sp','#rec-start','#pick'].forEach(id=>$(id).disabled=false);}
  }
  finally{busy=false;}
}
async function init(){
  account=await requireAccount();
  if(requested){
    if(!/^[A-Za-z0-9_-]{1,180}$/.test(requested))throw Error('记录编号无效。');
    attemptId=requested;
    if(hasBankHome(account)){
      const response=await fetch('/api/attempts?'+new URLSearchParams({id:requested}),{cache:'no-store'});
      if(!response.ok)throw Error('找不到这份口语作答。');
      const {attempt}=await response.json();
      if(attempt?.type!=='speaking'||(entry&&String(attempt.seq)!==entry))throw Error('找不到这份口语作答。');
      submittedText=attempt.submissionText||'';
      const back=document.querySelector('header a.home');
      back.href='/trial/index.html#bank';back.textContent='返回自选题库';
    }
    const check=await fetch(recURL(),{method:'HEAD',cache:'no-store'});
    if(check.status===401){location.replace('/');return;}
    if(check.ok){recorded=true;}else if(check.status!==404)throw Error('无法读取作答录音。');
    resultPage();
    if(recorded)await loadMark();else $('#mark').textContent='提交录音后才可评分。';
    return;
  }
  if(hasBankHome(account)&&trial===null){location.replace('/reading/index.html#speaking');return;}
  if(trial!==null){
    if((!account.dailyPractice&&account.role!=='admin')||!trialDateOK(trial,account.today))throw Error('这项每日口语作业不可用。');
    task=trialProductive(trial).speaking;
    const back=document.querySelector('header a.home');
    back.href='/trial/index.html?day='+trial;back.textContent='返回当日练习';
    document.title=bankTitle('每日口语 · '+trial);
  }else{
    const weekResponse=await fetch('/api/week',{cache:'no-store'});if(!weekResponse.ok)throw Error('暂时无法读取本周口语作业。');
    const info=await weekResponse.json();task=speakingWeek(info.weekKey);
  }
  if(teacherPreview()){inputPage();return;}
  const [response,quota]=await Promise.all([fetch('/api/attempts',{cache:'no-store'}),weeklyQuota('speaking',task.unitId,task.weekKey)]);if(!response.ok)throw Error('无法读取已交录音，请重试。');
  const history=await response.json(),attempts=(history.attempts||[]).filter(a=>a.type==='speaking'&&a.unitId===task.unitId);
  const saved=await pendingRecording(clipOwner()).catch(()=>null);
  const matching=saved?.week===task.weekKey&&saved.blob instanceof Blob?saved:null;
  if(saved&&!matching)void forgetRecording(clipOwner(),saved.version).catch(()=>{});
  if(quota?.lastAttemptId){
    if(matching)clipVersion=matching.version;
    await showReceipt(quota.lastAttemptId);return;
  }
  const prior=quota?.pendingAttemptId?{id:quota.pendingAttemptId}:attempts.find(a=>a.recording)||attempts.find(a=>a.id===matching?.id)||attempts[0];
  key='sls-speaking:'+account.name+':'+(trial!==null?task.unitId:task.weekKey);
  if(prior){
    attemptId=prior.id;attemptSaved=true;recorded=Boolean(prior.recording);
    if(recorded){if(matching)void forgetRecording(clipOwner(),matching.version).catch(()=>{});resultPage();await loadMark();return;}
  }else{try{attemptId=matching?.id||sessionStorage.getItem(key);}catch{attemptId=matching?.id;}}
  if(!attemptId||history.excludedIds?.includes(attemptId)){attemptId=crypto.randomUUID();try{sessionStorage.setItem(key,attemptId);}catch{}}
  clock=practiceClock(sessionStorage,key+':time');inputPage();
  if(matching){
    setBlob(matching.blob,matching.version);$('#status').textContent='已恢复本机尚未传完的录音。试听后可以继续提交。';
  }else if(prior)$('#status').textContent='录音尚未上传，请选择或补录音频后提交。';
}
window.addEventListener('pagehide',dispose);
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
init().catch(e=>{root.innerHTML='<section class="panel"><h2>暂时无法打开口语作业</h2><p>'+esc(e.message)+'</p><button class="button" id="retry">重新载入</button></section>';$('#retry').onclick=()=>location.reload();});

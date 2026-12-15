import {bankTitle,returnToClass} from '../portal/bank-brand.mjs';
import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {trialStart,shanghaiDay,trialDateOK} from '../portal/trial-date.mjs';
import {trialProductive} from '../portal/trial-productive.mjs';
import {scheduledPassage1,planStart,planEnd} from '../portal/passage1-plan.mjs?v=20261213-p1-bank';
import {passage1Panel} from './passage1-ui.mjs?v=20261213-p1-bank';
import {trialReceptive} from '../portal/trial-receptive.mjs?v=20261213-p1-bank';

const names={listening:'听力',speaking:'口语',reading:'阅读',writing:'写作'};
const work=document.querySelector('#work'),picker=document.querySelector('#day'),nav=document.querySelector('#account');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me,catalog,plan,revision=0,visibleDay='';
function login(){location.replace('/portal/index.html?practice=trial-daily&day='+encodeURIComponent(picker.value||shanghaiDay())+(location.hash==='#bank'?'#bank':''));}
function selectView(){
  const tabs=document.querySelector('.practice-nav');
  tabs.hidden=!me?.dailyPractice;
  const bank=Boolean(me?.bankOnly||me?.dailyPractice&&location.hash==='#bank');
  if(me?.bankOnly&&location.hash!=='#bank')history.replaceState(null,'',location.pathname+'#bank');
  document.querySelector('#bank').hidden=!bank;
  document.querySelector('#daily').hidden=bank;
  for(const link of tabs.querySelectorAll('a')){
    if(link.hash===(bank?'#bank':'#daily'))link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  document.title=bankTitle(bank?'自选题库':'每日作业');
}
async function get(url){
  const response=await fetch(url,{cache:'no-store'});
  if(response.status===401){login();throw Error('请先登录。');}
  if(!response.ok)throw Error('作业暂时无法读取，请刷新重试。');
  return response.json();
}
function cards(student,tasks,data){
  const active=data.day>=planStart&&data.day<=planEnd;
  const special=data.day>=planStart?passage1Panel(plan,data.day,student.passage1||[],me.role==='admin'):null;
  let done=0;
  const rows=Object.entries(names).map(([type,label])=>{
    if(type==='reading'&&active){if(special.dailyDone)done++;return '';}
    const item=tasks[type],objective=type==='reading'||type==='listening';
    const receipt=student.receipts.find(r=>r.type===type&&(objective||r.unitId===item.unitId));
    if(receipt)done++;
    const note=objective?(receipt?'答对 '+receipt.correct+' / '+receipt.total+' 题':'共 '+item.questionCount+' 题'):
      receipt?(receipt.marked?'已批改 · '+Number(receipt.band).toFixed(1)+' 分':'已提交，待批改'):type==='speaking'?'录音作答':'提交英文作文';
    const teacher=me.role==='admin';
    const link=teacher?(receipt&&!objective?'/reviews/index.html?'+new URLSearchParams({name:student.name,attemptSeq:receipt.seq}):null):
      receipt&&objective?'/reading/index.html#weekly-receipt/'+encodeURIComponent(receipt.id):item.url;
    const oldReceipt=receipt&&objective&&receipt.unitId!==item.unitId;
    const cardLabel=oldReceipt?label:({reading:'阅读填空专项',listening:'听力 Part 1'}[type]||label);
    const title=oldReceipt?(catalog.find(p=>p.id===receipt.unitId)?.title||'当天已交作业'):item.title;
    const action=teacher?(receipt?.marked?'查看反馈':'批改作业'):receipt?'查看作答':'开始作业';
    return '<article class="card"><h3>'+cardLabel+' · '+(receipt?'已交':'未交')+'</h3><strong>'+esc(title)+'</strong><p>'+esc(note)+'</p>'+(link?'<a href="'+esc(link)+'">'+action+' →</a>':'')+'</article>';
  }).join('');
  return '<section class="student"><div class="student-head"><h2>'+esc(student.name)+'</h2><span class="badge '+(done===4?'':'pending')+'">'+(done===4?'全部完成':done?'进行中':'未开始')+' · '+done+' / 4</span></div>'+(special?special.panel:'')+'<div class="grid">'+rows+'</div></section>';
}
async function show(day){
  const id=++revision;
  try{
    const data=await get('/api/trial-progress?day='+encodeURIComponent(day));
    if(id!==revision)return;
    const tasks={...trialReceptive(catalog,data.day),...trialProductive(data.day)};
    work.innerHTML=data.students.map(student=>cards(student,tasks,data)).join('');
    const spotlight=document.querySelector('#bank-plan');
    if(me.dailyPractice&&data.today>=planStart&&data.students[0]){
      spotlight.innerHTML=passage1Panel(plan,data.today,data.students[0].passage1||[]).bank;
      spotlight.hidden=false;
    }
    visibleDay=data.today;picker.value=data.day;picker.max=data.today;picker.disabled=false;
    history.replaceState(null,'','?day='+data.day+location.hash);
  }catch(err){if(id===revision)work.textContent=err.message;}
}
async function init(){
  me=await get('/api/me');
  if(!hasBankHome(me)&&me.role!=='admin'){location.replace('/portal/');return;}
  if(me.dailyPractice){
    const listening=document.querySelector('.bank-subjects a[href$="#listening"]'),reading=document.querySelector('.bank-subjects a[href$="#library"]');
    listening.querySelector('strong').textContent='听力 Part 1';
    listening.querySelector('span').textContent='选一段日常对话，听录音作答';
    reading.querySelector('strong').textContent='阅读填空专项';
    reading.querySelector('span').textContent='按篇目和填空题型练习';
  }
  selectView();
  window.addEventListener('hashchange',selectView);
  document.querySelector('#who').textContent=me.role==='admin'?'独立学生的听、说、读、写提交情况':'四项作业都提交后，当天显示「全部完成」。';
  nav.innerHTML=(me.role==='admin'?'<a href="/portal/">班级首页</a>':'<a href="/portal/#wrong">错题本</a><a href="/portal/password.html">修改密码</a>')+'<button id="logout">退出</button>';
  if(me.growthUrl){
    const back=document.createElement('a');back.href=returnToClass(me);back.textContent='返回 '+me.growthClass+' 成长站';nav.prepend(back);
  }
  document.querySelector('#logout').onclick=async()=>{const r=await fetch('/api/logout',{method:'POST'});if(r.ok)location.replace('/portal/');};
  if(me.bankOnly){document.querySelector('#bank .heading p').textContent='选一份练习开始作答，提交后可以查看自己的练习记录。';return;}
  catalog=await get('/reading/catalog.json');
  plan=scheduledPassage1(catalog);
  const query=new URLSearchParams(location.search).get('day');
  picker.min=trialStart;picker.onchange=()=>{if(trialDateOK(picker.value))void show(picker.value);};
  await show(trialDateOK(query,me.today)?query:me.today);
}
function refresh(){
  if(!visibleDay||me?.bankOnly||document.hidden)return;
  const today=shanghaiDay();
  void show(visibleDay!==today&&picker.value===visibleDay?today:picker.value);
}
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
setInterval(()=>{if(visibleDay!==shanghaiDay())refresh()},60000);
init().catch(e=>{const error=document.querySelector('#load-error');error.textContent=e.message;error.hidden=false;});

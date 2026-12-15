import {classNameFor,returnToClass} from './bank-brand.mjs';
import {classSignIn} from './class-signin.mjs';
import {bankFetch as fetch} from './bank-session.mjs';
import {bankLoginDestination} from './bank-destination.mjs?v=20261207-class-teacher';
import {setSpeechListener} from '../reading/speech-control.mjs';
import {plainPaperText} from '../reading/paper-text.mjs';
import {describeMaterial,materialControls,materialResults} from './course-materials.mjs';
import {mountReviewBook,clearReviewState} from './wrong-review.mjs';
import {reviewEntries,isAnsweredWrong} from './review-state.mjs';
import {bankHome} from './study-access.mjs';
import {accuracy,rosterAccuracy,paperComparisons,samePaper} from './roster-results.mjs';
import {trialDateOK} from './trial-date.mjs';
import {showDailyReports} from './daily-report.mjs';
import {renderRubricTrends} from './rubric-trends.mjs?v=20261128-overview';
import {renderPublishedFeedback,rubricKinds} from './rubric-feedback.mjs';
import {weeklyGradeRows} from './weekly-scores.mjs';
import {dailyHomeworkSlot,mountDailyHomework,resumeAssignedExercise} from './class-homework.mjs?v=20261213-periods';
import {mountWeeklyNotes} from './weekly-notes.mjs?v=20261209-weekly-notes';
import {vocabHomeworkSlot,mountVocabHomework} from './vocab-homework.mjs';
import {vocabDestination,weeklyVocabQuery} from '../vocab/sign-in.mjs';
import {isExcludedResult,validResultEvents,withResultContext} from './result-policy.mjs';
import {renderTrainingPath,studentGoalsOverview} from './training-path.mjs';
import {progressCounts,wordProgressFromRows} from '../vocab/ten-thousand-grade.mjs';
import {rawResult,gradeForResult,gradeSummaryText,resultText,reportFeedbackText,aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis,formatCount} from './raw-results.mjs';
import {listeningMockSets} from './listening-sets.mjs';
import {readingBandTable} from './reading-band.mjs';
import {isWeek13Reading,readingReportGrade,trainingProjection,projectionText} from './reading-report.mjs';
import {renderPathways,mountPathways,renderPathwayProfile,pathwayGuideLink} from './pathways.mjs';
import {pathways} from './pathway-catalog.mjs';
import {pathwayCsv,pathwayRecord} from './pathway-export.mjs';
import {renderOffline,mountOffline} from './offline.mjs';
import {readingListeningPlan} from './week-plan.mjs';
import {weekendAssignments} from './weekend-plan.mjs';
import {nov30Homework} from './nov30-homework.mjs';
import {completedSets} from './assignments.mjs';
import {prepareStats,mountStats,statsCsv} from './class-stats.mjs?v=20261128-overview';
import {renderTargets,mountTargets} from './targets.mjs';
import {renderDossierCard,renderDossierDirectory,renderDossierCover} from './personal-dossier.mjs?v=20261209-weekly-notes';
import {labels,number,evidence,recommendations,bankRecommendations} from './analysis.mjs';
const $=s=>document.querySelector(s),root=$('#root'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={home:'M3 11 12 3l9 8v10h-7v-7h-4v7H3Z',users:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m14-17a4 4 0 0 1 0 8m2 3a4 4 0 0 1 3 4v2M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',book:'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',chart:'M3 3v18h18M7 16l4-6 4 2 5-7',files:'M3 6h7l2 3h9v11H3Z',pencil:'m4 17-1 4 5-1L21 7l-4-4Zm10-11 4 4',audio:'M4 15v-3a8 8 0 0 1 16 0v3M4 13H2v7h5v-7Zm16 0h2v7h-5v-7Z',check:'m4 12 5 5L20 6',card:'M3 4h18v16H3Zm4 5h10m-10 5h6',arrow:'M4 12h15m-6-6 6 6-6 6'};
const icon=k=>'<svg class="sym" aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[k]||paths.book)+'"/></svg>';
const logo=()=>'<div class="logo"><img src="/portal/sls-mark-light.svg?v=20261125-identity" alt="林国荣校徽与 SLS 字标"><div class="sidebar-class"><b>'+classNameFor(me)+'</b><span>一人一档</span></div></div>';
function art(light=false){const col=light?'#617b59':'#d2e58f';return '<svg class="art" aria-hidden="true" viewBox="0 0 430 170" fill="none" preserveAspectRatio="xMidYMid meet"><g stroke="'+col+'" stroke-width="1.4">'+Array.from({length:13},(_,i)=>'<path d="M20 '+(85+i*4)+' C98 '+(-35+i*4)+' 156 '+(-8+i*4)+' 212 '+(66+i*4)+' C270 '+(15+i*4)+' 350 '+(-20+i*4)+' 411 '+(57+i*4)+'"/>').join('')+'<path d="M213 67v48M20 139l170 24 23-12 17 2 181-34" stroke-dasharray="2 6"/></g></svg>'}
let homeworkForStudent='';
let weeklyNotesController=null,weeklyNotesCompact=true,weeklyNotesStudent='',weeklyNotesAssignment='';
let studentBenchmarks={benchmarks:[]},benchSyncAt=0,benchRequest=null,weeklySets=[],visibleStats=null;
async function loadBenchmarks(force=false){
 if(admin()||!me)return false;
 if(benchRequest)return benchRequest;
 if(!force&&Date.now()-benchSyncAt<60000)return false;
 const owner=me;
 const request=(async()=>{
   try{
     const fresh=await api('grade-benchmarks');
     if(me!==owner)return false;
     const changed=JSON.stringify(fresh)!==JSON.stringify(studentBenchmarks);
     studentBenchmarks=fresh;return changed;
   }catch{return false}
   finally{if(me===owner){benchSyncAt=Date.now();benchRequest=null;}}
 })();
 benchRequest=request;return request;
}
let rubricSelection={};
let renderedDay='',practiceCatalog=[],weekInfo=null,targetsData=null,bankStudent='',pathwayData=null,pathwaysNeedRefresh=false;
let me=null,info=null,rawEvents=[],events=[],catalog=[],materials=[],page='home',student='',kind='reading',wrongFilter='all',wrongType='',query='',week='',recordType='',listLimit=40,detailRows=[],lastSeq=0,timer,loading=false;
const admin=()=>me?.role==='admin'||me?.scopedTeacher===true;
const bankAdminView=()=>me?.role==='admin'&&new URLSearchParams(location.search).get('view')==='bank-students';
const rosterView=()=>me?.scopedTeacher===true||bankAdminView();
const hashParams=new URLSearchParams(location.hash.slice(1));
if(hashParams.has('key')){sessionStorage.setItem('sls-link-key',hashParams.get('key'));sessionStorage.setItem('sls-link-name',hashParams.get('user')||'');history.replaceState(null,'',location.pathname+location.search);}
const key=()=>sessionStorage.getItem('sls-link-key')||'';
function flash(s){$('#notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',3800)}
async function api(path,body){
 const opts={cache:'no-store',credentials:'same-origin'};if(body!==undefined){opts.method='POST';opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(body)}
 const r=await fetch('/api/'+path,opts);let d;try{d=await r.json()}catch{throw Error('服务暂时未响应，请重试。')}
 if(!r.ok){const e=Error(d.error||'请求失败');e.status=r.status;throw e}return d;
}
async function weeklyNotesApi(path,method='GET',body){
 const opts={method,cache:'no-store',credentials:'same-origin'};
 if(body!==undefined){opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(body);}
 const response=await fetch('/api/'+path.replace(/^\/?api\//,'').replace(/^\//,''),opts);
 let data;try{data=await response.json();}catch{throw Error('服务暂时未响应，请重试。');}
 if(!response.ok)throw Object.assign(Error(data.error||'请求失败'),{status:response.status});
 return data;
}
function destroyWeeklyNotes(){weeklyNotesController?.destroy();weeklyNotesController=null;weeklyNotesCompact=true;}
function canLeaveWeeklyNotes(){
 if(weeklyNotesController&&!weeklyNotesCompact&&!weeklyNotesController.canLeave())return false;
 destroyWeeklyNotes();return true;
}
const keepWeeklyNotesEditor=()=>Boolean(weeklyNotesController&&!weeklyNotesCompact);
function weeklyNotesSlot({compact=false,studentId=''}={}){
 return hasWeeklyNotes()?'<section data-weekly-notes data-compact="'+compact+'" data-student-id="'+esc(studentId)+'" aria-label="每周错题笔记"><p class="subtle">正在读取每周错题笔记…</p></section>':'';
}
function openWeeklyNotes(studentId='',assignmentId=''){
 if(!hasWeeklyNotes()||!canLeaveWeeklyNotes())return;
 weeklyNotesStudent=admin()&&info.names.includes(studentId)?studentId:'';weeklyNotesAssignment=assignmentId;
 page='weekly-notes';homeworkForStudent='';student=admin()?'':me.name;updatePageAnchor();render();scrollTo(0,0);
}
function login(message=''){
 const params=new URLSearchParams(location.search);
 const enteringBank=params.has('practice')||params.has('writing')||Boolean(me?.growthClass);
 const loginClass=enteringBank?'SLS':'25-17';
 document.title=loginClass+(enteringBank?' 考试题库':' 学生个人成长');
 destroyWeeklyNotes();weeklyNotesStudent='';weeklyNotesAssignment='';homeworkForStudent='';clearReviewState();me=null;info=null;weekInfo=null;targetsData=null;studentBenchmarks={benchmarks:[]};benchSyncAt=0;benchRequest=null;weeklySets=[];visibleStats=null;rubricSelection={};bankStudent='';pathwayData=null;pathwaysNeedRefresh=false;rawEvents=[];events=[];root.innerHTML='<div class="login"><section class="cover"><div class="login-insignia"><img src="/portal/sls-mark-light.svg?v=20261125-identity" alt="林国荣校徽与 SLS 字标"><div><b>林国荣</b><small>育木成林　爱国荣校</small></div></div><div class="cover-title"><h1><span>'+loginClass+' </span>'+(enteringBank?'考试题库':'学生个人成长')+'</h1><p class="school-note"><span lang="en">Let your dreams begin at Legloro.</span><span lang="zh-CN">你的梦想，从林国荣开始。</span></p>'+art()+'</div><sls-encouragement inline class="login-quotation" subject="login"></sls-encouragement></section><section class="access"><form class="formbox" id="login-form"><h2>班级登录</h2><p class="muted">老师和学生共用此入口。学生填写姓名，老师填写教师账号。</p><label>用户名<input name="name" autocomplete="username" required value="'+esc(sessionStorage.getItem('sls-link-name'))+'" placeholder="学生姓名或教师账号"></label><label>密码<input name="password" type="password" autocomplete="current-password" required placeholder="请输入密码"></label><button>登录　→</button><a class="btn soft guest-selection" href="https://sls-reading-zac.b-cdn.net/media/legloro-pathways/releases/20261201-undergraduate/recommend.html" target="_blank" rel="noopener noreferrer">免登记选校</a><p class="zac-signature login-signature" lang="en" data-creator-credit>Created By Zac</p><p class="formerror" role="alert">'+esc(message)+'</p></form></section></div>';
 const check=enteringBank?classSignIn($('#login-form')):null;
 $('#login-form').onsubmit=async e=>{e.preventDefault();if(check&&!check())return;const f=e.currentTarget;f.querySelector('button').disabled=true;try{me=await api('login',{name:f.elements.namedItem('name').value.trim(),password:f.password.value,key:key()});sessionStorage.removeItem('sls-link-key');sessionStorage.removeItem('sls-link-name');await start()}catch(x){f.querySelector('.formerror').textContent=x.message}finally{f.querySelector('button').disabled=false}};
}
const date=s=>s?(/[T]/.test(s)?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(s)):s):'日期未登记';
const datasets=async p=>{let r=await fetch(p);if(!r.ok)throw Error('无法读取训练目录');return r.json()};
function resumeLockedReading(){
 if(me?.role!=='student')return false;
 try{
   if(localStorage.getItem('sls-locked-reading:'+me.name)!==nov30Homework.id)return false;
 }catch{return false;}
 location.replace(nov30Homework.url);
 return true;
}
function receiptParams(params){
 const dest=new URLSearchParams(),attempt=params.get('attempt'),entry=params.get('entry');
 if(/^[a-zA-Z0-9_-]{1,180}$/.test(attempt||'')){
   dest.set('attempt',attempt);
   if(/^\d+$/.test(entry||''))dest.set('entry',entry);
 }
 return dest;
}
async function start(){
 if(me.bankPreviewTeacher){location.replace(bankLoginDestination(location.search,location.hash));return;}
 const params=new URLSearchParams(location.search),practice=params.get('practice');
 let assignmentUnavailable=false;
 if(params.has('classAssignment')&&!admin()&&!rosterView()&&!specialReview()){
   const id=params.get('classAssignment');
   try{const url=await resumeAssignedExercise(id,api);if(url){location.replace(url);return;}}
   catch(error){if(error.status!==404&&error.status!==403){root.innerHTML='<div class="loading"><p>作业暂时无法读取。</p><button id="retry">重新连接</button></div>';$('#retry').onclick=()=>location.reload();return;}}
   assignmentUnavailable=true;history.replaceState(null,'','/portal/#homework');
 }
 if(!params.has('classAssignment')&&!assignmentUnavailable&&!me.scopedTeacher&&!me.bankOnly&&resumeLockedReading())return;
 if(rosterView()){
   try{
     const [a,e,rc,vc,extra]=await Promise.all([api(bankAdminView()?'class?scope=bank':'class'),getEvents(0),datasets('/reading/catalog.json'),datasets('/vocab/catalog.json'),datasets('/extra-vocab/catalog.json')]);
     catalog=[...rc,...vc,...extra];info={...a,history:(a.history||[]).filter(r=>!isExcludedResult({...r,source:'历史报告'},catalog))};
     updateResults(e);student='';restorePage();render();
   }catch(error){root.innerHTML='<div class="loading"><h2>班级成绩暂时无法读取</h2><p>'+esc(error.message)+'</p><button id="retry">重新连接</button></div>';$('#retry').onclick=()=>location.reload();}
   return;
 }
 if(practice==='zhenjing'){
   const unit=location.hash.slice(1),target=new URL('/vocab/zhenjing.html',location.origin);
   if(/^zj-L\d{2}-\d{2}-(ce|ec)$/.test(unit)){
    target.hash=unit;
    const d=params.get('day'),id=params.get('assignment');
    if(!me.bankOnly&&!me.dailyPractice&&/^20\d{2}-\d{2}-\d{2}$/.test(d||'')&&id===d+':'+unit){
     target.searchParams.set('day',d);target.searchParams.set('assignment',id);
    }
   }
   location.replace(target);return;
 }
 const vocabulary=vocabDestination(practice,params);
 if(vocabulary){location.replace(vocabulary);return;}
 if(practice==='paraphrases'){
   const view=params.get('view')||location.hash.slice(1);
   location.replace('/paraphrases/'+(['all','groups'].includes(view)?'#'+view:''));return;
 }
 if(practice==='speaking'){
   const dest=receiptParams(params);
   if(me.dailyPractice&&trialDateOK(params.get('trial')))dest.set('trial',params.get('trial'));
   location.replace('/speaking/week.html'+(dest.size?'?'+dest:''));return;
 }
 if(practice==='bank'){
   const hash=/^#[a-z0-9_/.%-]{1,250}$/i.test(location.hash)?location.hash:'#library';
   const week=params.get('assignmentWeek');
   const query=/^\d{4}-\d{2}-\d{2}$/.test(week||'')?'?assignmentWeek='+week:'';
   location.replace('/reading/index.html'+query+hash);return;
 }
 if(practice==='ideas'){
   const topic=Number(params.get('topic'));
   location.replace('/ideas/week.html'+(Number.isInteger(topic)&&topic>0&&topic<=46?'?topic='+topic:''));return;
 }
 if(practice==='weekly-vocab'){location.replace('/vocab/weekly.html'+weeklyVocabQuery(params)+(['#cards','#practice'].includes(location.hash)?location.hash:''));return;}
 const writing=new URLSearchParams(location.search).get('writing');
 if(writing==='simon'){
   const item=params.get('item')||'';
   location.replace('/writing/simon.html'+(/^task[12](?:-\d{3})?$/.test(item)?'#'+item:''));return;
 }
 if(['week','task1','task2'].includes(writing)){
   const dest=receiptParams(params);
   if(writing!=='week')dest.set('task',writing);
   if(me.dailyPractice&&trialDateOK(params.get('trial')))dest.set('trial',params.get('trial'));
   location.replace('/writing/week.html'+(dest.size?'?'+dest:''));
   return;
 }
 if(specialReview()&&location.hash==='#wrong'){
   const [a,e,rc,vc,extra,t]=await Promise.all([api('class'),getEvents(0),datasets('/reading/catalog.json'),datasets('/vocab/catalog.json'),datasets('/extra-vocab/catalog.json'),api('targets').catch(()=>null)]);targetsData=t;
   catalog=[...rc,...vc,...extra];info={...a,history:(a.history||[]).filter(r=>!isExcludedResult({...r,source:'历史报告'},catalog))};
   updateResults(e);student=me.name;page='wrong';render();return;
 }
 if(me.bankOnly){location.replace(bankHome);return;}
 if(me.dailyPractice||admin()&&practice==='trial-daily'){
   location.replace('/trial/index.html'+(trialDateOK(params.get('day'))?'?day='+params.get('day'):'')+(me.dailyPractice&&location.hash==='#bank'?'#bank':''));return;
 }
 try{const [a,e,rc,vc,mc,w,t,extra,pw]=await Promise.all([api('class'),getEvents(0),datasets('/reading/catalog.json'),datasets('/vocab/catalog.json'),datasets('/materials/catalog.json'),api('week'),api('targets'),datasets('/extra-vocab/catalog.json'),api('pathways').catch(()=>null)]);pathwayData=pw;targetsData=t;catalog=[...rc,...vc,...extra];info={...a,history:a.history.filter(r=>!isExcludedResult({...r,source:'历史报告'},catalog))};updateResults(e);setPracticeWeek(w);materials=mc;student=admin()?'':me.name;restorePage();render();if(assignmentUnavailable)flash('这份作业当前无法领取，请查看已布置的作业。');}catch(err){root.innerHTML='<div class="loading"><h2>班级页面加载失败</h2><p>'+esc(err.message)+'</p><button id="retry">重新连接</button></div>';$('#retry').onclick=()=>location.reload()}
}
function setPracticeWeek(current){
 weekInfo=current;
 practiceCatalog=catalog;
}
async function getEvents(after){const all=[];let cursor=after;do{const r=await api('events?limit=128&after='+cursor+(bankAdminView()?'&scope=bank':''));if(r.owner&&r.owner!==me?.name){const err=Error('浏览器已切换账号，请从专属入口重新登录。');err.status=401;throw err}all.push(...r.events);cursor=r.next;}while(cursor);return all}
function updateResults(rows){
 rawEvents=rows;
 const listeningMocks=listeningMockSets(rows,catalog);
 events=validResultEvents([...rows,...listeningMocks],catalog);
 weeklySets=completedSets(events,catalog);
}
function replayIsPlaying(){
 return [...root.querySelectorAll('[data-review-audio] audio,.weekend-audio audio')].some(audio=>!audio.paused&&!audio.ended);
}
async function refresh(show=false){
 if(loading||!info||(!show&&replayIsPlaying()))return;
 loading=true;const owner=me.name;
 try{
   root.querySelector('[data-class-homework]')?.dispatchEvent(new Event('refresh-daily-homework'));
   root.querySelector('[data-vocab-homework]')?.dispatchEvent(new Event('refresh-vocabulary'));
   const seq=rawEvents.at(-1)?.seq||0;
   const updates=await getEvents(seq);
   const itemChanges=seq>0&&updates.some(e=>e.kind==='attempt-items');
   const revised=itemChanges?await getEvents(0):null;
   if(me?.name!==owner)return;
   let weekChanged=false;
   if(!rosterView()&&weekInfo?.endDate&&today()>weekInfo.endDate){
     const current=await api('week');
     if(me?.name!==owner)return;
     if(current.weekKey!==weekInfo.weekKey){setPracticeWeek(current);weekChanged=true}
   }
   const pathsChanged=updates.some(e=>e.kind==='pathway');
   let updatedPaths=false,pathError=false;
   if(!rosterView()&&!specialReview()&&(pathsChanged||pathwaysNeedRefresh||!pathwayData||show)){
     try{
       const fresh=await api('pathways');
       if(me?.name!==owner)return;
       updatePathwayData(fresh);updatedPaths=true;pathwaysNeedRefresh=false;
     }catch(e){
       if(e.status===401)throw e;
       pathwaysNeedRefresh=true;pathError=true;
     }
   }
   let comparisonChanged=false;
   if(!admin()&&page==='profile'&&(show||updates.length||Date.now()-benchSyncAt>60000)){
     comparisonChanged=await loadBenchmarks(show||updates.length>0);
     if(me?.name!==owner)return;
   }
   if(!show&&replayIsPlaying())return;
   if(updates.length){
     updateResults(revised||[...rawEvents,...updates]);
     if(!keepWeeklyNotesEditor())render();
     if(admin()&&!show){
       const pathUpdate=updates.findLast(e=>e.kind==='pathway'),attempt=updates.findLast(e=>e.kind==='attempt'&&events.some(r=>r.id===e.id&&r.name===e.name));
       if(pathUpdate&&updatedPaths)flash(pathUpdate.name+' 更新了升学项目记录。');
       else if(attempt)flash(attempt.name+' 提交了《'+attempt.title+'》'+(isGraded(attempt)?' · '+resultText(attempt,catalog):''));
     }
   }else if((show||updatedPaths||weekChanged||comparisonChanged||renderedDay!==today())&&!keepWeeklyNotesEditor())render();
   if(show)flash(pathError?'成绩记录已同步，升学进度稍后重试。':'已同步云端记录');
 }catch(e){if(e.status===401)login('会话已结束，请重新登录。');else if(show)flash(e.message)}
 finally{loading=false}
}
const allRecords=()=>[...(info?.history||[]).map(r=>({...r,source:'历史报告'})),...events.filter(x=>x.kind==='attempt')].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
const recs=n=>allRecords().filter(r=>r.name===n);
function reportRecords(name='') {
 const weekly=weeklySets.map(row=>({...row,source:row.type==='readingset'?'每周阅读汇总':'每周听力汇总'}));
 return [...allRecords(),...weekly].filter(row=>!name||row.name===name)
   .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')) || Number(b.type==='readingset')-Number(a.type==='readingset'));
}
function checks(name){
 const perStudentWeek=new Map();
 for(const e of weeklyGradeRows(events,catalog)){if(e.kind==='attempt'&&e.type==='weekly'&&e.weekKey&&(!name||name===e.name))perStudentWeek.set(e.name+':'+e.weekKey,{...e,day:e.weekKey})}
 return [...perStudentWeek.values()];
}
function publishedArchive(){
 const old=nov30Homework, papers=weekendAssignments(catalog,old.week);
 const titles=old.unitIds.map(id=>catalog.find(p=>p.id===id)?.title).filter(Boolean);
 const rows=titles.length?['<li>11 月 30 日 · <a href="'+esc(old.url)+'">'+titles.map(esc).join(' / ')+'</a></li>']:[];
 for(const warmup of readingListeningPlan(catalog,old.week).listening.filter(p=>p.part===1)){
   const url=new URL(warmup.url,location.origin);
   url.searchParams.set('assignmentWeek',old.week);
   rows.push('<li>12 月 5 日 · 听力热身 · <a href="'+esc(url.pathname+url.search+url.hash)+'">'+esc(warmup.title)+'</a></li>');
 }
 for(const task of papers){
   const paper=task.links[0],url=new URL(paper.url,location.origin);
   url.searchParams.set('assignmentWeek',old.week);
   rows.push('<li>'+esc(task.featuredDate)+' · <a href="'+esc(url.pathname+url.search+url.hash)+'">'+esc(paper.title)+'</a><p>'+esc(task.note)+'</p></li>');
 }
 return rows.length?'<details class="home-archive"><summary>此前布置的课堂与周末练习</summary><ul>'+rows.join('')+'</ul></details>':'';
}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const isGraded=row=>Boolean(rawResult(row)||gradeForResult(row,catalog));
function resultMetric(label,row){
 const raw=rawResult(row),grade=gradeForResult(row,catalog);
 return [label,raw?raw.correct+' / '+raw.total:grade?.label||'—',raw?'题':grade?'分':'',raw?gradeSummaryText(grade):''];
}
const count=n=>recs(n).filter(r=>!['readingset','listeningset'].includes(r.type)&&(isGraded(r)||r.offline||!r.source)).length;
const scopedMenus=[['home','home','名单概览'],['stats','chart','成绩趋势'],['profiles','users','学生档案'],['records','chart','作答明细']];
const specialReview=()=>me?.role==='student'&&(me.bankOnly||me.dailyPractice);
const hasDailyHomework=()=>Boolean(info?.classHomework)&&!rosterView()&&!specialReview();
const homeworkMenu=()=>hasDailyHomework()||info?.vocabularyHomework?[['homework','check','班级作业']]:[];
const hasWeeklyNotes=()=>!rosterView()&&!specialReview()&&(me?.name==='zac'||(me?.role==='student'&&Boolean(info?.classHomework)));
const weeklyNotesMenu=()=>hasWeeklyNotes()?[['weekly-notes','pencil','每周错题笔记']]:[];
const menus=()=>specialReview()?[['wrong','pencil','错题本']]:rosterView()?scopedMenus:admin()?[['home','home','班级首页'],['profiles','users','学生档案'],...homeworkMenu(),...weeklyNotesMenu(),['pathways','files','升学项目'],['stats','chart','学期统计'],['daily','chart','每日分析表'],['offline','pencil','线下训练登记'],['review-class','pencil','批改与发布'],['rubrics','chart','口写评分趋势'],['records','chart','作答记录'],['train','book','练习中心'],['materials','files','课程资料']]:[['home','home','学习首页'],...homeworkMenu(),...weeklyNotesMenu(),['pathways','files','升学项目'],['profile','chart','我的档案'],['train','book','练习中心'],['wrong','pencil','错题本'],['materials','files','课程资料']];
const nick=()=>student||me.name;
function statsPanel(data){visibleStats=prepareStats(data);return visibleStats.html;}
function render(startDueReview=false){if(!info||weeklyNotesController?.hasUnsavedChanges())return;destroyWeeklyNotes();renderedDay=today();detailRows=[];visibleStats=null;const menu=menus(),title=menu.find(m=>m[0]===page)?.[2]||'学生档案';
 root.innerHTML='<div class="frame"><aside class="sidenav">'+logo()+'<nav class="nav">'+(returnToClass(me)?'<a class="hw-school-link" href="'+esc(returnToClass(me))+'">← 返回 '+classNameFor(me)+' 成长站</a>':'')+(bankAdminView()?'<button data-main-class>← 返回班级概览</button>':'')+menu.map(([k,i,t])=>'<button data-page="'+k+'" class="'+(k===page||k==='profiles'&&page==='profile'?'active':'')+'">'+icon(i)+esc(t)+'</button>'+(k==='home'&&me.name==='zac'&&admin()&&!rosterView()?'<a class="hw-school-link" href="/portal/school-growth.html?class=25-17">'+icon('chart')+'班级教学报告</a>':'')+(k==='pathways'?pathwayGuideLink(icon('book')):'')).join('')+'</nav><div class="user"><div><strong>'+esc(me.name)+'</strong><small>'+(me.scopedTeacher?'任课教师':admin()?'教师管理员':'学生账号')+'</small></div><a href="/portal/password.html" class="password-link">改密</a><button data-action="logout">退出</button></div></aside><div class="workspace"><header class="bar"><span><b><span class="bar-school">林国荣 · </span>'+classNameFor(me)+' 学生档案</b>　/　'+esc(title)+'</span><time>'+(admin()?'<span class="sync-status">自动更新　·　</span>':'')+today()+'</time></header><main class="body" id="content">'+view()+'<footer class="zac-signature" lang="en" data-creator-credit>Created By Zac</footer></main></div></div>';
 setSpeechListener(me.name);
 const nav=root.querySelector('.sidenav .nav'),active=nav?.querySelector('button.active');
 if(active&&nav.scrollWidth>nav.clientWidth){nav.scrollLeft=Math.max(0,active.offsetLeft-nav.offsetLeft-(nav.clientWidth-active.offsetWidth)/2);}
 const book=root.querySelector('[data-review-book]');
 if(book){const owner=page==='profile'?nick():me.name;mountReviewBook(book,{rows:recs(owner),events,name:owner,teacher:admin(),restricted:me.dailyPractice===true,startDueReview:startDueReview===true,labels,catalog,target:targetsData?.profiles?.[owner]?.target,api,onSave(event){
   if(me?.name!==owner||rawEvents.some(e=>e.id===event.id&&e.name===owner))return;
   // Feed the receipt into the visible record without skipping intervening events in the polling cursor.
   if(!events.some(e=>e.id===event.id&&e.name===owner))events=[...events,event];
 }});}
 if(hasDailyHomework()&&['home','homework'].includes(page))mountDailyHomework(root.querySelector('[data-class-homework]'),{api,actor:me.name,teacher:admin(),today:today(),full:page==='homework',forStudent:page==='homework'?homeworkForStudent:''});
 const weeklyNotesHost=root.querySelector('[data-weekly-notes]');
 if(weeklyNotesHost){
  weeklyNotesCompact=weeklyNotesHost.dataset.compact==='true';
  weeklyNotesController=mountWeeklyNotes(weeklyNotesHost,{api:weeklyNotesApi,user:{id:me.name,name:me.name,role:me.name==='zac'?'teacher':'student',classId:'25-17'},studentId:weeklyNotesHost.dataset.studentId||'',compact:weeklyNotesCompact,onOpen:openWeeklyNotes});
  if(!weeklyNotesCompact&&weeklyNotesAssignment){const assignmentId=weeklyNotesAssignment;weeklyNotesAssignment='';void weeklyNotesController.open(assignmentId,weeklyNotesHost.dataset.studentId||'');}
 }
 if(info.vocabularyHomework&&!rosterView()&&['home','homework'].includes(page)){
  mountVocabHomework(root.querySelector('[data-vocab-homework]'),api,me.name,me.role==='admin',today(),page==='homework');
 }
 if(page==='pathways'&&pathwayData)mountPathways($('#content'),pathwayContext());
 if(page==='offline')mountOffline($('#content'),offlineContext(),()=>refresh(true));
 if(page==='daily'&&admin())void showDailyReports($('#daily-report'),api,statsData(),today());
 if(page==='home'&&admin())mountStats($('#home-grades'),visibleStats.data,visibleStats);
 if(page==='stats')mountStats($('#stats-content'),visibleStats.data,visibleStats);
 if(page==='profile'){if(!rosterView())mountProfileTargets();mountStats($('#student-stats'),visibleStats.data,visibleStats);if(!admin()&&!benchSyncAt){const owner=me;void loadBenchmarks().then(later=>{if(later&&me===owner&&page==='profile'&&!keepWeeklyNotesEditor())render()});}}
}
function mountProfileTargets(){
 const panel=$('#target-panel'),owner=nick();
 mountTargets(panel,owner,admin(),next=>{
  targetsData=next;if(page!=='profile'||nick()!==owner)return;
  if(!keepWeeklyNotesEditor())render();
  else{panel.innerHTML=renderTargets(owner,admin(),targetsData);mountProfileTargets();}
 });
}
function section(title,actions=''){return '<div class="section-head"><h2>'+esc(title)+'</h2><div class="actions">'+actions+'</div></div>'}
const btn=(label,action,soft=true)=>'<button class="'+(soft?'soft':'')+'" data-action="'+action+'">'+label+'</button>';
const empty=s=>'<div class="empty">'+esc(s)+'</div>';
const metrics=a=>'<div class="metrics">'+a.map(([k,v,u,note])=>'<div class="metric"><small>'+esc(k)+'</small><b>'+esc(v)+'<em>'+esc(u||'')+'</em></b>'+(note?'<span class="metric-note">'+esc(note)+'</span>':'')+'</div>').join('')+'</div>';
const hero=(title,subject)=>'<div class="hero school-hero"><div><div class="school-motto">林国荣 · 育木成林　爱国荣校</div><h1>'+esc(title)+'</h1><p>查看学生成绩、训练记录与教师反馈。</p></div></div>';
function teachingHomeHero(){
 if(me.name!=='zac')return hero('班级学习概览','teacher');
 const entries=[['materials','book','课程资料'],['homework','check','教学作业'],['review-class','pencil','批改与发布'],['pathways','files','升学规划']];
 const targetCount=info.names.filter(name=>Number.isFinite(targetsData?.profiles?.[name]?.target)).length;
 const pathwayCount=info.names.filter(name=>Boolean(pathwayData?.profiles?.[name]?.routeId)).length;
 const first=info.names[0];
 return '<section class="teaching-entry" aria-labelledby="teaching-entry-title"><div class="teaching-entry-main"><p class="teaching-entry-school">SHANGHAI LEGLORO SCHOOL</p><span class="teaching-class">'+classNameFor(me)+' 班 · 学生培养档案</span><h1 id="teaching-entry-title">一人一档<span>个性化培养</span></h1><p class="teaching-entry-copy">学习目标、训练记录、教师批改和升学准备，按学生分别记录。</p><div class="teaching-entry-actions"><button type="button" data-page="profiles">查看学生档案</button><a href="/portal/school-growth.html?class=25-17">班级教学报告</a></div><div class="teaching-entry-motto">育木成林　爱国荣校</div></div><aside class="teaching-entry-preview" aria-label="学生档案预览"><div class="teaching-preview-heading"><span>学生档案</span><button type="button" data-page="profiles">查看全班 '+info.names.length+' 人</button></div>'+(first?renderDossierCard(statsData(),first,{pathwayData,compact:true}):'<p class="empty">暂无在册学生。</p>')+'</aside></section><div class="teaching-register" aria-label="班级档案登记情况"><div><strong>'+info.names.length+'</strong><span>在册学生</span></div><div><strong>'+targetCount+'</strong><span>已登记个人目标</span></div><div><strong>'+pathwayCount+'</strong><span>已选择升学项目</span></div><a href="/portal/school-growth.html?class=all">查看 25 级教学报告</a></div><nav class="teaching-tools" aria-label="教学工作">'+entries.map(([id,glyph,label])=>'<button type="button" data-page="'+id+'">'+icon(glyph)+'<span>'+label+'</span></button>').join('')+'</nav>';
}
function dossierDirectory(names=info.names){return renderDossierDirectory(statsData(),names,{pathwayData});}
const exportsBar=()=>btn('导出成绩表（含折线图）','export-xlsx',false)+btn('导出完整档案','export-json');
function statsData(){return {classId:classNameFor(me),pathOnProfile:page==='profile',...(!admin()?studentBenchmarks:{}),names:info.names,history:info.history,events:[...events,...weeklySets],catalog,targetsData,weekInfo,student:page==='profile'?student:''}}
function offlineContext(){return {names:info.names,today:today(),events,catalog};}
function updatePathwayData(fresh){
 if(!fresh?.profiles)return;
 if(!pathwayData){pathwayData=fresh;return}
 for(const [name,profile] of Object.entries(fresh.profiles)){
   if(!pathwayData.profiles[name]||profile.version>=pathwayData.profiles[name].version)pathwayData.profiles[name]=profile;
 }
}
function pathwayContext(){
 const owner=me.name;
 return {me,names:info.names,data:pathwayData,weekInfo,
   onSaved:fresh=>{if(me?.name!==owner)return;updatePathwayData(fresh);if(page==='pathways')render()},
   openProfile:name=>{if(me?.name!==owner||!admin()||!info.names.includes(name))return;openStudentProfile(name);}
 };
}
function restorePage(){
 const hash=location.hash.slice(1),match=/^profile\/(\d+)$/.exec(hash);
 if(admin()&&match&&info.names[Number(match[1])-1]){
   page='profile';student=info.names[Number(match[1])-1];return;
 }
 student=admin()?'':me.name;
 const alias=hash==='assign'?'homework':hash==='stats'&&!admin()?'profile':hash==='wrong'&&admin()?'profiles':hash;
 if(specialReview()){if(hash!=='wrong'){location.replace(bankHome);return}page='wrong';return}
 page=menus().some(([key])=>key===alias&&key!=='review-class')?alias:'home';
}
function updatePageAnchor(){
 const hash=pageAnchor();
 if(hash!==location.hash)history.pushState(null,'',location.pathname+location.search+hash);
}
const pageAnchor=()=>page==='home'?'':'#'+(page==='profile'&&admin()?'profile/'+(info.names.indexOf(student)+1):page);
function openStudentProfile(name){
 if(!canLeaveWeeklyNotes())return;
 student=name;page='profile';updatePageAnchor();wrongFilter='all';wrongType='';kind='reading';listLimit=40;render();scrollTo(0,0);
}
function pathwayBanner(){
 if(!pathwayData)return '<section class="pathway-invitation"><div><h2>升学规划</h2><p>查看升学路径，比较院校与专业。</p></div>'+pathwayGuideLink()+'</section>';
 const profile=pathwayData.profiles[me.name],record=pathwayRecord(profile),route=pathways.find(r=>r.id===record.routeId);
 const next=route?.stages.find((stage,i)=>record.stages[i].status!=='done'&&(stage.requires||[]).every(id=>record.stages.some(done=>done.id===id&&done.status==='done')));
 const language=route?.stages.find(stage=>stage.id==='language');
 const langInfo=language&&next?.id!==language.id?'<details class="pathway-language"><summary>项目语言目标</summary><p>'+esc(language.title)+'</p>'+(language.action?'<p>'+esc(language.action)+'</p>':'')+'</details>':'';
 return '<section class="pathway-invitation"><div><small>升学规划</small><h2>'+esc(route?route.title:'我的升学项目')+'</h2><p>'+esc(next?'下一项 · '+next.title:route?'本项目已登记的目标均已完成。':'选择项目，查看语言要求、学业要求和申请材料。')+'</p>'+langInfo+'</div><div class="pathway-actions">'+(!route?pathwayGuideLink():'')+'<button class="soft" data-page="pathways">'+(route?'项目进度':'选择项目')+' →</button></div></section>';
}
function pathwayUnavailable(){
 return '<div class="panel"><p role="status">升学档案暂未载入。</p><button class="soft" data-action="reload-pathways">重新读取</button></div>';
}
function view(){
 if(rosterView()){
   if(page==='home')return hero('名单学生学习概况','teacher')+'<div id="home-grades">'+statsPanel({...statsData(),homeOverview:true})+'</div>'+section('学生练习正确率',btn('刷新','refresh'))+'<p class="subtle">各科累计答对题数 ÷ 有效作答题数。</p>'+rosterAccuracy(info.names,allRecords(),esc);
   if(page==='profiles')return section('学生档案')+rosterAccuracy(info.names,allRecords(),esc);
   if(page==='profile')return section(esc(nick())+'的学习档案')+'<div id="student-stats">'+statsPanel({...statsData(),student:nick()})+'</div>'+section('逐次作答')+recordTable(reportRecords(nick()))+section('错题本')+wrongBook();
   if(page==='records')return section('作答明细',btn('刷新','refresh'))+recordFilters()+recordTable(reportRecords(student).filter(r=>matchesRecordType(r,recordType)));
 }
 if(page==='weekly-notes'&&hasWeeklyNotes())return weeklyNotesSlot({studentId:weeklyNotesStudent});
 if(page==='pathways')return pathwayData?renderPathways(pathwayContext()):section('升学项目',pathwayGuideLink())+pathwayUnavailable();
 if(page==='offline'&&admin())return renderOffline(offlineContext());
 if(page==='rubrics'&&admin())return renderRubricTrends(statsData(),rubricSelection);
 if(page==='daily'&&admin())return '<section class="panel" id="daily-report" aria-live="polite"><p>正在读取每日分析表…</p></section>';
 if(page==='stats'&&admin())return '<div id="stats-content">'+statsPanel(statsData())+'</div>';
 if(page==='homework'&&(hasDailyHomework()||info.vocabularyHomework))return (homeworkForStudent?'<div class="profile-personal-action"><div><strong>'+esc(homeworkForStudent)+' · 个人练习</strong><p>新选题目默认布置给这名学生，可在选题时调整。</p></div><button class="soft" data-student="'+esc(homeworkForStudent)+'">返回学生档案</button></div>':'')+(hasDailyHomework()?dailyHomeworkSlot():'')+weeklyNotesSlot({compact:true,studentId:homeworkForStudent})+(info.vocabularyHomework?vocabHomeworkSlot():'')+publishedArchive();
 if(page==='home'&&admin()){return teachingHomeHero()+weeklyNotesSlot({compact:true})+(hasDailyHomework()?dailyHomeworkSlot():'')+(info.vocabularyHomework?vocabHomeworkSlot():'')+'<div id="home-grades">'+statsPanel({...statsData(),homeOverview:true})+'</div>'+metrics([['班级学生',info.names.length,'人'],['线上练习',events.filter(e=>e.kind==='attempt'&&!e.offline&&!['readingset','listeningset'].includes(e.type)).length,'次'],['已导入历史成绩',info.history.filter(r=>number(r.score)).length,'条']])+section('全班学习档案','<button class="soft" data-page="offline">登记线下训练</button><button data-page="review-class">批改与发布</button>'+btn('刷新','refresh')+exportsBar())+roster(info.names);}
 if(page==='home'){
   return '<header class="student-record-heading"><div><p>林国荣 · '+classNameFor(me)+' 班 · 一人一档</p><h1>'+esc(me.name)+'的学习档案</h1></div><button class="soft" data-page="profile">查看完整档案</button></header>'+weeklyNotesSlot({compact:true})+(hasDailyHomework()?dailyHomeworkSlot():'')+(info.vocabularyHomework?vocabHomeworkSlot():'')+studentGoalsOverview(statsData(),me.name)+pathwayBanner()+publishedFeedbackList(me.name,true)+
     '<details class="home-archive"><summary>今天的训练记录</summary>'+todayResults(me.name)+'</details>';
 }
 if(page==='profiles')return '<header class="student-directory-heading"><div><p>林国荣 · '+classNameFor(me)+' 班</p><h1>学生培养档案</h1><p>查看每名学生的学习目标、训练重点、教师反馈和升学记录。</p></div><div class="actions">'+exportsBar()+'</div></header><div class="student-directory-search"><label for="search-name">查找学生</label><input id="search-name" class="field" placeholder="输入姓名" value="'+esc(query)+'"><span>'+info.names.length+' 名在册学生</span></div><div id="roster">'+dossierDirectory(info.names.filter(n=>n.includes(query)))+'</div>';
 if(page==='profile')return profile();
 if(page==='train')return section('练习中心')+training();
 if(page==='materials')return materialView();
 if(page==='wrong')return section('我的错题本',specialReview()?'<a class="linkbtn" href="/trial/index.html#bank">返回考试题库</a>':'')+wrongBook()+(specialReview()?'':bankPracticePanel());
 if(page==='records')return section('全班作答记录',btn('刷新','refresh')+exportsBar())+recordFilters()+recordTable(reportRecords(student).filter(r=>matchesRecordType(r,recordType)));
 return '';
}
function roster(names){
 if(!names.length)return empty('没有匹配的学生。');
 const latest=new Map();for(const row of reportRecords())if(!latest.has(row.name)&&isGraded(row))latest.set(row.name,row);return '<div class="table-wrap"><table><thead><tr><th>学生</th><th>练习次数</th><th>最近一次有成绩的练习</th><th>答对题数与评分</th><th></th></tr></thead><tbody>'+names.map(n=>{const r=latest.get(n);return '<tr><td><strong>'+esc(n)+'</strong></td><td>'+count(n)+'</td><td>'+esc(r?.title||'暂无成绩')+'</td><td>'+esc(resultText(r,catalog))+'</td><td><button class="linkbtn" data-student="'+esc(n)+'">查看档案 →</button></td></tr>'}).join('')+'</tbody></table></div>'}
function recordFilters(){return '<div class="filters"><select id="who"><option value="">全班学生</option>'+info.names.map(n=>option(n,student)).join('')+'</select><select id="record-type"><option value="">所有项目</option>'+Object.entries(labels).map(([k,v])=>option(k,recordType,v)).join('')+'</select></div><br>'}
function matchesRecordType(row,type){
 if(!type||row.type===type)return true;
 if(type==='reading')return row.type==='readingset';
 if(type==='listening')return row.type==='listeningset';
 return type==='readingset'&&Boolean(readingReportGrade(row));
}
const option=(v,selected,label=v)=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(label)+'</option>';
function recordTable(r){if(!r.length)return empty('还没有符合条件的作答记录。');const comparisons=rosterView()?paperComparisons(statsData()):null;return '<div class="table-wrap"><table><thead><tr><th>日期</th>'+(admin()?'<th>学生</th>':'')+'<th>练习篇目</th><th>答对 / 总题数</th>'+(comparisons?'<th>正确率</th><th>同卷平均</th><th>同卷中位数</th>':'')+'<th>雅思单科分</th><th>来源</th><th></th></tr></thead><tbody>'+r.slice(0,listLimit).map(x=>{const idx=detailRows.push(x)-1,raw=rawResult(x),grade=gradeForResult(x,catalog);return '<tr><td>'+esc(date(x.createdAt))+'</td>'+(admin()?'<td>'+esc(x.name)+'</td>':'')+'<td>'+esc(x.title)+'</td><td>'+(raw?raw.correct+' / '+raw.total:'—')+'</td>'+(comparisons?'<td>'+accuracy(x)+'</td>'+samePaper(x,comparisons).map(v=>'<td>'+esc(v)+'</td>').join(''):'')+'<td>'+esc(gradeSummaryText(grade)||'—')+'</td><td>'+esc(x.source||'在线提交')+'</td><td><button class="linkbtn" data-detail="'+idx+'">详情</button></td></tr>'}).join('')+'</tbody></table></div>'+(r.length>listLimit?btn('继续显示','more'):'')}
function training(){
 const groups=[
   ['词汇学习与练习','card',[
     ['词汇自选练习','看中文写英文，分别练习常规词和高阶词。','/vocab/weekly.html'],
     ['分章背词与听写','选一章听写，或看中文默写英文。','/vocab/index.html'],
     ['一万词计划 · 词汇量训练','看中文写英文，练新词或复习错词。','/vocab/index.html?mode=test'],
     ['高阶听力场景词汇','按场景翻词表，复习完可直接做本组练习。','/extra-vocab/index.html'],
     ['同义替换','查表达和原题出处，也可选择分组练习。','/paraphrases/#all']]],
   ['阅读与听力','book',[
     ['阅读题库','按题型和进度找篇目，选中文字后右键标注。','/reading/index.html#library'],
     ['听力题库','按 Part 找音频与试题，继续上次未交的练习。','/reading/index.html#listening'],
     ['剑桥雅思','按册和 Test 选题。','/reading/index.html#cambridge'],
     ['模拟考试','组合篇目，限时作答。','/reading/index.html#mock']]],
   ['写作与口语','pencil',[
     ['观点库','按话题找论点、例子和可以运用这些观点的作文题。','/reading/index.html#writing/ideas'],
     ['写作自选练习','看本题的四段范文框架，练小作文或大作文。','/writing/week.html'],
     ['口语 Part 1','查看练习题，录下自己的回答。','/speaking/week.html'],
     ['写作题库','按主题和题型选题，看范文，再写自己的答案。','/reading/index.html#writing'],
     ['口语话题练习','选择话题，练习回答。','/reading/index.html#speaking']]]
 ];
 return '<div class="training-catalog">'+groups.map(([title,glyph,links])=>'<section class="training-group"><h3>'+icon(glyph)+esc(title)+'</h3><div class="training-links">'+links.map(([name,desc,url])=>'<a href="'+esc(url)+'"><span><strong>'+esc(name)+'</strong><small>'+esc(desc)+'</small></span><span class="training-arrow" aria-hidden="true">↗</span></a>').join('')+'</div></section>').join('')+'</div>';
}
function practiceCards(data){
 return '<div class="train-grid">'+data.map(c=>'<a class="task"'+(c.bankEligible?' data-bank-unit="'+esc(c.id)+'"':'')+' href="'+esc(c.drillUrl||c.url)+'">'+icon(c.type==='listening'?'audio':'book')+'<span class="tag">'+esc(c.skill)+'</span><strong>'+esc(c.titleCn||c.title)+'</strong><small>'+esc(c.reason)+'</small><span class="go">'+(c.drillUrl?'只练这类题':c.bankEligible?'开始整篇练习':'打开对应练习')+' →</span></a>').join('')+'</div>';
}
function bankPracticePanel(){
 const name=admin()?bankStudent:me.name;
 const choose=admin()?'<label class="bank-student-picker">学生<select id="bank-student">'+option('',name,'选择学生')+info.names.map(n=>option(n,name)).join('')+'</select></label>':'';
 const picks=name?bankRecommendations(recs(name),practiceCatalog):[];
 const body=picks.length?practiceCards(picks):name?empty('有可核对的阅读或听力错题后，这里会列出对应的题库练习。'):'';
 return '<section class="bank-personal">'+section('错题加练',choose)+body+'</section>';
}
function profileRecommendations(rows){
 const bank=bankRecommendations(rows,practiceCatalog);
 const units=new Set(bank.map(c=>c.id));
 const others=recommendations(rows,practiceCatalog,bank).filter(c=>!units.has(c.id));
 return [...bank,...others];
}
function wordGoalProgress(rows){
 const {seen,correct,review}=progressCounts(wordProgressFromRows(rows));
 return '<section class="panel"><h2>一万词计划</h2><p>最近一次答对 <strong>'+correct+' / 10,000</strong> 词　·　累计练过 '+seen+' 词　·　待复习 '+review+' 词</p>'+(!admin()?'<a class="linkbtn" href="/vocab/index.html?mode=test">继续练词 →</a>':'')+'</section>';
}
function publishedFeedbackList(name, recentOnly=false){
 const relevant=rawEvents.filter(r=>r.name===name&&(r.kind==='marking'||r.kind==='attempt'&&['writing','speaking'].includes(r.type)));
 const records=withResultContext(relevant).filter(r=>r.kind==='attempt'&&r.marking?.status==='completed'&&r.marking.source==='teacher')
   .sort((a,b)=>String(b.marking.publishedAt||b.createdAt).localeCompare(String(a.marking.publishedAt||a.createdAt)));
 if(!records.length)return '';
 const rows=(recentOnly?records.slice(0,2):records).map(r=>{
   const idx=detailRows.push(r)-1;
   return '<div class="rubric-receipt"><div><strong>'+esc(r.title)+'</strong><small>'+esc(date(r.marking.publishedAt||r.createdAt))+' · '+(isExcludedResult(r,catalog)?'本次成绩未计入统计':esc(r.marking.overall)+' 分')+'</small></div><button class="linkbtn" data-detail="'+idx+'">查看批改</button></div>';
 }).join('');
 return '<section class="panel"><h2>写作与口语反馈</h2>'+rows+(recentOnly&&records.length>2?'<button class="soft" data-page="profile">查看全部批改</button>':'')+'</section>';
}
function profile(){
 const n=nick(),rows=recs(n),reports=reportRecords(n),graded=weeklyGradeRows(reports,catalog).filter(isGraded),skills=evidence(rows).sort((a,b)=>(b.total-b.correct)-(a.total-a.correct)||b.total-a.total),types=[...new Set(graded.map(r=>r.type))];
 if(!types.includes(kind))kind=types[0]||'reading';
 const comparison='<details class="profile-trends" open><summary>个人与班级成绩对照</summary><div id="student-stats">'+statsPanel({...statsData(),student:n})+'</div></details>';
 const heading=(no,title,note='')=>'<div class="profile-section-heading"><span>'+no+'</span><div><h2>'+title+'</h2>'+(note?'<p>'+note+'</p>':'')+'</div></div>';
 const block=(id,no,title,note,body)=>'<section class="profile-section" id="'+id+'" tabindex="-1">'+heading(no,title,note)+body+'</section>';
 const skillList='<div class="panel"><h3>各题型作答情况</h3><p>按错题数从多到少排列。</p>'+skills.slice(0,6).map(g=>'<div class="diag"><p><span>'+esc(g.skill)+'</span><span>'+g.correct+' / '+g.total+' 题 · 错 '+(g.total-g.correct)+' 题</span></p><div class="meter"><i style="width:'+g.rate+'%"></i></div></div>').join('')+(!skills.length?empty('还没有逐题作答记录。'):'')+'</div>';
 const historyFeedback=rows.filter(r=>r.source&&(r.weaknesses?.length||r.recommendations?.length)).map(r=>'<div class="row"><b>'+esc(r.title)+'</b>'+[...(r.weaknesses||[]),...(r.recommendations||[])].map(s=>'<p>'+esc(reportFeedbackText(r,s))+'</p>').join('')+'</div>').join('');
 const feedback=publishedFeedbackList(n);
 return '<div class="personal-profile">'+renderDossierCover(statsData(),n,{pathwayData,teacher:admin(),weeklyNotes:hasWeeklyNotes()})+'<div class="profile-export actions">'+exportsBar()+'</div>'+
   block('dossier-goal','01','学习目标','已登记目标与历次模考。未设定个人目标时，分科练习使用参考目标。',studentGoalsOverview(statsData(),n,false)+'<div class="target-box" id="target-panel">'+renderTargets(n,admin(),targetsData)+'</div>')+
   block('dossier-training','02','训练重点','根据本人的作答和评分提供练习建议。',(admin()&&hasDailyHomework()?'<div class="profile-personal-action"><div><strong>个人练习安排</strong><p>为'+esc(n)+'选择题目，单独布置练习。</p></div><button type="button" data-student-homework="'+esc(n)+'">布置个人练习</button></div>':'')+renderTrainingPath(statsData(),n,{},false)+'<details class="profile-more"><summary>查看题型表现与专项练习</summary>'+skillList+practiceCards(profileRecommendations(rows))+'</details>')+
   block('dossier-feedback','03','教师反馈','已发布的口语、写作批改与原报告评语。',(feedback||empty('暂无已发布的口语或写作批改。'))+(historyFeedback?'<details class="profile-more"><summary>历史报告评语</summary><div class="panel">'+historyFeedback+'</div></details>':''))+
   block('dossier-results','04','阶段成绩','按科目查看成绩，保留试卷、日期与评分说明。',comparison+latestReadingReport(reports)+wordGoalProgress(rows))+
   block('dossier-pathway','05','升学准备','本人选择的项目与准备记录。',pathwayData?renderPathwayProfile(n,pathwayData):pathwayUnavailable())+
   block('dossier-records','06','学习记录','逐次作答、错题与打卡记录。',metrics([['已记录练习',count(n),'次'],['学习打卡',checks(n).length,'周'],resultMetric('最近一次成绩',graded[0]),['待复习错题',collectWrong(rows).filter(w=>w.needsReview).length,'题']])+recordTable(reports)+section('错题复习')+wrongBook(rows)+'<details class="profile-more"><summary>打卡记录</summary><div class="panel">'+(checks(n).slice().reverse().map(x=>'<span class="tag">'+esc(x.day)+'</span> ').join('')||'尚未打卡')+'</div></details>')+
   (hasWeeklyNotes()?block('dossier-notes','07','每周错题笔记','按 W1、W2 持续归档，保留本人提交的笔记与教师反馈。',weeklyNotesSlot({studentId:admin()?n:''})):'')+'</div>';
}
function collectWrong(rows){return reviewEntries(rows,events);}
function wrongBook(){return '<section data-review-book aria-label="错题复习"></section>';}
const materialFilters={subject:'',purpose:'',week:'',term:''};
let materialSource,describedMaterials=[];
function materialView(){
 if(materialSource!==materials){materialSource=materials;describedMaterials=materials.map(describeMaterial);}
 return section('课程资料')+materialControls(describedMaterials,materialFilters,esc)+'<div id="material-list">'+materialList()+'</div>';
}
function materialList(){return materialResults(describedMaterials,materialFilters,esc);}
function todayResults(name){
 const rows=reportRecords(name).filter(r=>r.offline?r.trainingDate===today():r.createdAt&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(r.createdAt))===today());
 return section('今日训练结果')+(rows.length?recordTable(rows):empty('今天的线上作答和老师登记的线下训练会显示在这里。'));
}
function examMaterials(row,includePractice=false){
 if(!isWeek13Reading(row))return '';
 const paper='<a class="linkbtn" href="/api/media/exams/week13-reading-20261126.pdf" target="_blank" rel="noopener">查看本次试卷 PDF</a>';
 const card=row.id?'<a class="linkbtn" href="/api/media/exams/week13-responses/'+esc(encodeURIComponent(row.id))+'.jpg" target="_blank" rel="noopener">查看批改答题卡</a>':'';
 const passages=[['第一篇','28e983f8-557a-4350-9a8e-1674d4455a50'],['第二篇','f3db54f9-62d4-414a-9061-b7966824da23'],['第三篇','8959c23e-0f51-4e9b-a35b-beb7ce87102d']];
 const practice=includePractice?'<p class="actions">'+passages.map(([label,id])=>'<a class="linkbtn" href="/reading/index.html#unit/'+id+'">重练'+label+'</a>').join('')+'</p>':'';
 return '<p class="actions">'+paper+card+'</p>'+practice;
}
function latestReadingReport(rows) {
 const record=rows.find(row=>readingReportGrade(row));
 if(!record)return '';
 const grade=gradeForResult(record,catalog);
 const raw=number(record.correct)?'答对 '+record.correct+' / 40 题':'正确题数待登记';
 const idx=detailRows.push(record)-1;
 return '<section class="panel"><h2>最近一次完整阅读报告</h2><p>'+esc(record.title)+' · '+esc(date(record.createdAt))+'</p><p><strong>'+esc(raw)+'　·　'+esc(gradeSummaryText(grade)||'分数待登记')+'</strong></p><button class="linkbtn" data-detail="'+idx+'">查看阅读报告 →</button>'+examMaterials(record)+'</section>';
}
function readingDetail(r) {
 const parts=(r.parts||[]).map((part,i)=>{
   const child=events.find(e=>e.kind==='attempt'&&e.type===(r.type==='listeningset'?'listening':'reading')&&e.name===r.name&&e.id===part.attemptId);
   const link=child?' <button type="button" class="linkbtn" data-reading-part="'+esc(child.id)+'" data-owner="'+esc(r.name)+'">查看逐题作答</button>':'';
   return '<li>Part '+(i+1)+' · '+esc(part.title)+'　'+esc(part.correct)+' / '+esc(part.total)+link+'</li>';
 }).join('');
 const breakdown=parts?'<h3>分篇作答</h3><ul>'+parts+'</ul>':'';
 const grade=gradeForResult(r,catalog),original=readingReportGrade(r);
 if(isWeek13Reading(r)&&grade){
   const pending=(r.items||[]).filter(q=>q.correct===null);
   const note=Number.isInteger(r.paperCorrect)&&r.paperCorrect!==r.correct?'<p>原登记答对 '+esc(r.paperCorrect)+' 题，逐题核对后为 '+esc(r.correct)+' 题。成绩曲线使用核对后的分数。</p>':'';
   const pendingNote=pending.length?'<p>第 '+pending.map(q=>esc(q.number)).join('、')+' 题的批改待核。这些题暂不计入错题本。</p>':'';
   return '<p><strong>'+esc(gradeSummaryText(grade))+'</strong></p><p>常规阅读参考分为 '+esc(grade.referenceLabel)+'。'+esc(grade.method)+'</p>'+note+pendingNote+examMaterials(r,true)+readingBandTable()+breakdown;
 }
 if(grade?.basis===classroomListeningBasis)return '<p><strong>'+esc(gradeSummaryText(grade))+'</strong></p><p>'+esc(grade.method)+' <a href="'+esc(grade.source)+'" target="_blank" rel="noopener noreferrer">听力换算参考</a></p>';
 if(grade?.basis===classroomReferenceBasis)return '<p><strong>'+esc(gradeSummaryText(grade))+'</strong> · '+(grade.fullPaper?'本卷':'按比例折合')+' '+esc(formatCount(grade.raw40))+' / 40 题</p><p>'+esc(grade.method)+(grade.source?' <a href="'+esc(grade.source)+'" target="_blank" rel="noopener noreferrer">查看换算参考</a>':'')+'</p>'+breakdown;
 if(grade?.basis===aggregateListeningBasis)return '<p><strong>'+esc(gradeSummaryText(grade))+'</strong> · 折合 '+esc(grade.raw40)+' / 40 题</p><p>'+esc(grade.method)+' <a href="'+esc(grade.source)+'" target="_blank" rel="noopener noreferrer">查看听力换算表</a></p>';
 if(!original&&grade?.basis==='参考换算')return '<p><strong>'+esc(gradeSummaryText(grade))+'</strong></p>'+breakdown;
 if(!original){
   const projection=trainingProjection(r,catalog);
   if(projection)return '<p><strong>'+esc(projectionText(projection))+'</strong></p><p class="subtle">'+esc(projection.method)+' <a href="'+esc(projection.source)+'" target="_blank" rel="noopener noreferrer">查看估算依据</a></p>'+breakdown;
   if(['reading','listening','listeningset','readingset'].includes(r.type)&&number(r.correct))
     return '<p class="subtle">只记录本次原始成绩。现有题目或分段信息不足以估算整卷分数。</p>';
   return '';
 }
 return '<p><strong>'+esc(gradeSummaryText(grade)||'阅读分数待登记')+'</strong></p>'+(original.basis==='原报告'&&grade?.basis!=='原报告'?'<p>原报告登记分　'+esc(original.label)+'</p>':'')+(grade?.basis==='参考换算'?'<p class="subtle">按学术类阅读 40 题参考表换算，实际考试的分数线可能因试卷略有不同。</p>':'')+readingBandTable()+breakdown;
}
function detail(r){
 $('#detail-body').innerHTML='<div class="eyebrow">'+esc(r.name)+' / '+esc(labels[r.type])+'</div><h2>'+esc(r.title)+'</h2><p>'+esc(date(r.createdAt))+'　·　'+esc((r.source||'在线提交')+(r.offline?' · '+r.sourceDetail:''))+'　·　'+(rawResult(r)?'答对 '+r.correct+' / '+r.total+' 题':r.marking?.status==='completed'?'教师已发布成绩':r.offline?'已完成':!r.source&&['writing','speaking'].includes(r.type)?'已交，等待教师发布':'未记分')+'</p>'+readingDetail(r)+(r.passages?.length?'<p>篇目　'+esc(r.passages.join(' / '))+'</p>':'')+(r.notes?'<p class="note">'+esc(reportFeedbackText(r,r.notes))+'</p>':'')+(r.marking?.status==='completed'&&r.marking.source==='teacher'?'<h3>教师批改反馈</h3>'+renderPublishedFeedback(r.marking,targetsData?.profiles?.[r.name]?.target):'')+(r.recording?'<p><audio controls preload="none" src="'+esc(r.recording.url)+'"></audio>　<a class="linkbtn" href="'+esc(r.recording.url)+'" download="'+esc(r.name+'-'+r.title+'.'+r.recording.ext)+'">下载录音</a></p>':'')+(r.annotations?.length?'<h3>学生的高亮标注</h3>'+r.annotations.map(a=>'<p>'+((a.scope||'').startsWith('question-')?'题目':'原文')+' · <mark>'+esc(a.quote)+'</mark></p>').join(''):'')+(r.submissionText?'<p style="white-space:pre-wrap">'+esc(r.submissionText)+'</p>':'')+(r.items||r.questions||[]).map((q,i)=>'<div class="row"><span class="tag">'+esc(q.skill||labels[r.type])+'</span><p><b>'+esc(q.number||i+1)+'. '+esc(plainPaperText(q.prompt||q.topic||'原卷题目'))+'</b></p><p>'+esc(q.correct===true?'答对':q.correct===false?(isAnsweredWrong(q)?'答错':'未完整作答'):'未判分')+'　·　作答 '+esc(q.answer??'原报告未记录')+'　·　参考 '+esc(q.expected??'原报告未记录')+'</p></div>').join('');if(!$('#details').open)$('#details').showModal()
}
const scoped=()=>page==='profile'||!admin()?nick():(page==='records'?student:'');
function download(file,data,mime){const a=document.createElement('a');const u=URL.createObjectURL(new Blob([data],{type:mime}));a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function exportData(format){
 if(format==='csv')format='xlsx';
 const owner=me.name,isTeacher=admin(),scope=scoped();
 const subject=format==='xlsx'&&page==='records'?recordType:'';
 const withWorkbook=format==='xlsx'||format==='json';
 const [latest,targets,standards]=await Promise.all([
   getEvents(0),api('targets'),withWorkbook&&!isTeacher?api('grade-benchmarks'):null
 ]);
 if(me?.name!==owner)throw Error('账号已切换，请重新导出。');
 updateResults(latest);targetsData=targets;
 const r=reportRecords(scope).filter(row=>matchesRecordType(row,subject)&&!isExcludedResult(row,catalog));
 const filename=classNameFor(me).replace('/','-')+'班_'+(scope||'全班')+'_学习档案_'+today();
 const fields=['姓名','日期','科目','篇目','正确题数','总题数','对应雅思单科分','单科分依据','用时(秒)','来源','备注','教师发布分','四项原始均分','分项成绩','教师评语','发布日期','线下训练来源','训练日期','登记时间','雅思阅读分','阅读分来源','单科预估科目','40题等值或预估答对数','单科参考或预估分','预估分范围下限','预估分范围上限','预估方法','预估依据'];
 const cell=v=>{const raw=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(raw)?"'":'')+raw.replace(/"/g,'""')+'"'};
 const includesAdjusted=r.some(isWeek13Reading);
 if(includesAdjusted)fields.push('校内调整前的常规阅读参考分');
 const rows=r.map(x=>{
   const grade=readingReportGrade(x);
   const result=gradeForResult(x,catalog),raw=rawResult(x);
   const projected=result?.basis===classroomReferenceBasis?result:trainingProjection(x,catalog);
   return [x.name,date(x.createdAt),labels[x.type]||x.type,x.title,raw?.correct,raw?.total,result?.label,result?.basis,
     x.durationSec,x.source||'在线提交',reportFeedbackText(x,x.notes)||x.status,x.marking?.overall,x.marking?.avg,
     x.marking?.criteria?.map(c=>c.name+' '+c.score).join(' / '),x.marking?.summary,x.marking?.publishedAt,
     x.sourceDetail,x.trainingDate,x.registeredAt,grade?.label,grade?.basis,labels[projected?.subject],projected?.raw40,
     projected?.label,projected?.lowLabel,projected?.highLabel,projected?.method||result?.method,projected?.source||result?.source,
     ...(includesAdjusted?[result?.referenceLabel]:[])];
 });
 let workbook;
 if(withWorkbook){
   const {gradeWorkbook,gradeWorkbookMime}=await import('./export.mjs');
   const widths=[15,24,15,44,13,12,19,20,14,20,48,16,17,42,48,26,28,18,26,16,18,18,27,20,19,19,48,45,28];
   const detailSheet={name:'逐次成绩明细',title:(scope||'全班')+' · 逐次成绩明细',
     columns:fields.map((label,i)=>({label,width:widths[i]})),rows};
   workbook=gradeWorkbook({data:{...statsData(),student:scope,benchmarks:standards?.benchmarks},
     student:scope,classComparisons:isTeacher,filter:{recordType:subject},detailSheet});
   if(format==='xlsx'){
     download(classNameFor(me).replace('/','-')+'班_'+(scope||'全班')+'_'+(labels[subject]||'成绩')+'趋势_'+today()+'.xlsx',workbook,gradeWorkbookMime);
     flash('已导出'+(scope||'全班')+'的成绩与折线图。');return;
   }
 }
 const csv='\uFEFF'+[fields,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
 if(format==='json'){
   const freshPathways=await api('pathways');const names=scope?[scope]:info.names;const data={classId:classNameFor(me),exportedAt:new Date().toISOString(),statisticsCsv:admin()?statsCsv({...statsData(),student:scope||''}):'',students:names.map(name=>{const records=r.filter(x=>x.name===name).map(row=>{
     const resultGrade=gradeForResult(row,catalog),readingGrade=readingReportGrade(row);
     if(readingGrade)return {...row,readingGrade,resultGrade};
     const projectedGrade=trainingProjection(row,catalog);
     return {...row,resultGrade,...(projectedGrade?{projectedGrade}:{})};
   });return {name,records,pathway:pathwayRecord(freshPathways.profiles[name]),ielts:targetsData?.profiles?.[name]||{target:null,exams:[]},checkins:checks(name),reviews:events.filter(x=>x.kind==='review'&&x.name===name),skills:evidence(records),recommended:profileRecommendations(records)}})};
   const {archiveClass}=await import('./export.mjs');download(filename+'.zip',await archiveClass(data,csv,workbook),'application/zip');
 }else download(filename+'.csv',csv,'text/csv;charset=utf-8');
 flash('已导出'+(scope||'全班')+'档案。')
}
root.addEventListener('toggle',async e=>{
 const detail=e.target;
 if(!detail.matches?.('details[data-replay-script]')||!detail.open||detail.dataset.loaded)return;
 const box=detail.querySelector('.replay-script');
 detail.dataset.loaded='loading';box.textContent='正在读取原文…';
 try{
   const paper=await datasets(detail.dataset.replayScript);
   const doc=new DOMParser().parseFromString(paper.transcriptHtml||'','text/html');
   const lines=[...doc.querySelectorAll('p')].map(p=>p.textContent.trim()).filter(Boolean);
   if(!lines.length)throw Error('暂无原文');
   box.replaceChildren(...lines.map(line=>{const p=document.createElement('p');p.textContent=line;return p}));
   detail.dataset.loaded='ready';
 }catch{
   box.textContent='原文读取失败，请收起后重新打开。';delete detail.dataset.loaded;
 }
},true);
root.addEventListener('click',async e=>{
 if(e.target.closest('[data-weekly-notes]'))return;
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.dossierJump){
   const id=b.dataset.dossierJump;
   if(!['dossier-goal','dossier-training','dossier-feedback','dossier-results','dossier-pathway','dossier-records','dossier-notes'].includes(id))return;
   if(page!=='profile')return;
   const destination=document.getElementById(id);
   if(destination){destination.scrollIntoView({behavior:'auto',block:'start'});destination.focus({preventScroll:true});}
   return;
 }
 if(b.dataset.studentHomework){
   if(!admin()||!hasDailyHomework()||!info.names.includes(b.dataset.studentHomework))return;
   if(!canLeaveWeeklyNotes())return;
   homeworkForStudent=b.dataset.studentHomework;page='homework';student='';updatePageAnchor();render();scrollTo(0,0);return;
 }
 if(b.hasAttribute('data-main-class')&&bankAdminView()){if(canLeaveWeeklyNotes())location.assign('/portal/');return}
 if(b.dataset.page&&rosterView()&&!scopedMenus.some(([id])=>id===b.dataset.page))return;
 if(b.dataset.page&&!canLeaveWeeklyNotes())return;
 if(b.dataset.page==='review-class'){location.href='/reviews/index.html';return}
 if(b.dataset.page){
   page=b.dataset.page;homeworkForStudent='';weeklyNotesStudent='';weeklyNotesAssignment='';
   updatePageAnchor();student=admin()?'':me.name;query='';recordType='';wrongFilter='all';wrongType='';listLimit=40;render(b.hasAttribute('data-start-due'));
   scrollTo(0,0);
   return;
 }
 if(b.dataset.student){openStudentProfile(b.dataset.student);return}
 if(b.dataset.kind){if(!canLeaveWeeklyNotes())return;kind=b.dataset.kind;render();return}if(b.dataset.wrong){if(!canLeaveWeeklyNotes())return;wrongFilter=b.dataset.wrong;render();return}
 if(b.dataset.detail!=null){detail(detailRows[Number(b.dataset.detail)]);return}
 try{if(b.dataset.review){b.disabled=true;await api('review',{accountName:me.name,attemptId:b.dataset.review,index:Number(b.dataset.index),id:b.dataset.review+':'+b.dataset.index});await refresh();return}
 const action=b.dataset.action;
 if(action==='material-clear'&&page==='materials'){for(const field of Object.keys(materialFilters))materialFilters[field]='';render();root.querySelector('[data-material-filter=subject]')?.focus();return}
 if(action==='reload-pathways'){b.disabled=true;updatePathwayData(await api('pathways'));render();return}
 if(action==='export-pathways'){
   b.disabled=true;const data=await api('pathways'),names=admin()?info.names:[me.name];
   const rows=names.map(name=>({name,pathway:pathwayRecord(data.profiles[name])}));
   download(classNameFor(me).replace('/','-')+'班_升学项目与目标达成情况_'+today()+'.csv','\uFEFF'+pathwayCsv(rows),'text/csv;charset=utf-8');return;
 }
 if(action==='logout'){if(weeklyNotesController&&!weeklyNotesCompact&&!weeklyNotesController.canLeave())return;await api('logout',{});sessionStorage.removeItem('sls-link-key');sessionStorage.removeItem('sls-link-name');login();return}
 if(action==='export-rubrics'&&admin()&&page==='rubrics'){
   b.disabled=true;
   const kind=$('#rubric-task').value, owner=$('#rubric-student').value, teacher=me.name;
   const [latest,{rubricSheet},{buildClassStats},{writeTrendWorkbook},{gradeWorkbookMime}]=await Promise.all([
     getEvents(0),import('./grade-trends.mjs'),import('./class-stats.mjs'),import('./trend-xlsx.mjs'),import('./export.mjs')
   ]);
   if(!admin()||me.name!==teacher)throw Error('请重新登录教师账号后导出。');
   updateResults(latest);
   const model=buildClassStats(statsData(),{includePersonal:Boolean(owner)});
   const sheet=rubricSheet(model,owner,{rubricKind:kind},true);
   if(!sheet)throw Error('所选作业暂无已发布的分项成绩。');
   download(classNameFor(me).replace('/','-')+'班_'+(owner||'全班')+'_'+rubricKinds[kind]+'_四项折线图_'+today()+'.xlsx',writeTrendWorkbook([sheet]),gradeWorkbookMime);
   flash('四项评分和折线图已导出。');return;
 }
 if(e.target.closest('[data-retry-daily]')&&admin()){await showDailyReports($('#daily-report'),api,statsData(),today());return;}
 if(action==='refresh'){await refresh(true);return}
 if(action==='more'){if(!canLeaveWeeklyNotes())return;listLimit+=50;render();return}
 if(action?.startsWith('export-')){b.disabled=true;await exportData(action.slice(7))}
 }catch(err){flash(err.message)}finally{b.disabled=false}
});
root.addEventListener('change',e=>{
 if(e.target.closest('[data-weekly-notes]'))return;
 const previous={'wrong-type':wrongType,who:student,'record-type':recordType};
 if(Object.hasOwn(previous,e.target.id)&&!canLeaveWeeklyNotes()){e.target.value=previous[e.target.id];return;}
 if(page==='rubrics'&&admin()&&['rubric-task','rubric-student'].includes(e.target.id)){
   const id=e.target.id;rubricSelection={kind:$('#rubric-task').value,student:$('#rubric-student').value};
   render();document.getElementById(id)?.focus({preventScroll:true});return;
 }
 if(e.target.id==='bank-student'&&admin()){
   bankStudent=info.names.includes(e.target.value)?e.target.value:'';
   render();$('#bank-student')?.focus({preventScroll:true});return;
 }
 if(e.target.matches('[data-homework-filter]')){
  const host=e.target.closest('.weekly-homework'),status=e.target.value;
  const entries=[...host.querySelectorAll('[data-hw-status]')];
  for(const el of entries)el.hidden=!(status==='all'||status===el.dataset.hwStatus||(status==='unfinished'&&el.dataset.hwStatus!=='done'));
  host.querySelector('.hw-no-students').hidden=entries.some(e=>!e.hidden);
 }if(e.target.id==='wrong-type'){wrongType=e.target.value;listLimit=40;render()}if(e.target.id==='who'){student=e.target.value;render()}if(e.target.id==='record-type'){recordType=e.target.value;render()}if(page==='materials'&&e.target.matches('select[data-material-filter]')){materialFilters[e.target.dataset.materialFilter]=e.target.value;$('#material-list').innerHTML=materialList()}});
root.addEventListener('input',e=>{if(e.target.id==='search-name'){query=e.target.value;$('#roster').innerHTML=dossierDirectory(info.names.filter(n=>n.includes(query)))}if(page==='materials'&&e.target.matches('input[data-material-filter=term]')){materialFilters.term=e.target.value;$('#material-list').innerHTML=materialList()}});
$('#detail-body').onclick=event=>{
 const button=event.target.closest('button[data-reading-part]');
 if(!button)return;
 const part=events.find(e=>e.kind==='attempt'&&['reading','listening'].includes(e.type)&&e.id===button.dataset.readingPart&&e.name===button.dataset.owner);
 if(part)detail(part);
};
$('#close-detail').onclick=()=>$('#details').close();
try{me=await api('me');const desired=sessionStorage.getItem('sls-link-name');if(key()&&desired&&desired!==me.name){await api('logout',{});login()}else await start()}catch(err){login(err.status===401?'':err.message)}
window.addEventListener('hashchange',()=>{if(new URLSearchParams(location.hash.slice(1)).has('key'))location.reload();else if(me&&info){if(!canLeaveWeeklyNotes()){history.replaceState(null,'',location.pathname+location.search+pageAnchor());return;}weeklyNotesStudent='';weeklyNotesAssignment='';restorePage();query='';wrongFilter='all';wrongType='';listLimit=40;render();scrollTo(0,0)}});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
window.addEventListener('focus',()=>{if(me&&info&&!resumeLockedReading())refresh()});
setInterval(()=>{if(!document.hidden&&me&&info)refresh()},5000);

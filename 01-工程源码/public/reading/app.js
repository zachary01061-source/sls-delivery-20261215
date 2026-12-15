import {classNameFor,returnToClass} from '../portal/bank-brand.mjs';
import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {assignedAttempt,leftHomework,matchesHomework,openedHomework} from './class-homework.mjs?v=20261213-periods';
import {paperLines,plainPaperText} from './paper-text.mjs';
import {isAnsweredWrong} from '../portal/review-state.mjs';
import {bankHome,hasBankHome} from '../portal/study-access.mjs';
import {isListeningPartOne,isReadingGapSkill,trialGapGroups,trialReadingSkills} from '../portal/trial-scope.mjs';
import {renderTrialLibrary} from './trial-library.mjs';
import {paperGroups} from './paper-groups.mjs';
import {passage1Task} from '../portal/passage1-plan.mjs?v=20261213-p1-bank';
import {trialReceiptId,trialReceptive} from '../portal/trial-receptive.mjs?v=20261213-p1-bank';
import {trialDateOK} from '../portal/trial-date.mjs';
import {assignment,assignmentRoute,assignedExam,assignmentReceipts,postAssignedPassage,assignedReadingClock} from './assigned-reading.mjs';
import {displayedDirections,instructionLines,groupRange,emphasiseInstruction} from './paper-instructions.mjs';
import {examTime} from './exam-time.mjs';
import {weeklyQuota,savedAttempt} from '../portal/weekly-receipt.mjs';
import {matchBank,matchKind,renderMap,renderMatch,bindExamMatch} from './exam-match.mjs';
import {isExcludedResult,validResultEvents,resultPolicyText} from '../portal/result-policy.mjs';
import {gapPlan,fillGapTokens,sourceNumber,commonGapBank,gapDocumentKind,gapMarkup} from './gap-layout.mjs?v=20261128-exam';
import {diagramSlots} from './diagram-slots.mjs';
import {readingMinutes,drillGroups,drillPaper,drillUnit,groupTip} from './skill-practice.mjs';
import {readingBand, readingBandTable, fullPaperBand, projectSections} from '../portal/reading-band.mjs';
import {isCompleteCastlePassage} from '../portal/reading-report.mjs';
import {attachExamHighlights, submissionAnnotations} from './exam-highlights.mjs';
import {requireAccount, sendAttempt, sendRecording, textbookResource, originalMedia} from './classroom.mjs?v=20261207-class-teacher';
import {mergeReadingCatalog,passageRequestUrl,readingSearchText,withoutRepeatedQuestionPrefix} from './reading-catalog.mjs?v=20261128-exam';
import {LEVELS,configurePractice,practiceWindow,levelLabel,groupProfile,practiceGroups,entryProfile,matchesGroupFilters,recentEntriesFor} from './practice-levels.mjs?v=20261118-money';
import {resolveAudioSource} from './audio-source.mjs';
import {bindSpeechControl,setSpeechListener,speechSourceAttribute} from './speech-control.mjs';
import {isTextbookRoute,isWritingTopicRoute} from './textbook-routes.mjs';
import {reviewedOriginals} from './reviewed-originals.mjs';
import {resolvePracticeRoute} from './entry-flow.mjs?v=20261118-money';
import {examFeedback} from './exam-feedback.mjs';
import {attachReadingHints,hintsEnabled,hintLevel,restoreQuestionHints} from './reading-hints.mjs?v=20261202-evidence';
import {answerProgress,markGroups,paperMarkCount,restoreDraftMarks,rowMarkKey} from './question-marks.mjs';
import {TYPE_NAMES,normalizeAnswer,wordCount,exceedsWordLimit,questionsOf,grade,validateBank,validateBackup} from './core.js?v=20261201-answer-check';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={headphones:'<path d="M4 13V11a8 8 0 0 1 16 0v2M4 12H2v8h5v-8H4Zm16 0h2v8h-5v-8h3Z"/>',home:'<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',book:'<path d="M12 5v16M12 5C8 2 3 3 2 4v15c4-2 7-1 10 2 3-3 6-4 10-2V4c-4-2-7-1-10 1Z"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',chart:'<path d="M4 3v17h17M8 15v-4m5 4V7m5 8V4"/>',folder:'<path d="M3 5h7l2 3h9v12H3Z"/>',arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',chevron:'<path d="m9 5 7 7-7 7"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>',flag:'<path d="M5 22V3m0 1c4-4 9 4 14 0v11c-5 4-10-4-14 0"/>',check:'<path d="m5 12 4 4L20 5"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',download:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',pen:'<path d="m4 16-1 5 5-1L21 7l-4-4Z M14 6l4 4"/>',leaf:'<path d="M20 3c-1 7 3 13-5 17-7 3-14-4-10-10C8 5 14 7 20 3ZM5 20l10-10"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',external:'<path d="M14 3h7v7m0-7L11 13M10 3H3v18h18v-7"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>'};
function icon(name){return `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[name]||icons.book}</svg>`;}
const account = await requireAccount().catch(error => {
 document.querySelector('#app').textContent = error.message;
 throw error;
});
const accountKey='sls-classroom-v2:'+account.name+(account.bankPreviewTeacher?':'+account.growthClass:'');
let returnToHomework=false;
const contextForPage=account.role==='student'&&!account.dailyPractice?openedHomework():null;
const classHomework=contextForPage&&Boolean(contextForPage.period)===Boolean(account.bankOnly)?contextForPage:null;
if(classHomework&&['speaking','writing'].includes(classHomework.section)){
 const target=classHomework.section+'/'+encodeURIComponent(classHomework.unitId);
 if(location.hash!=='#'+target)history.replaceState(history.state,'','#'+target);
}else if(!classHomework&&account.role==='student'&&!account.dailyPractice&&!account.bankOnly){
 const assignmentId=new URLSearchParams(location.search).get('classAssignment');
 if(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(assignmentId||'')&&(!location.hash||['#library','#speaking','#writing'].includes(location.hash))){
   // A legacy link without its hash must be resolved with this student's grants.
   const resume='/portal/?classAssignment='+encodeURIComponent(assignmentId);
   document.getElementById('app').innerHTML='<p class="boot"><a href="'+resume+'">重新打开班级作业</a></p>';
   location.replace(resume);
   returnToHomework=true;
 }
}
// Isolate the active assignment from any unfinished timed exam in other tabs.
const paperDraftKey=classHomework?accountKey+':class-homework:'+classHomework.id+(classHomework.period?':'+classHomework.unitId:''):null;
function dailyDraftScope(hash){
 if(!account.dailyPractice)return '';
 const match=/^#daily\/(\d{4}-\d{2}-\d{2})\/(reading|listening)\/([a-z0-9-]+)(?:\/(p1-[1-9][0-9]*))?$/.exec(hash);
 return match&&trialDateOK(match[1])?match[1]+':'+match[2]+(match[4]?':'+match[3]+':'+match[4]:''):'';
}
// The date and subject identify one unfinished assignment. The tab remembers
// its active assignment across refreshes at #exam, even with two exams open.
const activeDailyTab=accountKey+':daily-tab';
let dailyScope=dailyDraftScope(location.hash);
if(account.dailyPractice){
 try{
   if(dailyScope)sessionStorage.setItem(activeDailyTab,dailyScope);
   else if(location.hash==='#exam')dailyScope=sessionStorage.getItem(activeDailyTab)||'';
   else if(!location.hash.startsWith('#weekly-receipt/'))sessionStorage.removeItem(activeDailyTab);
 }catch{}
}
const KEY=dailyScope?accountKey+':daily:'+dailyScope:accountKey;
const examTimer=examTime(localStorage,(paperDraftKey||KEY)+':time');
const assignedClock=assignedReadingClock();
const lockKey='sls-locked-reading:'+account.name;
let awaitingResume=false,assignmentReady=null,lastAssignedCheckpoint=0;
const teacherPreview = account.role === 'admin' || account.bankPreviewTeacher === true;
const examBackgrounded = () => document.hidden && !teacherPreview;
const showingTeacherPaper = () => teacherPreview && current === 'exam' && Boolean(session);
const wrongBookLink=account.role==='student'?'<a class="btn primary small" href="/portal/#wrong">打开错题本</a>':'';
function passageReviewLink(attemptId,unitId,label='按原篇重做错题'){
 if(account.role!=='student')return '';
 const query=new URLSearchParams(attemptId?{reviewAttempt:attemptId}:{reviewUnit:unitId});
 return '<a class="btn primary small" href="/portal/?'+esc(query.toString())+'#wrong">'+esc(label)+'</a>';
}
function localWrong(detail){
 const item=part=>({answer:part.actual,correct:part.correct,pending:part.pending});
 return isAnsweredWrong({...item(detail),parts:detail.parts?.map(item)});
}
function localReviewLinks(record,details){
 const missed=new Set(details.filter(localWrong).map(d=>d.passage.id));
 const passages=record.passages.filter(p=>missed.has(p.id)&&!state.custom.some(custom=>custom.id===p.id));
 return passages.map(p=>passageReviewLink(record.cloudIds?.[p.id],p.drillSkill?drillUnit(p.id,p.drillSkill):p.id,
   passages.length>1?'重做错题 · '+p.title:'按原篇重做错题')).join('')||wrongBookLink;
}
const recordActivity = async (body,forHomework=true) => {
 if(teacherPreview)return;
 const receipt=await sendAttempt(account,forHomework?assignedAttempt(classHomework,body):body);
 catalogHistory.syncedAt=0;return receipt;
};
let examHighlights;
function highlightTools() {
 return `<button class="btn secondary highlight-btn" data-action="highlight" title="右键或长按单词、选中的文字即可高亮。重复操作可取消，也可选中文字后按 Alt+H。" aria-label="高亮或取消选中文字">${icon('pen')}<span class="tool-label">高亮</span></button><button class="btn secondary clear-highlight" data-action="clear-highlight" title="清除此部分的高亮">清除高亮</button>`;
}
function bindHighlights(passage,blocks) {
 examHighlights = attachExamHighlights(document.querySelector('.exam-shell'), session, passage.id, saveSession, toast);
 const shell=document.querySelector('.exam-shell');
 const pieces=blocks.flatMap(block=>block.pieces);
 const view={...passage,groups:pieces.map(piece=>piece.group)};
 const rows=pieces.flatMap(({group,rows})=>rows.map(row=>({...row,group})));
 bindExamMatch(shell,session,view,rows,()=>{
   saveSession();updateProgress();
 },()=>{if(innerWidth<=700)shell.querySelector('[data-action="mobile-reading"]')?.click();});
 attachReadingHints(shell,{rows,draft:session,kindOf:row=>matchKind(row.group,passage),save:saveSession,refreshHints:refreshSavedHints,returnToQuestion:jump});
}

async function verifyVisibleAccount() {
 if(!showingTeacherPaper())document.documentElement.classList.add('checking-account');
 try {
  if ((await requireAccount()).name !== account.name) {location.replace('/');return;}
  document.documentElement.classList.remove('checking-account');
 } catch {
  if(assignedExam(state.session)&&!navigator.onLine){
   document.documentElement.classList.remove('checking-account');
   toast('网络已断开，答案保存在本机。联网后可以交卷。');return;
  }
  location.replace('/');
 }
}
window.addEventListener('pageshow', event=>{if(event.persisted)void verifyVisibleAccount();});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible')void verifyVisibleAccount();
 else if(!showingTeacherPaper())document.documentElement.classList.add('checking-account');
});

const AUDIO_PROGRESS_KEY=(paperDraftKey||KEY)+':audio-progress';
function load(){
 try{
  const d=JSON.parse(localStorage.getItem(KEY)||'{}');
  if(paperDraftKey)d.session=JSON.parse(localStorage.getItem(paperDraftKey)||'null');
  const saved={profile:d.profile||{},favorites:Array.isArray(d.favorites)?d.favorites:[],records:Array.isArray(d.records)?d.records:[],custom:Array.isArray(d.custom)?d.custom:[],session:d.session||null,parkedSession:d.parkedSession||null,size:d.size||18};
  // In-flight requests end when this tab reloads. Keep their durable receipt IDs.
  if(saved.session) delete saved.session.submitting;
  if(d.pausedByScope)saved.pausedByScope=d.pausedByScope;
  // A small separate checkpoint avoids rewriting all answer and result snapshots during playback.
  try{
   const progress=JSON.parse(localStorage.getItem(AUDIO_PROGRESS_KEY)||'null');
   if(saved.session&&progress?.sessionId===saved.session.id&&Number(progress.updatedAt)>Number(saved.session.audioUpdatedAt||0)){
    const allowed=new Set(saved.session.passageIds||[]),positions={...saved.session.audioPositions};
    for(const [id,value] of Object.entries(progress.positions||{}))if(allowed.has(id)&&Number.isFinite(value)&&value>=0)positions[id]=value;
    saved.session.audioPositions=positions;saved.session.audioUpdatedAt=Number(progress.updatedAt);
   }
  }catch{}
  return saved;
 }catch{return{profile:{},favorites:[],records:[],custom:[],session:null,size:18};}
}
let state=load(), bank=[],listeningBank=[],listeningLoadError='',catalogSubject='reading',mockSubject='reading',cache=new Map(),current='overview',session=null,examMobile='reading',result=null,onlyWrong=false,filter={q:'',part:0,type:'',level:'',sprint:false,saved:false,audio:'all',page:1},toastTimer,clockInterval,storageWarned=false;
let staticListeningBank=[],verifiedAudioEntries=Object.create(null),audioStatusRequest=null,lastAudioStatusAttempt=0,audioStatusFingerprint='{}',audioStatusUiPending=false;
// Existing drafts keep their questions, answers and clock. Refresh only the hint text for the opened paper.
let scopedCatalog=null,scopedCatalogRequest=null;
function loadScopedCatalog(){
 if(!scopedCatalogRequest)scopedCatalogRequest=loadSiteJson('/reading/catalog.json?v=20261214','专项目录').then(data=>scopedCatalog=data).catch(e=>{scopedCatalogRequest=null;throw e});
 return scopedCatalogRequest;
}
function permittedTrialDraft(draft){
 const paper=draft.passages?.[0];
 if(!paper||draft.passages.length!==1||draft.readingAssignment||draft.weeklyAssignmentWeek)return false;
 const meta=scopedCatalog.find(p=>p.id===paper.id);
 if(!meta)return false;
 if(draft.trialDay){
  if(!trialDateOK(draft.trialDay))return false;
  const assigned=draft.planSlot?passage1Task(scopedCatalog,draft.trialDay,meta.id,draft.planSlot):trialReceptive(scopedCatalog,draft.trialDay)[meta.type];
  if(!assigned||assigned.sourceUnitId!==meta.id||assigned.skill!==paper.drillSkill)return false;
 }
 if(meta.type==='listening')return draft.mode==='practice'&&isListeningPartOne(meta)&&isListeningPartOne(paper)&&!paper.drillSkill;
 if(draft.mode!=='drill'||!trialReadingSkills(meta).includes(paper.drillSkill))return false;
 const expected=meta.gapDrills[paper.drillSkill].ids;
 const actual=paper.groups.flatMap(g=>g.questions.map(q=>q.id));
 return actual.length===expected.length&&actual.every(id=>expected.includes(id))&&trialGapGroups(paper,paper.drillSkill).length===paper.groups.length;
}
function parkOutOfScopeDrafts(){
 let changed=false;
 for(const k of ['session','parkedSession']){
  const draft=state[k];
  if(!draft||permittedTrialDraft(draft))continue;
  (state.pausedByScope||={})[k]=draft;
  state[k]=null;changed=true;
 }
 if(changed)persist();
}
const savedHintRequests=new WeakMap([state.session,state.parkedSession].flatMap(draft=>(draft?.passages||[]).map(p=>[p,null])));
const cambridgeReadingId=/^cambridge-(?:[5-9]|1[0-9]|20)-test-[1-8]-reading-[1-3]$/;
function refreshSavedHints(p){
 if(!savedHintRequests.has(p))return;
 const previous=savedHintRequests.get(p);
 if(previous)return previous;
 const meta=bank.find(row=>row.id===p.id);
 const file=cambridgeReadingId.test(p.id)?'./data/cambridge/passages/'+p.id+'.json':meta&&passageRequestUrl(meta);
 if(!file)return;
 const request=loadSiteJson(file,'本篇提示').then(latest=>{
  const changed=restoreQuestionHints(p,latest);
  if(changed)persist();
  return changed;
 }).catch(()=>{savedHintRequests.set(p,null);return false;});
 savedHintRequests.set(p,request);
 return request;
}
function persist(){
 try{
  if(paperDraftKey){
   // Each assigned paper keeps its own unfinished exam, while completed attempts
   // remain in the original bank history alongside independent practice.
   const shared=JSON.parse(localStorage.getItem(KEY)||'{}');
   if(state.session)localStorage.setItem(paperDraftKey,JSON.stringify(state.session));
   else localStorage.removeItem(paperDraftKey);
   const records=new Map([...(shared.records||[]),...state.records].map(r=>[r.id,r]));
   const recent=[...records.values()].sort((a,b)=>b.finishedAt-a.finishedAt).slice(0,30);
   localStorage.setItem(KEY,JSON.stringify({...state,records:recent,session:shared.session||null,parkedSession:shared.parkedSession||null}));
  }else localStorage.setItem(KEY,JSON.stringify(state));
  storageWarned=false;return true;
 }
 catch{if(!storageWarned)toast('浏览器存储不可用，练习暂时只保留在本页。');storageWarned=true;return false;}
}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);}
function allMeta(subject=null){const all=[...state.custom.map(metaOf),...bank,...listeningBank];return subject?all.filter(p=>(p.subject||'reading')===subject):all;}
function playable(subject='reading'){return allMeta(subject).filter(isPlayable);}
function metaOf(p){const subject=p.subject||'reading';return{id:p.id,title:p.title,titleCn:p.titleCn,subject,part:p.part,types:[...new Set(p.groups.map(g=>TYPE_NAMES[g.type]))],questionCount:paperMarkCount(p),groupLevels:p.groups.map(g=>groupProfile(g,p)),source:p.source||'自有题库',duration:p.duration||(subject==='listening'?600:1200),audio:p.audio,audioStatus:p.audio?.status,audioAvailable:subject!=='listening'||!!audioSource(p),status:'ready',custom:true};}
async function loadSiteJson(url,label){
 const controller=typeof AbortController==='function'?new AbortController():null;
 let timer;
 const request=(async()=>{const response=await fetch(url,controller?{signal:controller.signal}:{});if(!response.ok)throw Error(`${label}加载失败，请重新加载。`);return await response.json();})();
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{if(controller)controller.abort();reject(Error(`${label}加载超时，请检查网络后重试。`));},15000);});
 try{return await Promise.race([request,timeout]);}
 catch(error){const failure=Error(error?.name==='SyntaxError'?`${label}数据未能读取，请重新加载。`:error?.name==='TypeError'?`${label}无法连接，请检查网络后重试。`:error?.message||`${label}加载失败，请重新加载。`);failure.loadFailure=true;throw failure;}
 finally{clearTimeout(timer);}
}
function showLoadFailure(message){
 let notice=$('#load-error');
 if(!notice){notice=document.createElement('div');notice.id='load-error';notice.className='notice load-error';notice.setAttribute('role','alert');($('.main')||$('#app')).prepend(notice);}
 notice.innerHTML=`${icon('info')}<span>${esc(message)}</span><button class="btn secondary small" data-action="reload-app">重新加载</button>`;
}
async function getPassage(id){
 const own=state.custom.find(p=>p.id===id);if(own)return own;
 if(cambridgeReadingId.test(id)||/^cambridge-(?:[5-9]|1[0-9]|20)-test-[1-8]-listening-[1-4]$/.test(id)){
  if(!cache.has(id)){
   const p=await loadSiteJson('./data/cambridge/passages/'+id+'.json','剑桥题目');
   if(p.id!==id||!Array.isArray(p.groups))throw Error('剑桥题目内容不完整。');
   cache.set(id,p);
  }
  return cache.get(id);
 }
 const meta=allMeta().find(p=>p.id===id);if(!meta)throw Error('未找到这份练习。');
 if(!isPlayable(meta))throw Error(meta.subject==='listening'?(hasUnavailableSourceAudio(meta)?'源音频链接暂时失效，需待原站恢复后再练习。':'这份练习的音频暂不可用。'):'这篇文章暂不可用。');
 if(cache.has(id))return mergeVerifiedAudio(cache.get(id));
 const p=mergeVerifiedAudio(await loadSiteJson(passageRequestUrl(meta),'题目'));
 if(p.subject==='listening'&&(!audioSource(p)||['missing','pending','failed'].includes(p.audio?.status)))throw Error('这份练习的音频暂不可用。');
 cache.set(id,p);return p;
}
const totalQuestions=()=>allMeta().filter(isPlayable).reduce((s,p)=>s+(p.questionCount||0),0);
function date(value,withTime=false){return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',...(withTime?{hour:'2-digit',minute:'2-digit'}:{})}).format(new Date(value));}
function timeFormat(s){s=Math.max(0,Math.ceil(s));return`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;}
function brand(){return`<div class="brand"><span class="crest"><img src="/portal/sls-mark.svg?v=20261125-identity" alt="林国荣校徽与 SLS 字标"></span><div><div class="brand-name">${esc(classNameFor(account))}</div><div class="brand-sub">学生个人成长</div></div></div>`;}
function heading(title,description,actions=''){return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${actions?`<div class="heading-actions">${actions}</div>`:''}</div>`;}

function shell(content){
 stopAudio();clearInterval(clockInterval);
 const menus=[['overview','home','练习首页'],['listening','headphones','听力'],['speaking','headphones','口语'],['library','book','阅读'],['cambridge','book','剑桥雅思'],['jfd','headphones','九分达人'],['writing','pen','写作'],['weekly','book','每周词汇'],['mock','clock','模拟考试'],['records','chart','作答记录'],['manage','folder','本地资料']];
 const home=returnToClass(account)|| (hasBankHome(account)?bankHome:'/');
 const homeLabel=account.growthClass?'返回 '+account.growthClass+' 成长站':hasBankHome(account)?'自选题库':'班级学习中心';
 if(account.dailyPractice){
  menus.find(([id])=>id==='library')[2]='阅读填空专项';
  menus.find(([id])=>id==='listening')[2]='听力 Part 1';
 }
 const navHtml=menus.filter(([id])=>!account.dailyPractice||!['cambridge','jfd','mock'].includes(id)).filter(([id])=>!hasBankHome(account)||['listening','library','speaking','writing','cambridge','jfd','mock','records'].includes(id)).map(([id,ic,label])=>`<a class="nav-item ${current===id?'active':''}" href="${id==='weekly'?'/vocab/weekly.html':'#'+id}" ${current===id?'aria-current="page"':''}>${icon(ic)}<span>${label}</span></a>`).join('');
 $('#app').innerHTML=`<aside class="sidebar">${brand()}<nav aria-label="主导航"><a class="nav-item return-to-class" href="${home}">${icon('home')}<span>${homeLabel}</span></a>${navHtml}<a class="nav-item" href="/vocab/zhenjing.html">${icon('book')}<span>雅思词汇真经</span></a></nav></aside><div class="shell"><header class="topbar"><div class="mobile-school-brand">${brand()}</div><div class="breadcrumb"><span>${esc(classNameFor(account))} 学生个人成长</span>${icon('chevron')}<strong>${current==='result'?'练习结果':menus.find(m=>m[0]===current)?.[2]||'学习平台'}</strong></div><div class="topbar-right"><a href="${home}" class="local-status">${esc(account.name)} · ${teacherPreview?'教师预览':homeLabel} ↗</a></div></header><sls-encouragement subject="${esc(current==='result'?'complete':current==='library'?'reading':current)}"></sls-encouragement><main class="main">${content}<footer class="page-footer"><span>SLS IELTS LAB</span><span lang="en" data-creator-credit>Created By Zac</span></footer></main></div>`;
}
function cambridgeReturnRoute(passages){const source=p=>p?.jfd6||p?.jfd7;const jfd=source(passages?.[0]);if(jfd&&passages.every(p=>source(p)?.volume===jfd.volume&&source(p)?.test===jfd.test))return `jfd/${jfd.volume}/${jfd.test}`;const first=passages?.[0]?.cambridge,volume=Number(first?.volume),test=Number(first?.test);return Array.isArray(passages)&&passages.length&&Number.isInteger(volume)&&volume>=5&&volume<=20&&Number.isInteger(test)&&test>0&&passages.every(p=>Number(p.cambridge?.volume)===volume&&Number(p.cambridge?.test)===test)?`cambridge/${volume}/${test}`:'overview';}
function resumeBar(){if(!state.session)return '';
 if(state.session.submissionPending||state.session.readingSetPending||state.session.listeningSetPending)return '<div class="resume-bar"><div><strong>交卷记录等待同步</strong><p>已保存本次交卷的答案。</p></div><button class="btn secondary small" data-action="resume">继续同步成绩</button></div>';
 const remaining=examTimer.remaining(state.session);return`<div class="resume-bar"><div><strong>你有一次尚未交卷的${(state.session.subject||state.session.passages?.[0]?.subject)==='listening'?'听力':'阅读'}${state.session.mode==='mock'?'模考':'练习'}</strong><p>${remaining>0?'计时已暂停，剩余 '+timeFormat(remaining/1000):'计时已结束，继续后将保存并显示结果。'}</p></div><button class="btn secondary small" data-action="resume">继续答题 ${icon('arrow')}</button></div>`;}
const localEligibility=new WeakMap();
function excludedPractice(record){
 if(record.excludedReason)return true;
 const version=bank.length+listeningBank.length;
 const entry=localEligibility.get(record);
 if(entry?.version===version)return entry.excluded;
 const type=record.subject||record.passages?.[0]?.subject||'reading';
 const resultGrade=fullPaperResult(record)||partProjection(record);
 const excluded=isExcludedResult({...record,type,correct:record.correct,total:record.scoredTotal??record.total,durationSec:record.elapsed,durationMeasured:Number.isFinite(record.elapsed),resultGrade});
 localEligibility.set(record,{version,excluded});return excluded;
}
function countedPractice(){return state.records.filter(r=>!excludedPractice(r));}
function stats(){const rs=countedPractice();const correct=rs.reduce((s,r)=>s+r.correct,0),total=rs.reduce((s,r)=>s+(r.scoredTotal??r.total),0);return{count:rs.length,total,correct};}
function metric(label,value,unit,ic){return`<div class="metric"><div class="metric-top">${label}${icon(ic)}</div><strong>${value}</strong><small>${unit}</small></div>`;}
function printPaperLink(ids, label='整篇打印'){
 if(!teacherPreview || !ids.length)return '';
 const query=new URLSearchParams();
 for(const id of ids)query.append('paper',id);
 return `<a class="btn secondary small" href="/reading/teacher-paper.html?${esc(query.toString())}" target="_blank" rel="noopener">${esc(label)}</a>`;
}
function favoriteButton(id){return`<button class="icon-button ${state.favorites.includes(id)?'saved':''}" data-action="favorite" data-id="${esc(id)}" aria-label="${state.favorites.includes(id)?'取消收藏':'收藏练习'}" title="${state.favorites.includes(id)?'取消收藏':'收藏'}">${icon('star')}</button>`;}
function passageCard(p){const listening=p.subject==='listening';return`<article class="passage-card"><div class="passage-visual" data-part="${p.part}" data-subject="${listening?'listening':'reading'}"><span class="part-label">${listening?'LISTENING':'READING'} / PART ${p.part}</span><span class="giant-number">0${p.part}</span></div><div class="passage-card-body"><h3>${esc(p.title)}</h3><div class="passage-meta"><span>${p.questionCount} 道题</span><span>${listening?audioLengthText(p):'限时 '+readingMinutes()+' 分钟'}</span>${p.status==='review'?'<span class="tag red">含待核对项</span>':''}</div><div class="passage-types">${typeLevelTags(p)}</div><div class="passage-card-footer"><button class="text-button" data-action="start" data-id="${p.id}" ${!isPlayable(p)?'disabled':''}>${isPlayable(p)?'开始练习':audioUnavailableText(p)} ${icon('arrow')}</button>${favoriteButton(p.id)}</div></div></article>`;}
function overview(){const recent=countedPractice(),s=stats(),readingFeatured=[1,2,3].map(part=>playable('reading').find(p=>p.part===part&&p.status==='ready')).filter(Boolean),listeningFeatured=[1,2,3,4].map(part=>playable('listening').find(p=>p.part===part&&p.status==='ready')||playable('listening').find(p=>p.part===part)).filter(Boolean);shell(`${heading(state.profile.name?`你好，${esc(state.profile.name)}。`:'雅思学习与机考练习','交卷后，老师可在班级档案查看成绩。',`<a class="btn secondary small" href="#mock">模拟考试 ${icon('arrow')}</a>`)}${resumeBar()}<section class="hero"><div class="hero-copy"><div class="eyebrow">SLS IELTS PRACTICE</div><h2>阅读 · 听力<br>机考练习</h2><p>读文章、听录音，交卷后查看答案和原文。</p><div class="hero-actions"><a class="btn light" href="#library">阅读题库 ${icon('arrow')}</a><a class="btn outline-light" href="#listening">听力题库 ${icon('headphones')}</a><a class="btn outline-light" href="#cambridge">剑桥雅思 5—20 ${icon('book')}</a></div></div><div class="hero-figure"><div class="timer-ring"><strong>60<span style="font-size:21px;letter-spacing:0">:00</span></strong><span>READING MOCK</span><small>3 PASSAGES · 60 MINUTES</small></div></div></section><section class="panel" aria-label="更多练习"><div class="section-heading"><div><h2>口语、写作与每周词汇</h2></div></div><div class="g-actions"><a class="btn secondary" href="#speaking">口语 ${icon('arrow')}</a><a class="btn secondary" href="#writing">写作 ${icon('arrow')}</a><a class="btn secondary" href="/vocab/weekly.html">每周词汇 ${icon('arrow')}</a></div></section><section class="metrics" aria-label="学习数据">${metric('可练阅读文章',playable('reading').length,'篇','book')}${metric('可练听力题目',playable('listening').length,'节','headphones')}${metric('已完成练习',s.count,'次','check')}${metric('累计答对',s.total?s.correct+' / '+s.total:'—','题','chart')}</section>${listeningLoadError?`<div class="notice">${icon('info')}<span>${esc(listeningLoadError)}</span></div>`:''}<section><div class="section-heading"><div><h2>阅读练习 <span class="eyebrow">READING</span></h2><p>Part 1–3 · 单篇限时 ${readingMinutes()} 分钟</p></div><a href="#library" class="text-button">全部阅读 ${icon('arrow')}</a></div><div class="passage-grid">${readingFeatured.map(passageCard).join('')}</div></section>${listeningFeatured.length?`<section class="listening-featured"><div class="section-heading"><div><h2>听力练习 <span class="eyebrow">LISTENING</span></h2><p>Part 1–4 · 播放音频并作答，交卷后查看听力原文。</p></div><a href="#listening" class="text-button">全部听力 ${icon('arrow')}</a></div><div class="passage-grid listening-cards">${listeningFeatured.map(passageCard).join('')}</div></section>`:''}<div class="dashboard-lower"><section class="panel"><div class="section-heading"><h3>最近练习</h3><a href="#records" class="text-button">查看全部 ${icon('arrow')}</a></div>${recent.length?recent.slice(0,3).map(recordRow).join(''):`<div class="empty-state">${icon('book')}<h3>暂无练习记录</h3><p>提交练习后，可在这里查看成绩和错题。</p></div>`}</section><section class="panel"><div class="section-heading"><h3>题型表现</h3><span class="tag">累计练习</span></div>${skillStats()}<p class="panel-note">按本机已交卷练习统计。</p></section></div>`);}
function skillStats(){const a={};countedPractice().forEach(r=>(r.details||[]).forEach(d=>{if(d.pending)return;const t=d.type;if(!a[t])a[t]={n:0,c:0};a[t].n++;a[t].c+=d.correct?1:0;}));return ['text','tfng','matching','choice','multi'].map(t=>{const v=a[t],n=v?Math.round(v.c/v.n*100):null;return `<div class="skill-line"><span>${TYPE_NAMES[t]}</span><div class="track"><span style="width:${n||0}%"></span></div><small>${v?v.c+' / '+v.n:'—'}</small></div>`;}).join('');}
function catalogEntries(){
 const entries=allMeta(catalogSubject),recent=recentEntriesFor(catalogSubject,entries);
 if(filter.sprint)return recent;
 const byId=new Map(recent.filter(p=>!p.external).map(p=>[p.id,p.recent]));
 return entries.map(p=>byId.has(p.id)?{...p,recent:byId.get(p.id)}:p);
}
function levelBadge(level,reason=''){return `<span class="practice-level level-${esc(level)}" ${reason?`title="${esc(reason)}"`:''}>${levelLabel(level)}</span>`;}
function typeLevelTags(p){const seen=new Set();return practiceGroups(p).filter(g=>{const key=g.label+g.level;if(seen.has(key))return false;seen.add(key);return true;}).map(g=>`<span class="type-level" title="${esc(g.reason)}">${esc(g.label)}${levelBadge(g.level)}</span>`).join('');}
function recentDateText(p){return [...(p.recent?.verifiedDates||[])].sort().reverse().join('、');}
const catalogHistory = {online: null, status: teacherPreview ? 'preview' : 'loading', pending: null, syncedAt: 0};

async function refreshCatalogHistory(force=false) {
 if (teacherPreview || catalogHistory.pending || !force&&Date.now()-catalogHistory.syncedAt<30000) return;
 catalogHistory.status = 'loading';
 const request = (async () => {
  const response = await fetch('/api/attempts', {cache:'no-store', signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw Error('读取交卷记录失败');
  const {attempts} = await response.json();
  if (!Array.isArray(attempts)) throw Error('无法读取交卷记录');
  const online = new Map();
  // The API returns newest first. A mock has one independently scored row per passage.
  for (const attempt of validResultEvents(attempts,allMeta().map(p=>({...p,type:p.subject||'reading'})))) {
   if (hasBankHome(account)&&(attempt.trialDay||attempt.weeklyAssignmentWeek)) continue;
   if (attempt.name !== account.name || !['reading','listening','material','synonym'].includes(attempt.type) || !attempt.unitId || online.has(attempt.unitId)) continue;
   online.set(attempt.unitId, {correct:attempt.correct, total:attempt.total});
  }
  catalogHistory.online = online;
  catalogHistory.status = 'ready';catalogHistory.syncedAt=Date.now();
 })();
 catalogHistory.pending = request;
 try { await request; }
 catch { catalogHistory.status = 'offline'; }
 finally {
  catalogHistory.pending = null;
  if (document.querySelector('.bank-browser')) renderCatalog();
 }
}

document.addEventListener('visibilitychange', () => {
 if (!document.hidden && document.querySelector('.bank-browser')) void refreshCatalogHistory();
});

function catalogProgress() {
 const local = new Set();
 for (const record of countedPractice()) {
  if(record.mode==='drill')continue;
  for (const id of record.passageIds || record.passages?.map(p => p.id) || []) local.add(id);
 }
 return {local, online:catalogHistory.online, active:new Set(state.session?.passageIds || state.session?.passages?.map(p => p.id) || [])};
}

function catalogMatchesProgress(p, progress) {
 if (!filter.progress) return true;
 if (p.external) return false;
 const done = progress.online?.has(p.id) || progress.local.has(p.id);
 if (filter.progress === 'done') return !!done;
 if (filter.progress === 'active') return progress.active.has(p.id);
 return !done && !progress.active.has(p.id) && isPlayable(p);
}

function getFiltered(progress) {
 const q = filter.q.toLocaleLowerCase().trim();
 return catalogEntries().filter(p => (!q || readingSearchText(p).includes(q)) &&
  (!filter.part || p.part === filter.part) && matchesGroupFilters(p,filter) &&
  (!filter.saved || state.favorites.includes(p.id)) && catalogMatchesProgress(p,progress) &&
  (catalogSubject !== 'listening' || !filter.audio || filter.audio === 'all' || (!p.external && audioAvailability(p) === filter.audio)));
}

function catalogTab(action, label, count, selected) {
 return `<button class="bank-tab" data-action="${action}" aria-pressed="${selected}">${label}<span>${count}</span></button>`;
}

function library() {
 const listening = catalogSubject === 'listening', entries = allMeta(catalogSubject);
 if (listening && filter.audio === 'pending' && !entries.some(p => audioAvailability(p) === 'pending')) {
  filter.audio = 'ready'; filter.page = 1;
 }
 const recent = recentEntriesFor(catalogSubject,entries), saved = entries.filter(p => state.favorites.includes(p.id)).length;
 const types = [...new Set([...entries,...recent].flatMap(p => practiceGroups(p).map(g => g.label)))].sort();
 const period = practiceWindow(), parts = listening ? [0,1,2,3,4] : [0,1,2,3];
 const advanced = (document.querySelector('.bank-browser')?.dataset.subject === catalogSubject && document.querySelector('.bank-more')?.open) || filter.level || filter.type || (listening && filter.audio !== 'all');
 shell(`<div class="bank-browser" data-subject="${catalogSubject}">
  <header class="bank-masthead">
   <div class="bank-heading"><span class="bank-emblem">${icon(listening?'headphones':'book')}</span><div><h1>${listening?'听力题库':'阅读题库'}</h1><p>${listening?'选好考试部分和题型，听录音完成练习。':'按文章和题型选一篇，计时完成阅读。'}</p></div></div>
   <div class="bank-numbers" id="catalog-numbers"></div>
  </header>
  ${resumeBar()}${listening && listeningLoadError ? `<div class="notice">${icon('info')}<span>${esc(listeningLoadError)}</span></div>` : ''}
  <section class="bank-controls" aria-label="题库筛选">
   <div class="bank-collections">${catalogTab('tab-all','全部题目',entries.length,!filter.sprint && !filter.saved)}${catalogTab('tab-sprint','近期考情',recent.length,filter.sprint)}${catalogTab('tab-saved','我的收藏',saved,filter.saved)}${listening?'<a class="bank-import" href="#jfd">九分达人听力</a>':''}<a class="bank-import" href="#manage">${icon('upload')} 导入题目</a></div>
   ${filter.sprint ? `<p class="bank-period">考情收录于 ${esc(period.start)} 至 ${esc(period.end)}，含已核实的考生回忆。外站材料标有来源入口。</p>` : ''}
   <div class="bank-filter-body">
    <div class="bank-search-line"><label class="bank-search">${icon('search')}<input id="search" type="search" value="${esc(filter.q)}" placeholder="搜索中英文标题或关键词" aria-label="搜索中英文标题或关键词"></label>
     <select id="catalog-progress" aria-label="练习进度">${[['','全部进度'],['todo','待练'],['active','进行中'],['done','已交卷']].map(([v,s]) => `<option value="${v}" ${(filter.progress||'')===v?'selected':''}>${s}</option>`).join('')}</select></div>
    <div class="bank-parts"><span class="bank-filter-label">考试部分</span><div class="bank-chips">${parts.map(p => `<button class="bank-chip" data-action="filter-part" data-part="${p}" aria-pressed="${filter.part===p}">${p?'Part '+p:'全部'}</button>`).join('')}</div></div>
    <details class="bank-more" ${advanced?'open':''}><summary>按题型专项练习 <span>题型 · 难度${listening?' · 音频':''}</span></summary>
     <div class="bank-more-body"><label class="bank-type"><span class="bank-filter-label">具体题型</span><select id="type-filter" aria-label="选择专项题型"><option value="">全部题型</option>${types.map(t => `<option value="${esc(t)}" ${filter.type===t?'selected':''}>${esc(t)}</option>`).join('')}</select></label>
     <div class="bank-parts"><span class="bank-filter-label">题组难度</span><div class="bank-chips">${[{value:'',label:'全部'},...LEVELS].map(l => `<button class="bank-chip" data-action="filter-level" data-level="${l.value}" aria-pressed="${filter.level===l.value}">${l.label}</button>`).join('')}</div></div>
     ${listening?audioFilters(filter.sprint?recent.filter(p=>!p.external):entries):''}
     <p class="bank-help">难度按题组标记，同时选题型与难度时，只匹配符合两项条件的题组。</p></div></details>
   </div>
  </section>
  <section id="catalog-results" aria-label="题目列表"></section>
 </div>`);
 renderCatalog();
}

function catalogStats(entries, progress) {
 const playableEntries = entries.filter(isPlayable), count = entries.filter(p => progress.online?.has(p.id) || progress.local.has(p.id)).length;
 const unit = catalogSubject === 'listening' ? '节' : '篇', localOnly = entries.some(p => progress.local.has(p.id) && !progress.online?.has(p.id));
 const status = {loading:'正在同步',ready:localOnly?'含本机记录':'在线记录',preview:'本机体验',offline:progress.online?'上次同步及本机记录':'仅本机记录'}[catalogHistory.status];
 const metric = (value,label) => `<div><dt>${label}</dt><dd>${value.toLocaleString()}</dd></div>`;
 return `<dl>${metric(playableEntries.length,'可练'+unit+'数')}${metric(playableEntries.reduce((sum,p) => sum+(Number(p.questionCount)||0),0),'可练题数')}${metric(count,'已交卷'+unit+'数')}</dl>
 <div class="bank-source">${esc(status)}${catalogHistory.status==='offline'?' · <button class="bank-link" data-action="retry-catalog">重新同步</button>':''}</div>`;
}

function catalogRow(p, progress) {
 const active = progress.active.has(p.id), online = progress.online?.get(p.id), local = progress.local.has(p.id);
 const playable = isPlayable(p), groups = practiceGroups(p), listening = catalogSubject === 'listening';
 const groupSummary = [...new Set(groups.map(g => g.label))].join(' · ');
 const cn = p.titleCn && p.titleCn.trim() !== p.title?.trim() ? p.titleCn : '';
 const hasScore = online && Number.isInteger(online.correct) && Number.isInteger(online.total) && online.total > 0;
 const status = active?'进行中':online?`已交卷${hasScore?' · '+online.correct+'/'+online.total:''}`:local?'本机已交卷':'';
 const instr = p.external ? `<a class="bank-start" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">查看来源 ${icon('external')}</a>` :
  active ? `<button class="bank-start" data-action="resume">继续练习 ${icon('arrow')}</button>` :
  playable ? `<button class="bank-start" data-action="start" data-id="${esc(p.id)}">${online||local?'再练一次':'开始练习'} ${icon('arrow')}</button>` :
  `<span class="bank-unavailable">${listening?audioUnavailableText(p):'暂不可用'}</span>`;
 return `<article class="bank-item catalog-row">
  <div class="bank-part" data-part="${Number(p.part)}" aria-label="Part ${Number(p.part)}"><span>PART</span><b>${Number(p.part)}</b></div>
  <div class="bank-item-copy"><h2 class="bank-title catalog-title">${esc(p.title)}</h2>${cn?`<p class="bank-cn">${esc(cn)}</p>`:''}
   <div class="bank-detail"><span>${Number(p.questionCount)>0?Number(p.questionCount)+' 题':'题量未收录'}</span>${groups.length?`<span title="按所含最难题组标记">${listening?'整节':'整篇'}${({easy:'较易',medium:'中等',hard:'较难'})[entryProfile(p).level]}</span>`:''}${listening&&!p.external&&playable?`<span>${esc(audioLengthText(p))}</span>`:''}${p.status==='review'?'<span>含待核对项</span>':''}</div>
   ${groups.length?`<details class="bank-types"><summary>${esc(groupSummary)}</summary><div>${typeLevelTags(p)}</div></details>`:''}
   ${p.recent?`<p class="bank-evidence">考情记录 · ${esc(recentDateText(p))}</p>`:''}</div>
  <div class="bank-item-actions">${status?`<span class="bank-status" data-active="${active}">${esc(status)}</span>`:''}<div>${p.external?'':favoriteButton(p.id)}${instr}${p.questionCount&&!p.external&&(p.file||p.custom)?printPaperLink([p.id]):''}</div>${playable&&!p.external&&filter.type&&!p.custom&&!p.id.startsWith('synonym-')?`<button class="bank-start drill-start" data-action="drill" data-id="${esc(p.id)}" data-skill="${esc(filter.type)}">只练${esc(filter.type)}</button>`:''}</div>
 </article>`;
}

function renderCatalog() {
 const progress = catalogProgress(), entries = allMeta(catalogSubject), filtered = getFiltered(progress);
 const size = 15, pages = Math.max(1,Math.ceil(filtered.length/size));
 filter.page = Math.max(1,Math.min(filter.page,pages));
 const offset = (filter.page-1)*size, page = filtered.slice(offset,offset+size), unit = catalogSubject==='listening'?'节':'篇';
 const narrowed = filter.q || filter.part || filter.type || filter.level || filter.progress || filter.saved || filter.sprint || filter.audio!=='all';
 $('#catalog-numbers').innerHTML = catalogStats(entries,progress);
 const next = `<nav class="bank-paging" aria-label="题库分页"><span>第 ${offset+1}–${offset+page.length} ${unit}，共 ${filtered.length} ${unit}</span><div class="pagination-buttons"><button class="page-button" data-action="page" data-page="${filter.page-1}" ${filter.page===1?'disabled':''} aria-label="上一页">‹</button>${paginationRange(filter.page,pages).map(n => n==='…'?'<span>…</span>':`<button class="page-button ${n===filter.page?'active':''}" data-action="page" data-page="${n}" ${n===filter.page?'aria-current="page"':''}>${n}</button>`).join('')}<button class="page-button" data-action="page" data-page="${filter.page+1}" ${filter.page===pages?'disabled':''} aria-label="下一页">›</button></div></nav>`;
 $('#catalog-results').innerHTML = `<div class="bank-result-head"><h2>练习目录</h2><span role="status">共 ${filtered.length} ${unit}</span>${narrowed?'<button class="bank-link" data-action="clear-filter">重置筛选</button>':''}</div>
  ${page.length?`<div class="bank-list">${page.map(p => catalogRow(p,progress)).join('')}</div>${pages>1?next:''}`:`<div class="bank-empty">${icon('search')}<h3>${filter.saved?'当前条件下没有收藏':'没有匹配的练习'}</h3><p>${filter.saved?'点题目旁的星标即可收藏。':'可以换个关键词，或调整筛选条件。'}</p><button class="bank-start" data-action="clear-filter">查看全部题目</button></div>`}`;
}
function paginationRange(p,n){return [...new Set([1,p-1,p,p+1,n].filter(x=>x>0&&x<=n))].sort((a,b)=>a-b).flatMap((v,i,a)=>i&&v-a[i-1]>1?['…',v]:[v]);}
function mock(){const listening=mockSubject==='listening',parts=listening?[1,2,3,4]:[1,2,3];shell(`${heading('模拟考试',listening?'从 Part 1–4 各选一节，按顺序播放音频并作答。':'每个部分选择一篇文章，考试时间为 60 分钟。')}${resumeBar()}<div class="tabs subject-tabs"><button class="tab ${!listening?'active':''}" data-action="mock-subject" data-subject="reading">阅读模考</button><button class="tab ${listening?'active':''}" data-action="mock-subject" data-subject="listening">听力模考</button></div><section class="panel exam-promo"><div><div class="eyebrow muted">COMPUTER-DELIVERED PRACTICE</div><h2>${listening?'四个部分<br>听力模考':'60 分钟<br>阅读模考'}</h2><p>${listening?'每部分使用对应音频，点击播放后开始收听。<br>音频结束后进入下一部分，播放位置会自动保存。<br>交卷后可重听音频并查看完整听力原文。':'文章与题目左右分栏，按自己的顺序作答。<br>可以高亮原文、记录笔记、标记待复查题目。<br>结束后查看答案、原文定位与同义替换。'}</p><div class="exam-specs"><div><strong id="mock-duration">${listening?'—':'60'}</strong><span>分钟</span></div><div><strong>${parts.length}</strong><span>${listening?'段音频':'篇文章'}</span></div><div><strong id="mock-count">40</strong><span>道题</span></div></div><div class="notice">${icon('info')}<span>${listening?'练习计时为所选音频总时长加 2 分钟检查时间。音频需手动播放；暂停音频不会暂停考试计时。':'计时开始后持续运行，退出或刷新会自动保留答案。计时结束后自动交卷。满 40 题且全部可计分的阅读模考会同时显示答对数和雅思阅读参考分。'}</span></div></div><div class="exam-selection"><h3>组建本次试卷</h3>${parts.map(part=>{const opts=playable(mockSubject).filter(p=>p.part===part&&!p.practiceOnly&&!p.schoolAuthored);const counts=new Map();for(const p of opts){const key=p.title.toLowerCase();counts.set(key,(counts.get(key)||0)+1);}return`<label for="mock-${part}">${listening?'LISTENING':'READING'} PART ${part}</label><select id="mock-${part}" class="mock-select">${opts.length?opts.map(p=>`<option value="${p.id}">${esc(p.title)}${counts.get(p.title.toLowerCase())>1&&p.titleCn?' · '+esc(p.titleCn):''} (${p.questionCount}题)</option>`).join(''):'<option value="">暂无可用题目</option>'}</select>`;}).join('')}<button class="btn red" data-action="start-mock" style="width:100%;margin-top:25px" ${parts.some(part=>!playable(mockSubject).some(p=>p.part===part&&!p.practiceOnly&&!p.schoolAuthored))?'disabled':''}>${listening?'开始听力模考':'开始 60 分钟模考'} ${icon('arrow')}</button><p style="font-size:10px;text-align:center;margin:12px 0 0">按所选题目的实际题量组成试卷</p></div></section>`);updateMockCount();}
function updateMockCount(){if(!$('#mock-count'))return;const parts=mockSubject==='listening'?[1,2,3,4]:[1,2,3],chosen=parts.map(n=>allMeta(mockSubject).find(p=>p.id===$(`#mock-${n}`).value)).filter(Boolean);$('#mock-count').textContent=chosen.reduce((sum,p)=>sum+(p.questionCount||0),0);if($('#mock-duration'))$('#mock-duration').textContent=mockSubject==='listening'?Math.ceil((chosen.reduce((sum,p)=>sum+audioDuration(p),0)+120)/60):60;}
function practiceOnlyPaper(p) {
 if(p.practiceOnly||p.schoolAuthored||p.groups?.some(g=>g.questions?.some(q=>q.schoolAuthored||q.unscorable||!q.answers?.length)))return true;
 const current=(p.subject==='listening'?listeningBank:bank).find(meta=>meta.id===p.id);
 return !!(current?.practiceOnly||current?.schoolAuthored);
}
function bankSection(p, type) {
 if(practiceOnlyPaper(p)||(p.subject||'reading')!==type || p.id.startsWith('synonym-') || p.source==='自有导入题库' || state.custom.some(custom=>custom.id===p.id)) return false;
 const metadata=type==='reading'?bank:listeningBank;
 return metadata.some(meta=>meta.id===p.id && meta.part===p.part) ||
   Boolean(p.cambridge && p.id===`cambridge-${p.cambridge.volume}-test-${p.cambridge.test}-${type}-${p.part}`);
}
function standardReadingSet(record) {
 const passages=record.passages || [];
 return record.mode==='mock' && record.subject!=='listening' && record.total===40 &&
   (record.scoredTotal??record.total)===40 && !record.pending && passages.length===3 &&
   passages.every((p,i)=>p.part===i+1 && bankSection(p,'reading'));
}
function standardListeningSet(record){
 const passages=record.passages||[];
 return record.mode==='mock' && (record.subject||passages[0]?.subject)==='listening' &&
   record.total===40 && (record.scoredTotal??record.total)===40 && !record.pending && passages.length===4 &&
   passages.every((p,i)=>p.part===i+1 && bankSection(p,'listening') &&
     p.groups && paperMarkCount(p)===10);
}
function fullPaperResult(record){
 const type=standardReadingSet(record)?'reading':standardListeningSet(record)?'listening':'';
 return type?fullPaperBand(type,record.correct):null;
}
function scoredSections(record) {
 const passages=record.passages || [], type=record.subject||passages[0]?.subject||'reading';
 const partCount=type==='listening'?4:3;
 if (record.mode==='drill'||!passages.length || passages.length>=partCount ||
     record.pending || (record.scoredTotal??record.total)!==record.total ||
     new Set(passages.map(p=>p.part)).size!==passages.length) return null;
 const sections=passages.map(p=>{
   const scored=grade([p],record.answers||{});
   if(!bankSection(p,type)&&!isCompleteCastlePassage({type,unitId:p.id,total:scored.scoredTotal,practiceSkill:p.drillSkill,verifiedPracticeOnly:record.verifiedPracticeOnly,
     items:scored.details.filter(d=>!d.pending).map(d=>({questionId:d.question.id}))}))return null;
   const catalog=type==='listening'?listeningBank:bank;
   const verifiedSection=!p.drillSkill&&catalog.some(meta=>meta.id===p.id && meta.part===p.part && meta.questionCount===scored.total);
   return {part:p.part,correct:scored.correct,total:scored.scoredTotal,pending:scored.pending,verifiedSection};
 });
 if (sections.some(s=>!s||s.pending) || sections.reduce((n,s)=>n+s.total,0)!==record.total ||
     sections.reduce((n,s)=>n+s.correct,0)!==record.correct) return null;
 return sections;
}
function partProjection(record, sections=scoredSections(record)) {
 return sections?projectSections(record.subject||record.passages[0].subject||'reading',sections):null;
}
function scoreDescription(record,estimate=partProjection(record)) {
 const full=fullPaperResult(record);
 if (full) return (record.subject==='listening' || record.passages?.[0]?.subject==='listening'?'雅思听力':'雅思阅读')+'参考分 '+full.label;
 if (!estimate) return '';
 const skill=(record.subject || record.passages[0].subject)==='listening'?'听力':'阅读';
 return skill+'单科预估 '+estimate.label+'（参考范围 '+estimate.lowLabel+'–'+estimate.highLabel+'） · 整卷预估约 '+estimate.raw40+'/40';
}
function readingResultSummary(record) {
 const listening=(record.subject || record.passages[0]?.subject)==='listening';
 if (record.passages.some(p=>p.id.startsWith('synonym-'))) return '';
 const sections=scoredSections(record), estimate=partProjection(record,sections);
 const resultText=scoreDescription(record,estimate);
 const part=record.passages.length===1 && record.passages[0].part?'Part '+record.passages[0].part+' ':'';
 const actual=`实做 ${part}答对 <strong>${record.correct} / ${record.scoredTotal??record.total}</strong> 题`;
 const method=estimate?`<p>${esc(estimate.method)} <a href="${esc(estimate.source)}" target="_blank" rel="noopener noreferrer">查看估算依据 ↗</a></p>`:'';
 const target=listening?26:27, remaining=40-record.total, needed=Math.max(0,target-record.correct);
 const targetText=!resultText && sections && remaining>0
   ? `<p>以单科 6.5 为目标，整卷参考门槛为答对 ${target}/40 题。${needed>remaining?'即使其余题目全对，这次也未达到此门槛。':needed?'其余 '+remaining+' 题还需答对至少 '+needed+' 题。':'这次已达到该答对题数。'}</p>` : '';
 const missing=!resultText?'<p>现有记录不足以可靠估计这次练习对应的整卷分数。</p>':'';
 return `<section class="panel reading-band-summary"><h2>${listening?'雅思听力':'学术类雅思阅读'}</h2><p>${actual}${resultText?' · <strong>'+esc(resultText)+'</strong>':''}</p>${method}${missing}${targetText}${listening?'':readingBandTable()}</section>`;
}
function projectionColumns(record) {
 const estimate=partProjection(record);
 return estimate?[estimate.raw40,estimate.label,estimate.lowLabel,estimate.highLabel,estimate.method,estimate.source]:['','','','','',''];
}
function recordRow(r){const description=scoreDescription(r);return`<div class="record-row"><div class="record-score">${r.correct}<small>/ ${r.scoredTotal??r.total}</small></div><div class="record-info"><h3>${esc(r.title)}</h3><p>${date(r.finishedAt,true)} · ${(r.subject||r.passages?.[0]?.subject)==='listening'?'听力':'阅读'}${r.mode==='mock'?'模考':'练习'} · ${Math.ceil(r.elapsed/60)} 分钟${description?' · '+description:''}${r.pending?' · '+r.pending+'题待核对':''}</p></div><button class="btn secondary small" data-action="record" data-id="${r.id}">查看解析</button></div>`;}
function records(){const retained=countedPractice(),s=stats();shell(`${heading('学习记录','查看历次成绩、用时和逐题作答记录。',wrongBookLink+(retained.length?`<button class="btn secondary small" data-action="export-records">${icon('download')} 导出成绩</button>`:''))}<section class="metrics">${metric('完成练习',s.count,'次','check')}${metric('已计分题目',s.total,'题','grid')}${metric('答对题目',s.correct,'题','book')}${metric('待核对题目',retained.reduce((n,r)=>n+(r.pending||0),0),'题','info')}</section><section class="panel">${retained.length?retained.map(recordRow).join(''):`<div class="empty-state">${icon('chart')}<h3>暂无已交卷记录</h3><p>完成并提交一次练习后，来这里查看结果与错题。</p><a href="#library" class="btn primary">开始第一篇练习 ${icon('arrow')}</a></div>`}</section>`);}
function manage(){shell(`${heading('题库管理','管理教学材料，导出个人练习记录。')}<div class="manage-grid"><section class="panel manage-card">${icon('book')}<h2>阅读题库</h2><p>${playable('reading').length} 篇文章<br>${allMeta('reading').reduce((s,p)=>s+(p.questionCount||0),0).toLocaleString()} 个答题位<br>包含文章、题目、参考答案和原文定位。</p><a class="btn primary small" href="./downloads/SLS_Reading_Bank.zip" download>下载阅读与听力题库</a><button class="btn secondary small" data-action="download-manifest">${icon('download')} 下载题库说明</button><p class="panel-note">部分题目暂缺解析或定位句，复查时会标明。待核对题目不计入成绩。</p></section><section class="panel manage-card">${icon('headphones')}<h2>听力题库与音频</h2><p>${allMeta('listening').length} 节听力 · ${playable('listening').length} 节音频可用<br>${allMeta('listening').reduce((sum,p)=>sum+(p.questionCount||0),0).toLocaleString()} 个答题位<br>音频、题目、答案与听力原文按节对应。</p><a class="btn primary small" href="#listening">浏览听力题库</a><a class="btn secondary small" href="https://sls-reading-zac.b-cdn.net/downloads/SLS_Listening_Bank.zip" download>下载听力题库</a><a class="btn secondary small" href="https://sls-reading-zac.b-cdn.net/data/listening/NETLIFY_Audio_Included.csv" download>下载音频清单</a><p class="panel-note">题库包包含题目、听力原文与图示；音频在本平台在线播放或单独下载。听力原文在交卷后显示。</p></section><section class="panel manage-card">${icon('upload')}<h2>导入自有题目</h2><p>使用 JSON 文件添加文章与题目。支持阅读与听力的判断、填空、选择和匹配，导入前会校验格式与答案。</p><button class="btn primary small" data-action="import-bank">${icon('upload')} 选择题库文件</button><button class="btn secondary small" data-action="template">下载格式示例</button><input type="file" id="bank-file" class="file-input" accept=".json,application/json"><div id="import-errors"></div><details class="schema-help"><summary>查看导入格式说明</summary><p>文件以 <code>{"version":1,"passages":[…]}</code> 为根结构。每篇含 <code>id</code>、<code>title</code>、<code>part</code>、<code>paragraphs</code>、<code>groups</code>。<br>题型：<code>tfng</code>、<code>ynng</code>、<code>text</code>、<code>choice</code>、<code>matching</code>。<br>答案放在 <code>answers</code> 数组；填空字数用 <code>maxWords</code>。听力须设 <code>subject:"listening"</code>、<code>part:1–4</code>，并提供 <code>audio.src</code>。详细结构见下载示例。</p></details></section><section class="panel manage-card">${icon('folder')}<h2>学习数据备份</h2><p>收藏、练习记录及导入题库保存在当前浏览器。需要个人存档时，可以导出备份。</p><button class="btn secondary small" data-action="backup">${icon('download')} 导出备份</button><button class="btn secondary small" data-action="restore">${icon('upload')} 恢复备份</button><input type="file" id="restore-file" class="file-input" accept=".json,application/json"><p class="panel-note">备份包含阅读与听力机考数据。</p></section><section class="panel manage-card">${icon('chart')}<h2>练习成绩</h2><p>导出含同卷对照与折线图的 Excel 成绩表，包含姓名、班级、日期、练习名称、正确题数、题量及用时。</p><button class="btn secondary small" data-action="export-records" ${countedPractice().length?'':'disabled'}>${icon('download')} 导出成绩表</button><button class="btn ghost small" data-action="clear-records" ${state.records.length?'':'disabled'}>清空练习记录</button><p class="panel-note">保留最近 30 次完整复查记录。需要长期存档时，请定期导出备份。</p></section>${state.custom.length?`<section class="panel manage-card wide"><h2>已导入的题目 · ${state.custom.length} 篇</h2><div class="manage-table">${state.custom.map(p=>`<div class="record-row"><div class="record-info"><h3>${esc(p.title)}</h3><p>Part ${p.part} · ${metaOf(p).questionCount} 题</p></div><button class="btn secondary small" data-action="start" data-id="${p.id}">练习</button><button class="icon-button" data-action="remove-custom" data-id="${p.id}" aria-label="删除 ${esc(p.title)}">${icon('trash')}</button></div>`).join('')}</div></section>`:''}</div>`);}
function safeHtml(html){const doc=new DOMParser().parseFromString(String(html),'text/html');const allowed=new Set(['P','DIV','SPAN','B','STRONG','I','EM','U','SUB','SUP','BR','HR','H1','H2','H3','H4','UL','OL','LI','TABLE','THEAD','TBODY','TR','TD','TH','IMG','MARK','BLOCKQUOTE']);for(const el of [...doc.body.querySelectorAll('*')]){if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','FORM','INPUT','BUTTON','SVG','MATH'].includes(el.tagName)){el.remove();continue;}if(!allowed.has(el.tagName)){el.replaceWith(...el.childNodes);continue;}for(const attr of [...el.attributes]){if(el.tagName==='IMG'&&attr.name==='src'&&(/^(?:https?:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,|\.?\/?assets\/)/i.test(attr.value)||/^\/api\/guest\/cambridge\/media\/images\/[A-Za-z0-9._-]+$/.test(attr.value)))continue;if(el.tagName==='IMG'&&attr.name==='alt')continue;if(['TD','TH'].includes(el.tagName)&&['colspan','rowspan'].includes(attr.name)&&/^\d{1,2}$/.test(attr.value))continue;el.removeAttribute(attr.name);}if(el.tagName==='IMG'){el.loading='lazy';el.alt=el.alt||'原题配图';}}return doc.body.innerHTML;}
function rich(raw){const inline=s=>esc(s).replace(/!\[([^\]]*)\]\(([^)]+)\)/g,(_,alt,url)=>(/^(?:https?:\/\/|\.?\/?assets\/|data:image\/(?:png|jpeg|webp);base64,)/.test(url)||/^\/api\/guest\/cambridge\/media\/images\/[A-Za-z0-9._-]+$/.test(url))?`<img src="${url}" alt="${alt||'原题配图'}" loading="lazy">`:alt).replace(/\*\*([\s\S]+?)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>');const lines=paperLines(raw).split('\n');let out='',table=[];const flush=()=>{if(!table.length)return;const rows=table.filter(l=>!/^\s*\|?[\s:|\-]+\|?\s*$/.test(l));out+='<div class="question-table-wrap"><table class="question-table">'+rows.map((line,i)=>'<tr>'+line.trim().replace(/^\||\|$/g,'').split('|').map(cell=>`<${i===0?'th':'td'}>${inline(cell.trim()==='无内容'?'':cell.trim())}</${i===0?'th':'td'}>`).join('')+'</tr>').join('')+'</table></div>';table=[];};for(const line of lines){if(/^\s*\|.+\|\s*$/.test(line)){table.push(line);}else{flush();out+=inline(line)+'<br>';}}flush();return out;}
function mappedText(text,p,passages=session.passages){if(p.subject==='listening')return String(text||'');const xs=questionsOf(passages).filter(x=>x.passage.id===p.id),map=new Map();xs.forEach(x=>{const n=x.question.sourceSlot??(/^\d+$/.test(x.question.sourceNumber||'')?Number(x.question.sourceNumber):null);if(n!=null)map.set(n,x.displayNumber??x.number);});return String(text||'').replace(/\*\*([^*]+)\*\*/g,(full,inside)=>{if(/^\s*(?:Questions?\s+)?\d+(?:\s*[-–]\s*\d+)?\s*$/i.test(inside))return '**'+inside.replace(/\d+/g,n=>map.get(Number(n))??n)+'**';return full;});}
function article(p){if(p.subject==='listening'&&p.transcriptHtml)return safeHtml(p.transcriptHtml);if(p.articleHtml)return safeHtml(p.articleHtml);return (p.paragraphs||[]).map(s=>`<p class="reading-paragraph"><span class="paragraph-label">${esc(s.label)}</span>${esc(plainPaperText(s.text))}</p>`).join('');}
async function modal({title,body,yes='确认',no='取消',danger=false,onYes=null}){const d=$('#dialog');d.innerHTML=`<h2>${title}</h2>${body}<div class="dialog-actions"><button class="btn secondary" id="modal-no">${no}</button><button class="btn ${danger?'red':'primary'}" id="modal-yes">${yes}</button></div>`;d.showModal();return new Promise(resolve=>{let finished=false;const finish=value=>{if(finished)return;finished=true;d.close();resolve(value);};$('#modal-no').onclick=()=>finish(false);$('#modal-yes').onclick=()=>{if(onYes&&onYes()===false)return;finish(true);};d.oncancel=e=>{e.preventDefault();finish(false);};d.addEventListener('close',()=>finish(false),{once:true});});}
async function startExam(ids,mode,snapshots=null,skill='',assignmentWeek='',trialDay='',planSlot=''){const entry=location.hash,revision=routeRevision;const stillHere=()=>entry===location.hash&&revision===routeRevision;if(state.session){const ok=await modal({title:'开始新的练习？',body:'<p>当前还有一次未交卷练习。开始新的练习会替换这次未完成的答题记录；已经交卷的成绩会保留。</p>',yes:'开始新练习'});if(!ok||!stillHere())return;}toast('正在准备试卷…');try{const listening=snapshots?.some(p=>p.subject==='listening')||ids.some(id=>listeningBank.some(p=>p.id===id));if(listening)await refreshAudioStatus({force:true});const passages=(snapshots||await Promise.all(ids.map(getPassage))).map(mergeVerifiedAudio),subject=passages[0].subject||'reading';if(account.dailyPractice){
 const catalogue=await loadScopedCatalog(),p=passages[0],meta=catalogue.find(x=>x.id===p.id);
 if(ids.length!==1||assignmentWeek||!meta||(subject==='listening'?mode!=='practice'||Boolean(skill)||!isListeningPartOne(meta):mode!=='drill'||!trialReadingSkills(meta).includes(skill)))throw Error('请从听力 Part 1 或阅读填空专项选题。');
 }await ensureGrowth();if(!stillHere())return;if(mode==='mock'&&passages.some(practiceOnlyPaper))throw Error('请选择模考列表中的篇目。');if(passages.some(p=>(p.subject||'reading')!==subject))throw Error('同一次练习不能混合阅读与听力。');if(subject==='listening'&&passages.some(p=>!audioSource(p)||['missing','pending','failed'].includes(p.audio?.status)))throw Error('所选听力的音频暂不可用。');if(skill){const p=passages[0],groups=account.dailyPractice?trialGapGroups(p,skill):drillGroups(p,skill);if(!groups.length)throw Error('本篇没有这个题型，请重新选题。');passages[0]=drillPaper(p,groups,skill);}const duration=subject==='listening'?Math.max(120,Math.ceil(passages.reduce((sum,p)=>sum+audioDuration(p),0)+120)):(mode==='mock'?3600:(passages[0].id.startsWith('synonym-')?passages[0].duration||900:assignedDuration(ids,assignmentWeek)||readingMinutes()*60));stopAudio();session={id:(crypto.randomUUID?.()||`sls-${Date.now()}-${Math.random().toString(36).slice(2)}`),mode,subject,weeklyAssignmentWeek:assignmentWeek,trialDay,planSlot,passageIds:ids,passages,answers:{},flags:[],notes:{},highlightHtml:{},audioPositions:{},startedAt:Date.now(),remainingMs:duration*1000,duration,activePart:0};session.growthEvidence=Object.fromEntries(ids.map(id=>[id,{stage:'independent',materialFamilyId:id,supported:false,seenBefore:!!snapshots||(growthProfile.ui?.seenOriginals||[]).includes(id)||growthProfile.evidence.some(e=>e.materialId===id||e.materialFamilyId===id)}]));growthProfile.ui={...growthProfile.ui,seenOriginals:[...new Set([...(growthProfile.ui?.seenOriginals||[]),...ids])]};state.session=session;awaitingResume=false;persist();if(assignmentWeek)clearWeekParam();examMobile=subject==='listening'?'questions':'reading';location.hash='exam';if(current==='exam')renderExam();}catch(e){if(e.loadFailure)showLoadFailure(e.message);else toast(e.message);}}
function resume(){awaitingResume=false;session=state.session;if(!session)return;examMobile=(session.subject||session.passages?.[0]?.subject)==='listening'?'questions':'reading';location.hash='exam';if(current==='exam')renderExam();}
function exitButton(){
 return assignedExam(session)?'':'<button class="btn secondary small" data-action="save-exit">保存退出</button>';
}
function examHeader(p,listening){
 const mode=listening?'Listening':'Reading';
 return `<header class="exam-header"><div class="exam-brand">${brand().replace('sls-mark.svg','sls-mark-light.svg')}<span class="exam-mode-label" lang="en">${mode} · ${session.mode==='mock'?'Mock test':'Practice'}</span><small lang="en" class="exam-creator-credit" data-creator-credit>Created By Zac</small></div>
 <div class="exam-clock" id="exam-clock" aria-label="剩余时间">${icon('clock')}<strong id="time-left">${timeFormat(examTimer.remaining(session)/1000)}</strong></div>
 <div class="exam-header-actions"><span class="save-label" id="save-label">${teacherPreview?'教师预览':'自动保存'}</span>${printPaperLink(session.passageIds,session.passageIds.length>1?'整套打印':'整篇打印')}${exitButton()}<button class="btn primary small" data-action="submit">交卷 ${icon('arrow')}</button></div></header>`;
}
function examFooter(p,all){
 const tabs=session.passages.map((part,i)=>`<button class="part-tab ${i===session.activePart?'active':''}" data-action="exam-part" data-part="${i}">Part ${part.part}<small></small></button>`).join('');
 const nav=markGroups(all,rowMarkKey).map(parts=>{
   const first=parts[0],number=parts.length>1?first.question.sourceSlot:questionNumber(first);
   return `<button id="nav-${first.number}" data-action="jump" data-key="${esc(first.key)}" title="第 ${esc(number)} 题" class="${first.passage.id===p.id?'current':''}">${esc(number)}</button>`;
 }).join('');
 return `<footer class="exam-bottom"><div class="exam-bottom-top"><div class="part-tabs">${tabs}</div><div class="exam-progress" id="exam-progress"></div></div><nav class="question-nav" aria-label="题号导航">${nav}<div class="nav-legend"><span>已作答</span><span>待复查</span></div></nav></footer>`;
}
function examTools(p,subject){
 return `<details class="paper-tools"><summary>答题工具</summary><div class="paper-tool-menu">${session.passageIds.length>1?printPaperLink([p.id]):''}<div class="reading-tools">${highlightTools()}<button class="btn secondary" data-action="font-minus" aria-label="缩小文字">A−</button><button class="btn secondary" data-action="font-plus" aria-label="放大文字">A＋</button></div><p>长按或右键可标出单词，也可以先选中一段文字。再次长按或右键可取消高亮。</p><sls-encouragement subject="${subject}" passage="${esc(p.id)}"></sls-encouragement></div></details>`;
}
function examNote(p,subject){
 return `<details class="paper-notes"><summary>${subject}笔记</summary><div class="reading-note"><label for="reading-note">我的笔记</label><textarea id="reading-note" placeholder="记下要回看的题号或关键词">${esc(session.notes[p.id]||'')}</textarea></div></details>`;
}
function renderExam(){
 stopAudio();clearInterval(clockInterval);
 if(!session)session=state.session;
 if(session?.passages?.length&&!session.marksRestored){for(const p of session.passages)restoreDraftMarks(p);session.marksRestored=true;}
 if(!session?.passages?.length){location.hash='overview';return;}
 current='exam';
 if(session.submissionPending||session.readingSetPending||session.listeningSetPending){renderSetSync();return;}
 if(examBackgrounded()||awaitingResume){renderPausedExam();return;}
 examTimer.begin(session);assignedClock.begin(session);
 const p=session.passages[session.activePart];
 if((session.subject||p.subject)==='listening'){renderListeningExam();return;}
 document.documentElement.style.setProperty('--reader-size',state.size+'px');
 const all=questionsOf(session.passages),own=all.filter(x=>x.passage.id===p.id);
 const blocks=paperGroups(p,own,diagramSlots);
 $('#app').innerHTML=`<div class="exam-shell paper-exam reading-exam">${examHeader(p,false)}
 <div class="exam-context"><div class="paper-intro"><h1 lang="en">Reading Passage ${p.part}</h1><p lang="en">Read the text and answer questions ${questionNumber(own[0])}–${questionNumber(own.at(-1))}.</p></div>${examTools(p,'reading')}</div>
 <div class="exam-mobile-tabs"><button data-action="mobile-reading" class="${examMobile==='reading'?'active':''}">阅读文章</button><button data-action="mobile-questions" class="${examMobile==='questions'?'active':''}">作答题目</button></div>
 <div class="exam-columns" data-mobile="${examMobile}"><section class="reading-pane" aria-label="阅读文章"><h2 lang="en">${esc(p.title)}</h2><div class="article-body" id="article-body" title="长按或右键高亮">${safeHtml(session.highlightHtml?.[p.id]||article(p))}</div>${examNote(p,'阅读')}</section>
 <section class="question-pane" aria-label="答题区">${renderPaperGroups(p,blocks)}</section></div>${examFooter(p,all)}</div>`;
 const sourceTitle=document.querySelector('#article-body')?.firstElementChild;
 if(sourceTitle&&sourceTitle.textContent.trim().toLowerCase()===p.title.trim().toLowerCase())sourceTitle.hidden=true;
 bindHighlights(p,blocks);updateProgress();
 if(assignedExam(session)&&session.readingReceipts[p.id]){
   const pane=$('.question-pane');
   for(const control of pane.querySelectorAll('input,button,select,textarea'))control.disabled=true;
   for(const chip of pane.querySelectorAll('[draggable]'))chip.draggable=false;
   for(const control of $('.reading-pane').querySelectorAll('[data-match-slot]'))control.disabled=true;
   pane.inert=true;
   const notice=document.createElement('p');notice.className='panel-note';notice.textContent='这篇阅读已交卷。请切换到另一篇继续作答。';
   $('.paper-intro').append(notice);
 }
 tick();if(session)clockInterval=setInterval(tick,500);
}
function inlineSlot(x,g,overlay=false,bankId=null){
  const q=x.question,key=esc(x.key),num=esc(questionNumber(x)),value=session.answers[x.key]||'';
  const hint=q.maxWords?'最多 '+q.maxWords+' 词'+(q.allowNumber?'及 1 个数字':''):'按题目要求填写';
  const input=bankId!==null?`<button type="button" class="match-slot" data-match-slot="${key}" data-match-group="${esc(bankId)}" data-blank="${num}" aria-label="第 ${num} 题，选择答案"></button>`:g.type==='matching'?renderAnswer(x,g,q.options||g.options||[]):`<input type="text" class="${exceedsWordLimit(value,q)?'exceeds':''}" data-answer="${key}" placeholder="${num}" value="${esc(value)}" autocomplete="off" spellcheck="false" maxlength="180" aria-label="第 ${num} 题答案，${esc(hint)}" title="${esc(hint)}">`;
  const active=session.flags.includes(x.key);
  return `<span class="gap-slot${overlay?' diagram-gap':''}${bankId!==null?' inline-match-slot':''}" id="question-${key}" data-block-keys="${key}"><span class="gap-number">${num}</span>${input}<button type="button" class="flag-button gap-flag${active?' active':''}" data-action="flag" data-keys="${key}" aria-label="标记第 ${num} 题待复查" aria-pressed="${active}">${icon('flag')}</button></span>`;
}
function paperInstruction(text){
 return instructionLines(text).map(line=>'<p>'+rich(emphasiseInstruction(line)).replace(/<br>$/,'')+'</p>').join('');
}
function renderPaperGroups(p,blocks){
 return blocks.map(block=>{
   const first=block.pieces[0].group;
   const directions=displayedDirections(first.instruction,block.pieces.flatMap(piece=>piece.rows));
   const tip=session.mode==='mock'||session.readingAssignment?'':'<details class="skill-tip"><summary>做题提示 · '+esc(groupProfile(first,p).label)+'</summary><p>'+esc(groupTip(first,p))+'</p></details>';
   return '<div class="question-group"><h2 class="group-heading">'+esc(groupRange(block.numbers))+'</h2>'+
     block.pieces.map(({group,rows},index)=>renderGroup(group,p,rows,index===0?directions:null)).join('')+tip+'</div>';
 }).join('');
}
function renderGroup(g,p,xs,directions){
 if(!xs.length)return '';
 if(g.paperMap){
   const labelLines=new Set(g.options.map(o=>(o.value+' '+o.text).toLowerCase()));
   const clean=(directions||'').replace(/!\[[^\]]*\]\([^)]+\)/g,'').split('\n').filter(line=>
     !labelLines.has(line.replace(/\*\*/g,'').trim().replace(/^([A-Z])[.)]\s*/,'$1 ').toLowerCase())
   ).join('\n');
   const heading=g.heading?'<h3 class="group-title">'+esc(g.heading)+'</h3>':'';
   const notes=xs.filter(x=>x.question.integrityInfo||x.question.unscorable).map(x=>'第 '+questionNumber(x)+' 题：'+(x.question.integrityInfo||'此题暂不计分。'));
   return (clean.trim()?'<div class="group-instruction">'+paperInstruction(clean)+'</div>':'')+heading+
     renderMap(g,p,xs,session.flags,safeHtml,x=>inlineSlot(x,g))+
     (notes.length?'<p class="panel-note">'+esc(notes.join(' '))+'</p>':'');
 }
 const lookup=new Map(xs.map(x=>[sourceNumber(x.question),x]));
 const layout=diagramSlots[p.id+'/'+g.id];
 const onFigure=layout?xs.filter(x=>Array.isArray(layout.slots[sourceNumber(x.question)])):[];
 const diagram=onFigure.length?layout:null;
 const allOther=xs.filter(x=>!onFigure.includes(x));
 const unansweredSource=allOther.filter(x=>x.question.unscorable&&x.question.blockId&&/^\*\*\d+[-–]\d+\*\*\s*_+\s*$/.test(x.question.prompt));
 const remaining=allOther.filter(x=>!unansweredSource.includes(x));
 let context=g.contextHtml||'',instruction=g.instruction,figure='';
 if(diagram){
   const covered=n=>onFigure.some(x=>sourceNumber(x.question)===n);
   context=context.replace(/<img\b[^>]*>/gi,'').replace(/\[(\d+)\](?:\s|&nbsp;)*(?:_{2,}|[.．]{3,})?/g,(match,n)=>covered(n)?'':match);
   instruction=instruction.replace(/!\[[^\]]*\]\([^)]+\)/g,'');
   const slots=onFigure.map(x=>{
     const [left,top,width=14]=diagram.slots[sourceNumber(x.question)];
     return `<span class="diagram-position" style="left:${Number(left)}%;top:${Number(top)}%;width:${Number(width)}%">${inlineSlot(x,g,true)}</span>`;
   }).join('');
   figure=`<div class="diagram-scroll"><div class="gap-diagram" style="width:${Number(diagram.width)}px"><img src="${esc(diagram.src)}" width="${Number(diagram.width)}" height="${Number(diagram.height)}" alt="${esc(p.title)} 题图">${slots}</div></div>`;
 }
 const match=matchKind(g,p);
 const plan=!match&&remaining.length?gapPlan({...g,contextHtml:context,questions:remaining.map(x=>x.question)}):null;
 const bank=plan&&commonGapBank(g);
 let content='';
 if(match){content=renderMatch(match,g,p,xs,session.flags,safeHtml);}
 else if(plan){
   const kind=gapDocumentKind(g,plan);
   const continuous=kind==='summary'&&plan.every(part=>!part.html);
   const bankId=bank?p.id+'/'+g.id:null;
   const renderToken=n=>inlineSlot(lookup.get(n),g,false,bankId);
   const pieces=plan.map((part,index)=>{
     let markup=part.html?safeHtml(part.template):rich(mappedText(part.template,p)).replace(/(<br>)([↓⬇])(?=<br>)/g,'$1<span class="flow-direction" aria-hidden="true">$2</span>');
     markup=gapMarkup(markup,kind,part.html||index>0,part.context?instruction:'');
     return continuous?markup:'<div class="gap-source">'+fillGapTokens(markup,renderToken)+'</div>';
   });
   content='<div class="gap-document group-context gap-'+kind+(bank?' gap-with-bank':'')+'">'+
     (continuous?'<div class="gap-source">'+fillGapTokens(pieces.join(' '),renderToken)+'</div>':pieces.join(''))+'</div>';
   if(bank)content+=matchBank(g,p);
   const notes=xs.filter(x=>x.question.unscorable||x.question.integrityInfo).map(x=>'第 '+questionNumber(x)+' 题：'+(x.question.integrityInfo||'此题暂不计分。'));
   if(notes.length)content+='<p class="panel-note">'+esc(notes.join(' '))+'</p>';
 }else{
   const seen=new Set();
   for(const x of remaining){
     const q=x.question;
     if(q.blockId&&seen.has(q.blockId))continue;
     if(q.blockId)seen.add(q.blockId);
     const block=q.blockId?xs.filter(y=>y.question.blockId===q.blockId):[x];
     content+=renderQuestion(block,g,p);
   }
 }
 content+=figure;
 if(unansweredSource.length){
   const keys=unansweredSource.map(x=>x.key).join(','),ns=unansweredSource.map(questionNumber).join('、');
   content+=`<p class="notice" data-block-keys="${esc(keys)}">第 ${esc(ns)} 题缺少完整题干，暂不作答、不计分。</p>`;
 }
 const options=!match&&!bank&&g.options&&g.type!=='choice'&&g.type!=='multi'&&g.type!=='tfng'&&g.type!=='ynng'?`<div class="options-bank">${g.options.map(o=>`<div><strong>${esc(o.value)}</strong><span>${o.contentHtml?safeHtml(o.contentHtml):esc(o.text)}</span></div>`).join('')}</div>`:'';return`${directions!==null&&!plan?.[0]?.instruction?'<div class="group-instruction">'+paperInstruction(diagram?directions.replace(/!\[[^\]]*\]\([^)]+\)/g,''):directions)+'</div>':''}${g.questions.some(q=>q.missingImages?.length)?`<div class="notice" style="margin-bottom:16px">${g.questions.filter(q=>q.missingImages?.length).every(q=>q.diagramTextComplete)?'图示暂缺，可按题目中的完整文字步骤作答。':'图示暂缺。依赖图示的题目暂不计分。'}</div>`:''}${!diagram&&g.image?`<img class="question-image" src="${esc(g.image)}" alt="题组原图">`:''}${g.heading?`<h3 class="group-title">${esc(g.heading)}</h3>`:''}${options}${!match&&!plan?.[0]?.context&&context?`<div class="group-context">${gapMarkup(safeHtml(context),'',true,instruction)}</div>`:''}${content}`;}
// Each numbered answer keeps its existing submission key. A multi-select block shares one prompt.
function optionLabel(o,letter=true){
 const content=o.contentHtml?safeHtml(o.contentHtml):esc(o.text);
 const letterHtml=letter?'<strong class="choice-letter">'+esc(o.value)+'</strong> ':'';
 return '<span class="choice-label">'+letterHtml+content+'</span>';
}
function renderQuestion(block,g,p){
 const x=block[0],q=x.question,opts=q.options||g.options||[];
 const num=block.length>1?questionNumber(x)+'–'+questionNumber(block.at(-1)):questionNumber(x);
 const keys=esc(block.map(row=>row.key).join(','));
 const flagged=block.some(row=>session.flags.includes(row.key));
 const flag='<button type="button" class="icon-button flag-button '+(flagged?'active':'')+'" data-action="flag" data-keys="'+keys+'" aria-label="标记第 '+num+' 题待复查" aria-pressed="'+flagged+'">'+icon('flag')+'</button>';
 const prompt=q.promptHtml?safeHtml(q.promptHtml):rich(mappedText(withoutRepeatedQuestionPrefix(q.prompt,q,p),p)).replace(/<br>$/,'');
 const info=q.integrityInfo?'<p class="panel-note">'+esc(q.integrityInfo)+'</p>':'';
 const image=q.image?'<img class="question-image" src="'+esc(q.image)+'" alt="第 '+num+' 题原图">':'';
 const title='<span class="question-number">'+num+'</span><span class="question-prompt">'+prompt+'</span>';
 const choice=['choice','multi','ynng','tfng'].includes(g.type);
 const open='<div class="question-card'+(choice?' exam-choice':'')+'" id="question-'+esc(x.key)+'" data-block-keys="'+keys+'">';
 if(g.type==='multi'){
   const selected=new Set(block.map(row=>session.answers[row.key]));
   const id='options-'+esc(x.key);
   const checkboxes=opts.map(o=>'<label class="answer-option"><input type="checkbox" data-multi="'+esc(q.setId||x.key)+'" data-block="'+keys+'" value="'+esc(o.value)+'" '+(selected.has(o.value)?'checked':'')+'>'+optionLabel(o)+'</label>').join('');
   return open+'<div class="multi-heading"><button type="button" class="multi-toggle" data-action="toggle-options" aria-expanded="true" aria-controls="'+id+'">'+title+'</button>'+flag+'</div>'+info+
     '<div class="multi-answers" id="'+id+'">'+image+'<div class="answer-options long" role="group" aria-label="第 '+num+' 题，选择 '+block.length+' 项">'+checkboxes+'</div></div></div>';
 }
 const answer=block.map(z=>renderAnswer(z,g,z.question.options||g.options||[])).join('');
 return open+'<div class="question-top">'+title+flag+'</div>'+info+image+answer+'</div>';
}
function renderAnswer(x,g,opts){
 const q=x.question,key=esc(x.key),value=session.answers[x.key]||'',num=questionNumber(x);
 if(g.type==='text')return '<label class="text-answer"><span class="slot-label">'+num+'</span><input data-answer="'+key+'" value="'+esc(value)+'" autocomplete="off" spellcheck="false" aria-label="第 '+num+' 题答案" maxlength="180" class="'+(exceedsWordLimit(value,q)?'exceeds':'')+'"><small>'+(q.maxWords?'最多 '+esc(q.maxWords)+' 词'+(q.allowNumber?'及1个数字':''):'按题目要求填写')+'</small></label>';
 if(g.type==='matching')return '<select class="matching-select" data-answer="'+key+'" aria-label="第 '+num+' 题答案"><option value="">选择答案…</option>'+opts.map(o=>'<option value="'+esc(o.value)+'" '+(value===o.value?'selected':'')+'>'+esc(o.value)+(o.text!==o.value?' — '+esc(o.text):'')+'</option>').join('')+'</select>';
 const choices=g.type==='tfng'?['TRUE','FALSE','NOT GIVEN'].map(v=>({value:v,text:v})):g.type==='ynng'?['YES','NO','NOT GIVEN'].map(v=>({value:v,text:v})):opts;
 return '<div class="answer-options '+(g.type==='choice'?'long':'')+'" role="radiogroup" aria-label="第 '+num+' 题">'+choices.map(o=>'<label class="answer-option"><input type="radio" name="answer-'+key+'" data-answer="'+key+'" value="'+esc(o.value)+'" '+(value===o.value?'checked':'')+'>'+optionLabel(o,g.type==='choice')+'</label>').join('')+'</div>';
}
function toggleOptions(button,expanded){
 button.setAttribute('aria-expanded',String(expanded));
 document.getElementById(button.getAttribute('aria-controls')).hidden=!expanded;
}
function updateProgress(){
 if(!session)return;
 const rows=questionsOf(session.passages),marks=markGroups(rows,rowMarkKey),flags=new Set(session.flags);
 let done=0,flagged=0;
 for(const parts of marks){
   const first=parts[0],missing=parts.find(row=>!String(session.answers[row.key]??'').trim()),marked=parts.some(row=>flags.has(row.key));
   if(!missing)done++;
   if(marked)flagged++;
   const button=$(`#nav-${first.number}`);
   if(button){
     button.classList.toggle('answered',!missing);
     button.classList.toggle('flagged',marked);
     button.dataset.key=(missing||first).key;
   }
 }
 if($('#exam-progress'))$('#exam-progress').textContent=`已答 ${done} / ${marks.length} · 标记 ${flagged}`;
 $$('.part-tab').forEach((tab,index)=>{
   const part=rows.filter(row=>row.passage===session.passages[index]);
   const {answered,total}=answerProgress(part,session.answers);
   tab.querySelector('small').textContent=`${answered}/${total}`;
 });
}
function saveSession(){if(!session)return false;assignedClock.checkpoint(session);examTimer.checkpoint(session);state.session=session;const saved=persist();if($('#save-label'))$('#save-label').textContent=saved?'已保存在本机':'本机保存失败';return saved;}
function tick(){if(!session||session.submissionPending||examBackgrounded()||awaitingResume)return;examTimer.checkpoint(session);const left=examTimer.remaining(session)/1000;if($('#time-left'))$('#time-left').textContent=timeFormat(left);$('#exam-clock')?.classList.toggle('warning',left<300);if(assignedExam(session)){
 if(performance.now()-lastAssignedCheckpoint>=5000){lastAssignedCheckpoint=performance.now();saveSession();}
 if(left<=0&&$('#time-left'))$('#time-left').textContent='时间到 · 请答完交卷';
 }else if(left<=0&&session.trialDay){if($('#time-left'))$('#time-left').textContent='时间到 · 请答完交卷';}
 else if(left<=0){clearInterval(clockInterval);submitExam(true);}}
function renderSetSync(message='') {
 const active=session.submitting,subject=(session.subject==='listening'||session.listeningSetPending)?'听力':'阅读';
 $('#app').innerHTML=`<main class="boot"><h1>${active?'正在同步'+subject+'成绩':subject+'成绩尚未同步'}</h1>
 <p>${esc(message || '答案已保存在本机。同步成功后会显示交卷结果。')}</p>
 <button class="btn primary" data-action="submit" ${active?'disabled':''}>${active?'同步中…':'继续同步成绩'}</button></main>`;
}
async function submitExam(auto=false){if(assignedExam(session))return submitAssignedReading();if(!session||session.submitting)return;
 if(session.trialDay){
   const missing=questionsOf(session.passages).filter(q=>!String(session.answers[q.key]??'').trim());
   if(missing.length){jump(missing[0].key);toast('还有 '+missing.length+' 题没答，请答完后交卷。');return;}
   if(session.planSlot && session.duration-examTimer.remaining(session)/1000<30){toast('在线作答满 30 秒才计入进度，请核对答案后交卷。');return;}
 }
 const xs=questionsOf(session.passages),{answered,total}=answerProgress(xs,session.answers);
 if(paperDraftKey&&answered<total){
   if(!answered&&auto){
     clearInterval(clockInterval);stopAudio();session=null;state.session=null;persist();
     if($('#dialog')?.open)$('#dialog').close();
     $('#app').innerHTML='<main class="boot"><h1>答题时间已到</h1><p>本次没有作答，未交卷。请从原作业重新进入。</p><a href="'+esc(returnToClass(account)||'/portal/#homework')+'">返回班级作业</a></main>';
     return;
   }
   if(auto)session.incompleteHomework=true;
   else if(!session.incompleteHomework){toast('还有 '+(total-answered)+' 题未答，完成后再交班级作业。');return;}
 }
 const attemptId=session.id;session.submitting=true;if(auto&&$('#dialog').open)$('#dialog').close();if(!auto&&!session.submissionPending&&!session.readingSetPending&&!session.listeningSetPending){const ok=await modal({title:'确认交卷？',body:`<p>${session.passages.some(p=>p.subject==='listening'&&p.transcriptAvailable===false)?'交卷后可核对参考答案，并重听原音。':'交卷后可查看答案和原文定位。'}</p><div class="dialog-stat"><span>已答 <strong>${answered} / ${total}</strong></span><span>未答 <strong>${total-answered}</strong></span><span>待复查 <strong>${session.flags.length}</strong></span></div>`,yes:'确认交卷',no:'继续答题'});if(!session||session.id!==attemptId)return;if(!ok){session.submitting=false;if(awaitingResume){renderPausedExam();return;}if(!session.trialDay&&!examBackgrounded()&&!awaitingResume&&examTimer.remaining(session)<=0)submitExam(true);return;}}clearInterval(clockInterval);stopAudio();examTimer.pause(session);session.submissionPending=true;const draft=session;const g=grade(session.passages,session.answers);const r={id:session.id,verifiedPracticeOnly:session.passages.some(practiceOnlyPaper),weeklyAssignmentWeek:session.weeklyAssignmentWeek,trialDay:session.trialDay,title:session.passages.length===1?session.passages[0].title+(session.passages[0].drillSkill?' · '+session.passages[0].drillSkill+'专项':''):((session.subject||session.passages[0].subject)==='listening'?'Listening Mock · ':'Reading Mock · ')+session.passages.map(p=>p.title).join(' / '),mode:session.mode,subject:session.subject||session.passages[0].subject||'reading',profile:{...state.profile},finishedAt:Date.now(),elapsed:Math.max(0,session.duration-examTimer.remaining(session)/1000),correct:g.correct,total:g.total,scoredTotal:g.scoredTotal,pending:g.pending,answers:{...session.answers},hintUsage:{...session.hintUsage},growthEvidence:session.growthEvidence,passageIds:session.passageIds,passages:session.passages,details:g.details.map(d=>({key:d.key,number:d.number,type:d.group.type,dimension:TYPE_NAMES[d.group.type]||d.group.type,correct:d.correct,pending:d.pending,actual:d.actual,hintLevel:Math.max(...(d.parts||[d]).map(row=>hintLevel(session.hintUsage?.[row.key])))}))};// A mock produces one durable record per passage. Retries reuse the same ids.
draft.cloudIds ||= {};
for (const p of r.passages) draft.cloudIds[p.id] ||= draft.trialDay?trialReceiptId(draft.subject,draft.trialDay,p.id,draft.planSlot):crypto.randomUUID();
r.cloudIds={...draft.cloudIds};
const fullReading=standardReadingSet(r),fullListening=standardListeningSet(r);
if(fullReading||fullListening) {
 if(fullReading)draft.readingSetPending=true;
 else draft.listeningSetPending=true;
}
draft.submissionElapsed??=r.elapsed;
r.elapsed=draft.submissionElapsed;
renderSetSync();
saveSession();
 async function submitPassage(body){
   try{return await recordActivity(draft.incompleteHomework&&classHomework?{...body,partialHomework:true}:body);}
   catch(error){
     // An excluded section still has an audit receipt. The full 40-question
     // result is graded separately after all sections have reached the server.
     if((fullReading||fullListening)&&error.excludedReason)return;
     throw error;
   }
 }
try {
 for (const passage of r.passages) {
   if(state.custom.some(p=>p.id===passage.id)) {
     await submitPassage({id:draft.cloudIds[passage.id],unitId:passage.id,title:passage.title,type:'material',status:'submitted',items:[],durationSec:Math.floor(r.elapsed),durationMeasured:true,
       submissionText:'完成本机导入的自有试卷。标准答案由导入者提供，逐题复盘保存在练习设备。'});
     continue;
   }
   const items=g.slots.filter(d=>d.passage.id===passage.id&&!d.pending).map(d=>({
     questionId:String(d.question.id),prompt:d.question.prompt||d.question.promptHtml||'第 '+d.number+' 题',
     answer:d.actual,expected:d.question.answers.join(' / '),correct:d.correct,skill:groupProfile(d.group,passage).label,
     ...(hintsEnabled(draft.mode,r.subject,draft.readingAssignment)?{hintLevel:hintLevel(draft.hintUsage?.[d.key])}:{})
   }));
   const type=passage.id.startsWith('synonym-')?'synonym':(passage.subject||'reading');
   await submitPassage({id:draft.cloudIds[passage.id],unitId:passage.drillSkill?drillUnit(passage.id,passage.drillSkill):passage.id,title:passage.title,type,mode:r.mode,...(draft.trialDay?{trialDay:draft.trialDay}:{}),...(draft.planSlot?{planSlot:draft.planSlot}:{}),...(draft.weeklyAssignmentWeek?{weeklyAssignmentWeek:draft.weeklyAssignmentWeek}:{practiceContext:'independent'}),...(fullReading?{readingMockId:r.id}:fullListening?{listeningMockId:r.id}:{}),annotations:submissionAnnotations(draft,passage.id),
     durationSec:r.passages.length===1?Math.floor(r.elapsed):Math.round(r.elapsed*(passage.questionCount||items.length)/Math.max(1,g.total)),
     ...(fullReading||fullListening?{sessionDurationSec:Math.floor(r.elapsed)}:{durationMeasured:r.passages.length===1}),items});
 }
 if(fullReading) {
   const receipt=await recordActivity({type:'readingset',id:r.id,unitId:'reading-mock',title:r.title,items:[],
     durationSec:Math.floor(r.elapsed),sessionDurationSec:Math.floor(r.elapsed),partAttemptIds:r.passages.map(p=>draft.cloudIds[p.id])});
   if(receipt) r.correct=receipt.correct;
   r.readingBand=readingBand(r.correct,r.total);
 }
} catch(error) {
 if(error.code==='weekly_limit'&&error.quota?.lastAttemptId&&draft.weeklyAssignmentWeek){
   if(state.session?.id===draft.id)state.session=null;persist();
   if(session?.id!==draft.id)return;
   clearInterval(clockInterval);stopAudio();session=null;
   location.hash='weekly-receipt/'+encodeURIComponent(error.quota.lastAttemptId);return;
 }
 if(error.excludedReason){
   r.excludedReason=error.excludedReason;
 }else{
   draft.submitting=false;
   if(state.session?.id===draft.id)persist();
   if(session?.id===draft.id)renderSetSync(error.message);
   return;
 }
}
if(draft.trialDay){
   if(state.session?.id===draft.id){state.session=null;persist();}
   if(session?.id===draft.id){
     session=null;awaitingResume=false;
     location.hash='weekly-receipt/'+encodeURIComponent(draft.cloudIds[draft.passageIds[0]]);
   }
   return;
}
state.records=[r,...state.records.filter(x=>x.id!==r.id)].slice(0,30);if(state.session?.id===draft.id)state.session=null;persist();const show=session?.id===draft.id;if(show)session=null;try{if(!excludedPractice(r))await storeLegacyGrowth(r);}catch{}if(!show||location.hash!=='#exam')return;result=r;onlyWrong=false;current='result';location.hash='result/'+r.id;renderResult();if(draft.incompleteHomework)toast('时间已到，已收到答卷。请从原作业重新进入，补齐漏答。');else if(auto&&!excludedPractice(r))toast('时间已到，试卷已自动提交。');}
function savedGrade(record) {
 const scored=grade(record.passages,record.answers);
 const saved=new Map((record.details||[]).map(detail=>[detail.key,detail]));
 const details=scored.details.map(detail=>{
   const prior=saved.get(detail.key);
   return prior?{...detail,correct:prior.correct,pending:prior.pending??detail.pending,hintLevel:hintLevel(prior.hintLevel)}:detail;
 });
 return {...scored,details,correct:record.correct??scored.correct,total:record.total??scored.total,
   scoredTotal:record.scoredTotal??record.total??scored.scoredTotal,pending:record.pending??scored.pending};
}
function renderResult(){if(!result){location.hash='records';return;}if(excludedPractice(result)){
 current='result';shell(heading('交卷已保存','本次未计入成绩',wrongBookLink)+'<section class="panel"><p>'+esc(resultPolicyText)+'</p>'+(result.weeklyAssignmentWeek?'<a class="btn secondary small" href="/portal/#assign">返回每周作业</a>':'<button class="btn primary small" data-action="retry">重新练习</button>')+' <a class="btn secondary small" href="#records">返回学习记录</a></section>');return;
}const g=savedGrade(result),correct=g.correct,details=onlyWrong?g.details.filter(localWrong):g.details;current='result';shell(`${heading('答题结果',result.passages.some(p=>p.subject==='listening'&&p.transcriptAvailable===false)?'核对参考答案，重听原音并复查错题':'答案与原文定位',localReviewLinks(result,g.details)+`<a class="btn secondary small" href="#records">返回记录</a><button class="btn secondary small" data-action="export-result">${icon('download')} 导出逐题结果</button>`)}<section class="panel result-hero"><div class="score-ring" style="--score:${g.scoredTotal?100*correct/g.scoredTotal:0}%"><div class="score-ring-inner"><strong>${correct}<small> / ${g.scoredTotal}</small></strong><span>正确题数</span></div></div><div><div class="eyebrow muted">PRACTICE COMPLETE</div><h2 style="margin-top:10px">${result.mode==='mock'?'本次模拟考试已完成':(result.subject||result.passages[0].subject)==='listening'?'本次听力练习已完成':'本次阅读练习已完成'}</h2><p>${esc(result.passages.map(p=>p.title).join(' · '))}</p><div class="result-statline"><span>用时 <b>${timeFormat(result.elapsed)}</b></span><span>已答 <b>${g.answered} / ${g.total}</b></span></div> ${result.weeklyAssignmentWeek?'<a class="btn secondary small" href="/portal/#assign">返回每周作业</a>':`<button class="btn primary small" data-action="retry">再练一次 ${icon('arrow')}</button>`}</div></section>${readingResultSummary(result)}${g.pending?`<div class="notice" style="margin-top:17px">${icon('info')}<span>${g.pending} 题待核对，暂不计入成绩。</span></div>`:''}${result.passages.filter(p=>p.subject==='listening').map(listeningReview).join('')}<div class="result-tools"><h2>逐题复查 <span class="muted" style="font-size:12px;font-weight:400">${details.length} 题</span></h2><label class="toggle"><input type="checkbox" id="only-wrong" ${onlyWrong?'checked':''}>只看已作答的错题</label></div>${details.length?details.map(renderReview).join(''):`<section class="panel empty-state">${icon('check')}<h3>没有已作答的错题</h3><p>关闭筛选可查看全部题目。</p></section>`}`);}
function optionText(d,value){const opts=d.question.options||d.group.options||[];const o=opts.find(o=>normalizeAnswer(o.value)===normalizeAnswer(value));return o&&o.text!==o.value?`${value} · ${o.text}`:value;}
function renderReview(d){const q=d.question,g=d.group;const explain=q.explanation||'',noTranscript=d.passage.subject==='listening'&&d.passage.transcriptAvailable===false;let feedback=examFeedback(d);if(noTranscript&&!d.pending&&!d.tooLong&&!d.duplicate)feedback={...feedback,nextStep:d.correct?'核对参考答案，并重听相关录音，确认答案对应的信息。':!d.actual?'先圈出题目要找的人物、时间或信息，再重听录音寻找依据并作答。':g.type==='text'?'重听答案附近的录音，对照参考答案检查关键词、拼写和词尾，再听写一次。':'分别核对你的选项和参考选项，重听录音，找出对象、范围、原因或时间上的差别。'};return `<article class="review-card ${d.correct?'':'wrong'}"><div class="review-title"><span class="question-number">${questionNumber(d)}</span><span class="muted" style="font-size:11px">${esc(d.passage.title)}</span><span class="tag ${d.correct?'green':'red'}">${d.pending?'待核对':d.correct?'正确':d.actual?'答错':'未作答'}</span>${d.hintLevel?'<span class="tag">已用第 '+d.hintLevel+' 层提示</span>':''}</div><div class="question-prompt">${rich(mappedText(withoutRepeatedQuestionPrefix(q.prompt,q,d.passage),d.passage,result.passages))}</div><div class="review-answers"><span>你的答案<strong class="your-answer">${esc(d.actual?optionText(d,d.actual):'未作答')}</strong></span><span>参考答案<strong>${d.pending?'待核对':q.answers.map(a=>esc(optionText(d,a))).join(q.setId?' / ':' 或 ')}</strong></span></div><div class="review-explanation"><strong>本题情况</strong><p>${esc(feedback.observation)}</p><strong>接着这样练</strong><p>${esc(feedback.nextStep)}</p></div>${d.tooLong?'<p class="review-explanation" style="color:var(--red)">答案超过题目规定的字数限制。</p>':''}${d.duplicate?'<p class="review-explanation" style="color:var(--red)">多选题重复填写同一选项，本答题位不重复计分。</p>':''}${explain?`<div class="review-explanation">${rich(explain)}</div>`:''}${q.integrityWarning?`<div class="notice" style="margin-top:14px">${icon('info')}<span>${esc(q.integrityWarning)}</span></div>`:''}${q.evidence?.quote?`<blockquote class="evidence"><small>${noTranscript?'录音依据':'原文定位'} · ${esc(q.evidence.paragraph||(noTranscript?'录音':'原文'))}</small>${esc(plainPaperText(q.evidence.quote))}</blockquote>`:''}${q.keywordPairs?.length?`<div class="synonym-table"><div class="synonym-head"><span>题目表达</span><span>${noTranscript?'录音对应':'原文对应'}</span></div>${q.keywordPairs.map(k=>`<div><span>${esc(plainPaperText(k.question))}</span><span>${esc(plainPaperText(k.article))}</span></div>`).join('')}</div>`:''}${!explain&&!q.evidence?.quote?noTranscript?'<p class="panel-note">本题已列出你的作答与参考答案。可重听上方原音，复查相关信息。</p>':'<p class="panel-note">本题已列出答案差异。可展开原文或听力原文，按上面的方法核对依据。</p>':''}${d.passage.subject==='listening'?'':`<details class="review-source"><summary>展开阅读原文</summary><div class="review-article article-body">${article(d.passage)}</div></details>`}</article>`;}
function jump(key){rememberAudio();const x=questionsOf(session.passages).find(x=>x.key===key);if(!x)return;const i=session.passages.findIndex(p=>p.id===x.passage.id);if(i!==session.activePart){session.activePart=i;renderExam();}const card=$$('[data-block-keys]').find(el=>!el.hidden&&el.dataset.blockKeys.split(',').includes(key));if(innerWidth<=700&&session.subject!=='listening'){examMobile=card?.closest('.reading-pane')?'reading':'questions';$('.exam-columns').dataset.mobile=examMobile;$$('.exam-mobile-tabs button').forEach(el=>el.classList.toggle('active',el.dataset.action==='mobile-'+examMobile));}const toggle=card?.querySelector('.multi-toggle');if(toggle)toggleOptions(toggle,true);card?.scrollIntoView({behavior:'smooth',block:'start'});$$('[data-block-keys].focused').forEach(el=>el.classList.remove('focused'));card?.classList.add('focused');card?.querySelector('[data-answer],[data-multi],.match-slot,.match-cell')?.focus({preventScroll:true});saveSession();}
function download(name,content,type='application/json'){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function exportRecords(){const retained=countedPractice();const rows=[['姓名','班级','完成时间','练习','科目','模式','正确题数','计分题量','待核对','用时秒','雅思单科整卷参考分','分部推估整卷答对数（共40题）','单科预估分','模型范围下界','模型范围上界','估算依据','模型资料链接'],...retained.map(r=>[account.name,r.profile?.class||'',new Date(r.finishedAt).toLocaleString('zh-CN'),r.title,(r.subject||r.passages?.[0]?.subject)==='listening'?'听力':'阅读',r.mode==='mock'?'模考':'单篇/单节',r.correct,r.scoredTotal??r.total,r.pending||0,Math.round(r.elapsed),fullPaperResult(r)?.label??'',...projectionColumns(r)])];
 await downloadPractice(retained,rows,'练习成绩明细');
}
async function exportResult(){if(!result||excludedPractice(result))return;const g=savedGrade(result);const summary=[...(fullPaperResult(result)?[result.correct,40,fullPaperResult(result).label]:['','','']),...projectionColumns(result)];const rows=[['题号','文章','题型','题干','我的答案','参考答案','结果','定位段落','定位句','整卷答对题数','整卷总题数','雅思单科整卷参考分','分部推估整卷答对数（共40题）','单科预估分','模型范围下界','模型范围上界','估算依据','模型资料链接'],...g.details.map(d=>[questionNumber(d),d.passage.title,TYPE_NAMES[d.group.type],d.question.prompt,d.actual,d.question.answers.join(' / '),d.pending?'待核对':d.correct?'正确':'错误',d.question.evidence?.paragraph||'',d.question.evidence?.quote||'',...summary])];
 await downloadPractice([result],rows,'逐题作答与定位');
}
async function downloadPractice(records,rows,title){
 const {practiceWorkbook}=await import('./practice-xlsx.mjs');
 const columns=rows[0].map(label=>({label,width:/题干|定位句|练习|篇目|依据|文章/.test(label)?44:18}));
 const book=await practiceWorkbook({account,records,fullPaperResult,partProjection,bankSection,detailSheet:{name:title,title:account.name+' · '+title,columns,rows:rows.slice(1)}});
 download('SLS_'+account.name+'_'+title+'.xlsx',book,book.type);
}
async function readJsonFile(file){if(!file)return null;if(file.size>12*1024*1024)throw Error('文件超过 12 MB，请分批导入。');try{return JSON.parse(await file.text());}catch{throw Error('无法读取 JSON，请检查文件格式。');}}
async function importBank(file){try{const data=await readJsonFile(file);if(!data)return;const errors=validateBank(data);const existing=new Set(allMeta().map(p=>p.id));data.passages?.forEach(p=>{if(existing.has(p.id))errors.push(`ID 重复：${p.id}。请使用新的 id，避免覆盖现有题目。`);});if(errors.length){$('#import-errors').innerHTML=`<div class="import-message">${esc(errors.slice(0,8).join('\n'))}</div>`;return;}state.custom.push(...data.passages.map(p=>({...p,articleHtml:undefined,source:'自有导入题库'})));if(persist()){toast(`已导入 ${data.passages.length} 篇文章。`);manage();}}catch(e){toast(e.message);}finally{if($('#bank-file'))$('#bank-file').value='';}}
async function restore(file){try{const data=await readJsonFile(file);if(!data)return;const issues=validateBackup(data);if(issues.length)throw Error(issues[0]);const ok=await modal({title:'恢复这份备份？',body:`<p>将恢复 ${data.state.records.length} 次练习记录、${data.state.custom.length} 篇导入文章及收藏。当前浏览器的同类练习数据会被替换。</p>`,yes:'恢复备份'});if(!ok)return;state={profile:state.profile,records:data.state.records.slice(0,30),custom:data.state.custom,favorites:data.state.favorites,session:null,size:18};persist();toast('备份已恢复。');manage();}catch(e){toast(e.message);}finally{if($('#restore-file'))$('#restore-file').value='';}}
async function act(action,el){
 switch(action){
 case 'reload-app':location.reload();break;
 case 'favorite':{const id=el.dataset.id;state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];persist();if(['library','listening'].includes(current))library();else overview();break;}
 case 'reload-page':location.reload();break;
 case 'retry-catalog':void refreshCatalogHistory(true);break;
 case 'tab-all':filter.saved=false;filter.sprint=false;filter.page=1;library();break;
 case 'tab-saved':filter.saved=!filter.saved;filter.page=1;library();break;
 case 'tab-sprint':filter.sprint=!filter.sprint;filter.page=1;library();break;
 case 'filter-level':filter.level=LEVELS.some(l=>l.value===el.dataset.level)?el.dataset.level:'';filter.page=1;library();break;
 case 'filter-part':filter.part=Number(el.dataset.part);filter.page=1;library();break;
 case 'filter-audio':filter.audio=['all','ready','missing','pending'].includes(el.dataset.audio)?el.dataset.audio:'all';filter.page=1;library();break;
 case 'clear-filter':filter={q:'',part:0,type:'',level:'',sprint:false,saved:false,audio:'all',page:1};library();break;
 case 'page':filter.page=Number(el.dataset.page);renderCatalog();$('#catalog-results').scrollIntoView({behavior:'smooth',block:'start'});break;
 case 'drill':await startExam([el.dataset.id],'drill',null,el.dataset.skill);break;
 case 'start':await startExam([el.dataset.id],'practice');break;
 case 'mock-subject':mockSubject=el.dataset.subject==='listening'?'listening':'reading';mock();break;
 case 'start-mock':await startExam((mockSubject==='listening'?[1,2,3,4]:[1,2,3]).map(n=>$(`#mock-${n}`).value),'mock');break;
 case 'reload-records':route();break;
 case 'resume':resume();break;
 case 'start-assigned-reading':startAssignedReading();break;
 case 'save-exit':{if(assignedExam(session))break;const trialDay=session?.trialDay,weekly=session?.weeklyAssignmentWeek,returnRoute=cambridgeReturnRoute(session?.passages);stopAudio();examTimer.pause(session);if(!saveSession()){toast('保存失败，请留在当前页面完成并导出结果。');break;}clearInterval(clockInterval);session=null;awaitingResume=false;if(trialDay){location.assign('/trial/index.html?day='+trialDay);break;}if(weekly){location.assign('/portal/#assign');break;}if(hasBankHome(account)){location.assign(bankHome);break;}location.hash=returnRoute;toast('答案已保存，计时已暂停。');break;}
 case 'submit':await submitExam(false);break;
 case 'audio-next':if(session&&session.activePart<session.passages.length-1){rememberAudio();session.activePart++;saveSession();renderExam();}break;
 case 'audio-retry':$('#listening-audio')?.dispatchEvent(new Event('retry-listening-load'));break;
 case 'exam-part':if(Number(el.dataset.part)===session.activePart)break;rememberAudio();session.activePart=Number(el.dataset.part);saveSession();renderExam();break;
 case 'flag':{const keys=el.dataset.keys.split(','),remove=keys.some(k=>session.flags.includes(k));session.flags=remove?session.flags.filter(k=>!keys.includes(k)):[...new Set([...session.flags,...keys])];el.classList.toggle('active',!remove);el.setAttribute('aria-pressed',String(!remove));saveSession();updateProgress();break;}
 case 'toggle-options':toggleOptions(el,el.getAttribute('aria-expanded')!=='true');break;
 case 'jump':jump(el.dataset.key);break;
 case 'font-minus':case 'font-plus':state.size=Math.max(14,Math.min(23,state.size+(action==='font-plus'?1:-1)));document.documentElement.style.setProperty('--reader-size',state.size+'px');persist();break;
 case 'highlight':examHighlights?.highlight();break;
 case 'clear-highlight':examHighlights?.clear();break;
 case 'mobile-reading':case 'mobile-questions':examMobile=action==='mobile-reading'?'reading':'questions';$('.exam-columns').dataset.mobile=examMobile;$$('.exam-mobile-tabs button').forEach(b=>b.classList.toggle('active',b===el));break;
 case 'record':result=state.records.find(r=>r.id===el.dataset.id);onlyWrong=false;location.hash='result/'+el.dataset.id;break;
 case 'retry':if(account.dailyPractice){const p=result.passages?.[0];location.hash=p?.subject==='listening'&&isListeningPartOne(p)?'unit/'+p.id:p&&isReadingGapSkill(p.drillSkill)?'drill/'+p.id+'/'+encodeURIComponent(p.drillSkill):'library';break;}await startExam(result.passageIds,result.mode,result.passages);break;
 case 'export-result':await exportResult();break;
 case 'export-records':await exportRecords();break;
 case 'import-bank':$('#bank-file').click();break;
 case 'template':{const r=await fetch('./data/import-example.json');if(!r.ok)throw Error('示例下载失败。');download('SLS_Import_Example.json',JSON.stringify(await r.json(),null,2));toast('格式示例已下载。');break;}
 case 'download-listening-manifest':{const r=await fetch('./data/listening/migration-report.json');if(!r.ok)throw Error('听力清单暂时无法下载。');download('SLS_Listening_Report.json',JSON.stringify(await r.json(),null,2));break;}
 case 'download-manifest':{const r=await fetch('./data/migration-report.json');download('SLS_Migration_Report.json',JSON.stringify(await r.json(),null,2));break;}
 case 'backup':download('SLS_IELTS_Backup_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({format:'sls-reading-backup-v1',exportedAt:new Date().toISOString(),state:{...state,session:null}},null,2));toast('备份已导出。');break;
 case 'restore':$('#restore-file').click();break;
 case 'clear-records':if(await modal({title:'清空练习记录？',body:'<p>只清理本机的复盘副本。教师后台继续保留已同步成绩。建议先导出备份。</p>',yes:'确认清空',danger:true})){state.records=[];persist();manage();toast('练习记录已清空。');}break;
 case 'remove-custom':if(state.session?.passageIds.includes(el.dataset.id)){toast('这篇文章正用于未交卷的练习，请先完成练习。');break;}if(await modal({title:'移除这篇导入文章？',body:'<p>会移除当前浏览器中的这篇文章。已经交卷的记录仍可查看。</p>',yes:'确认移除',danger:true})){state.custom=state.custom.filter(p=>p.id!==el.dataset.id);state.favorites=state.favorites.filter(id=>id!==el.dataset.id);persist();manage();}break;
 }
}

function questionNumber(x){return x?.displayNumber??x?.number??'';}
function audioSource(p){return resolveAudioSource(originalMedia(p?.audio?.src),location.href);}
function isPlayable(p){if(p.status==='unavailable')return false;if((p.subject||'reading')!=='listening')return true;if(['missing','pending','failed'].includes(p.audioStatus||p.audio?.status))return false;return p.audioAvailable===true||p.audioStatus==='ready'||p.audio?.status==='ready'||(p.custom&&!!audioSource(p));}
function validatedAudioEntries(payload){
 if(!payload||payload.version!==1||!payload.entries||typeof payload.entries!=='object'||Array.isArray(payload.entries))return null;
 const knownIds=new Set(staticListeningBank.map(p=>p.id)),entries=Object.create(null);
 for(const [id,record] of Object.entries(payload.entries)){
  if(!knownIds.has(id)||!record||typeof record!=='object'||Array.isArray(record))continue;
  if(record.status!=='ready'||record.storage!=='r2'||record.src!==`/media/listening/${id}.mp3`)continue;
  if(!Number.isSafeInteger(record.sizeBytes)||record.sizeBytes<=0||!Number.isFinite(record.durationSeconds)||record.durationSeconds<=0)continue;
  if(typeof record.sha256!=='string'||!/^[a-f0-9]{64}$/i.test(record.sha256)||typeof record.verifiedAt!=='string'||!Number.isFinite(Date.parse(record.verifiedAt)))continue;
  entries[id]={status:'ready',storage:'r2',src:record.src,sizeBytes:record.sizeBytes,durationSeconds:record.durationSeconds,sha256:record.sha256.toLowerCase(),verifiedAt:record.verifiedAt};
 }
 return entries;
}
function mergeVerifiedAudio(p){
 const audio=(p.subject||'reading')==='listening'&&verifiedAudioEntries[p.audioFileId||p.id];
 if(!audio||p.audioEdition==='narration'||/^\/(?:reading\/assets|api\/media\/listening)\/(?:restored|balanced)-listening\//.test(p.audio?.src||''))return p;
 return {...p,audio:{...p.audio,...audio,mimeType:p.audio?.mimeType||'audio/mpeg'},audioMissing:false,audioStatus:'ready',audioAvailable:true,audioDurationSeconds:audio.durationSeconds};
}
function applyAudioStatus(payload){
 const entries=validatedAudioEntries(payload);if(!entries)return false;
 const fingerprint=JSON.stringify(entries);if(fingerprint===audioStatusFingerprint)return false;
 verifiedAudioEntries=entries;audioStatusFingerprint=fingerprint;
 listeningBank=staticListeningBank.map(mergeVerifiedAudio);
 // Replace cached objects, never mutate an active or saved exam's passage snapshots.
 for(const [id,paper] of cache)if(paper.subject==='listening')cache.set(id,mergeVerifiedAudio(paper));
 audioStatusUiPending=true;return true;
}
function refreshAudioStatusUi(){
 if(!audioStatusUiPending||session||!['overview','listening'].includes(current)||$('#dialog')?.open)return;
 const focused=document.activeElement,focusId=focused?.id,selectionStart=focused?.selectionStart,selectionEnd=focused?.selectionEnd;
 if(current==='overview')overview();else library();
 audioStatusUiPending=false;
 if(focusId){const target=document.getElementById(focusId);if(target){target.focus({preventScroll:true});if(Number.isInteger(selectionStart)&&typeof target.setSelectionRange==='function')try{target.setSelectionRange(selectionStart,selectionEnd);}catch{}}}
}
async function refreshAudioStatus(){return false;}

function audioAvailability(p){return isPlayable(p)?'ready':(p.audioStatus||p.audio?.status)==='missing'?'missing':'pending';}
function hasUnavailableSourceAudio(p){
 if(audioAvailability(p)!=='pending')return false;
 const unavailable=p.audioSourceUnavailable??p.audio?.sourceUnavailable,code=p.audioErrorCode??p.audio?.errorCode,verifiedAt=p.audioSourceVerifiedAt??p.audio?.sourceVerifiedAt;
 return unavailable===true&&code==='source_http_404'&&typeof verifiedAt==='string'&&Number.isFinite(Date.parse(verifiedAt));
}
function audioUnavailableText(p){return audioAvailability(p)==='missing'?'源音频缺失':hasUnavailableSourceAudio(p)?'源音频链接暂时失效':'音频暂不可用';}
function listeningCounts(entries=allMeta('listening')){const counts={total:entries.length,ready:0,missing:0,pending:0};entries.forEach(p=>counts[audioAvailability(p)]++);return counts;}
function audioFilters(entries){
 const counts=listeningCounts(entries),options=[['all','全部',counts.total],['ready','可练习',counts.ready],['missing','源音频缺失',counts.missing],...(counts.pending?[['pending','暂不可用',counts.pending]]:[])];
 return `<div class="filter-bottom audio-filters"><span class="filter-label">音频状态</span>${options.map(([value,label,count])=>`<button data-action="filter-audio" data-audio="${value}" class="filter-chip ${(filter.audio||'all')===value?'active':''}" aria-pressed="${(filter.audio||'all')===value}">${label} <small>${count}</small></button>`).join('')}</div>`;
}
function audioDuration(p){const n=Number(p.audio?.durationSeconds||p.audioDurationSeconds||p.audioDuration);return Number.isFinite(n)&&n>0?n:Math.max(60,Number(p.duration||600)-120);}
function audioLengthText(p){const n=Number(p.audio?.durationSeconds||p.audioDurationSeconds||p.audioDuration);return Number.isFinite(n)&&n>0?((p.audioEdition==='narration'?'原文朗读 ':p.audioEdition==='recall-dictation'?'机经听写 ':'音频 ')+timeFormat(Math.floor(n))):'配套音频';}
function rememberAudio(){
 const a=$('#listening-audio');
 if(!a||!session||a.dataset.session!==session.id||a.readyState===0||a.dataset.restoring==='true')return;
 if(!session.audioPositions)session.audioPositions={};
 if(Number.isFinite(a.currentTime)&&a.currentTime>=0&&session.audioPositions[a.dataset.passage]!==a.currentTime){session.audioPositions[a.dataset.passage]=a.currentTime;session.audioUpdatedAt=Date.now();}
}
function saveAudioProgress(){
 if(!session?.audioPositions||!session.audioUpdatedAt)return true;
 try{localStorage.setItem(AUDIO_PROGRESS_KEY,JSON.stringify({sessionId:session.id,updatedAt:session.audioUpdatedAt,positions:session.audioPositions}));return true;}
 catch{return false;}
}
function stopAudio(){rememberAudio();saveAudioProgress();$$('audio').forEach(a=>a.pause());}
window.addEventListener('online',()=>$('#listening-audio')?.dispatchEvent(new Event('listening-reconnected')));
function bindListeningAudio(){
 const a=$('#listening-audio'),owner=session,status=$('#audio-status'),retry=$('#audio-retry');
 if(!a||!owner)return;
 const id=a.dataset.passage,position=Number(owner.audioPositions?.[id]||0);
 if(position>0)a.dataset.restoring='true';
 let lastSaved=Date.now(),loadTimer,wantsPlay=false;
 const active=()=>session?.id===owner.id&&a.isConnected;
 const show=(text,kind='ready',canRetry=false)=>{if(!active())return;status.textContent=text;status.dataset.state=kind;retry.hidden=!canRetry;};
 const clearLoadTimer=()=>clearTimeout(loadTimer);
 const loading=(text)=>{clearLoadTimer();show(text,'loading');loadTimer=setTimeout(()=>{if(active())show('音频加载时间较长，可重新加载。答案与播放位置已保留。','error',true);},15000);};
 const save=()=>{if(!active()||a.dataset.restoring==='true')return;rememberAudio();saveAudioProgress();lastSaved=Date.now();};
 function reload(){
  if(!active())return;
  if(a.currentTime>0)rememberAudio();
  saveAudioProgress();
  a.dataset.resumePosition=String(owner.audioPositions?.[id]||position||0);a.dataset.restoring='true';
  const resume=wantsPlay&&!examBackgrounded()&&!awaitingResume;
  loading('正在重新加载音频，答案与播放位置已保留。');a.load();
  if(resume)a.play().catch(()=>{if(active()&&!a.error&&a.paused)show('已恢复连接，点击播放继续。');});
 }
 a.addEventListener('retry-listening-load',reload);
 a.addEventListener('listening-reconnected',()=>{if(active()&&a.error&&!examBackgrounded())reload();});
 const readyMessage=()=>a.currentTime>0?`已停在 ${timeFormat(Math.floor(a.currentTime))}，点击播放继续。`:'音频已就绪，点击播放开始收听。';
 a.addEventListener('loadstart',()=>{if(active())loading('正在加载音频…');});
 a.addEventListener('loadedmetadata',()=>{
  if(!active())return;clearLoadTimer();
  const restored=Number(a.dataset.resumePosition??position);
  if(restored>0&&Number.isFinite(a.duration)){
   try{a.currentTime=Math.min(restored,Math.max(0,a.duration-.05));}catch{}
  }
  delete a.dataset.restoring;delete a.dataset.resumePosition;
  const length=$('#audio-length');if(length&&Number.isFinite(a.duration))length.textContent='音频 '+timeFormat(Math.floor(a.duration));
  show(readyMessage());
 });
 a.addEventListener('canplay',()=>{if(!active())return;clearLoadTimer();show(a.paused?readyMessage():'正在播放。暂停音频不会暂停考试计时。',a.paused?'ready':'playing');});
 a.addEventListener('timeupdate',()=>{if(active()&&a.dataset.restoring!=='true'){rememberAudio();if(Date.now()-lastSaved>=10000)save();}});
 a.addEventListener('seeked',()=>{save();if(active()&&a.paused&&!a.ended)show(readyMessage());});
 a.addEventListener('pause',()=>{if(!a.error&&a.dataset.restoring!=='true')wantsPlay=false;clearLoadTimer();save();if(active()&&!a.ended&&!a.error&&a.readyState>0)show('已暂停。考试计时仍在继续。','paused');});
 a.addEventListener('play',()=>{wantsPlay=true;if(active())show('正在准备播放…','loading');});
 a.addEventListener('playing',()=>{if(!active())return;clearLoadTimer();show('正在播放。暂停音频不会暂停考试计时。','playing');});
 a.addEventListener('waiting',()=>{if(active())loading('正在缓冲音频，请稍候。考试计时仍在继续。');});
 a.addEventListener('stalled',()=>{if(active()&&!a.paused)loading('音频传输暂时中断，正在等待连接。');});
 a.addEventListener('ended',()=>{if(!active())return;wantsPlay=false;clearLoadTimer();save();show(owner.activePart<owner.passages.length-1?'本部分音频已结束，点击“下一部分”继续。':'音频已结束，请检查答案并交卷。','ended');});
 a.addEventListener('error',()=>{if(!active())return;clearLoadTimer();show(a.error?.code===3?'音频无法解码，请重新加载；仍失败时可下载音频检查。':'音频加载失败，请检查网络后重新加载。答案与播放位置已保留。','error',true);});
 setSpeechListener(account.name);
 bindSpeechControl(a,a.parentElement);
 if(a.readyState===0)loading('正在加载音频…');
}
function renderListeningExam(){
 const p=session.passages[session.activePart],all=questionsOf(session.passages),own=all.filter(x=>x.passage.id===p.id),src=audioSource(p);
 const blocks=paperGroups(p,own,diagramSlots);
 document.documentElement.style.setProperty('--reader-size',state.size+'px');
 const title=p.cambridge?`Cambridge IELTS ${p.cambridge.volume} · Test ${p.cambridge.test} · Part ${p.part}`:p.title;
 $('#app').innerHTML=`<div class="exam-shell paper-exam listening-exam">${examHeader(p,true)}
 <div class="exam-context"><div class="paper-intro"><h1 lang="en">${esc(title)}</h1><p lang="en">Listen and answer questions ${questionNumber(own[0])}–${questionNumber(own.at(-1))}.</p>${p.audioEditionNote||p.audioEdition==='narration'?'<p>'+esc(p.audioEditionNote||'本练习采用逐字稿配音。')+'</p>':''}</div>
 <div class="paper-player"><audio id="listening-audio" data-passage="${esc(p.id)}" data-session="${esc(session.id)}" controls preload="${navigator.connection?.saveData?'metadata':'auto'}" ${speechSourceAttribute(src)}="${esc(src)}" aria-label="Part ${p.part} 听力音频"></audio>
 <div class="player-feedback"><span id="audio-status" role="status" aria-live="polite" data-state="loading">正在加载音频…</span><button id="audio-retry" data-action="audio-retry" hidden>重新加载音频</button></div></div>${examTools(p,'listening')}</div>
 <div class="exam-columns listening-columns"><section class="question-pane" aria-label="答题区">${renderPaperGroups(p,blocks)}
 ${examNote(p,'听力')}<div class="paper-audio-links"><a href="${esc(src)}" download>下载本节音频</a>${session.activePart<session.passages.length-1?'<button class="btn secondary small" data-action="audio-next">下一部分 '+icon('arrow')+'</button>':''}</div></section></div>${examFooter(p,all)}</div>`;
 bindHighlights(p,blocks);bindListeningAudio();updateProgress();tick();if(session)clockInterval=setInterval(tick,500);
}

function listeningReview(p){const src=audioSource(p),noTranscript=p.transcriptAvailable===false,transcript=noTranscript?'':article(p);return `<section class="panel listening-review"><div class="section-heading"><div><span class="eyebrow muted">LISTENING PART ${p.part}</span><h3>${esc(p.title)}</h3></div>${src?`<a href="${esc(src)}" download class="text-button">下载音频 ${icon('download')}</a>`:''}</div>${src?`<audio controls preload="none" src="${esc(src)}" aria-label="重听 ${esc(p.title)}"></audio>`:'<p class="panel-note">此题音频暂不可用。</p>'}${p.audioEditionNote||p.audioEdition==='narration'?'<p class="panel-note">'+esc(p.audioEditionNote||'本练习采用逐字稿配音。')+'</p>':''}${noTranscript?`<p class="panel-note">${src?'重听原音后，可在下方逐题核对作答与参考答案。':'可在下方逐题核对作答与参考答案。'}</p>`:`<details class="review-source"><summary>查看听力原文</summary><div class="review-article article-body">${transcript||'<p>此题暂无听力原文。</p>'}</div></details>`}</section>`;}

document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el||el.disabled)return;try{await act(el.dataset.action,el);}catch(err){console.error(err);toast('操作未完成：'+err.message);}});
document.addEventListener('input',e=>{const el=e.target;if(session&&!assignedExam(session)&&!session.trialDay&&!examBackgrounded()&&!awaitingResume&&examTimer.remaining(session)<=0){submitExam(true);return;}if(el.id==='search'){filter.q=el.value;filter.page=1;renderCatalog();}if(session&&el.dataset.answer&&el.tagName==='INPUT'&&el.type==='text'){session.answers[el.dataset.answer]=el.value;const q=questionsOf(session.passages).find(x=>x.key===el.dataset.answer)?.question;el.classList.toggle('exceeds',!!(q&&exceedsWordLimit(el.value,q)));saveSession();updateProgress();}if(session&&el.id==='reading-note'){session.notes[session.passages[session.activePart].id]=el.value;saveSession();}});
document.addEventListener('change',async e=>{const el=e.target;if(session&&!assignedExam(session)&&!session.trialDay&&!examBackgrounded()&&!awaitingResume&&examTimer.remaining(session)<=0){submitExam(true);return;}if(el.id==='catalog-progress'){filter.progress=el.value;filter.page=1;renderCatalog();}if(el.id==='type-filter'){filter.type=el.value;filter.page=1;renderCatalog();}if(el.classList.contains('mock-select'))updateMockCount();if(el.id==='only-wrong'){onlyWrong=el.checked;renderResult();}if(el.id==='bank-file')await importBank(el.files[0]);if(el.id==='restore-file')await restore(el.files[0]);if(!session)return;if(el.dataset.answer&&(el.type==='radio'||el.tagName==='SELECT')){session.answers[el.dataset.answer]=el.value;saveSession();updateProgress();}if(el.dataset.multi){const keys=el.dataset.block.split(','),boxes=[...el.closest('.question-card').querySelectorAll('input[data-multi]')],checked=boxes.filter(x=>x.checked);if(checked.length>keys.length){el.checked=false;toast(`这组题只能选择 ${keys.length} 项。`);return;}keys.forEach((k,i)=>session.answers[k]=checked[i]?.value||'');saveSession();updateProgress();}});
function renderPausedExam(){
 if(!session)return;
 awaitingResume=true;
 $('#app').innerHTML=`<main class="boot"><h1>作答已暂停</h1><p>${esc(session.passages[session.activePart].title)} · 剩余 ${timeFormat(examTimer.remaining(session)/1000)}</p><div class="dialog-actions">${exitButton()}<button class="btn primary" data-action="resume">继续答题</button></div></main>`;
}
function pauseForExit(){
 if(!session||current!=='exam'||awaitingResume||session.submissionPending)return;
 stopAudio();clearInterval(clockInterval);assignedClock.pause(session);examTimer.pause(session);saveSession();
 if(!session.readingSetPending&&!session.listeningSetPending)awaitingResume=true;
}
window.addEventListener('beforeunload',event=>{
 if(!assignedExam(state.session))return;
 event.preventDefault();event.returnValue='';
});
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[href]');
 if(assignedExam(state.session)&&link){event.preventDefault();event.stopImmediatePropagation();toast('请先完成两篇阅读并交卷。');}
},true);
window.addEventListener('pagehide',pauseForExit);
window.addEventListener('pageshow',event=>{
 if(!event.persisted||location.hash!=='#exam')return;
 // Back can restore a frozen answer sheet even after Save and exit cleared the live session.
 clearInterval(clockInterval);
 const saved=load();
 if(session?.submissionPending&&session.submitting&&session.id===saved.session?.id)saved.session=session;
 state=saved;session=state.session;
 if(!session){awaitingResume=false;location.replace('#records');return;}
 current='exam';awaitingResume=true;
 if(session.submissionPending||session.readingSetPending||session.listeningSetPending)renderSetSync();
 else renderPausedExam();
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){if(!showingTeacherPaper())pauseForExit();}else if(awaitingResume&&session&&!session.submitting){renderPausedExam();}else if(!session&&['overview','listening'].includes(current))void refreshAudioStatus({rerender:true});});
let catalogReady=false,catalogLoad=null,routeRevision=0,activeFeature=null;
function clearWeekParam(){
 const url=new URL(location.href);
 if(url.searchParams.has('assignmentWeek')){url.searchParams.delete('assignmentWeek');history.replaceState(null,'',url);}
}
function assignedReceiptSummary(rows){
 current='records';
 const items=assignment.unitIds.map((id,i)=>{
   const row=rows[id];
   const result=isExcludedResult(row)?'已提交，本次未计入成绩':`答对 ${row.correct} / ${row.total} 题`;
   return `<li><strong>Passage ${i+1} · ${esc(row.title)}</strong><p>${esc(result)}　<a href="#weekly-receipt/${encodeURIComponent(row.id)}">查看作答</a></p></li>`;
 }).join('');
 shell(heading('两篇阅读已交卷','11 月 30 日阅读作业')+`<section class="panel"><ol>${items}</ol><a class="btn primary" href="/portal/#assign">返回每周作业</a></section>`);
}
async function openAssignedReading(revision){
 assignmentReady=null;
 $('#app').innerHTML='<main class="boot" role="status">正在读取阅读作业…</main>';
 try{
   const receipts=teacherPreview?{}:await assignmentReceipts();
   if(revision!==routeRevision)return;
   if(assignment.unitIds.every(id=>receipts[id])){
     localStorage.removeItem(lockKey);assignedReceiptSummary(receipts);return;
   }
   const passages=await Promise.all(assignment.unitIds.map(id=>loadSiteJson('./data/passages/'+id+'.json','阅读题目')));
   if(revision!==routeRevision)return;
   assignmentReady={passages,receipts};
   const count=questionsOf(passages).length;
   const titles=passages.map((p,i)=>`<li>Passage ${i+1} · ${esc(p.title)}${receipts[p.id]?'（已交卷）':''}</li>`).join('');
   current='assignment';
   const teacherNote=teacherPreview?'<p class="panel-note">使用 iPad 监考时，可在“设置 → 辅助功能 → 引导式访问”设好教师密码。打开试卷后，连按三下顶部按钮（有主屏幕按钮的机型按主屏幕按钮），开启引导式访问。它可以限制切换 App。标签页仍由浏览器管理。</p>':'';
   shell(heading('11 月 30 日阅读作业','信息匹配与人名匹配')+`<section class="panel"><h2>Passage 1 和 Passage 2</h2><ol>${titles}</ol><p>共 ${count} 题，建议用时 ${assignedDuration(assignment.unitIds,assignment.week)/60} 分钟。两篇之间可以自由切换。全部答完并交卷后，才能离开作业页。意外关闭后，用同一台设备登录可以接着做。</p>${teacherNote}<button class="btn primary" data-action="start-assigned-reading">${teacherPreview?'预览试卷':Object.keys(receipts).length?'继续作答':'开始作答'}</button></section>`);
 }catch(error){if(revision===routeRevision)showLoadFailure(error.message);}
}
function assignedDuration(ids,week){
 if(week!==assignment.week||ids.length!==assignment.unitIds.length||!ids.every((id,i)=>id===assignment.unitIds[i]))return 0;
 return readingMinutes(Date.parse(week+'T12:00:00+08:00'))*ids.length*60;
}
function startAssignedReading(){
 if(!assignmentReady)return;
 const {passages,receipts}=assignmentReady;
 if(teacherPreview){void startExam(assignment.unitIds,'practice',passages,'',assignment.week);return;}
 const persisted=load();
 if(assignedExam(persisted.session)){
   state=persisted;resume();return;
 }
 const duration=assignedDuration(assignment.unitIds,assignment.week);
 const answers={};
 for(const row of Object.values(receipts))for(const item of row.items||[])answers[row.unitId+':'+item.questionId]=item.answer||'';
 const draft={
   id:crypto.randomUUID(),readingAssignment:assignment.id,weeklyAssignmentWeek:assignment.week,
   passageIds:assignment.unitIds,passages,mode:'practice',subject:'reading',activePart:passages.findIndex(p=>!receipts[p.id]),
   answers,flags:[],notes:{},highlightHtml:{},duration,remainingMs:duration*1000,startedAt:Date.now(),
   readingReceipts:receipts,passageTimeMs:{},cloudIds:Object.fromEntries(passages.map(p=>[p.id,crypto.randomUUID()]))
 };
 state.parkedSession=state.session;state.session=draft;
 if(!persist()){
   state.session=state.parkedSession;state.parkedSession=null;
   toast('当前浏览器无法保存答案，请检查可用空间后开始。');return;
 }
 try{localStorage.setItem(lockKey,assignment.id);}catch{
   state.session=state.parkedSession;state.parkedSession=null;persist();
   toast('当前浏览器无法保存作答进度，请检查可用空间后开始。');return;
 }
 // Fullscreen requires a student gesture. Browsers without this API use the same answer sheet.
 try{document.documentElement.requestFullscreen?.()?.catch(()=>{});}catch{}
 assignmentReady=null;awaitingResume=false;examMobile='reading';session=draft;location.hash='exam';
}

async function submitAssignedReading(){
 const draft=session;
 if(!draft||draft.submitting)return;
 const questions=questionsOf(draft.passages);
 const missing=questions.filter(q=>!draft.readingReceipts[q.passage.id]&&!String(draft.answers[q.key]??'').trim());
 if(missing.length){
   jump(missing[0].key);toast(`还有 ${missing.length} 题没答，请从第 ${questionNumber(missing[0])} 题继续。`);return;
 }
 if(!draft.submissionPending){
   draft.submitting=true;
   const ok=await modal({title:'提交两篇阅读？',body:'<p>两篇的题目都已答完。确认后将提交本次作答。</p>',yes:'确认交卷',no:'继续检查'});
   draft.submitting=false;
   if(!ok||session!==draft){if(session===draft&&awaitingResume)renderPausedExam();return;}
   clearInterval(clockInterval);assignedClock.pause(draft);examTimer.pause(draft);
   draft.submissionPending=true;
   draft.submissionElapsed=Math.floor(Object.values(draft.passageTimeMs).reduce((total,ms)=>total+ms,0)/1000);
 }
 draft.submitting=true;saveSession();renderSetSync();
 try{
   for(const passage of draft.passages){
     if(draft.readingReceipts[passage.id])continue;
     const items=questions.filter(q=>q.passage===passage).map(q=>({questionId:String(q.question.id),answer:String(draft.answers[q.key]).trim()}));
     const receipt=await postAssignedPassage(recordActivity,{
       id:draft.cloudIds[passage.id],unitId:passage.id,title:passage.title,type:'reading',mode:'practice',
       readingAssignment:assignment.id,weeklyAssignmentWeek:assignment.week,annotations:submissionAnnotations(draft,passage.id),
       durationSec:Math.floor((draft.passageTimeMs[passage.id]||0)/1000),sessionDurationSec:draft.submissionElapsed,durationMeasured:true,items
     });
     if(session!==draft)return;
     draft.readingReceipts[passage.id]=receipt;saveSession();
   }
 }catch(error){
   if(session!==draft)return;
   draft.submitting=false;saveSession();renderSetSync(error.message);return;
 }
 const rows=draft.readingReceipts;
 const records=draft.passages.map(p=>{
   const row=rows[p.id],answers=Object.fromEntries(row.items.map(item=>[p.id+':'+item.questionId,item.answer]));
   return {id:row.id,cloudIds:{[p.id]:row.id},weeklyAssignmentWeek:assignment.week,subject:'reading',title:p.title,mode:'practice',passages:[p],passageIds:[p.id],
     correct:row.correct,total:row.total,scoredTotal:row.total,elapsed:row.durationSec,finishedAt:Date.parse(row.createdAt),
     answers,excludedReason:isExcludedResult(row)?'excluded':'',sessionDurationSec:row.sessionDurationSec,readingAssignment:assignment.id};
 });
 state.records=[...records,...state.records.filter(r=>!records.some(rec=>rec.id===r.id))].slice(0,30);
 state.session=state.parkedSession||null;state.parkedSession=null;persist();session=null;awaitingResume=false;
 localStorage.removeItem(lockKey);
 if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
 history.replaceState(null,'','#'+assignmentRoute);
 assignedReceiptSummary(rows);
}

async function weeklyPaper(id,week,revision){
 try{
   const listening=id.includes('-listening-')||listeningBank.some(p=>p.id===id);
   const quota=teacherPreview?null:await weeklyQuota(listening?'listening':'reading',id,week);
   if(revision!==routeRevision)return;
   if(!teacherPreview&&!quota)throw Error('这份题目不在该周作业中，请回到每周作业重新打开。');
   if(quota?.lastAttemptId){
     clearWeekParam();location.replace('#weekly-receipt/'+encodeURIComponent(quota.lastAttemptId));return;
   }
   const prior=state.session;
   if(!prior?.trialDay&&prior?.passages?.length===1&&prior.passages[0].id===id&&!prior.passages[0].drillSkill&&(!prior.weeklyAssignmentWeek||prior.weeklyAssignmentWeek===week)){
     prior.weeklyAssignmentWeek=week;persist();clearWeekParam();resume();return;
   }
   if(id.startsWith('cambridge-')){
     const paper=await loadSiteJson('./data/cambridge/passages/'+id+'.json','剑桥题目');
     if(revision!==routeRevision)return;
     await startExam([id],'practice',[paper],'',week);
   }else await startExam([id],'practice',null,'',week);
 }catch(error){if(revision===routeRevision)showLoadFailure(error.message);}
}
async function showBankHistory(revision){
 current='records';
 const frame=content=>shell(heading('自选练习记录','按提交时间排列。',wrongBookLink+'<a class="btn secondary small" href="'+bankHome+'">返回自选题库</a>')+'<section class="panel">'+content+'</section>');
 frame('<p role="status">正在读取记录…</p>');
 try{
   const {bankHistory}=await import('./bank-history.mjs');
   const content=await bankHistory(account.name,esc,()=>revision===routeRevision);
   if(revision===routeRevision)frame(content);
 }catch(error){
   if(revision!==routeRevision)return;
   if(error.status===401||error.status===403){await requireAccount().catch(()=>{});return;}
   frame('<p>'+esc(error.message)+'</p><button class="btn secondary small" data-action="reload-records">重试</button>');
 }
}
async function showWeeklyReceipt(id,revision,bankReceipt=false){
 if(bankReceipt){current='records';shell(heading('作答记录','')+'<section class="panel" role="status">正在读取作答…</section>');}
 try{
   const row=await savedAttempt(id);if(revision!==routeRevision)return;
   if(bankReceipt){
     const {freeAttempt}=await import('./bank-history.mjs');
     if(revision!==routeRevision)return;
     if(row.name!==account.name||!freeAttempt(row))throw Error('这条记录不属于你的自选练习。');
   }
   const score=Number.isInteger(row.correct)&&Number.isInteger(row.total)?'答对 '+row.correct+' / '+row.total+' 题':'';
   const reviewLink=!isExcludedResult(row)&&['listening','reading'].includes(row.type)&&row.items?.some(isAnsweredWrong)?passageReviewLink(row.id,row.unitId):wrongBookLink;
   const answers=(row.items||[]).map((item,i)=>'<li><b>第 '+esc(item.sourceNumber||item.number||i+1)+' 题</b>　'+esc(item.answer||'未答')+'　·　'+(item.correct?'正确':'参考答案 '+esc(item.expected||''))+'</li>').join('');
   current='records';
   if(bankReceipt){
     const source=(row.items||[]).map((item,i)=>'<li><p><b>第 '+esc(item.sourceNumber||item.number||i+1)+' 题</b>　'+esc(item.prompt||'')+'</p><p>你的答案　'+esc(item.answer||'未答')+(item.expected?'　参考答案　'+esc(item.expected):'')+'</p></li>').join('');
     const parts=(row.parts||[]).map(part=>'<li>'+esc(part.title||'分篇作答')+'　'+esc(part.correct)+' / '+esc(part.total)+' 题</li>').join('');
     const detail=source||parts?'<ol>'+source+parts+'</ol>':'<p>'+esc(row.submissionText||'')+'</p>';
     const planDay=new URLSearchParams(location.search).get('p1day');
     const planBack=account.dailyPractice&&trialDateOK(planDay)?'<a class="btn secondary small" href="/trial/index.html?day='+esc(planDay)+'#daily">返回当天练习</a>':'';
     shell(heading('作答记录',esc(row.title),planBack+reviewLink+'<a class="btn secondary small" href="#records">返回练习记录</a>')+'<section class="panel"><h2>'+esc(score||'已提交')+'</h2>'+(isExcludedResult(row)?'<p>本次作答未计入成绩。</p>':'')+detail+'</section>');return;
   }
   const daily=row.trialDay&&trialDateOK(row.trialDay),backLink=daily?'<a class="btn secondary small" href="/trial/index.html?day='+esc(row.trialDay)+'">返回当天练习</a>':'<a class="btn secondary small" href="/portal/#assign">返回每周作业</a>';
   shell(heading(daily?'每日练习已提交':'每周作业已提交',row.title||'本周作业',reviewLink)+'<section class="panel"><h2>提交记录</h2><p>'+esc(daily?row.trialDay:String(row.createdAt||'').slice(0,10))+'　'+esc(score)+(daily&&isExcludedResult(row)?'（已交，未计入成绩）':'')+'</p>'+(answers?'<details><summary>查看已交答案</summary><ol>'+answers+'</ol></details>':'')+'<p>'+backLink+'</p></section>');
 }catch(error){
   if(revision!==routeRevision)return;
   if(hasBankHome(account)&&(error.status===401||error.status===403)){await requireAccount().catch(()=>{});return;}
   showLoadFailure(error.message);
 }
}
async function openDailyPaper(requested,revision){
 const [,dateKey,type,id,planSlot,extra]=requested.split('/');
 try{
   if(!account.dailyPractice&&!teacherPreview)throw Error('请使用每日练习账号登录。');
   if(!trialDateOK(dateKey)||!['reading','listening'].includes(type))throw Error('每日练习日期或科目无效。');
   const catalog=await loadScopedCatalog();
   if(account.dailyPractice)parkOutOfScopeDrafts();
   const task=planSlot?passage1Task(catalog,dateKey,id,planSlot):trialReceptive(catalog,dateKey)[type];
   if(!task||extra!==undefined||planSlot&&type!=='reading')throw Error('此题不属于所选日期的专项任务。');

   if(revision!==routeRevision)return;
   if(!teacherPreview){
     const receiptId=trialReceiptId(type,dateKey,id,planSlot);
     const res=await fetch('/api/attempts?'+new URLSearchParams({id:receiptId}),{cache:'no-store'});
     if(revision!==routeRevision)return;
     if(res.ok){
       const row=(await res.json()).attempt;
       if(revision!==routeRevision)return;
       if(row?.type!==type||row.trialDay!==dateKey)throw Error('无法确认当天作答，请重新打开。');
       if(state.session?.trialDay===dateKey&&state.session.subject===type){state.session=null;persist();}
       location.replace('#weekly-receipt/'+receiptId);return;
     }
     if(res.status!==404)throw Error('暂时无法读取作答记录，请重试。');
   }
   if(task.url.split('#')[1]!==requested){location.replace(task.url);return;}
   if(state.session?.trialDay===dateKey&&state.session.passageIds?.[0]===id){resume();return;}
   const paper=await loadSiteJson(catalog.find(p=>p.id===id&&p.type===type).file,'每日练习');
   if(revision!==routeRevision)return;
   await startExam([id],task.skill?'drill':'practice',[paper],task.skill||'','',teacherPreview?'':dateKey,teacherPreview?'':planSlot);
 }catch(error){if(revision===routeRevision)showLoadFailure(error.message);}
}
function independentProductiveRoute(requested){
 return /^(?:writing|speaking|textbooks?|weekly|corpus)(?:\/|$)/.test(requested)||requested==='foundation/vocabulary';
}
async function openTrialSelection(requested,revision){
 const [kind,id,encoded,extra]=requested.split('/');
 const meta=scopedCatalog.find(p=>p.id===id);
 let skill='';
 try{skill=encoded?decodeURIComponent(encoded):''}catch{}
 const listening=meta&&isListeningPartOne(meta);
 const permitted=meta?.type==='reading'?trialReadingSkills(meta):[];
 if(!meta||extra!==undefined||(kind==='unit'?!!encoded:(!isReadingGapSkill(skill)||!permitted.includes(skill)))){
  location.replace(meta?.type==='listening'?'#listening':'#library');return;
 }
 if(kind==='unit'&&!listening){
  if(permitted.length===1)location.replace('#drill/'+id+'/'+encodeURIComponent(permitted[0]));
  else if(permitted.length){current='library';renderTrialLibrary([meta],'reading',{shell,icon,esc,resumeBar});}
  else location.replace(meta.type==='listening'?'#listening':'#library');
  return;
 }
 const draft=state.session;
 if(draft&&!draft.trialDay&&draft.passageIds?.[0]===id&&(draft.passages[0].drillSkill||'')===skill){resume();return;}
 try{
  const paper=await loadSiteJson(meta.file,'练习');
  if(revision!==routeRevision)return;
  // Show a usable catalogue if a student cancels replacement of a previous draft.
  current=listening?'listening':'library';
  renderTrialLibrary(scopedCatalog,listening?'listening':'reading',{shell,icon,esc,resumeBar});
  await startExam([id],listening?'practice':'drill',[paper],skill);
  if(revision===routeRevision&&location.hash.slice(1)===requested)location.replace(listening?'#listening':'#library');
 }catch(error){if(revision===routeRevision){showLoadFailure(error.message);}}
}
function independentCatalogRoute(requested){return /^(?:textbooks?|cambridge|writing|speaking)(?:\/|$)/.test(resolvePracticeRoute(requested)) || /^\/?(?:corpus|weekly)(?:\/|$)/.test(requested);}
function route(){
 const revision=++routeRevision,requested=location.hash.slice(1);
 const currentUrl=new URL(location.href);
 if(leftHomework(classHomework,currentUrl)){
   if(session)saveSession();
   location.replace(currentUrl.href);return;
 }
 if(account.dailyPractice){
   const nextScope=dailyDraftScope(location.hash);
   const inExam=requested==='exam'||requested.startsWith('weekly-receipt/');
   if(nextScope?nextScope!==dailyScope:dailyScope&&!inExam&&!requested.startsWith('daily/')){
     if(session){examTimer.pause(session);saveSession();}
     location.reload();return;
   }
 }
 if(account.dailyPractice&&!independentProductiveRoute(requested)&&!requested.startsWith('daily/')){
   if(!scopedCatalog){void loadScopedCatalog().then(()=>{if(revision===routeRevision)route()}).catch(error=>{if(revision===routeRevision)showLoadFailure(error.message)});return;}
   parkOutOfScopeDrafts();
   if(!['records','exam'].includes(requested)&&!['result/','bank-receipt/','weekly-receipt/'].some(prefix=>requested.startsWith(prefix))){
     if(current==='exam'&&session){pauseForExit();session=null;awaitingResume=false;}
     activeFeature?.destroy?.();activeFeature=null;
     if(requested==='library'||requested==='listening'){
       current=requested;catalogSubject=requested==='listening'?'listening':'reading';
       renderTrialLibrary(scopedCatalog,catalogSubject,{shell,icon,esc,resumeBar});return;
     }
     if(/^(?:unit|drill)\//.test(requested)){void openTrialSelection(requested,revision);return;}
     location.replace(bankHome);return;
   }
 }
 if(assignedExam(state.session)&&!account.dailyPractice){
   if(requested!=='exam'){
     history.replaceState(null,'','#exam');
     if(current==='exam'&&session===state.session){toast('请先完成两篇阅读并交卷。');return;}
   }
   session=state.session;renderExam();return;
 }
 if(requested!=='exam'&&session&&current==='exam'){pauseForExit();session=null;awaitingResume=false;}
 if(hasBankHome(account)&&(requested==='records'||requested.startsWith('bank-receipt/'))){activeFeature?.destroy?.();activeFeature=null;}
 if(hasBankHome(account)&&requested==='records'){void showBankHistory(revision);return;}
 if(hasBankHome(account)&&requested.startsWith('bank-receipt/')){
   const id=requested.slice('bank-receipt/'.length);
   if(!/^[a-zA-Z0-9_-]{1,180}$/.test(id)){location.replace('#records');return;}
   void showWeeklyReceipt(id,revision,true);return;
 }
 if(requested.startsWith('daily/')){void openDailyPaper(requested,revision);return;}
 if(requested===assignmentRoute){void openAssignedReading(revision);return;}
 activeFeature?.destroy?.();activeFeature=null;
 // Textbooks, Cambridge and speaking/writing load their own material by ID.
 // Open them independently even if a listening or reading index is unavailable.
 if(!independentCatalogRoute(requested)&&!catalogReady){
   if(!catalogLoad)catalogLoad=initCatalog().finally(()=>{catalogLoad=null;});
   return;
 }
 if (/^\/?(?:corpus|weekly)(?:\/|$)/.test(requested)) {location.replace('/vocab/weekly.html');return;}
 if(requested.startsWith('drill/')){const [,id,encoded]=requested.split('/');if(!/^[a-z0-9-]+$/.test(id)||!encoded){location.replace('#library');return;}let skill;try{skill=decodeURIComponent(encoded)}catch{location.replace('#library');return;}if(state.session?.passages[0]?.id===id&&state.session.passages[0].drillSkill===skill){resume();return;}void startExam([id],'drill',null,skill).finally(()=>{if(location.hash.slice(1)===requested)location.replace('#library')});return;}
 if(requested.startsWith('weekly-receipt/')){
   const id=requested.slice('weekly-receipt/'.length);if(!/^[a-zA-Z0-9_-]{1,180}$/.test(id)){location.replace('#records');return;}
   stopAudio();clearInterval(clockInterval);void showWeeklyReceipt(id,revision);return;
 }
 if(requested.startsWith('unit/')){
   const id=requested.slice(5);
   if (!/^[a-z0-9-]+$/.test(id)) {location.replace('#library');return;}
   const week=new URLSearchParams(location.search).get('assignmentWeek');
   if(week===assignment.week&&assignment.unitIds.includes(id)){location.replace(assignment.url);return;}
   if(week){void weeklyPaper(id,week,revision);return;}
   if (!state.session?.trialDay&&!state.session?.weeklyAssignmentWeek && state.session?.passages?.length===1 && state.session.passages[0].id===id&&!state.session.passages[0].drillSkill){resume();return;}
   if (/^cambridge-/.test(id)) {
     loadSiteJson('./data/cambridge/passages/'+id+'.json','剑桥题目').then(p=>{if(revision===routeRevision&&location.hash.slice(1)===requested)return startExam([id],'practice',[p]);}).catch(error=>{if(revision===routeRevision){location.replace('#cambridge');toast(error.message);}});
   } else {
     library();
     startExam([id],'practice').finally(()=>{if(location.hash.slice(1)===requested)location.replace('#library')});
   }
   return;
 }
 const targetRoute=resolvePracticeRoute(requested);
 if(requested!==targetRoute){location.replace('#'+targetRoute);return;}
 if(targetRoute==='exam'){session=state.session;renderExam();return;}
 rememberAudio();if(session)saveSession();stopAudio();session=null;clearInterval(clockInterval);window.scrollTo(0,0);
 if(targetRoute.startsWith('practice/')){const material=reviewedOriginals.find(item=>item.route===targetRoute);if(material?.originalId){current='overview';void startExam([material.originalId],'practice').finally(()=>{if(location.hash.slice(1)===targetRoute)location.hash='overview';});return;}location.hash='overview';return;}
 const area=targetRoute.split('/')[0];
 if(isTextbookRoute(targetRoute)){current=isWritingTopicRoute(targetRoute)?'writing':'textbooks';void renderFeature('textbook',targetRoute,revision);return;}
 if(area==='cambridge'){current=area;void renderFeature('cambridge',targetRoute,revision);return;}
 if(area==='jfd'){current=area;void renderFeature('jfd',targetRoute,revision);return;}
 if(['report','writing','speaking','foundation'].includes(area)){current=area;void renderFeature('growth',targetRoute,revision);return;}
 if(targetRoute.startsWith('result/')){result=state.records.find(r=>r.id===targetRoute.slice(7));current='result';renderResult();return;}
 current=['overview','library','listening','mock','records','manage'].includes(targetRoute)?targetRoute:'overview';
 if(['library','listening'].includes(current)){const nextSubject=current==='listening'?'listening':'reading';if(nextSubject!==catalogSubject){catalogSubject=nextSubject;filter={q:'',part:0,type:'',level:'',sprint:false,saved:false,audio:'all',page:1};}library();void refreshCatalogHistory();}else({overview,mock,records,manage}[current])();
 audioStatusUiPending=false;if(['overview','listening'].includes(current))void refreshAudioStatus({rerender:true});
}
window.addEventListener('hashchange',route);
window.addEventListener('storage',event=>{
 if(event.key!==lockKey||account.dailyPractice||paperDraftKey)return;
 const saved=load();
 if(event.newValue===assignment.id&&assignedExam(saved.session)){
   if(assignedExam(state.session)&&state.session.id===saved.session.id)return;
   clearInterval(clockInterval);stopAudio();examTimer.pause(session);state=saved;session=state.session;
   awaitingResume=true;
   if(location.hash==='#exam')route();else location.replace('#exam');
 }else if(event.newValue===null&&assignedExam(state.session)&&!assignedExam(saved.session)){
   clearInterval(clockInterval);assignedClock.pause(session);examTimer.pause(session);
   state=saved;session=null;awaitingResume=false;location.replace('#'+assignmentRoute);
 }
});
const guest={id:account.name,name:account.name,dailyPractice:Boolean(account.dailyPractice),bankOnly:Boolean(account.bankOnly)};
const GROWTH_KEY=KEY+':growth';
let growthProfile=null,growthEnginePromise=null;
function ensureGrowth(){
 if(!growthEnginePromise){
   growthEnginePromise=import('./growth-engine.mjs').then(engine=>{
     let saved={};try{saved=JSON.parse(localStorage.getItem(GROWTH_KEY)||'{}')||{};}catch{}
     growthProfile={...engine.createGrowthProfile({...saved,...guest}),ui:saved.ui||{}};
     return engine;
   }).catch(error=>{growthEnginePromise=null;throw error;});
 }
 return growthEnginePromise;
}
async function storeLegacyGrowth(record){
 const engine=await ensureGrowth();
 await setProfile({...engine.recordLegacyEvidence(growthProfile,record),ui:growthProfile.ui});
}
async function setProfile(profile){
 try{localStorage.setItem(GROWTH_KEY,JSON.stringify(profile));}
 catch{throw Error('浏览器存储不可用，请检查可用空间后重试。');}
 growthProfile=profile;
}
const guestHost={guest:true,teacherPreview,remoteClassHome:classHomework?.period?returnToClass(account):'',homeworkId:(type,unitId)=>matchesHomework(classHomework,type,unitId)?classHomework.id:null,canPrint:teacherPreview,dailyPractice:Boolean(account.dailyPractice),bankOnly:Boolean(account.bankOnly),recordActivity,uploadRecording:(id,blob)=>teacherPreview?Promise.resolve():sendRecording(account,id,blob),shell,toast,getAccount:()=>guest,getProfile:()=>growthProfile,setProfile};
const featureLoaders={
 growth:async()=>{const {createGrowthUI}=await import('./growth-ui.mjs?v=20261213-periods');return createGrowthUI({...guestHost,loadTrustedTextbookTask:taskId=>textbookResource('/api/textbooks/tasks/'+encodeURIComponent(taskId),loadSiteJson),getBanks:()=>({reading:bank,listening:listeningBank}),startExam});},
 textbook:async()=>{const {createTextbookUI}=await import('./textbook-ui.mjs');return createTextbookUI({...guestHost,request:path=>textbookResource(path,loadSiteJson)});},
 jfd:async()=>{const {createJfdUI}=await import('./jfd-catalog.mjs?v=20261209-shared');return createJfdUI({shell,toast,icon,startExam,getEntries:()=>listeningBank,printPaperLink,resumeBar});},
 cambridge:async()=>{const {createCambridgeUI}=await import('./cambridge-ui.mjs?v=20261118-cambridge20');return createCambridgeUI({shell,toast,loadSiteJson,startExam,getPassage,printPaperLink,renderHtml:safeHtml,resumeBar});}
};
const features=new Map(),pendingFeatures=new Map();
async function renderFeature(name,path,revision){
 const ownsRoute=()=>revision===routeRevision&&location.hash.slice(1)===path;
 try{
   let feature=features.get(name);
   if(!feature){
     shell('<p class="boot" role="status">正在打开练习…</p>');
     if(!pendingFeatures.has(name)){
       const request=Promise.all([featureLoaders[name](),['cambridge','jfd'].includes(name)?null:ensureGrowth()]).then(([instance])=>{features.set(name,instance);return instance;}).finally(()=>pendingFeatures.delete(name));
       pendingFeatures.set(name,request);
     }
     feature=await pendingFeatures.get(name);
   }
   if(!ownsRoute())return;
   activeFeature=feature;await feature.render(path);
 }catch(error){
   if(!ownsRoute())return;
   shell('<section class="panel"><h1>练习未能载入</h1><p>'+esc(error.message)+'</p><button class="btn primary" data-action="reload-page">重新加载</button></section>');
 }
}
async function initCatalog(){
 try{
  const responses=await Promise.all([loadSiteJson('./data/index.json?v=20261214','阅读题库'),loadSiteJson('./data/listening/index.json?v=20261214','听力题库'),loadSiteJson('./practice-enrichment.json?v=20261118-money','难度与冲刺考情'),loadSiteJson('./data/reading-additions/index.json?v=20261118-money','新增阅读题库')].map(task=>task.then(value=>({status:'fulfilled',value}),reason=>({status:'rejected',reason}))));
  if(responses[0].status!=='fulfilled'&&responses[1].status!=='fulfilled'&&responses[3]?.status!=='fulfilled')throw responses[0].reason;
  const failures=[];
  if(responses[2]?.status==='fulfilled')configurePractice(responses[2].value);else failures.push('难度与冲刺考情加载失败，请重新加载。');
  bank=mergeReadingCatalog(responses[0].status==='fulfilled'?responses[0].value:{},responses[3]?.status==='fulfilled'?responses[3].value:{});
  if(responses[0].status!=='fulfilled')failures.push(responses[0].reason.message);
  if(responses[3]?.status!=='fulfilled')failures.push('新增阅读题库加载失败，请重新加载。');
  if(responses[1].status==='fulfilled'){staticListeningBank=(responses[1].value.passages||[]).map(p=>({...p,subject:'listening'}));listeningBank=staticListeningBank;}else{listeningLoadError=responses[1].reason.message;failures.push(listeningLoadError);}
  catalogReady=true;if(!independentCatalogRoute(location.hash.slice(1))){route();if(failures.length)showLoadFailure(failures.join(' '));}
 }catch(e){if(independentCatalogRoute(location.hash.slice(1)))return;$('#app').innerHTML=`<div class="boot"><img class="boot-school-crest" src="/portal/sls-mark.svg?v=20261125-identity" alt="林国荣校徽与 SLS 字标"><p>${esc(e.message)}</p><button class="btn primary" id="reload">重新加载</button></div>`;$('#reload').onclick=()=>location.reload();}
}
setInterval(()=>{if(document.visibilityState==='visible'&&!session&&['overview','listening'].includes(current))void refreshAudioStatus({rerender:true});},60000);
if(!returnToHomework)route();

import {writingFigures,sectionInfo,writingAssignment,writingEditorUnit} from './writing-sections.mjs';
import {bankFetch} from '../portal/bank-session.mjs';
import {attachPromptPrint} from '../portal/prompt-print.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import '../writing/editor-clipboard.mjs';
import {receiptLink} from '../speaking/marking.mjs';
import {normalizeAnswerFeedback,renderAnswerFeedback,summarizeAnswerFeedback} from './answer-feedback.mjs';
import {renderMachineReview} from './account-ui.mjs';
import {textbookTaskToUnit} from './textbook-task-unit.mjs';
import {renderWritingGuidance} from './textbook-ui.mjs';
import {renderTaskRubric} from './grading-rubric-ui.mjs';
import {seasonalSpeakingUnits,renderSeasonalSpeakingCatalog,bindSeasonalSpeakingCatalog,renderSeasonalSpeakingBadge} from './seasonal-speaking.mjs';
import { SKILLS, SKILL_NAMES, STAGES, createGrowthProfile, normalizeGoals, scoreDiagnostic, recordDiagnostic, recordEvidence, buildSkillProfile, buildLearningPlan, buildSemesterReport, recordLegacyEvidence } from './growth-engine.mjs';
import { createAdaptiveSession, nextAdaptiveBlock, submitAdaptiveBlock, adaptiveResult, migrateAdaptiveSession } from './adaptive-assessment.mjs';
import { adaptiveBlocks, adaptiveManualItems, entryAssessmentBlocks } from './adaptive-content.mjs';
import * as GrowthEngine from './growth-engine.mjs';
import { learningMaterials, confirmationChecks, dimensionNames } from './learning-path-catalog.mjs';
import { diagnosticItems, writingUnits, speakingUnits, vocabularySets, learningPaths } from './growth-content.mjs';

const feedbackItemCatalog = new Map([
  ...adaptiveBlocks.flatMap(block=>block.items.map(item=>({...item,sourceTitle:block.title}))),
  ...entryAssessmentBlocks.flatMap(block=>block.items.map(item=>({...item,sourceTitle:block.title}))),
  ...adaptiveManualItems,...diagnosticItems,
  ...confirmationChecks.flatMap(check=>check.items.map(item=>({...item,sourceTitle:check.title}))),
].map(item=>[item.id,item]));

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const rawCount = (correct,total) => Number.isInteger(correct)&&total>0 ? `${correct} / ${total}` : '—';
const uid = () => crypto.randomUUID?.() || `work-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const dateText = value => value ? new Date(value).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}) : '—';
const wordCount = value => (String(value || '').trim().match(/\b[\w’'-]+\b/g) || []).length;
const stageName = value => STAGES.find(stage => stage.id === value)?.name || '待测';
const statusNames = {not_assessed:'尚无结果',awaiting_review:'等待批改',teacher_reviewed:'已收到批改结果',machine_reviewed:'已自动批改',practice_only:'继续收集练习记录',evidence_based:'已确定训练起点',starting_point:'已完成起点诊断',insufficient_evidence:'尚需日常练习',awaiting_assessment:'等待有效成绩',unset:'尚未设置',met:'已达成',in_progress:'进行中'};
const paragraphs = text => String(text || '').split(/\n\s*\n|\n/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
const list = rows => `<ul>${(rows || []).map(row => `<li>${esc(typeof row === 'string' ? row : row.description || row.name || '')}</li>`).join('')}</ul>`;
const routeForSkill = (skill,stage) => ({reading:'library',listening:stage==='independent'?'listening':'weekly',writing:'writing',speaking:'speaking'}[skill] || 'growth');
const button = (label, action, extra = '', cls = 'secondary') => `<button type="button" class="btn ${cls}" data-g-action="${action}" ${extra}>${esc(label)}</button>`;
const link = (label, href, cls = 'secondary') => `<a class="btn ${cls}" href="#${esc(href)}">${esc(label)}</a>`;
const bandOptions = selected => `<option value="">暂不设置</option>${Array.from({length:17}, (_,i) => (i + 2) / 2).map(value => `<option value="${value}" ${selected === value ? 'selected' : ''}>${value.toFixed(1)}</option>`).join('')}`;
const stageOptions = selected => STAGES.map(stage => `<option value="${stage.id}" ${selected === stage.id ? 'selected' : ''}>${stage.name}</option>`).join('');
const safeAudio = value => typeof value === 'string' && (/^https:\/\/sls-reading-zac\.b-cdn\.net\/media\//.test(value) || /^\/api\/audio\/[\w-]+$/.test(value)) ? value : '';

// HTTP school previews may not expose Web Crypto; both paths return identical SHA-256.
export async function digestSubmissionBytes(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  const hex = words => Array.from(words, word => (word >>> 0).toString(16).padStart(8, '0')).join('');
  if (globalThis.crypto?.subtle) {
    try {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    } catch { /* Fall back for browsers whose native digest rejects this context. */ }
  }
  const constants = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const state = new Int32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  padded.set(bytes); padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bytes.length / 0x20000000));
  view.setUint32(padded.length - 4, (bytes.length * 8) >>> 0);
  const words = new Int32Array(64), rotate = (word, amount) => (word >>> amount) | (word << (32 - amount));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let index = 0; index < 16; index++) words[index] = view.getInt32(offset + index * 4);
    for (let index = 16; index < 64; index++) {
      const x = words[index - 15], y = words[index - 2];
      words[index] = (words[index - 16] + (rotate(x, 7) ^ rotate(x, 18) ^ (x >>> 3)) + words[index - 7] + (rotate(y, 17) ^ rotate(y, 19) ^ (y >>> 10))) | 0;
    }
    let [a,b,c,d,e,f,g,h] = state;
    for (let index = 0; index < 64; index++) {
      const first = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + constants[index] + words[index]) | 0;
      const second = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h=g;g=f;f=e;e=(d+first)|0;d=c;c=b;b=a;a=(first+second)|0;
    }
    [a,b,c,d,e,f,g,h].forEach((word,index) => { state[index] = (state[index] + word) | 0; });
  }
  return hex(state);
}

export function createGrowthUI(host) {
  let root, activeRoute = 'growth', renderToken = 0, busy = false, actionTicket = 0, draftTimer, savingDraft = Promise.resolve();
  let reportDates = null, selectedWork = {writing:null,speaking:null};
  let diagnosisPage = -1, diagnosisResult = null, diagnosisAnswers = {}, diagnosisStartedAt = null, diagnosticCheckId = null;
  let adaptiveSession=null,adaptiveCompletedResult=null,adaptiveEntry=true,adaptiveForceNew=false,adaptiveSubmissionCache={};
  let studyStartedAt = Date.now(), vocabSet = null, vocabResult = null, vocabReceipt = null;
  let ownerId = null, disposedGeneration = 0, submissionsCache = [], submissionPollTimer=null,submissionPollCount=0,submissionStates=new Map();
  let recorder = null, recordingBlob = null, recordingUrl = null, recordingTask = null, micStream = null;
  let speechTimer = null, timerRemaining = 0, timerTotal = 0;
  const trustedTextbookUnits = new Map();
  const homeworkBack='<a class="btn secondary small" href="'+esc(host.remoteClassHome||'/portal/#homework')+'">返回班级作业</a>';
  const draftKeyFor=(skill,id,assignment)=>assignment?`class:${assignment}:${skill}:${id}`:`${skill}:${id}`;
  let homeworkUpload=null;
  function warnBeforeLosingAudio(event){event.preventDefault();event.returnValue='';}
  function protectRecording(enabled){
    if(enabled)globalThis.addEventListener?.('beforeunload',warnBeforeLosingAudio);
    else globalThis.removeEventListener?.('beforeunload',warnBeforeLosingAudio);
  }
  function pendingHomework(text){
    const status=root?.querySelector('#g-homework-status');
    if(!status)return;
    status.textContent=text;
    const banner=root.querySelector('#growth-message'),draft=root.querySelector('#g-draft-state');
    if(banner)banner.textContent='';
    if(draft?.textContent?.includes('已交'))draft.textContent='';
  }
  const workUnits = skill => [...(skill==='writing'?[...writingUnits.filter(t=>writingAssignment(t.id)).map(t=>writingEditorUnit(writingAssignment(t.id),t)),...writingFigures.map(id=>writingEditorUnit(writingAssignment(id)))]:[...speakingUnits,...seasonalSpeakingUnits]),...Array.from(trustedTextbookUnits.values()).filter(unit=>unit.skill===skill)];
  const getProfile = () => host.getProfile?.() || createGrowthProfile({});
  const normalized = () => createGrowthProfile(getProfile());
  const getUi = () => getProfile().ui || {};
  const allBanks = () => {
    const original = host.getBanks?.() || {};
    return {...original,
      writing:workUnits('writing').map(unit => ({...unit,route:`writing/${unit.id}`,subject:'writing'})),
      speaking:workUnits('speaking').map(unit => ({...unit,route:`speaking/${unit.id}`,subject:'speaking'})),
    };
  };
  const profileWithUi = profile => ({...profile,ui:{...getUi()}});
  async function save(profile) { const expected=ownerId,generation=disposedGeneration;if(profile.id&&String(profile.id)!==accountId())throw Error('账号已切换，请重新打开当前页面。');await host.setProfile(profileWithUi(profile));if(expected!==accountId()||generation!==disposedGeneration)throw Error('账号已切换。'); }
  async function saveUi(patch, expectedOwner = ownerId) { if(expectedOwner !== accountId()) return; const generation=disposedGeneration;await host.setProfile({...getProfile(),ui:{...getUi(),...patch}});if(expectedOwner!==accountId()||generation!==disposedGeneration)throw Error('账号已切换。'); }
  async function prepareSubmission(body,slot,group='workDrafts') {const expectedOwner=ownerId,generation=disposedGeneration;const fields=Object.fromEntries(Object.keys(body).filter(key=>key!=='audioBlob'&&key!=='clientSubmissionId').sort().map(key=>[key,body[key]]));if(body.audioBlob){const bytes=await body.audioBlob.arrayBuffer();fields.audioHash=await digestSubmissionBytes(bytes);fields.audioType=body.audioBlob.type;}const fingerprint=await digestSubmissionBytes(new TextEncoder().encode(JSON.stringify(fields)));if(expectedOwner!==accountId()||generation!==disposedGeneration)throw Error('账号已切换。');const prior=getUi()[group]?.[slot]||{},clientSubmissionId=prior.submissionFingerprint===fingerprint&&prior.submissionAttemptId?prior.submissionAttemptId:uid();await saveUi({[group]:{...getUi()[group],[slot]:{...prior,submissionAttemptId:clientSubmissionId,submissionFingerprint:fingerprint}}},expectedOwner);return {...body,clientSubmissionId};}
  function accountId() {return String(host.getAccount?.()?.id || getProfile()?.id || '');}
  const notice = (text, kind = '') => `<div class="g-notice ${kind}" role="status">${esc(text)}</div>`;
  const heading = (title, subtitle, actions = '') => `<header class="g-heading"><div><h1 tabindex="-1">${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="g-actions">${actions}</div></header>`;
  function layout(html) { host.shell(`<div class="growth-app" id="growth-root">${html}<div id="growth-message" aria-live="polite"></div></div>`); root=document.getElementById('growth-root'); root.addEventListener('click',onClick);root.addEventListener('submit',onSubmit);root.addEventListener('input',onInput);root.addEventListener('change',onChange); }
  function message(text, error = false) { const box=root?.querySelector('#growth-message'); if(box){box.innerHTML=notice(text,error?'error':'success');box.scrollIntoView({block:'nearest',behavior:'smooth'});} host.toast?.(text); }
  function setBusy(value) {busy=value;root?.querySelectorAll('[data-g-submit]').forEach(el=>{el.disabled=value;el.setAttribute('aria-busy',String(value));});}
  async function act(fn) {if(busy)return;const ticket=++actionTicket,expectedOwner=ownerId,generation=disposedGeneration,view=renderToken;setBusy(true);try{await fn();}catch(error){if(expectedOwner===accountId()&&generation===disposedGeneration&&view===renderToken)message(error?.message || '暂时未保存成功，请稍后重试。',true);}finally{if(ticket===actionTicket)setBusy(false);}}
  function stopMedia() {if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();if(recorder && recorder.state !== 'inactive')recorder.stop();micStream?.getTracks().forEach(track=>track.stop());micStream=null;clearInterval(speechTimer);speechTimer=null;}
  function destroy() {clearTimeout(submissionPollTimer);submissionPollTimer=null;submissionPollCount=0;const form=root?.querySelector('#g-work');if(form && ownerId===accountId()){queueWorkDraft(form);}const adaptiveForm=root?.querySelector('#g-adaptive');if(adaptiveForm&&ownerId===accountId())queueAdaptiveDraft(adaptiveForm);clearTimeout(draftTimer);stopMedia();root=null;renderToken+=1;}
  function reset() {protectRecording(false);homeworkUpload=null;busy=false;actionTicket++;clearTimeout(draftTimer);stopMedia();disposedGeneration++;if(recordingUrl)URL.revokeObjectURL(recordingUrl);recordingUrl=null;recordingBlob=null;recordingTask=null;recorder=null;diagnosisAnswers={};diagnosisResult=null;diagnosisStartedAt=null;diagnosisPage=-1;diagnosticCheckId=null;adaptiveSession=null;adaptiveCompletedResult=null;adaptiveEntry=true;adaptiveForceNew=false;adaptiveSubmissionCache={};selectedWork={writing:null,speaking:null};trustedTextbookUnits.clear();vocabResult=null;vocabSet=null;reportDates=null;ownerId=null;submissionsCache=[];submissionStates.clear();clearTimeout(submissionPollTimer);submissionPollTimer=null;submissionPollCount=0;root=null;renderToken++;}
  function download(name, data, type = 'application/json') {const blob=data instanceof Blob?data:new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}

  function skillCards(profile) {const skills=buildSkillProfile(profile);return `<div class="g-skill-grid">${SKILLS.map(skill=>{const item=skills[skill];const untouched=item.status==='not_assessed';return `<article class="g-card g-skill"><div class="g-card-top"><h2>${SKILL_NAMES[skill]}</h2><span class="g-pill">${esc(statusNames[item.status] || item.status)}</span></div><strong class="g-stage">${untouched?'待测':esc(item.stageName)}</strong><div class="g-stage-track" aria-label="${esc(SKILL_NAMES[skill])}：${untouched?'待测':esc(item.stageName)}">${STAGES.map((stage,index)=>`<span class="${!untouched&&index<=item.stageIndex?'filled':''}" title="${stage.name}"></span>`).join('')}</div><p>${item.priorities.length?`下一步：${item.priorities.map(p=>esc(p.dimension)).join('、')}`:untouched?'先做一次能力测评，了解当前起点。':skill==='writing'||skill==='speaking'?'保留作品与反馈，完成修改后继续练习。':'完成当前阶段的新材料，记录是否使用提示。'}</p><dl class="g-stat-pair"><div><dt>已完成练习</dt><dd>${item.attempts}</dd></div><div><dt>${skill==='reading'||skill==='listening'?'独立答对题数':'待反馈作品'}</dt><dd>${skill==='reading'||skill==='listening'?rawCount(item.independentCorrect,item.independentTotal):item.reviewPending}</dd></div></dl>${link(untouched?'开始测评':'继续练习',untouched?'diagnostic':routeForSkill(skill,item.stage),'secondary small')}</article>`;}).join('')}</div>`;}
  function goalForm(profile) {const goals=profile.goals;return `<form id="g-goals" class="g-card"><div class="g-card-top"><h2>我的目标</h2><span class="g-pill">可随时调整</span></div><p class="g-muted">目标由你和老师共同确定。完成本阶段任务后，可和老师调整目标与计划。</p><div class="g-form-grid"><label>总分目标<select name="overall">${bandOptions(goals.overall)}</select></label>${SKILLS.map(skill=>`<label>${SKILL_NAMES[skill]}目标<select name="${skill}">${bandOptions(goals.skills[skill])}</select></label>`).join('')}<label>计划完成日期<input name="targetDate" type="date" value="${esc(goals.targetDate || '')}"></label><label>每周可用时间（分钟）<input name="weeklyMinutes" type="number" min="30" max="1200" step="10" value="${goals.weeklyMinutes}" required></label></div><div class="g-actions"><button class="btn primary" type="submit" data-g-submit>保存目标</button><span class="g-muted">年级只作为档案信息，练习难度由实际表现确定。</span></div></form>`;}
  function learningMap(skill=null) {const paths=(learningPaths||[]).filter(path=>!skill||path.skill===skill);if(!paths.length)return '';return `<section class="g-card g-learning-map"><div class="g-card-top"><h2>${skill?SKILL_NAMES[skill]+'学习顺序':'课程顺序'}</h2><span class="g-muted">可以回到前面巩固，也可以尝试下一步</span></div>${paths.map(path=>`<div class="g-learning-path"><h3>${esc(path.title)}</h3><ol>${path.steps.map((step,index)=>{const unitId=step.unitIds?.[0],href=step.route|| (unitId?`${path.skill}/${unitId}`:routeForSkill(path.skill));return `<li><a href="#${esc(href)}"><span>${index+1}</span><strong>${esc(host.guest&&step.title==='修改后再提交'?'修改与自查':step.title)}</strong><small>${esc(step.description)}</small></a></li>`;}).join('')}</ol></div>`).join('')}</section>`;}
  function logicChain(unit) {const chain=unit.logicChain||unit.narrationPlan||[];if(!chain.length)return '';return `<div class="g-logic-chain"><h3>${unit.narrationPlan?(unit.progression==='sentence'?'先直接回答，再加一句':'先把故事讲清楚'):({word:'先掌握词义和搭配',sentence:'先把一句话写完整',paragraph:'围绕一个意思展开',reasoning:'把理由连成一条线',fulltask:'从观点走到论证'}[unit.progression]||'把理由连成一条线')}</h3>${chain.map((step,index)=>`<div><span>${esc(step.label||String(index+1))}</span><p>${esc(step.text)}</p></div>`).join('')}</div>`;}
  function lessonSteps(unit,skill) {if(!unit.lessonSteps?.length)return '';const key=`${skill}:${unit.id}`,saved=getUi().lessonNotes?.[key]?.responses||{};return `<form id="g-lesson" class="g-card g-lesson" data-lesson-key="${esc(key)}"><div class="g-card-top"><h2>先分步练习，再完成任务</h2><span class="g-muted">${unit.lessonSteps.length} 个小步骤</span></div>${unit.lessonSteps.map((step,index)=>`<details class="g-lesson-step" ${index===0?'open':''}><summary><span>${String(index+1).padStart(2,'0')}</span>${esc(host.guest&&step.title==='修改后再提交'?'修改与自查':step.title)}</summary><div class="g-lesson-body"><p>${esc(step.explanation)}</p>${step.example?`<div class="g-worked-example"><h3>看一个例子</h3>${paragraphs(step.example)}</div>`:''}<label>${esc(step.task||'试着用自己的话完成这一小步。')}<textarea rows="4" name="lesson:${index}" maxlength="4000">${esc(saved[`lesson:${index}`]||'')}</textarea></label>${step.checklist?.length?`<div class="g-checklist"><h3>写完后这样检查</h3>${list(step.checklist)}</div>`:''}</div></details>`).join('')}<div class="g-actions"><button class="btn secondary" type="submit" data-g-submit>保存分步练习</button><span class="g-muted">${skill==='writing'||skill==='speaking'?(host.guest?'保存后可回到正文，继续修改。':'保存后可回到正文，完成作品并提交给老师。'):'对照示例订正，再完成本节任务。'}</span></div></form>`;}
  async function loadTeacherPlan() {const token=renderToken;const container=root?.querySelector('#g-teacher-plan');if(!container)return;if(!host.getPlan&&!host.getTeacherPlan){container.textContent='老师布置学习安排后，会显示在这里。';return;}try{const data=await (host.getPlan||host.getTeacherPlan)();if(token!==renderToken)return;const plan=data?.plan||data;const box=root?.querySelector('#g-teacher-plan');if(!box)return;if(!plan?.title&&!plan?.tasks?.length){box.textContent='老师还没有布置单独的任务，可以先完成个人计划。';return;}box.innerHTML=`<h3>${esc(plan.title||'本周学习安排')}</h3>${plan.dueDate?`<p>完成日期：${esc(plan.dueDate)}</p>`:''}${list(plan.tasks)}${plan.notes?`<p>${esc(plan.notes)}</p>`:''}`;}catch{if(token===renderToken&&container)container.textContent='学习安排暂时无法读取，请稍后重试。';}}
  function pathBanks() {return learningMaterials;}
  function personalPath() {return GrowthEngine.buildPersonalPath?.(normalized(),{banks:pathBanks()})||{placement:{skills:{}},steps:[],unresolved:[],selfSelect:[],nextCheck:{}};}
  function currentPlacement(path) {return path.placement||GrowthEngine.buildPlacementReport?.(normalized(),{banks:pathBanks()})||{skills:{}};}
  function hasFullDiagnostic(profile) {return profile.diagnostics.some(item=>item.kind==='adaptive_diagnostic'&&item.adaptive?.complete===true);}
  function placementTitle(item={}) {if(item.status==='not_assessed')return '尚无结果';if(item.status==='awaiting_review')return '等待批改';if(item.status==='insufficient_evidence')return '按当前作答安排练习';if(item.stageName)return item.stageName;return '等待更多作答记录';}
  function feedbackRows(record,items=[]) {
    const supplied=new Map(items.map(item=>[item.id,item]));
    const rows=(record?.results||[]).map((row,index)=>{const item={...feedbackItemCatalog.get(row.id),...supplied.get(row.id)};return normalizeAnswerFeedback({...row,skill:row.skill||record?.skill,dimensionLabel:dimensionNames[row.dimension]||row.dimensionLabel||''},item,index);});
    const unavailableBlocks=(record?.adaptive?.skills?.listening?.blocks||[]).filter(block=>block.audioUnavailable);
    for(const block of unavailableBlocks){const source=[...entryAssessmentBlocks,...adaptiveBlocks].find(item=>item.id===block.blockId);for(const item of source?.items||[]){const existing=rows.find(row=>row.id===item.id);if(existing){existing.audioUnavailable=true;existing.scored=false;existing.answered=false;existing.correct=false;existing.status='unanswered';existing.response='';}else rows.push(normalizeAnswerFeedback({id:item.id,skill:'listening',response:'',answered:false,scored:false,audioUnavailable:true,dimensionLabel:dimensionNames[item.dimension]||item.dimension},item,rows.length));}}
    if(record?.audioUnavailable&&!rows.length){for(const item of items)rows.push(normalizeAnswerFeedback({id:item.id,skill:item.skill||record.skill,response:'',answered:false,scored:false,audioUnavailable:true,dimensionLabel:dimensionNames[item.dimension]||item.dimension},item,rows.length));}
    return rows;
  }
  function latestFeedback(skill) {
    const records=[...normalized().diagnostics,...(getUi().practiceResults||[])].sort((a,b)=>new Date(b.finishedAt)-new Date(a.finishedAt));
    for(const record of records){const items=record.items||confirmationChecks.find(check=>check.id===record.materialId)?.items||[];const rows=feedbackRows(record,items).filter(row=>row.skill===skill);if(rows.length||record.adaptive?.skills?.[skill]||record.skill===skill)return {record,rows,stats:summarizeAnswerFeedback(rows)};}
    return {record:null,rows:[],stats:summarizeAnswerFeedback([])};
  }
  function nextTaskFor(row,path=personalPath()) {const steps=path.steps||[],matching=steps.filter(step=>step.skill===row.skill||step.relatedSkills?.includes(row.skill));return matching.find(step=>(step.targets||[]).includes(row.dimension))||matching[0]||(row.skill==='foundation'?steps.find(step=>step.skill==='foundation'||step.skill==='reading'||step.skill==='writing'):null);}
  function observedReasons(reasons=[]) {return reasons.flatMap(reason=>String(reason||'').split(/(?<=[。！？])/)).filter(sentence=>!/(样本.{0,3}少|题量不足|记录待完善|暂定|尚无结论|不足以|等待更多|确认具体|需补充题目)/.test(sentence)).filter(Boolean);}
  function countsText(stats) {return `答对 ${stats.correct} 题，答错 ${stats.wrong} 题${stats.unanswered?`，未答 ${stats.unanswered} 题`:''}${stats.unscored?`，${stats.unscored} 题未判分`:''}`;}
  function correctionPanel(path,{limit=5}={}) {
    const focus=path.focusSkills||[...new Set((path.steps||[]).map(step=>step.skill))],rows=['foundation','reading','listening'].filter(skill=>focus.includes(skill)||(skill==='foundation'&&focus.includes('reading'))).flatMap(skill=>latestFeedback(skill).rows),priority=rows.filter(row=>row.status==='wrong').concat(rows.filter(row=>row.status==='unanswered'&&!row.audioUnavailable)).slice(0,limit);
    if(!priority.length)return '';
    return `<section class="g-card g-corrections"><div class="g-card-top"><h2>先订正这些题</h2><a class="text-button" href="#diagnostic">查看本次测评全部题目</a></div><p class="g-muted">对照自己的答案和题目解析，再打开对应练习。</p>${priority.map((row,index)=>renderAnswerFeedback(row,{open:index===0,nextTask:nextTaskFor(row,path)})).join('')}</section>`;
  }
  function placementSummary(path,{all=false}={}) {
    const placement=currentPlacement(path),focused=all?SKILLS:SKILLS.filter(skill=>(path.focusSkills||[...new Set((path.steps||[]).map(step=>step.skill))]).includes(skill)),others=SKILLS.filter(skill=>!focused.includes(skill));
    const recordFor=skill=>{const item=placement.skills?.[skill]||{},latest=latestFeedback(skill),stats=latest.stats,productive=skill==='writing'||skill==='speaking';const submitted=latest.rows.some(row=>row.answered)||['machine_reviewed','teacher_reviewed','awaiting_review'].includes(item.status)||submissionsCache.some(row=>row.skill===skill);return {item,latest,stats,productive,submitted,status:item.status==='teacher_reviewed'?'已复核':item.status==='machine_reviewed'?'已批改':submitted?'已提交':skill==='speaking'?'尚未提交录音':'尚未提交作文'};};
    const card=skill=>{const {item,latest,stats,productive,submitted,status}=recordFor(skill),next=nextTaskFor({skill},path),groups=new Map();for(const row of latest.rows.filter(row=>row.scored)){const key=row.dimensionLabel||dimensionNames[row.dimension]||'本节题目';const group=groups.get(key)||{correct:0,total:0,unanswered:0};group.total++;group.correct+=row.status==='correct'?1:0;group.unanswered+=row.status==='unanswered'?1:0;groups.set(key,group);}return `<article><div class="g-card-top"><h3>${SKILL_NAMES[skill]}</h3>${!productive&&stats.total?`<span class="g-pill">最近 ${stats.total} 题</span>`:''}</div>${productive?submitted?`<strong>${status}</strong><p>${esc(observedReasons(item.reasons||[])[0]||'具体修改意见和批改状态见本页作品记录。')}</p>`:`<p>${status}。</p>`:stats.total?`<strong>${stats.answered?`${stats.correct} / ${stats.total} 题答对`:`${stats.total} 题未作答`}</strong><p>${countsText(stats)}${latest.rows.some(row=>row.audioUnavailable)?'。录音未能播放的题目未判分。':''}</p>`:'<p>本次没有保存该科答案。</p>'}${groups.size?`<ul class="g-evidence-list">${[...groups].map(([label,group])=>`<li><span>${esc(label)}</span><strong>${group.correct} / ${group.total}</strong>${group.unanswered?`<small>其中 ${group.unanswered} 题未答</small>`:''}</li>`).join('')}</ul>`:''}${next?`<p class="g-placement-next">接下来：<a href="#${esc(next.route||'plan')}">${esc(next.title)}</a></p>`:''}</article>`;};
    return `<section class="g-card g-placement"><div class="g-card-top"><h2>当前安排的依据</h2><a class="text-button" href="#diagnostic">查看测评记录</a></div>${focused.length?`<div class="g-placement-grid ${all?'':'g-focused-evidence'}" style="--g-focus-count:${focused.length}">${focused.map(card).join('')}</div>`:'<p class="g-muted">本次没有专项任务，其他项目记录可展开查看。</p>'}${others.length?`<details class="g-other-results"><summary>其他项目记录 · ${others.length} 项</summary><dl>${others.map(skill=>{const {stats,productive,status,latest}=recordFor(skill);return `<div><dt>${SKILL_NAMES[skill]}</dt><dd>${productive?`${status}。`:stats.total?`${countsText(stats)}。${latest.rows.some(row=>row.audioUnavailable)?'录音未能播放的题目未判分。':''}`:'本次没有保存该科答案。'}</dd></div>`;}).join('')}</dl></details>`:''}</section>`;
  }

  function pathStep(step,index=0) {const meta=learningMaterials.find(item=>item.id===step.materialId)||{},support=step.supportAllowed??meta.supportAllowed,targets=(step.targets||meta.skillTargets||[]).map(id=>dimensionNames[id]||id),why=observedReasons(step.reasons?.length?step.reasons:[meta.selectionReason].filter(Boolean)),criteria=meta.completionCriterion||step.completionCriterion||'完成本节任务并保存作答记录。';return `<article class="g-card g-path-step"><div class="g-step-heading"><span class="g-path-number">${String(index+1).padStart(2,'0')}</span><div><span class="g-pill">${esc(SKILL_NAMES[step.skill]||step.skill)} · ${step.kind==='confirm'?'日常练习':step.kind==='review'?'复习':'专项练习'}${meta.minutes?` · ${esc(meta.minutes)} 分钟`:''}</span><h3>${esc(step.title||meta.title)}</h3></div></div><dl><div><dt>为什么做这项</dt><dd>${why.length?why.map(reason=>`<p>${esc(reason)}</p>`).join(''):'练习下方列出的题型，完成后对照答案订正。'}${step.evidence?.length?`<p class="g-path-evidence">${step.evidence.map(e=>`${esc(dimensionNames[e.dimension]||e.label||e.dimension)}：${esc(e.correct)} / ${esc(e.total)}`).join('；')}</p>`:''}</dd></div>${targets.length?`<div><dt>练习内容</dt><dd>${targets.map(esc).join('、')}${(step.questionCount||meta.questionCount)>0?` · ${esc(step.questionCount||meta.questionCount)} 题`:''}</dd></div>`:''}<div><dt>提示使用</dt><dd>${step.kind==='confirm'?'先独立作答，交卷后查看解析。':Array.isArray(support)?(support.length?support.map(esc).join('、'):'独立作答，提交后查看答案与解析。'):typeof support==='string'?esc(support):support===false?'独立完成，交卷后查看提示和解析。':step.stage==='independent'?'独立完成，记录错题与用时。':'需要时可以查看词汇和分步提示，系统会保留使用记录。'}</dd></div><div><dt>完成要求</dt><dd>${esc(criteria)}</dd></div>${step.retestCriterion||meta.retestCriterion?`<div><dt>之后检查</dt><dd>${esc(step.retestCriterion||meta.retestCriterion)}</dd></div>`:''}</dl><div class="g-actions">${button(step.kind==='confirm'?'开始练习':'开始这项练习','path-step',`data-step-id="${esc(step.id)}"`,'secondary')}${step.completed?'<span class="g-pill green">已保存作答记录</span>':''}</div></article>`;}
  function unresolvedItems(path) {const rows=(path.unresolved||[]).map(row=>({...row,reason:observedReasons([row.reason]).join('')})).filter(row=>row.reason);return rows.length?`<section class="g-card g-unresolved"><h2>练习说明</h2>${rows.map(row=>`<div><strong>${esc(SKILL_NAMES[row.skill]||row.skill)}</strong><p>${esc(row.reason||'按本周顺序完成已安排的练习。')}</p>${row.dimensions?.length?`<small>${row.dimensions.map(id=>esc(dimensionNames[id]||id)).join('、')}</small>`:''}</div>`).join('')}</section>`:'';}
  function goalDetails(profile) {return `<details class="g-goal-details"><summary>个人目标与每周时间${profile.goals.overall?` · 总分目标 ${profile.goals.overall.toFixed(1)}`:''}</summary>${goalForm(profile)}</details>`;}
  function studyResume() {const value=host.getResume?.();return value?.route&&typeof value.route==='string'?value:null;}
  function mainTaskAction(path) {const resume=studyResume(),first=(path.weeklySteps||path.steps)?.[0];if(resume)return `<section class="g-primary-task"><div><span class="g-kicker">上次未完成</span><h2>${esc(resume.title||'继续上次练习')}</h2><p>答题或草稿已保留，可以接着完成。</p></div>${link('继续上次练习',resume.route,'primary')}</section>`;if(!first)return '';return `<section class="g-primary-task"><div><span class="g-kicker">今天第 1 项</span><h2>${esc(first.title)}</h2><p>${esc(first.reasons?.[0]||'先完成这项任务，再继续下面的安排。')}</p></div>${button('开始今天第 1 项练习','path-step',`data-step-id="${esc(first.id)}"`,'primary')}</section>`;}
  function dashboard() {const profile=normalized(),account=host.getAccount?.()||{},draft=getUi().adaptiveDraft;if(!hasFullDiagnostic(profile)){layout(`${heading('开始测评',`${profile.name||account.displayName||'同学'}，先完成测评，再查看具体的练习安排。`)}<section class="g-card g-assessment-entry"><div><h2>听、读、写、说</h2><p>题目以 B1 难度为主。可以分次做，提交后会按错题安排下一组练习。</p><div class="g-actions">${link(draft?'继续未完成的测评':'开始能力测评','diagnostic','primary')}<span class="g-muted">语境理解 6 题、阅读 12 题、听力 12 题，另有写作和口语任务。</span></div></div></section>${goalDetails(profile)}<p class="g-entry-note">已有老师安排的任务，可在“学习计划”查看。题库和资料入口仍可自行使用。</p>`);return;}const path=personalPath(),last=profile.diagnostics.at(-1),steps=path.weeklySteps||path.steps||[];layout(`${heading('今天的练习',`${profile.name||account.displayName||'同学'}，按下面的顺序完成任务。`,`${link('本周安排','plan')}${link('学习报告','report')}`)}<section class="g-personal-summary"><div><span>个人目标</span><strong>${profile.goals.overall?profile.goals.overall.toFixed(1):'尚未设置'}</strong></div><div><span>最近测评</span><strong>${dateText(last?.finishedAt)}</strong></div><div><span>每周时间</span><strong>${profile.goals.weeklyMinutes} <small>分钟</small></strong></div></section>${mainTaskAction(path)}${placementSummary(path)}${correctionPanel(path)}<div class="g-section-head"><h2>本次重点${steps.length?` · ${Math.min(3,steps.length)} 项`:''}</h2><span class="g-muted">任务会根据作答记录更新</span></div>${steps.length?`<div class="g-personal-tasks">${steps.slice(0,3).map(pathStep).join('')}</div>`:`<section class="g-card"><h2>选择下一份练习</h2><p class="g-muted">本页暂未安排专项任务。可以查看已提交作品的批改，或自行选择练习。</p><div class="g-actions">${link('选择阅读材料','library')}${link('选择听力材料','listening')}</div></section>`}${unresolvedItems(path)}<section class="g-card"><h2>老师安排的任务</h2><div id="g-teacher-plan" class="g-muted">正在读取学习安排…</div></section><section class="g-card"><h2>批改与反馈</h2><div id="g-feedback-list" class="g-muted">正在读取作品记录…</div></section>${goalDetails(profile)}`);loadSubmissions('g-feedback-list',true);loadTeacherPlan();}
  function planPage() {const profile=normalized();if(!hasFullDiagnostic(profile)){layout(`${heading('学习计划','完成能力测评后，这里会列出具体材料和完成要求。',link('开始能力测评','diagnostic','primary'))}<section class="g-card"><h2>老师安排的任务</h2><div id="g-teacher-plan" class="g-muted">正在读取学习安排…</div></section>${goalDetails(profile)}`);loadTeacherPlan();return;}const path=personalPath(),steps=path.weeklySteps||path.steps||[],remaining=path.remainingSteps||[],next=path.nextCheck||{};layout(`${heading('个人学习计划','按本次具体错题和批改意见，集中完成当前任务。',`${link('今天的练习','growth')}${link('查看测评记录','diagnostic')}`)}${mainTaskAction(path)}${placementSummary(path)}${correctionPanel(path)}<section class="g-card"><h2>老师安排的任务</h2><div id="g-teacher-plan" class="g-muted">正在读取学习安排…</div></section><div class="g-section-head"><h2>本周安排</h2><span class="g-muted">已安排 ${path.allocatedMinutes??0} / ${profile.goals.weeklyMinutes} 分钟</span></div>${steps.length?`<div class="g-personal-tasks plan">${steps.map(pathStep).join('')}</div>`:`<section class="g-card"><h2>选择下一份练习</h2><p>可以先查看已提交作品的批改，或自行选择阅读、听力材料。</p><div class="g-actions">${link('阅读材料','library')}${link('听力材料','listening')}</div></section>`}${remaining.length?`<details class="g-goal-details"><summary>后续任务 · ${remaining.length} 项</summary><div class="g-personal-tasks plan">${remaining.map(pathStep).join('')}</div></details>`:''}${next.tasks?.length?`<section class="g-card"><h2>训练后，用新材料检查</h2><p class="g-muted">先完成上面的练习，再独立作答。提示与答案在交卷后查看。</p><div class="g-personal-tasks plan">${next.tasks.map(pathStep).join('')}</div></section>`:''}${unresolvedItems(path)}<section class="g-card"><h2>什么时候调整安排</h2><p>完成专项练习后，再检查没有练过的材料。重复练习和使用过提示的作答单独记录。</p>${next.requiredMaterials?`<p class="g-muted">独立完成 ${esc(next.requiredMaterials)} 份不同的新材料，分布在至少 ${esc(next.requiredDates||2)} 天；每份答对至少 ${Math.round((next.accuracy||.8)*100)}%，合计至少 ${esc(next.requiredScoredItems||18)} 题，再检查是否进入下一阶段。</p>`:''}<p class="g-muted">写作和口语依据教师反馈调整。</p></section><section class="g-card"><h2>写作与口语批改</h2><div id="g-plan-reviews" class="g-muted">正在读取批改记录…</div></section>${goalDetails(profile)}`);loadTeacherPlan();loadSubmissions('g-plan-reviews');}

  const adaptivePool=()=>({blocks:entryAssessmentBlocks,manualItems:adaptiveManualItems});
  function savedAdaptive(){const draft=getUi().adaptiveDraft;return draft?.userId===accountId()?draft:null;}
  function queueAdaptiveDraft(form){if(!adaptiveSession||ownerId!==accountId())return Promise.resolve();const expectedOwner=ownerId,generation=disposedGeneration,blockId=form.dataset.block,sessionId=adaptiveSession.id,answers=collectAnswers(form),audioUnavailable=form.elements.audioUnavailable?.checked===true;const operation=savingDraft.then(async()=>{if(expectedOwner!==accountId()||generation!==disposedGeneration)return;await saveUi({adaptiveResponseDraft:{sessionId,blockId,answers,audioUnavailable,updatedAt:Date.now()}},expectedOwner);if(expectedOwner===accountId()&&generation===disposedGeneration&&root?.querySelector('#g-adaptive')?.dataset.block===blockId){const el=root.querySelector('#g-adaptive-draft');if(el)el.textContent='本组作答已保存';}});savingDraft=operation.catch(()=>{if(expectedOwner===accountId()&&generation===disposedGeneration){const el=root?.querySelector('#g-adaptive-draft');if(el)el.textContent='本组作答未保存，请重试';}});return operation;}
  function scheduleAdaptiveDraft(form){clearTimeout(draftTimer);const el=root?.querySelector('#g-adaptive-draft');if(el)el.textContent='正在保存本组作答…';draftTimer=setTimeout(()=>queueAdaptiveDraft(form),700);}
  async function startAdaptive(){const expectedOwner=ownerId,generation=disposedGeneration,view=renderToken;let draft=savedAdaptive();if(draft){const migration=migrateAdaptiveSession(draft,{userId:accountId()});draft=migration.session;if(migration.restarted)await saveUi({adaptiveDraft:draft,adaptiveResponseDraft:null},expectedOwner);}if(!draft){draft=createAdaptiveSession({userId:accountId(),id:uid()});await saveUi({adaptiveDraft:draft,adaptiveResponseDraft:null},expectedOwner);}if(expectedOwner!==accountId()||generation!==disposedGeneration)return;adaptiveSession=draft;adaptiveEntry=false;if(nextAdaptiveBlock(adaptiveSession,adaptivePool()).complete){await finishAdaptive(adaptiveSession,view);return;}if(view===renderToken)adaptivePage();}
  function adaptiveRecorder(key){return `<div class="g-speaking-tools"><div class="g-timer"><strong id="g-speech-timer">00:00</strong><span id="g-timer-label">计时</span></div><div class="g-actions">${button('准备 30 秒','timer','data-seconds="30"')}${button('作答 90 秒','timer','data-seconds="90"')}${button('暂停计时','timer-stop')}</div><div class="g-recorder"><div class="g-actions">${button('开始录音','record-start','','red')}${button('结束录音','record-stop','disabled')}${button('下载录音','record-download',recordingBlob&&recordingTask===key?'':'disabled')}</div><p id="g-record-status" class="g-muted" aria-live="polite">允许麦克风后开始录音。提交本组时，录音会随本组一并提交。</p><div id="g-record-playback">${recordingUrl&&recordingTask===key?`<audio controls src="${esc(recordingUrl)}"></audio>`:''}</div></div></div>`;}
  function adaptivePage(){if(!adaptiveForceNew&&!savedAdaptive()&&!adaptiveCompletedResult){const last=[...normalized().diagnostics].reverse().find(item=>item.kind==='adaptive_diagnostic'&&item.adaptive?.complete);if(last){adaptiveCompletedResult={diagnostic:last,items:[...entryAssessmentBlocks.flatMap(block=>block.items),...adaptiveBlocks.flatMap(block=>block.items),...adaptiveManualItems],adaptive:last.adaptive};adaptiveEntry=false;}}if(adaptiveCompletedResult){adaptiveResultsPage();return;}const saved=savedAdaptive();if(!adaptiveSession&&saved)adaptiveSession=saved;if(adaptiveEntry||!adaptiveSession){layout(`${heading('能力测评','题目以 B1 难度为主，做完一组可以保存，下次接着做。')}<section class="g-card g-assessment-entry"><div><h2>测评内容</h2><p>语境理解 6 题，阅读和听力各 12 题，另有写作和口语。交卷后可查看练习安排。</p><div class="g-actions">${button(saved&&saved.version===2?'继续上次测评':'开始第一组','adaptive-start','','primary')}<span class="g-muted">不会的题可以留空。</span></div>${saved?`<p class="g-muted">${saved.version===2?`已保存 ${saved.history?.length||0} 组题。`:'本次测评题目已更新，请从第一组开始；之前的作答保留。'}</p>`:''}</div></section>`);return;}let next;try{next=nextAdaptiveBlock(adaptiveSession,adaptivePool());}catch(error){layout(`${heading('能力测评','测评记录暂时无法读取。')}${notice(error.message,'error')}${button('从第一组开始','adaptive-reset','','primary')}`);return;}if(next.complete){layout(`${heading('能力测评','本次题组已完成，保存结果后查看练习安排。')}<section class="g-card">${button('保存结果并查看安排','adaptive-start','','primary')}</section>`);return;}const block=next.block,key=`adaptive:${adaptiveSession.id}:${block.id}`,response=getUi().adaptiveResponseDraft,draft=response?.sessionId===adaptiveSession.id&&response.blockId===block.id?response:null,answers=draft?.answers||{},passages=[...new Set(block.items.map(item=>item.passage).filter(Boolean))],isSpeaking=block.skill==='speaking',previous=adaptiveSession.history.at(-1),previousSummary=previous?adaptiveResult(adaptiveSession,adaptivePool()).adaptive.skills[previous.block.skill]?.blocks?.find(item=>item.blockId===previous.block.id):null;layout(`${heading('能力测评',`${SKILL_NAMES[block.skill]||block.skill} · ${block.title}`,button('保存，稍后继续','adaptive-save'))}<div class="g-adaptive-progress"><span>已完成 ${next.progress.completedBlocks} 组</span><span>${['reading','listening'].includes(block.skill)?`本项第 ${next.progress.skillBlockIndex} / ${next.progress.maxSkillBlocks} 组`:'本项单独记录'}</span></div><div class="g-adaptive-reason" role="status"><strong>${previousSummary&&previousSummary.total?`上一组${esc(SKILL_NAMES[previous.block.skill])}：答对 ${esc(previousSummary.correct)} / ${esc(previousSummary.total)} 题`:'本组安排'}</strong><p>${esc(['writing','speaking'].includes(block.skill)?'作品会保存并提交给老师；客观题结果会直接生成当前练习安排。':next.reason)}</p></div><form id="g-adaptive" class="g-card" data-block="${esc(block.id)}" data-recording-key="${esc(key)}"><div class="g-card-top"><h2>${esc(block.title)}</h2><span id="g-adaptive-draft" class="g-muted" aria-live="polite">${draft?'本组作答已保存':''}</span></div><p class="g-muted">${esc(['writing','speaking'].includes(block.skill)?'按题目完成并提交，教师反馈会显示在作品记录中。自动批改暂未开通。':block.instructions||'先独立作答，提交后再查看结果。')}</p>${block.audioUrl&&safeAudio(block.audioUrl)?`<div class="g-audio-box"><h3>${esc(block.audioTitle||block.title)}</h3><audio controls preload="metadata" src="${esc(safeAudio(block.audioUrl))}"></audio><p class="g-muted">听完整录音，填写本组列出的题目。</p><label class="g-check"><input type="checkbox" name="audioUnavailable" ${draft?.audioUnavailable?'checked':''}>本次录音无法播放，听力记录为未完成</label></div>`:''}${passages.map(p=>`<article class="g-reading-text g-adaptive-passage">${paragraphs(p)}</article>`).join('')}${isSpeaking?adaptiveRecorder(key):''}${block.items.map((item,index)=>question({...item,passage:null},answers,index+1)).join('')}${isSpeaking?notice('文字提纲不能代替口语录音。暂时无法录音时，可以提交空白，本项保留待完成。'):notice('可以留空；未完成的项目会单独记录，完成测评后仍会给出练习安排。')}<div class="g-actions g-between"><span class="g-muted">${isSpeaking?'录音会在提交本组时上传。':'提交后保存本组作答，继续完成下一部分。'}</span><button type="submit" class="btn primary" data-g-submit>提交本组</button></div></form>`);}
  async function submitAdaptiveForm(form){const session=adaptiveSession,expectedOwner=ownerId,generation=disposedGeneration,view=renderToken;if(!session||session.userId!==expectedOwner)throw Error('当前测评记录不属于本账号，请重新打开。');clearTimeout(draftTimer);await savingDraft;if(expectedOwner!==accountId()||generation!==disposedGeneration)return;const current=nextAdaptiveBlock(session,adaptivePool()),block=current.block;if(!block||block.id!==form.dataset.block)throw Error('题组已更新，请重新打开。');const answers=collectAnswers(form),data=new FormData(form),audioUnavailable=block.skill==='listening'&&data.get('audioUnavailable')==='on';if(['writing','speaking'].includes(block.skill)){for(const item of block.items){const key=`${session.id}:${item.id}`,recordKey=`adaptive:${session.id}:${block.id}`,audio=block.skill==='speaking'&&recordingTask===recordKey&&recordingBlob?.size?recordingBlob:null,response=String(answers[item.id]||'').trim();if(block.skill==='speaking'&&!audio){answers[item.id]='';continue;}if(!response&&!audio)continue;const body=await prepareSubmission({skill:block.skill,title:item.title||block.title,prompt:item.prompt,response,text:response,materialId:`diagnostic:${item.id}`,taskId:`diagnostic:${item.id}`,stage:block.stage,diagnosticId:session.id,...(audio?{audioBlob:audio}:{})},key,'adaptiveSubmissionAttempts');if(expectedOwner!==accountId()||generation!==disposedGeneration)return;const sent=await host.submitWork(body);if(expectedOwner!==accountId()||generation!==disposedGeneration)return;const submissionId=(sent?.submission||sent)?.id;adaptiveSubmissionCache[key]=submissionId;await saveUi({adaptiveSubmissionIds:{...getUi().adaptiveSubmissionIds,[key]:submissionId}},expectedOwner);if(audio)answers[item.id]=response||'已提交口语录音，等待批改。';}}if(expectedOwner!==accountId()||generation!==disposedGeneration)return;const updated=submitAdaptiveBlock(session,block.id,answers,adaptivePool(),{userId:expectedOwner,audioUnavailable});await saveUi({adaptiveDraft:updated,adaptiveResponseDraft:null},expectedOwner);if(expectedOwner!==accountId()||generation!==disposedGeneration)return;adaptiveSession=updated;if(updated.status==='completed'){await finishAdaptive(updated,view);return;}if(view===renderToken){stopMedia();adaptivePage();}}
  async function finishAdaptive(session,view=renderToken){const expectedOwner=ownerId,generation=disposedGeneration,result=adaptiveResult(session,adaptivePool());if(!result.complete)throw Error('本次测评尚未完成，请继续当前题组。');const diagnostic=scoreDiagnostic(result.items,result.answers,{id:result.id,finishedAt:result.finishedAt,adaptive:result.adaptive,kind:'adaptive_diagnostic'});diagnostic.kind='adaptive_diagnostic';diagnostic.adaptive=result.adaptive;await save(recordDiagnostic(getProfile(),diagnostic));await saveUi({adaptiveDraft:null,adaptiveResponseDraft:null},expectedOwner);if(expectedOwner!==accountId()||generation!==disposedGeneration)return;adaptiveSession=session;adaptiveCompletedResult={diagnostic,items:result.items,adaptive:result.adaptive};adaptiveEntry=false;if(view===renderToken){stopMedia();location.hash='plan';}}
  function adaptiveResultsPage(){
    const result=adaptiveCompletedResult;if(!result)return;
    const path=personalPath(),rows=feedbackRows(result.diagnostic,result.items),groups=['foundation','reading','listening'];
    layout(`${heading('测评记录与练习安排','查看自己的答案、参考答案和题目解析。',link('开始今天的练习','growth','primary'))}${placementSummary(path,{all:true})}${groups.map(skill=>{const selected=rows.filter(row=>row.skill===skill),stats=summarizeAnswerFeedback(selected);return `<section class="g-card g-result-section"><div class="g-card-top"><h2>${SKILL_NAMES[skill]}作答</h2><span class="g-pill">${stats.answered?`${stats.correct} / ${stats.total} 题答对`:`${stats.total} 题未作答`}</span></div><p class="g-result-counts">${countsText(stats)}</p>${selected.filter(row=>row.status==='unanswered').length?`<p class="g-missing-answers">未完成：${selected.filter(row=>row.status==='unanswered').map(row=>`${esc(row.sourceTitle||'')} 第 ${esc(row.number)} 题${row.audioUnavailable?'（录音未能播放）':''}`).join('、')}。</p>`:''}${selected.map(row=>renderAnswerFeedback(row,{open:row.status==='wrong',nextTask:nextTaskFor(row,path)})).join('')}</section>`;}).join('')}<section class="g-card"><h2>写作与口语</h2><p>${rows.some(row=>row.skill==='writing'&&row.answered)?'写作已提交。':'尚未提交作文。'}${rows.some(row=>row.skill==='speaking'&&row.answered)?'口语录音已提交。':'尚未提交口语录音；文字提纲不计作口语作答。'}</p><div id="g-result-reviews" class="g-muted">正在读取批改记录…</div></section><div class="g-actions">${link('查看完整学习计划','plan')}</div>`);
    loadSubmissions('g-result-reviews');
  }
  function activeDiagnosticItems(){return diagnosticCheckId?confirmationChecks.find(check=>check.id===diagnosticCheckId)?.items||[]:diagnosticItems;}
  function activeDiagnosticDraft(){const draft=getUi().diagnosticDraft;return draft&&(draft.checkId||null)===diagnosticCheckId?draft:null;}
  function diagnosticPages() {const ordinary=activeDiagnosticItems().filter(item=>!item.audioGroup),audio=activeDiagnosticItems().filter(item=>item.audioGroup),pages=[];for(let i=0;i<ordinary.length;i+=5)pages.push(ordinary.slice(i,i+5));for(const key of new Set(audio.map(item=>item.audioGroup)))pages.push(audio.filter(item=>item.audioGroup===key));return pages;}
  function question(item, answers = {}, number = '') {const id=`g-q-${item.id}`,value=answers[item.id]??'';return `<fieldset class="g-question" data-question-id="${esc(item.id)}"><legend><span class="g-question-number">${esc(number)}</span>${esc(item.prompt)}</legend>${item.instructions||item.sourceInstruction?`<p class="g-item-instruction">${esc(item.instructions||item.sourceInstruction)}</p>`:''}${item.passage?`<div class="g-reading-text compact">${paragraphs(item.passage)}</div>`:''}${item.manual?`<textarea id="${esc(id)}" name="answer:${esc(item.id)}" rows="6" placeholder="写下回答或表达提纲。">${esc(value)}</textarea>`:item.options?.length?`<div class="g-options">${item.options.map((option,i)=>{const v=typeof option==='string'?option:option.value??String(i),label=typeof option==='string'?option:option.label;return `<label><input type="radio" name="answer:${esc(item.id)}" value="${esc(v)}" ${String(value)===String(v)?'checked':''}><span>${esc(label)}</span></label>`;}).join('')}</div>`:`<label class="g-text-answer"><span>${item.maxWords?`不超过 ${item.maxWords} 个词`:'填写答案'}</span><input id="${esc(id)}" name="answer:${esc(item.id)}" value="${esc(value)}" autocomplete="off"></label>`}</fieldset>`;}
  function diagnosticPage() {const saved=activeDiagnosticDraft();if(diagnosisPage<0 && saved && !diagnosisResult){diagnosisAnswers={...saved.answers};diagnosisStartedAt=saved.startedAt;}const pages=diagnosticPages();if(diagnosisResult){const result=diagnosisResult,items=activeDiagnosticItems(),savedRecord=(getUi().practiceResults||[]).find(record=>record.id===result.id)||result,rows=feedbackRows(savedRecord,items),stats=summarizeAnswerFeedback(rows),path=personalPath();layout(`${heading('练习结果',confirmationChecks.find(check=>check.id===diagnosticCheckId)?.title||'本次练习',link('查看今天的练习','growth','primary'))}<section class="g-card"><h2>本次作答</h2><p class="g-result-counts">${countsText(stats)}</p>${savedRecord.audioUnavailable?notice('本次录音未能播放，以下题目没有判分。'):''}${rows.map(row=>renderAnswerFeedback(row,{open:row.status==='wrong',nextTask:nextTaskFor(row,path)})).join('')}</section>${completionStrip(diagnosticCheckId)}${button('再次练习','diagnostic-reset')}`);return;}
    if(diagnosisPage<0){layout(`${heading(diagnosticCheckId?'日常练习':'能力测评',diagnosticCheckId?(confirmationChecks.find(check=>check.id===diagnosticCheckId)?.title||'完成当前题型练习并查看解析。'):'完成后查看具体练习，日常练习后会调整安排。')}<section class="g-card g-diagnostic-intro"><span class="g-pill">测评与练习安排</span><h2>${diagnosticCheckId?esc(confirmationChecks.find(check=>check.id===diagnosticCheckId)?.title||'日常练习'):'完成听、读、写、说测评'}</h2><p>${diagnosticCheckId?'先独立完成本组练习，交卷后查看解析。':'包含词句、阅读、听力与表达任务。遇到不会的题可以留空，按目前水平完成即可。'}</p><div class="g-diagnostic-sections">${['foundation',...SKILLS].filter(skill=>!diagnosticCheckId||activeDiagnosticItems().some(item=>item.skill===skill)).map(skill=>{const count=activeDiagnosticItems().filter(item=>item.skill===skill).length;return `<div><strong>${SKILL_NAMES[skill]}</strong><span>${count?`${count} 道任务`:'后续练习'}</span><small>${skill==='writing'||skill==='speaking'?'提交给老师':'客观题作答'}</small></div>`;}).join('')}</div>${notice(diagnosticCheckId?'先独立完成这一组题，交卷后查看参考答案和解析。':'听力部分请先检查耳机。写作与口语提交给老师；客观题交卷后显示作答结果。')}<div class="g-actions">${button(saved?'继续练习':'开始练习','diagnostic-start','','primary')}${saved?button('从第一组开始','diagnostic-reset'):''}</div></section>`);return;}
    const page=pages[diagnosisPage]||pages[0],firstAudio=page.find(item=>safeAudio(item.audioUrl)),offset=pages.slice(0,diagnosisPage).reduce((n,x)=>n+x.length,0);layout(`${heading(diagnosticCheckId?'日常练习':'能力测评',`第 ${diagnosisPage+1} / ${pages.length} 部分 · 按当前水平完成`)}<div class="g-progress" aria-label="测评进度"><span style="width:${(diagnosisPage+1)/pages.length*100}%"></span></div><form id="g-diagnostic" class="g-card">${firstAudio?`<div class="g-audio-box"><h2>${esc(firstAudio.audioTitle || '听力：志愿者面试')}</h2><p>先阅读题目，再播放录音。完成本组后统一提交。</p><audio controls preload="metadata" src="${esc(safeAudio(firstAudio.audioUrl))}"></audio><p class="g-muted">如果录音无法播放，请稍后重试，不要据此判断听力水平。</p><label class="g-check"><input type="checkbox" name="audioUnavailable" ${activeDiagnosticDraft()?.audioUnavailable?'checked':''}>本次录音无法播放，听力记录为未完成</label></div>`:''}${page.map((item,index)=>question(item,diagnosisAnswers,offset+index+1)).join('')}<div class="g-actions g-between">${button(diagnosisPage?'上一部分':'返回介绍','diagnostic-back')}<button type="submit" class="btn primary" data-g-submit>${diagnosisPage===pages.length-1?'提交练习':'保存并继续'}</button></div></form>`);}

  function foundationVocabulary(parts) {
    if(parts[1]==='vocabulary' && vocabularySets.some(set=>set.id===parts[2])) {
      vocabSet=parts[2]; vocabularyPage(); return;
    }
    location.replace('#library');
  }
  function vocabularyPage() {const set=vocabularySets.find(item=>item.id===vocabSet);if(!set)return;layout(`${heading(set.title,'先看中文提示写英文，再检查拼写和例句。',button('返回训练','vocab-close'))}${lessonSteps(set,'listening')}<form id="g-vocabulary" class="g-card"><p>${esc(set.instructions||'填写单词。完成后查看参考拼写。')}</p>${typeof speechSynthesis!=='undefined'?'<p class="g-muted">可点击“听发音”做拼写练习。发音由浏览器朗读，提交后再查看单词和例句。</p>':''}<div class="g-vocab-grid">${set.items.map((item,index)=>`<label><span>${index+1}. ${esc(item.meaning)}</span>${typeof speechSynthesis!=='undefined'?button('听发音','vocab-audio',`data-index="${index}"`,'ghost small'):''}<input name="vocab:${index}" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(vocabResult?.answers?.[index]||'')}">${vocabResult?`<strong class="${vocabResult.results[index]?'g-correct':'g-incorrect'}">${esc(item.word)}</strong><small>${esc(item.example||'')}</small>`:''}</label>`).join('')}</div><button class="btn primary" type="submit" data-g-submit>检查拼写</button>${vocabResult?notice(`本组 ${vocabResult.correct} / ${set.items.length} 个拼写正确。词汇复习不单独作为听力分数。`):''}</form>`);}

  function workPage(skill,parts,assignmentId=null) {
    const units=workUnits(skill);
    const isSpeaking=skill==='speaking',freeSpeaking=isSpeaking&&!assignmentId&&hasBankHome(host);
    if(parts[1])selectedWork[skill]=parts[1];
    let unit=units.find(item=>item.id===selectedWork[skill]);
    if(assignmentId&&!unit){
      layout(heading(SKILL_NAMES[skill]+'作业','找不到老师指定的题目。请返回班级作业重新打开，若仍打不开，请联系老师。',homeworkBack));
      return;
    }
    if(!unit){
      const measuredStage=buildSkillProfile(normalized())[skill].stage;
      unit=units.find(item=>item.stage===(measuredStage==='foundation'?'supported':measuredStage))||units[0];
    }
    if(!unit){layout(heading(SKILL_NAMES[skill]+'训练','训练材料正在准备。'));return;}
    selectedWork[skill]=unit.id;
    const draft=getUi().workDrafts?.[draftKeyFor(skill,unit.id,assignmentId)]||{};
    if(freeSpeaking&&!parts[1]){
      layout(renderSeasonalSpeakingCatalog(units));bindSeasonalSpeakingCatalog(root);return;
    }
    const guidance=unit.textbook?.studentGuidance||unit.textbook?.studentContext;
    const intro=assignmentId
      ? heading(isSpeaking?'口语作业':'写作作业',isSpeaking?'请把本题的回答录在同一段中。提交后，看到“已交”再离开。':'完成正文后提交，看到“已交”再离开。',homeworkBack)
      : `${heading(isSpeaking?'口语练习':'写作练习',isSpeaking?'按题目录音，或提交文字回答。':'选择题目，写完后提交给老师。',(host.guest?(isSpeaking?(freeSpeaking?link('返回口语题库','speaking'):link('查看口语话题','textbooks/speaking')):''):link('查看学习计划','plan')))}${isSpeaking&&!freeSpeaking?renderSeasonalSpeakingCatalog(units):''}${!isSpeaking?`<div class="g-actions">${link('查看写作题库','writing')}${unit.textbook?link('查看本题与讲解',unit.textbook.route):''}</div>`:''}${unit.textbook&&isSpeaking?`<div class="g-card tb-textbook-source">${host.guest?'':`<p>${esc(unit.textbook.title)} · PDF 第 ${esc(unit.textbook.page)} 页</p>`}${unit.textbook.studentGuidance||unit.textbook.studentContext?`<p>${esc(unit.textbook.studentGuidance||unit.textbook.studentContext)}</p>`:''}${link(host.guest?'返回话题与提示':'回到教材学习页',unit.textbook.route,'secondary small')}${!host.guest&&unit.textbook.adaptationNote?`<details><summary>教材来源与说明</summary><p class="g-muted">${esc(unit.textbook.adaptationNote)}</p></details>`:''}</div>`:unit.textbook||host.guest?'':learningMap(skill)}${isSpeaking?renderTaskRubric(unit,skill,{selfCheck:host.guest}):''}`;
    const selector=assignmentId?'':`<label>选择任务<select id="g-work-select" data-skill="${skill}">${(unit.textbook?[unit]:units.filter(item=>!item.textbook&&(!isSpeaking?writingAssignment(item.id)?.section==='full':true))).map(item=>`<option value="${esc(item.id)}" ${item.id===unit.id?'selected':''}>${esc(stageName(item.stage))} · ${esc(item.title)}</option>`).join('')}</select></label>`;
    const instructions=assignmentId&&unit.seasonalPart===1?[]:unit.instructions;
    const status=assignmentId?'<span id="g-homework-status" role="status" aria-live="polite"></span>':'';
    layout(`${intro}<div class="g-work-layout${isSpeaking?'':' g-writing-desk'}"><aside class="g-card g-work-menu">${selector}<span class="g-pill">${esc(stageName(unit.stage))} · ${unit.minutes||20} 分钟</span><h2>${esc(unit.title)}</h2>${isSpeaking?renderSeasonalSpeakingBadge(unit):''}<p class="g-work-prompt">${esc(unit.prompt)}</p>${unit.chart?.src?`<a href="${esc(unit.chart.src)}" target="_blank" rel="noopener"><img style="display:block;width:100%;height:auto" alt="${esc(unit.chart.title)}" src="${esc(unit.chart.src)}">放大图表</a>`:''}${unit.promptCn?`<p class="g-muted">${esc(unit.promptCn)}</p>`:''}${assignmentId&&guidance?`<p>${esc(guidance)}</p>`:""}${logicChain(unit)}${unit.questions?.length?list(unit.questions):''}${instructions?.length?list(instructions):''}${unit.followUps?.length?`<h3>${unit.seasonalPart===2?'Part 3':'继续想一想'}</h3>${list(unit.followUps)}`:''}<details><summary>需要提示时展开</summary>${list(unit.scaffold)}</details>${unit.model||unit.modelParagraph||unit.modelAnswer?`<details><summary>完成后再读参考表达</summary>${paragraphs(unit.model||unit.modelParagraph||unit.modelAnswer)}${unit.modelTranslation?`<div class="g-model-translation">${paragraphs(unit.modelTranslation)}</div>`:''}</details>`:''}${isSpeaking?'':`<details><summary>评分标准与写作指导</summary>${renderTaskRubric(unit,skill,{selfCheck:host.guest})}${unit.writingGuidance?renderWritingGuidance(unit.writingGuidance):''}</details>`}</aside>
      <form id="g-work"${assignmentId?` data-assignment="${esc(assignmentId)}"`:''} class="g-card" data-skill="${skill}" data-unit="${esc(unit.id)}"><div class="g-card-top"><h2>${isSpeaking?'我的表达':'我的草稿'}</h2><span id="g-draft-state" class="g-muted" aria-live="polite">${draft.updatedAt?'已保存草稿':''}</span></div>${isSpeaking?`<div class="g-speaking-tools"><div class="g-timer"><strong id="g-speech-timer">00:00</strong><span id="g-timer-label">计时</span></div><div class="g-actions">${button('准备 1 分钟','timer', 'data-seconds="60"')}${button(`作答 ${unit.speakingSeconds||120} 秒`,'timer',`data-seconds="${unit.speakingSeconds||120}"`)}${button('暂停计时','timer-stop')}</div><div class="g-recorder"><div class="g-actions">${button('开始录音','record-start','','red')}${button('结束录音','record-stop','disabled')}${button('下载录音','record-download',recordingBlob&&recordingTask===unit.id?'':'disabled')}</div><p id="g-record-status" class="g-muted" aria-live="polite">单次录音约 4 分 55 秒自动结束，可提前结束并试听。</p><div id="g-record-playback">${recordingUrl&&recordingTask===unit.id?`<audio controls src="${esc(recordingUrl)}"></audio>`:''}</div></div></div>`:''}<label class="g-work-editor">${isSpeaking?(assignmentId?'回答提纲（选填）':'文字回答或提纲'):'正文'}<textarea name="response" rows="16" maxlength="16000" placeholder="${isSpeaking?'写下你的回答或关键词…':'在这里开始写作…'}">${esc(draft.response||'')}</textarea></label><div class="g-editor-meta"><span id="g-word-count">${wordCount(draft.response)} 词</span><span>${unit.wordTarget?(unit.wordTarget.max?`建议 ${unit.wordTarget.min}–${unit.wordTarget.max} 词`:`至少 ${unit.wordTarget.min} 词`):''}</span></div><fieldset class="g-self-check" ${unit.rubric?.length?'':'hidden'}><legend>${host.guest?'自我检查':'提交前检查'}</legend>${(unit.rubric||[]).map((rubric,index)=>`<label><input type="checkbox" name="check:${index}" ${draft.selfCheck?.includes(index)?'checked':''}><span><strong>${esc(rubric.name)}</strong><small>${esc(rubric.description)}</small></span></label>`).join('')}</fieldset>${isSpeaking?`<label class="share-recording"><input type="checkbox" name="attachAudio" ${recordingBlob&&recordingTask===unit.id?'':'disabled'}>随作业提交这段录音</label>`:''}<div class="g-actions"><button type="submit" class="btn primary" data-g-submit>${host.teacherPreview?'预览提交':'提交给老师'}</button><span class="g-muted">${host.teacherPreview?'教师预览不计入学生档案。':''}</span></div>${status}<p id="g-work-error" class="g-form-error" role="alert"></p></form></div>${!assignmentId&&!unit.writingGuidance?lessonSteps(unit,skill):''}${assignmentId||host.guest?'':`<section class="g-card"><h2>我的作品与反馈</h2><div id="g-submissions" class="g-muted">正在读取作品记录…</div></section>`}`);
    if(host.canPrint){
      const sections=[{paragraphs:[unit.prompt,unit.promptCn,...(unit.instructions||[])],questions:unit.questions}];
      if(unit.wordTarget)sections[0].paragraphs.push(unit.wordTarget.max?'建议 '+unit.wordTarget.min+'–'+unit.wordTarget.max+' 词':'至少 '+unit.wordTarget.min+' 词');
      if(unit.seasonalPart===2)sections[0].title='Part 2';
      if(unit.followUps?.length)sections.push({title:unit.seasonalPart===2?'Part 3':'Follow-up questions',questions:unit.followUps});
      attachPromptPrint(root.querySelector('#g-work')?.parentElement?.querySelector('h2')||root.querySelector('h1')?.parentElement,{title:unit.title_en||unit.title,image:unit.chart,sections});
    }
    if(isSpeaking&&assignmentId){
      root.querySelector('#g-record-status').textContent='录音将在 4 分 55 秒左右自动结束。提交前可试听或下载，重新录音会替换上一段。';
      if(recordingTask===unit.id&&recordingBlob?.size)root.querySelector('[name=attachAudio]').checked=true;
    }
    if(isSpeaking&&!assignmentId&&!freeSpeaking)bindSeasonalSpeakingCatalog(root);if(!host.guest&&!assignmentId)loadSubmissions('g-submissions',false,skill);}

  async function loadSubmissions(target,feedbackOnly=false,skill=null,poll=false) {const token=renderToken,expectedOwner=ownerId;if(!poll)submissionPollCount=0;try{const response=await host.getSubmissions?.();if(token!==renderToken||expectedOwner!==accountId())return;submissionsCache=Array.isArray(response)?response:response?.submissions||[];const matching=submissionsCache.filter(row=>(!skill||row.skill===skill)&&(!feedbackOnly||row.feedback||row.review?.comment||row.machineStatus));const changed=matching.some(row=>row.machineStatus==='completed'&&submissionStates.get(row.id)!=='completed');for(const row of matching)submissionStates.set(row.id,row.machineStatus);if(changed&&host.refreshGrowth){await host.refreshGrowth();if(token!==renderToken||expectedOwner!==accountId())return;}const rows=matching.slice(0,feedbackOnly?4:12),container=root?.querySelector(`#${target}`);if(!container)return;container.innerHTML=rows.length?rows.map(row=>`<article class="g-submission"><div class="g-card-top"><h3>${esc(row.title||row.prompt||'练习作品')}</h3><span class="g-pill ${row.machineStatus==='completed'||row.feedback?'green':''}">${row.machineStatus==='completed'?'已批改':row.feedback?'已复核':'已保存'}</span></div><p class="g-muted">${esc(SKILL_NAMES[row.skill]||row.skill)} · ${dateText(row.createdAt||row.submittedAt)}</p>${renderMachineReview(row,{admin:false}).replace(/data-account-action="submission-refresh"/g,'data-g-action="refresh-submissions"')}${row.feedback||row.review?.comment?`<div class="g-teacher-feedback"><h4>教师复核</h4><blockquote>${esc(row.feedback||row.review.comment)}</blockquote></div>`:''}${row.text||row.response?`<details><summary>查看已提交内容</summary><div class="g-submission-text">${paragraphs(row.text||row.response)}</div></details>`:''}${row.audioId?`<audio controls preload="none" src="/api/audio/${esc(row.audioId)}"></audio>`:''}${([...workUnits('writing'),...workUnits('speaking')].some(unit=>unit.id===(row.taskId||row.materialId))||/^textbook:[a-z0-9:-]+$/i.test(row.taskId||row.materialId||''))?button('按建议修改','revise',`data-submission="${esc(row.id)}"`,'secondary small'):''}</article>`).join(''):`<div class="g-empty"><h3>还没有提交作品</h3><p>完成写作或口语任务后，这里会显示批改状态和修改建议。</p></div>`;const pending=matching.some(row=>['queued','processing'].includes(row.machineStatus));clearTimeout(submissionPollTimer);if(pending&&submissionPollCount<15){submissionPollTimer=setTimeout(()=>{if(token!==renderToken||expectedOwner!==accountId())return;submissionPollCount++;loadSubmissions(target,feedbackOnly,skill,true);},4000);}else if(pending){container.insertAdjacentHTML('beforeend',notice('批改仍在进行，可以先继续其他练习，稍后刷新查看。'));}if(changed&&activeRoute==='plan'&&!document.activeElement?.closest?.('form')&&!busy){planPage();}}catch(error){if(token!==renderToken||expectedOwner!==accountId())return;const container=root?.querySelector(`#${target}`);if(container)container.textContent='作品记录暂时无法读取，请稍后刷新。';}}

  function semesterDates() {const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));const year=Number(parts.year),month=Number(parts.month);return {start:month>=9?`${year}-09-01`:month>=2?`${year}-02-01`:`${year-1}-09-01`,end:`${parts.year}-${parts.month}-${parts.day}`};}
  function reportPage() {reportDates ||= semesterDates();let report;try{report=buildSemesterReport(normalized(),reportDates);}catch(error){layout(`${heading('学习报告','按时间查看实际练习、作品与反馈。')}${reportFilters()}${notice(error.message,'error')}`);return;}layout(`${heading('学习报告','按日期汇总练习、作品和批改结果；未测项目显示“—”。',`${button('导出记录','report-export')}${button('打印 / 保存 PDF','report-print','','primary')}`)}${reportFilters()}<article id="g-report-content"><header class="g-print-brand"><strong>SLS · 学习报告</strong><span>育木成林，爱国荣校</span></header><section class="g-card g-report-intro"><div><h2>${esc(report.student.name||'我的学习记录')}</h2><p>${esc([report.student.grade,report.student.className].filter(Boolean).join(' · '))}</p><p>${esc(report.period.start)} — ${esc(report.period.end)}</p></div><div><span>个人目标</span><strong>${report.goals.overall?report.goals.overall.toFixed(1):'未设置'}</strong><p>目标日期 ${esc(report.goals.targetDate||'未设置')}</p></div></section><div class="g-report-totals">${[['完成练习',report.totals.attempts,'次'],['学习材料',report.totals.materials,'份'],['记录用时',Math.round(report.totals.minutes),'分钟'],['学习日期',report.totals.activeDays,'天']].map(([name,value,unit])=>`<div><span>${name}</span><strong>${value} <small>${unit}</small></strong></div>`).join('')}</div><section class="g-card"><h2>各项进展</h2><div class="g-table-wrap"><table><thead><tr><th>项目</th><th>训练阶段</th><th>练习次数</th><th>独立新材料</th><th>独立答对题数</th><th>自动批改</th><th>教师复核</th></tr></thead><tbody>${SKILLS.map(skill=>{const row=report.skills[skill];return `<tr><th>${SKILL_NAMES[skill]}</th><td>${row.missingEvidence?'尚无记录':esc(row.stageName)}</td><td>${row.attempts}</td><td>${row.independentMaterials}</td><td>${rawCount(row.independentCorrect,row.independentItems)}</td><td>${row.machineReviews||0}</td><td>${row.teacherReviews}</td></tr>`;}).join('')}</tbody></table></div><p class="g-muted">使用过提示、重复材料和独立完成的新材料分别记录。</p></section><section class="g-card"><h2>目标达成记录</h2><div class="g-table-wrap"><table><thead><tr><th>项目</th><th>个人目标</th><th>有效成绩</th><th>状态</th></tr></thead><tbody>${['overall',...SKILLS].map(skill=>{const row=report.attainment[skill];return `<tr><th>${skill==='overall'?'总分':SKILL_NAMES[skill]}</th><td>${row.target===null?'—':row.target.toFixed(1)}</td><td>${row.current===null?'—':row.current.toFixed(1)}</td><td>${esc(statusNames[row.status]||row.status)}</td></tr>`;}).join('')}</tbody></table></div><p class="g-muted">此处显示老师确认的模考或正式考试成绩。</p></section><div class="g-report-skills">${SKILLS.map(skill=>{const row=report.skills[skill],next=nextTaskFor({skill});return `<section class="g-card"><h2>${SKILL_NAMES[skill]} · 下一步</h2>${row.dimensions.length?list(row.dimensions.map(d=>`${dimensionNames[d.dimension]||d.dimension}：答对 ${d.correct} / ${d.total} 题。`)):'<p>本期没有客观题作答。</p>'}${next?`<p>接下来练：${esc(next.title)}</p>`:''}${row.feedback.map(f=>`<blockquote><p>${esc(f.comment)}</p><cite>${esc(f.source==='machine'?'自动批改':f.reviewerName||'教师反馈')} · ${esc(f.date)}</cite></blockquote>`).join('')}${row.reviewPending?`<p>${row.reviewPending} 份作品等待批改。</p>`:''}</section>`;}).join('')}</div><section class="g-card"><h2>练习记录</h2>${report.totals.attempts?`<div class="g-table-wrap"><table><thead><tr><th>日期</th><th>项目</th><th>材料</th><th>完成方式</th><th>结果</th></tr></thead><tbody>${SKILLS.flatMap(skill=>report.skills[skill].timeline.map(row=>({...row,skill}))).sort((a,b)=>b.date.localeCompare(a.date)).map(row=>`<tr><td>${esc(row.date)}</td><td>${SKILL_NAMES[row.skill]}</td><td>${esc(materialTitle(row.materialId))}</td><td>${row.supported?'有提示':row.seenBefore?'复习':'独立新材料'}</td><td>${row.total?`${row.correct} / ${row.total}`:row.reviewed?'已反馈':'待反馈'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="g-muted">所选日期内还没有保存的练习。</p>'}</section><p class="g-report-note">${esc(report.notice)}</p></article>`);}
  function reportFilters() {return `<form id="g-report-filter" class="g-card g-report-filter g-no-print"><label>开始日期<input name="start" type="date" value="${esc(reportDates.start)}" required></label><label>结束日期<input name="end" type="date" value="${esc(reportDates.end)}" required></label><button type="submit" class="btn secondary">更新报告</button></form>`;}
  function materialTitle(id) {for(const rows of Object.values(allBanks())){if(Array.isArray(rows)){const found=rows.find(row=>row.id===id);if(found)return found.titleCn||found.title;}}return id;}

  function collectAnswers(form) {const answers={};for(const [name,value] of new FormData(form)){if(name.startsWith('answer:'))answers[name.slice(7)]=String(value);}return answers;}
  function currentRecordingTaskId(){return root?.querySelector('#g-adaptive')?.dataset.recordingKey||currentWork()?.unit.id||null;}
  function currentWork(form=root?.querySelector('#g-work')) {if(!form)return null;const skill=form.dataset.skill,units=workUnits(skill);return {form,skill,unit:units.find(item=>item.id===form.dataset.unit)};}
  function workDraft(form) {return {response:form.querySelector('[name=response]').value,selfCheck:[...form.querySelectorAll('[name^="check:"]:checked')].map(el=>Number(el.name.slice(6))),updatedAt:Date.now()};}
  function queueWorkDraft(form) {const work=currentWork(form);if(!work||ownerId!==accountId())return;const draft=workDraft(form),key=draftKeyFor(work.skill,work.unit.id,form.dataset.assignment),expectedOwner=ownerId,generation=disposedGeneration;draft.lastSubmissionId=getUi().workDrafts?.[key]?.lastSubmissionId||null;savingDraft=savingDraft.then(async()=>{if(expectedOwner!==accountId()||generation!==disposedGeneration)return;await saveUi({workDrafts:{...getUi().workDrafts,[key]:{...getUi().workDrafts?.[key],...draft}}},expectedOwner);if(root?.querySelector('#g-work')?.dataset.unit===work.unit.id){const el=root.querySelector('#g-draft-state');if(el)el.textContent='草稿已保存';}}).catch(()=>{if(expectedOwner!==accountId()||generation!==disposedGeneration)return;const el=root?.querySelector('#g-draft-state');if(el)el.textContent='草稿未保存，请重试';});return savingDraft;}
  function scheduleDraft(form) {clearTimeout(draftTimer);const status=root?.querySelector('#g-draft-state');if(status)status.textContent='正在保存草稿…';draftTimer=setTimeout(()=>queueWorkDraft(form),800);}

  async function submitDiagnostic(form) {const expectedOwner=ownerId,generation=disposedGeneration,view=renderToken;Object.assign(diagnosisAnswers,collectAnswers(form));const pages=diagnosticPages();const unavailable=form.elements.audioUnavailable?.checked??activeDiagnosticDraft()?.audioUnavailable??false;await saveUi({diagnosticDraft:{checkId:diagnosticCheckId,answers:diagnosisAnswers,page:diagnosisPage+1,startedAt:diagnosisStartedAt,audioUnavailable:unavailable}});if(view!==renderToken)return;if(diagnosisPage<pages.length-1){diagnosisPage+=1;diagnosticPage();return;}const check=confirmationChecks.find(item=>item.id===diagnosticCheckId),items=unavailable?activeDiagnosticItems().filter(item=>item.skill!=='listening'):activeDiagnosticItems(),result=scoreDiagnostic(items,diagnosisAnswers,{id:uid(),finishedAt:Date.now()});result.kind='daily_practice';result.checkId=diagnosticCheckId;let profile=normalized();const scored=result.results.filter(row=>row.scored),dimensions={};for(const row of scored){dimensions[row.dimension]||={correct:0,total:0};dimensions[row.dimension].total++;dimensions[row.dimension].correct+=row.correct?1:0;}const family=check?.materialFamilyId||check?.id,previouslySeen=profile.evidence.some(row=>row.materialFamilyId===family||row.materialId===check?.id)||profile.diagnostics.some(d=>(d.results||[]).some(row=>row.materialFamilyId===family));if(check&&['reading','listening'].includes(check.skill)&&scored.length&&scored.every(row=>row.answered)&&!unavailable){profile=recordEvidence(profile,{id:result.id,skill:check.skill,materialId:check.id,materialFamilyId:family,stage:check.stage,finishedAt:result.finishedAt,correct:scored.filter(row=>row.correct).length,total:scored.length,supported:false,seenBefore:previouslySeen,minutes:Math.max(0,(Date.now()-(diagnosisStartedAt||Date.now()))/60000),dimensions,mode:'practice'});await save(profile);}await saveUi({diagnosticDraft:null,practiceResults:[...(getUi().practiceResults||[]),{...result,audioUnavailable:unavailable,supported:false,seenBefore:previouslySeen,title:check?.title||'日常练习',materialId:check?.id,materialFamilyId:family,skill:check?.skill,items:items.map(item=>({id:item.id,prompt:item.prompt,answers:item.answers,explanation:item.explanation,evidence:item.evidence,source:item.source,transformation:item.transformation,options:item.options}))}].slice(-100)},expectedOwner);if(view!==renderToken)return;diagnosisResult=result;diagnosisPage=-1;diagnosticPage();}

  function completionStrip(completedId){const next=personalPath().steps?.find(step=>step.materialId!==completedId);return `<section class="g-completion-strip"><ol><li class="done">1 作答已保存</li><li>2 查看解析或批改建议</li><li>3 继续下一项</li></ol><div><p>先查看本次作答，再继续其他任务。</p>${next?button(`下一项：${next.title}`,'path-step',`data-step-id="${esc(next.id)}"`,'secondary'):link('返回今天的练习','growth')}</div></section>`;}
  async function verifyHomework(id,skill,unitId,eventId) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    try {
      if(id.startsWith('remote:')){
        const r=await bankFetch('/api/attempts?id='+encodeURIComponent(eventId),{cache:'no-store',signal:controller.signal});
        if(!r.ok)return false;
        const {attempt:a}=await r.json();
        return a?.id===eventId&&a.homework===id.slice(7)&&a.type===skill&&a.unitId===unitId&&a.status==='submitted'&&
          (skill==='speaking'?a.recording?.bytes>0&&!!a.recording.url:!!a.submissionText?.trim());
      }
      const res=await bankFetch('/api/class-homework?assignment='+encodeURIComponent(id),{cache:'no-store',signal:controller.signal});
      if(!res.ok)return false;
      const {assignments}=await res.json();
      return Array.isArray(assignments)&&assignments.some(item=>item?.id===id&&item.subject===skill&&item.unitId===unitId&&item.done===true);
    }catch{return false;}
    finally{clearTimeout(timer);}
  }
  async function submitWork(form) {
    if(!form.dataset.assignment)return sendWork(form);
    const buttons=[...form.querySelectorAll('[data-g-action="record-start"],[name=attachAudio]')].filter(el=>!el.disabled);
    const editor=form.querySelector('[name=response]');
    for(const button of buttons)button.disabled=true;
    if(editor)editor.readOnly=true;
    try {return await sendWork(form);}
    finally {
      for(const button of buttons)button.disabled=false;
      if(editor)editor.readOnly=false;
    }
  }
  async function sendWork(form) {const expectedOwner=ownerId,generation=disposedGeneration,view=renderToken;const {skill,unit}=currentWork(form),draft=workDraft(form);
    const attachAudio=Boolean(form.elements.attachAudio?.checked);
    if (skill==='speaking' && recorder?.state==='recording') throw Error('请先结束录音。');
    const audio=skill==='speaking'&&attachAudio&&recordingTask===unit.id&&recordingBlob?.size?recordingBlob:null;
    const classAssignmentId=host.homeworkId?.(skill,unit.id);
    if((form.dataset.assignment||null)!==(classAssignmentId||null))throw Error('作业已变更，请从班级作业重新打开本题。');
    const draftKey=draftKeyFor(skill,unit.id,classAssignmentId);
    if (skill==='speaking'&&classAssignmentId&&!audio) throw Error('请先录音，并勾选随作业提交录音。');
    if (attachAudio&&!audio) throw Error('录音尚未准备好，请稍后重试。');
    if (audio?.size>5*1024*1024) throw Error('录音超过 5 MB，请缩短后重录。');
    if (!draft.response.trim()&&!audio) throw Error(skill==='speaking'?'请填写文字，或勾选要提交的录音。':'请先填写正文。');if(!host.guest&&!host.submitWork)throw Error('作品提交功能暂未连接，请稍后重试。');clearTimeout(draftTimer);await savingDraft;if(expectedOwner!==accountId()||generation!==disposedGeneration)throw Error('账号已切换。');const body={skill,title:unit.title,prompt:unit.prompt,materialId:unit.id,taskId:unit.id,stage:unit.stage,response:draft.response,text:draft.response,selfCheck:draft.selfCheck,parentId:draft.lastSubmissionId||getUi().workDrafts?.[draftKey]?.lastSubmissionId||null};if(audio){body.audioBlob=audio;}await saveUi({workDrafts:{...getUi().workDrafts,[draftKey]:{...getUi().workDrafts?.[draftKey],...draft}}},expectedOwner);if(host.guest){
    // Self-checks and optional notes do not identify a new recording.
    const identity=classAssignmentId?{classAssignmentId,skill,taskId:unit.id,...(audio?{audioBlob:audio}:{response:draft.response})}:body;
    const prepared=await prepareSubmission(identity,draftKey);
    const id=prepared.clientSubmissionId;
    const sameOwner=()=>expectedOwner===accountId()&&generation===disposedGeneration;
    const stillCurrent=()=>view===renderToken&&sameOwner()&&(!classAssignmentId||
      (audio?recordingBlob===audio&&recordingTask===unit.id:form.querySelector('[name=response]').value===draft.response));
    if(classAssignmentId&&!stillCurrent())return;
    const status=form.querySelector('#g-homework-status');
    // Retrying a receipt must not create another attempt or re-upload the same audio.
    const retry=classAssignmentId&&homeworkUpload?.assignment===classAssignmentId&&homeworkUpload.id===id;
    if(!retry){
      if(status)status.textContent='正在提交…';
      try {
        await host.recordActivity({id,type:skill,unitId:unit.id,title:unit.title,status:'submitted',items:[],
          ...(classAssignmentId&&!classAssignmentId.startsWith('remote:')?{classAssignmentId}:{}),
          durationSec:Math.floor((Date.now()-studyStartedAt)/1000),durationMeasured:true,submissionText:draft.response||''});
      }catch(error){
        if(status)status.textContent='提交尚未确认，请保留此页重试。';
        if(error.retryId&&sameOwner()){
          const drafts=getUi().workDrafts||{};
          await saveUi({workDrafts:{...drafts,[draftKey]:{...drafts[draftKey],submissionAttemptId:error.retryId}}},expectedOwner);
        }
        throw error;
      }
      if(!sameOwner())return;
      if(classAssignmentId)homeworkUpload={assignment:classAssignmentId,id,uploaded:false};
    }
    if(audio&&(!retry||!homeworkUpload.uploaded)){
      if(status)status.textContent='正在上传录音，请保持页面打开…';
      try {await host.uploadRecording(id,audio);}
      catch(error){
        if(status)status.textContent='录音上传未完成，请保留此页。';
        throw Error((classAssignmentId?'录音尚未交齐。':'作业已保存，录音未传完。')+'请保留此页，再点一次提交。'+(error?.message?'（'+error.message+'）':''));
      }
      if(!sameOwner())return;
      if(classAssignmentId&&homeworkUpload?.id===id)homeworkUpload.uploaded=true;
    }
    if(!stillCurrent())return;
    const draftState=root?.querySelector('#g-draft-state');
    if(classAssignmentId){
      if(status)status.textContent='正在核对班级作业回执…';
      const confirmed=await verifyHomework(classAssignmentId,skill,unit.id,id);
      if(!stillCurrent())return;
      if(!confirmed){
        if(status)status.textContent='作业回执待确认';
        throw Error((audio?'录音':'正文')+'已上传，暂时未查到本题的作业回执。请保留此页，再点一次提交核对回执。');
      }
      if(audio)protectRecording(false);
      if(status)status.innerHTML='<strong class="g-pill green">已交</strong> '+homeworkBack;
      if(draftState)draftState.textContent='班级作业 · 已交';
      message((audio?'录音':'正文')+(classAssignmentId.startsWith('remote:')?'已交，正在同步到本班作业。':'已交，班级作业已确认。'));
      return;
    }
    if(draftState)draftState.textContent='练习已保存';
    if(!host.teacherPreview && (audio||hasBankHome(host))){
      const report=document.createElement('a');
      report.href=skill==='speaking'?receiptLink(prepared.clientSubmissionId):'/writing/week.html?attempt='+encodeURIComponent(prepared.clientSubmissionId);
      report.textContent=audio?'查看录音评分':'查看已交作答';
      if(draftState)draftState.append(' · ',report);
    }
    if(hasBankHome(host)&&draftState){
      const bank=document.createElement('a');
      const ideas=unit.textbook?.route.startsWith('textbook/ideas/');
      bank.href=skill==='speaking'?'#speaking':ideas?'#writing/ideas':'#writing';
      bank.textContent=skill==='speaking'?'返回口语题库':ideas?'返回观点库':'返回写作题库';
      draftState.append(' · ',bank);
    }
    message(host.teacherPreview?'已完成教师预览。':audio?'录音已交，老师发布后可查看评分。':'文字回答已提交。');
    return;
  }
  const prepared=await prepareSubmission(body,draftKey);if(expectedOwner!==accountId()||generation!==disposedGeneration)return;const profile=normalized();const submitted=await host.submitWork(prepared);if(expectedOwner!==accountId()||generation!==disposedGeneration)throw Error('账号已切换。');const submission=submitted?.submission||submitted;await save(recordEvidence(profile,{id:submission?.id||uid(),skill,materialId:unit.id,materialFamilyId:unit.materialFamilyId||unit.id,stage:unit.stage,finishedAt:Date.now(),correct:0,total:0,supported:true,seenBefore:profile.evidence.some(item=>item.materialId===unit.id||item.materialFamilyId===(unit.materialFamilyId||unit.id)),minutes:Math.max(0,(Date.now()-studyStartedAt)/60000)}));await saveUi({workDrafts:{...getUi().workDrafts,[`${skill}:${unit.id}`]:{...getUi().workDrafts?.[`${skill}:${unit.id}`],...draft,updatedAt:Date.now(),lastSubmissionId:submission?.id}}});if(view!==renderToken)return;studyStartedAt=Date.now();const draftState=root?.querySelector('#g-draft-state');if(draftState)draftState.textContent='草稿已保存';message('作品已提交给老师。收到反馈后可按建议修改。');const messageBox=root?.querySelector('#growth-message');if(messageBox)messageBox.insertAdjacentHTML('beforeend',completionStrip(unit.id));loadSubmissions('g-submissions',false,skill);}

  async function onSubmit(event) {event.preventDefault();const form=event.target;await act(async()=>{if(form.id==='g-adaptive'){await submitAdaptiveForm(form);}else if(form.id==='g-goals'){const data=new FormData(form);const number=name=>data.get(name)===''?null:Number(data.get(name));await save({...normalized(),goals:normalizeGoals({overall:number('overall'),skills:Object.fromEntries(SKILLS.map(skill=>[skill,number(skill)])),targetDate:data.get('targetDate'),weeklyMinutes:number('weeklyMinutes')})});message('个人目标已保存，学习计划已更新。');}else if(form.id==='g-diagnostic')await submitDiagnostic(form);else if(form.id==='g-work')await submitWork(form);else if(form.id==='g-report-filter'){const data=new FormData(form);reportDates={start:data.get('start'),end:data.get('end')};reportPage();}else if(form.id==='g-lesson'){const data=new FormData(form),notes={...getUi().lessonNotes},key=form.dataset.lessonKey;notes[key]={responses:Object.fromEntries([...data].filter(([name])=>name.startsWith('lesson:'))),updatedAt:Date.now()};await saveUi({lessonNotes:notes});message('分步练习已保存。对照检查要点修改，再完成本节任务。');}else if(form.id==='g-vocabulary'){const set=vocabularySets.find(item=>item.id===vocabSet),data=new FormData(form),answers=set.items.map((_,i)=>String(data.get(`vocab:${i}`)||'')),results=set.items.map((item,i)=>answers[i].trim().toLowerCase()===item.word.toLowerCase());const signature=JSON.stringify([set.id,answers]);
const attemptId=vocabReceipt?.signature===signature?vocabReceipt.id:uid();
vocabReceipt={id:attemptId,signature};
try{await host.recordActivity({id:attemptId,type:'vocabulary',durationSec:Math.floor((Date.now()-studyStartedAt)/1000),durationMeasured:true,unitId:'ext-words-'+set.id,title:set.title,items:set.items.map((q,i)=>({
 questionId:String(i),prompt:q.meaning,answer:answers[i],expected:q.word,correct:results[i],skill:'词汇拼写'}))});}
catch(error){if(error.retryId)vocabReceipt={id:error.retryId,signature};throw error;}
vocabResult={answers,results,correct:results.filter(Boolean).length};
await saveUi({vocabularyAttempts:[...(getUi().vocabularyAttempts||[]).filter(r=>r.id!==attemptId),{id:attemptId,setId:set.id,finishedAt:Date.now(),correct:vocabResult.correct,total:set.items.length}].slice(-200)});vocabularyPage();}});}
  function onInput(event) {const adaptiveForm=event.target.closest('#g-adaptive');if(adaptiveForm){scheduleAdaptiveDraft(adaptiveForm);return;}const form=event.target.closest('#g-work');if(form){if(form.dataset.assignment&&form.dataset.skill==='writing'&&event.target.name==='response')pendingHomework('正文已修改，待提交。');const count=root.querySelector('#g-word-count');if(count)count.textContent=`${wordCount(form.querySelector('[name=response]').value)} 词`;scheduleDraft(form);}}
  async function onChange(event) {const el=event.target;if(el.closest('#g-adaptive'))scheduleAdaptiveDraft(el.closest('#g-adaptive'));if(el.dataset.planCheck){try{await saveUi({planChecks:{...getUi().planChecks,[el.dataset.planCheck]:el.checked}});}catch{el.checked=!el.checked;message('任务标记未能保存，请重试。',true);}}if(el.id==='g-work-select'){clearTimeout(draftTimer);const form=root.querySelector('#g-work');if(form){const work=currentWork(form);await saveUi({workDrafts:{...getUi().workDrafts,[`${work.skill}:${work.unit.id}`]:workDraft(form)}});}location.hash=`${el.dataset.skill}/${encodeURIComponent(el.value)}`;}if(el.closest('#g-work')&&el.type==='checkbox')scheduleDraft(el.closest('#g-work'));}
  async function onClick(event) {const el=event.target.closest('[data-g-action]');if(!el)return;const action=el.dataset.gAction;await act(async()=>{if(action==='refresh-submissions'){if(host.refreshGrowth)await host.refreshGrowth();const target=root?.querySelector('#g-submissions')?'g-submissions':root?.querySelector('#g-plan-reviews')?'g-plan-reviews':root?.querySelector('#g-result-reviews')?'g-result-reviews':'g-feedback-list';await loadSubmissions(target,target==='g-feedback-list',target==='g-submissions'?activeRoute:null);}else if(action==='adaptive-start'){await startAdaptive();}else if(action==='adaptive-save'){const form=root?.querySelector('#g-adaptive');if(form){await queueAdaptiveDraft(form);message('本组作答已保存，可以稍后继续。');}}else if(action==='adaptive-reset'){adaptiveSession=null;adaptiveCompletedResult=null;adaptiveEntry=true;adaptiveForceNew=true;await saveUi({adaptiveDraft:null,adaptiveResponseDraft:null});adaptivePage();}else if(action==='path-step'){const currentPath=personalPath(),step=[...(currentPath.steps||[]),...(currentPath.nextCheck?.tasks||[])].find(item=>item.id===el.dataset.stepId);if(!step)throw Error('学习计划已更新，请刷新后再选择任务。');const material=learningMaterials.find(item=>item.id===step.materialId);if(material?.sourceKind==='original_reviewed'){await host.startExam([material.originalId||step.materialId],'practice');return;}if(step.route){location.hash=step.route;return;}if(step.materialId&&['reading','listening'].includes(step.skill)){await host.startExam([step.materialId],'practice');return;}throw Error('这项任务需要老师补充材料。');}else if(action==='task'){const task=buildLearningPlan(normalized(),{banks:allBanks()}).weeklyTasks.find(item=>item.id===el.dataset.taskId);if(!task)return;if(task.type==='diagnostic'){location.hash='diagnostic';return;}if(task.material?.route){location.hash=task.material.route;return;}if(task.materialId&&['reading','listening'].includes(task.skill)){await host.startExam([task.materialId],'practice');return;}location.hash=routeForSkill(task.skill,task.stage);}else if(action==='diagnostic-start'){const draft=activeDiagnosticDraft();diagnosisPage=Math.min(draft?.page||0,diagnosticPages().length-1);diagnosisStartedAt=draft?.startedAt||Date.now();diagnosisAnswers={...draft?.answers};diagnosticPage();}else if(action==='diagnostic-reset'){diagnosisPage=-1;diagnosisResult=null;diagnosisAnswers={};await saveUi({diagnosticDraft:null});diagnosticPage();}else if(action==='diagnostic-back'){const form=root.querySelector('#g-diagnostic');if(form)Object.assign(diagnosisAnswers,collectAnswers(form));diagnosisPage--;diagnosticPage();}else if(action==='vocab-open'){vocabSet=el.dataset.set;vocabResult=null;vocabReceipt=null;studyStartedAt=Date.now();vocabularyPage();}else if(action==='vocab-audio'){const set=vocabularySets.find(item=>item.id===vocabSet),word=set?.items[Number(el.dataset.index)]?.word;if(word&&typeof speechSynthesis!=='undefined'){speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(word);utterance.lang='en-GB';utterance.rate=.85;utterance.onerror=()=>message('当前设备暂时无法朗读，可先做词义与拼写练习。',true);speechSynthesis.speak(utterance);}}else if(action==='vocab-close'){vocabSet=null;vocabResult=null;location.href='/vocab/';}else if(action==='report-print'){window.print();}else if(action==='report-export'){download(`SLS_成长报告_${reportDates.start}_${reportDates.end}.json`,{...buildSemesterReport(normalized(),reportDates)});}else if(action==='timer'){startTimer(Number(el.dataset.seconds));}else if(action==='timer-stop'){clearInterval(speechTimer);speechTimer=null;}else if(action==='revise'){const row=submissionsCache.find(item=>item.id===el.dataset.submission);if(!row)return;const id=row.taskId||row.materialId,key=`${row.skill}:${id}`;await saveUi({workDrafts:{...getUi().workDrafts,[key]:{response:row.text||row.response||'',selfCheck:[],lastSubmissionId:row.id,updatedAt:Date.now()}}});const target=`${row.skill}/${id}`;if(location.hash.slice(1)===target)workPage(row.skill,[row.skill,id]);else location.hash=target;}else if(action==='record-start'){await startRecording();}else if(action==='record-stop'){stopRecording();}else if(action==='record-download'&&recordingBlob){download(`SLS_口语练习.${recordingBlob.type.includes('mp4')?'m4a':recordingBlob.type.includes('ogg')?'ogg':'webm'}`,recordingBlob);}});}
  function startTimer(seconds) {
    clearInterval(speechTimer);
    timerRemaining=timerTotal=seconds;
    const deadline=performance.now()+seconds*1000;
    const update=()=>{
      const el=root?.querySelector('#g-speech-timer');
      if(el)el.textContent=String(Math.floor(timerRemaining/60)).padStart(2,'0')+':'+String(timerRemaining%60).padStart(2,'0');
      const label=root?.querySelector('#g-timer-label');
      if(label)label.textContent=timerRemaining?(timerTotal<=60?'准备':'作答')+'时间':'时间到，可以结束或继续练习。';
    };
    update();
    speechTimer=setInterval(()=>{
      // A backgrounded admin preview may receive only one tick after a long screenshot or print dialog.
      timerRemaining=Math.max(0,host.teacherPreview?Math.ceil((deadline-performance.now())/1000):timerRemaining-1);
      update();
      if(!timerRemaining){clearInterval(speechTimer);speechTimer=null;}
    },1000);
  }
  async function startRecording() {
    const task=currentRecordingTaskId(),assigned=Boolean(host.homeworkId?.('speaking',task));
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')
      throw Error(assigned?'本题需要录音，请使用支持麦克风的浏览器打开。':'当前浏览器不支持录音。请使用新版 Chrome，或先填写表达内容。');
    if(recorder?.state==='recording')return;
    const generation=disposedGeneration,view=renderToken;
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const release=()=>{stream.getTracks().forEach(track=>track.stop());if(micStream===stream)micStream=null;};
    if(generation!==disposedGeneration||view!==renderToken||task!==currentRecordingTaskId()){
      release();throw Error('页面已切换，请重新打开本题。');
    }
    const chunks=[];
    let take,size=0,timeout;
    const started=Date.now();
    try{
      const preferred=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(type=>MediaRecorder.isTypeSupported(type));
      take=new MediaRecorder(stream,preferred?{mimeType:preferred}:undefined);
      take.ondataavailable=event=>{
        if(generation!==disposedGeneration||take!==recorder)return;
        if(event.data.size){chunks.push(event.data);size+=event.data.size;}
        if(size>4.8*1024*1024||Date.now()-started>=(assigned?295000:300000))stopRecording();
      };
      take.onstop=()=>{
        clearTimeout(timeout);release();
        if(generation!==disposedGeneration||take!==recorder)return;
        recordingBlob=size?new Blob(chunks,{type:take.mimeType||'audio/webm'}):null;
        recordingUrl=recordingBlob?URL.createObjectURL(recordingBlob):null;
        if(currentRecordingTaskId()!==task)return;
        const attach=root?.querySelector('[name=attachAudio]');
        if(attach){attach.disabled=!size;attach.checked=assigned&&!!size;}
        const box=root?.querySelector('#g-record-playback');
        if(box)box.innerHTML=recordingUrl?`<audio controls src="${esc(recordingUrl)}"></audio>`:'';
        const status=root?.querySelector('#g-record-status');
        if(status)status.textContent=!size?'未收到录音，请检查麦克风后重新录制。':assigned?'录音已就绪，可试听后提交。':'录音已就绪，可试听。提交录音请勾选下方选项。';
        if(assigned){
          protectRecording(!!size);
          pendingHomework(size?'新录音待提交。':'未录到声音，请重新录音。');
        }
        root?.querySelector('[data-g-action="record-start"]')?.removeAttribute('disabled');
        root?.querySelector('[data-g-action="record-stop"]')?.setAttribute('disabled','');
        if(size)root?.querySelector('[data-g-action="record-download"]')?.removeAttribute('disabled');
      };
      take.start(1000);
    }catch(error){release();throw error;}
    micStream=stream;recorder=take;recordingTask=task;recordingBlob=null;
    if(recordingUrl)URL.revokeObjectURL(recordingUrl);
    recordingUrl=null;
    if(assigned){
      protectRecording(true);pendingHomework('正在录制新回答，结束后请提交。');
      // Leave a margin for encoder padding and delayed final MediaRecorder chunks.
      timeout=setTimeout(()=>{if(recorder===take)stopRecording();},295000);
    }
    const share=root.querySelector('[name=attachAudio]');
    if(share){share.checked=false;share.disabled=true;}
    const box=root.querySelector('#g-record-playback');
    if(box)box.textContent='';
    root.querySelector('[data-g-action="record-download"]')?.setAttribute('disabled','');
    root.querySelector('[data-g-action="record-start"]').disabled=true;
    root.querySelector('[data-g-action="record-stop"]').disabled=false;
    root.querySelector('#g-record-status').textContent='正在录音…';
  }
  function stopRecording() {if(recorder?.state==='recording')recorder.stop();}
  async function openWorkPage(skill,parts) {
    const isWriting=skill==='writing';
    if(isWriting&&parts[1]==='section')parts=[skill,parts.slice(1).join('/')];
    const id=parts[1];
    const assignmentId=id&&host.homeworkId?.(skill,id);
    const headingTitle=assignmentId?SKILL_NAMES[skill]+'作业':isWriting?'写作练习':'教材练习';
    const back=assignmentId?homeworkBack:isWriting?link('返回写作题库','writing'):link('返回教材课程','textbooks');
    const spec=isWriting&&writingAssignment(id);
    if(isWriting&&id&&!spec&&!assignmentId&&id!=='practice'){
      layout(heading('写作题库','这道旧题已下架，已提交的作文和批改记录仍可查阅。',link('选择完整题目','writing')));return;
    }
    const base=spec?sectionInfo(id).base:id;
    if(spec&&!base.startsWith('textbook:')&&id!==base){
      trustedTextbookUnits.set(id,writingEditorUnit(spec,writingUnits.find(t=>t.id===base)));
    }
    if(isWriting&&assignmentId&&!spec&&!base?.startsWith('textbook:')){
      const old=writingUnits.find(t=>t.id===id);
      if(old)trustedTextbookUnits.set(id,{...old,skill});
    }
    if(!base?.startsWith('textbook:')){workPage(skill,parts,assignmentId);return;}
    const token=renderToken,expectedOwner=ownerId,generation=disposedGeneration;
    try {
      let unit=trustedTextbookUnits.get(id);
      if(!unit){
        layout(`${heading(headingTitle,'正在读取任务…',back)}`);
        if(!host.loadTrustedTextbookTask)throw Error('教材任务暂时无法打开。');
        const payload=await host.loadTrustedTextbookTask(base);
        if(token!==renderToken||expectedOwner!==accountId()||generation!==disposedGeneration)return;
        unit=textbookTaskToUnit(payload);
        if(unit.id!==base||unit.skill!==skill)throw Error('本节任务与当前练习不一致，请从教材课程重新进入。');
        if(spec)unit=writingEditorUnit(spec,unit);
        trustedTextbookUnits.set(id,unit);
      }
      if(unit.skill!==skill)throw Error('请从教材课程打开对应的练习。');
      workPage(skill,parts,assignmentId);
    } catch(error) {
      if(token!==renderToken||expectedOwner!==accountId()||generation!==disposedGeneration)return;
      layout(`${heading(headingTitle,'本次未能打开任务。',back)}${notice(assignmentId?'请返回班级作业，重新打开老师指定的题目。':isWriting?'暂时无法打开本题，请返回题库后重试。':error.message||'请稍后重试。','error')}`);
    }
  }
  async function render(route='growth') {destroy();if(ownerId!==null&&ownerId!==accountId())reset();ownerId=accountId();const parts=String(route).replace(/^#\/?/,'').split('/').map(part=>decodeURIComponent(part));const previousRoute=activeRoute;activeRoute=parts[0]||'growth';if(['writing','speaking'].includes(activeRoute))studyStartedAt=Date.now();if(activeRoute==='diagnostic'){const nextCheck=parts[1]==='check'?parts[2]||null:null;if(nextCheck!==diagnosticCheckId||previousRoute!=='diagnostic'){diagnosticCheckId=nextCheck;diagnosisPage=-1;diagnosisResult=null;diagnosisAnswers={};diagnosisStartedAt=null;}if(nextCheck&&!confirmationChecks.some(check=>check.id===nextCheck)){layout(`${heading('日常练习','没有找到这组练习题。',link('返回学习计划','plan'))}`);}else if(nextCheck)diagnosticPage();else adaptivePage();}else if(activeRoute==='plan')planPage();else if(activeRoute==='report')reportPage();else if(activeRoute==='foundation')foundationVocabulary(parts);else if(activeRoute==='writing'||activeRoute==='speaking')await openWorkPage(activeRoute,parts);else dashboard();root?.querySelector('h1')?.focus({preventScroll:true});}
  async function recordLegacy(record) {await save(recordLegacyEvidence(getProfile(),record));}
  return {render,destroy,reset,recordLegacy};
}

import {attachPromptPrint} from '../portal/prompt-print.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {isWritingTopicRoute,isTextbookRoute} from './textbook-routes.mjs';
export {textbookRoutes,isWritingTopicRoute} from './textbook-routes.mjs';
import {loadWritingLibrary,writingHeader,writingFilters,writingResults,writingDetail,writingGuidance} from './writing-library.mjs';
import {textbookWorkRoute,gradeTextbookVocabulary,writingGuidanceText} from './textbook-task-unit.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const array = value => Array.isArray(value) ? value : [];
const string = value => typeof value === 'string' ? value : '';
const readable = value => typeof value === 'string' ? value : value && typeof value === 'object' ? [value.phrase || value.en || value.title || value.text || value.expression,value.meaning || value.zh || value.description].filter(Boolean).join(' — ') : '';
const list = values => `<ul>${array(values).map(readable).filter(Boolean).map(row=>`<li>${esc(row)}</li>`).join('')}</ul>`;
const prose = value => string(value).split(/\n\s*\n|\n/).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('');
const uid = () => globalThis.crypto?.randomUUID?.() || `textbook-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const eligibleEntries = section => array(section?.entries).filter(entry=>entry&&string(entry.term||entry.word)&&entry.practiceEligible!==false);
const safeId = value => /^[a-z0-9][a-z0-9-]*$/i.test(String(value || ''));
const ids = new Set(['writing','speaking','listening-vocabulary','ideas']);
const stageLabels = {supported:'段落与展开回答',bridge:'推导与延伸',independent:'独立完成'};
const bookDescriptions = {writing:'从审题、观点和推导开始，写成段落，再完成全文。',speaking:'用高中生活中的经历回答问题，录音后按反馈修改。','listening-vocabulary':'按场景理解词义、核对搭配，再练习拼写。',ideas:'比较观点与推导，检查结论的条件与范围。'};
export function renderWritingGuidance(section={}){
  const guidance=writingGuidance(section);
  const sample=section.modelParagraph||section.modelAnswer;
  return guidance+(sample?'<section class="tb-card"><details><summary>参考段落与译文</summary>'+prose(sample)+prose(section.modelTranslation)+'</details></section>':'');
}

export function renderTextbookSection(payload = {}, {vocabularyPage=0,vocabularyResult=null,draft={},selectedTaskId=null,guest=false,writingContent,writingCollections} = {}) {
  if(['writing','ideas'].includes(payload.book?.id))return writingDetail(payload,selectedTaskId,writingContent,writingCollections);
  const book=payload.book||{},section=payload.section||{},tasks=array(payload.tasks).length?payload.tasks:[payload.task].filter(Boolean);
  const main=tasks.find(task=>task.id===selectedTaskId)||tasks[0],orderedTasks=main?[main,...tasks.filter(task=>task.id!==main.id)]:[],practice=section.practice||{},isSpeaking=main?.skill==='speaking'||book.id==='speaking';
  const bookId=ids.has(book.id)?book.id:'',sectionId=safeId(section.id)?section.id:'';
  const sourceUrl=bookId&&!guest?`/api/textbooks/${bookId}/pdf#page=${Math.max(1,Number(section.pageStart)||1)}`:'';
  const allEntries=array(section.entries).filter(entry=>entry&&string(entry.term||entry.word));
  const start=Math.max(0,vocabularyPage)*12,practiceEntries=eligibleEntries(section),entries=practiceEntries.slice(start,start+12);
  const points=array(section.points),collocations=array(section.collocations);
  const context=readable(section.studentGuidance||practice.studentGuidance||section.studentContext),adaptation=string(section.adaptationNote),displayTitle=main?.title||practice.title||section.title||'教材内容';
  return `<header class="tb-heading"><div><p class="tb-kicker">教材课程</p><h1 tabindex="-1">${esc(displayTitle)}</h1><p>${esc(book.title)} · ${displayTitle!==section.title?'原书主题：'+esc(section.title)+' · ':''}${esc(section.category||'')}</p></div><div class="tb-actions"><a class="btn secondary" href="#textbooks/${esc(bookId)}">返回章节</a>${sourceUrl?`<a class="btn secondary" href="${sourceUrl}" target="_blank" rel="noopener">打开教材页</a>`:''}</div></header>
    ${main?`<section class="tb-card tb-task-start"><div><p class="tb-kicker">${isSpeaking?'校园口语练习':'本节表达任务'}</p><h2>${esc(main.title||section.title)}</h2>${context?`<p>${esc(context)}</p>`:''}<div class="tb-prompt">${prose(main.prompt)}</div>${list(main.requirements?.instructions||practice.requirements)}${main.requirements?.wordTarget?`<p class="tb-muted">本次练习：${esc(main.requirements.wordTarget.min)}–${esc(main.requirements.wordTarget.max)} 词</p>`:main.requirements?.speakingSeconds?`<p class="tb-muted">建议作答：${esc(main.requirements.speakingSeconds)} 秒</p>`:''}<p class="tb-muted">${guest?(isSpeaking?'录下完整回答后，可以回听并下载录音。':'完成自己的段落或文章，并保存在当前浏览器。'):(isSpeaking?'提交录音后，可在作品记录里查看老师的反馈。':'草稿可以续写。提交后，老师会收到你的文章。')}</p></div><div class="tb-actions">${orderedTasks.map((task,index)=>{const route=textbookWorkRoute(task);return route?`<a class="btn ${index?'secondary':'primary'}" href="#${route}">${index?esc(stageLabels[task.stage]||task.title):isSpeaking?'准备并录音':'开始写作'}</a>`:'';}).join('')}</div></section>`:''}
    ${!isSpeaking&&section.prompt?`<section class="tb-card"><h2>教材讨论题</h2>${prose(section.prompt)}<p class="tb-muted">上方英文练习根据本题改编，可先完成段落，再写全文。</p></section>`:''}
    ${array(section.learningObjectives).length?`<section class="tb-card"><h2>本节练什么</h2>${list(section.learningObjectives)}</section>`:''}
    ${section.analysis||section.stanceCn?`<section class="tb-card"><h2>先读懂题目</h2>${prose(section.analysis)}${section.stanceCn?`<details><summary>教材中的一种立场</summary>${prose(section.stanceCn)}${prose(section.stanceEn)}<p class="tb-muted">可以采用不同立场，关键是回应题目并解释清楚。</p></details>`:''}</section>`:''}
    ${points.length?`<section class="tb-card"><h2>观点怎样展开</h2>${points.map(point=>`<details class="tb-point"><summary>${esc(point.title||'观点')}</summary>${prose(point.statementEn)}${point.chainCn?`<div class="tb-chain">${prose(point.chainCn)}${prose(point.chainEn)}</div>`:''}${prose(point.explanationCn)}</details>`).join('')}</section>`:array(section.logicChains).length?`<section class="tb-card"><h2>推导与条件</h2>${array(section.logicChains).map(chain=>`<details class="tb-point"><summary>${esc(readable(chain).slice(0,100)||'查看推导')}</summary>${prose(readable(chain))}</details>`).join('')}<p class="tb-muted">检查中间步骤、适用条件与反例；材料中的观点可以讨论。</p></section>`:''}
    ${!isSpeaking&&!points.length&&array(section.keyPoints).length?`<section class="tb-card"><h2>阅读要点</h2>${list(section.keyPoints)}${prose(section.readingNote)}</section>`:''}
    ${array(section.sourceExpressions).length?`<section class="tb-card"><details><summary>教材词块与搭配</summary>${list(section.sourceExpressions)}</details></section>`:''}
    ${section.paragraphGuide?`<section class="tb-card"><h2>怎样连成一段</h2>${prose(section.paragraphGuide)}</section>`:''}
    ${array(section.languageSupport).length?`<section class="tb-card"><h2>${isSpeaking?'回答时可以这样表达':'可用表达'}</h2>${list(section.languageSupport)}</section>`:''}
    ${collocations.length?`<section class="tb-card"><h2>词块与搭配</h2><div class="tb-language-grid">${collocations.map(row=>`<article><strong>${esc(row.phrase)}</strong><p>${esc(row.meaning)}</p>${row.example?`<p class="tb-example">${esc(row.example)}</p>`:''}</article>`).join('')}</div></section>`:''}
    ${practiceEntries.length?`<section class="tb-card"><h2>场景词汇：词义与拼写</h2><p>看中文意思，写出本页教材中的英文词或词组。本项是文字练习，不计作听力听写成绩。</p><form data-tb-form="vocabulary"><div class="tb-vocab-grid">${entries.map((entry,index)=>`<label><span>${start+index+1}. ${esc(entry.meaning||entry.translation||'请对照教材核对词义')}</span><input name="word:${index}" autocomplete="off" spellcheck="false" value="${esc(vocabularyResult?.[index]?.response??draft.answers?.[start+index]??'')}" maxlength="180">${vocabularyResult?`<small class="${vocabularyResult[index]?.correct?'tb-correct':'tb-wrong'}">${vocabularyResult[index]?.correct?'正确':`本页写法：${esc(entry.term||entry.word)}`}</small>`:''}</label>`).join('')}</div><div class="tb-actions"><button class="btn primary" type="submit">核对并保存</button><span class="tb-muted">${start+1}–${start+entries.length} / ${practiceEntries.length} 个词条</span></div></form><div class="tb-actions tb-pagination"><button type="button" class="btn secondary" data-tb-action="vocab-page" data-page="${vocabularyPage-1}" ${vocabularyPage===0?'disabled':''}>上一组</button><button type="button" class="btn secondary" data-tb-action="vocab-page" data-page="${vocabularyPage+1}" ${start+12>=practiceEntries.length?'disabled':''}>下一组</button></div><details><summary>查看本场景词条</summary><div class="tb-table"><table><thead><tr><th>词或词组</th><th>意思</th></tr></thead><tbody>${allEntries.map(entry=>`<tr><td>${esc(entry.term||entry.word)}</td><td>${esc(entry.meaning||entry.translation||'')}</td></tr>`).join('')}</tbody></table></div></details></section>`:''}
    ${section.modelParagraph||section.modelAnswer?`<section class="tb-card"><details><summary>完成自己的回答后，再看教材参考表达</summary>${prose(section.modelParagraph||section.modelAnswer)}${prose(section.modelTranslation)}<p class="tb-muted">参考内容用于比较思路；请保留自己的经历和表达。</p></details></section>`:''}
    ${guest?'':`<section class="tb-card"><details><summary>教材原文</summary>${adaptation?`<h3>练习来源说明</h3><p class="tb-muted">${esc(adaptation)}</p>`:''}${isSpeaking&&array(section.keyPoints).length?`<h3>原书讲解</h3>${list(section.keyPoints)}`:''}<div class="tb-source-text">${prose(section.text)}</div>${sourceUrl?`<a href="${sourceUrl}" target="_blank" rel="noopener">对照 PDF 原页</a>`:''}</details></section>`}
    <div class="tb-actions"><button class="btn secondary" data-tb-action="read">记录已读本节</button><a class="btn secondary" href="#${guest?'overview':'plan'}">${guest?'返回首页':'返回个人计划'}</a></div>`;
}

export function createTextbookUI(host) {
  let root=null,owner=null,generation=0,books=[],catalogs=new Map(),payload=null,writingContent=null,writingDirectoryId='writing',query='',selectedBook='',vocabularyPage=0,vocabularyResult=null,busy=false,draftTimer,selectedTaskId=null,savingDraft=Promise.resolve(),pageStartedAt=Date.now();
  const emptyFilters=()=>({search:'',category:'',kind:''});
  const writingState={writing:emptyFilters(),ideas:emptyFilters()};
  const accountId=()=>String(host.getAccount?.()?.id||host.getProfile?.()?.id||'');
  const profile=()=>host.getProfile?.()||{};
  const heading=(title,subtitle)=>`<header class="tb-heading"><div><p class="tb-kicker">SLS · 教材课程</p><h1 tabindex="-1">${esc(title)}</h1><p>${esc(subtitle)}</p></div><a class="btn secondary" href="#plan">返回学习计划</a></header>`;
  const layout=html=>{host.shell(`<div class="textbook-app" id="textbook-root">${html}<div id="tb-message" aria-live="polite"></div></div>`);root=document.getElementById('textbook-root');root.addEventListener('click',onClick);root.addEventListener('submit',onSubmit);root.addEventListener('input',onInput);};
  const message=(value,error=false)=>{const slot=root?.querySelector('#tb-message');if(slot){slot.className=`tb-message ${error?'error':''}`;slot.textContent=value;}host.toast?.(value);};
  const draftKey=()=>`${payload?.book?.id}:${payload?.section?.id}`;
  const getDraft=()=>profile().ui?.textbookVocabularyDrafts?.[draftKey()]||{};
  async function saveUi(patch,expected=owner){if(expected!==accountId())throw Error('账号已切换。');await host.setProfile({...profile(),ui:{...profile().ui,...patch}});if(expected!==accountId())throw Error('账号已切换。');}
  const writingCollections=()=>Object.fromEntries(['writing','ideas'].map(id=>[id,array(catalogs.get(id)?.sections||catalogs.get(id)?.book?.sections)]));
  function sectionPage(){
    layout(renderTextbookSection(payload,{vocabularyPage,vocabularyResult,draft:getDraft(),selectedTaskId,guest:host.guest,writingContent,writingCollections:writingCollections()}));
    if(!host.canPrint)return;
    const section=payload.section||{},book=payload.book?.id;
    if(book==='writing'){
      const prompts=[...new Set([writingContent?.models?.[section.id]?.promptEn,section.prompt].filter(Boolean))];
      if(prompts.length)attachPromptPrint(root.querySelector('header'),{title:section.title,sections:[{paragraphs:prompts}]});
    }else if(book==='speaking'){
      const tasks=payload.tasks?.length?payload.tasks:[payload.task].filter(Boolean);
      const task=tasks.find(t=>t.id===selectedTaskId)||tasks[0];
      if(task?.prompt)attachPromptPrint(root.querySelector('header'),{title:task.title||section.title,sections:[
        {paragraphs:[task.prompt,...(task.requirements?.instructions||[])],questions:task.requirements?.questions},
        ...(task.requirements?.followUps?.length?[{title:'Follow-up questions',questions:task.requirements.followUps}]:[])
      ]});
    }
  }
  const writingHeading=(title,subtitle)=>`<header class="tb-heading wb-header"><div><h1 tabindex="-1">${esc(title)}</h1><p>${esc(subtitle)}</p></div></header>`;
  function renderWritingResults(){
    const target=root?.querySelector('#wb-results');
    if(target)target.innerHTML=writingResults(writingDirectoryId,writingState[writingDirectoryId],writingCollections(),writingContent);
  }
  function writingDirectory(){
    const view=writingDirectoryId,rows=writingCollections()[view],themes=new Set(rows.map(row=>row.category));
    layout(writingHeader(view,rows.length,themes.size,hasBankHome(host))+writingFilters(rows,writingState[view],view)+'<div id="wb-results"></div>');
    renderWritingResults();
  }
  async function renderWritingRoute(parts,expected,ticket){
    const [route,group,sectionId,taskId]=parts;
    const view=group==='ideas'?'ideas':'writing';
    if((sectionId||group==='topic'||route==='textbook')&&!safeId(sectionId))throw Error('没有找到这道题。');
    const missing=['writing','ideas'].filter(id=>!catalogs.has(id));
    const [content,loaded,data]=await Promise.all([
      loadWritingLibrary(),Promise.all(missing.map(id=>host.request('/api/textbooks/'+id))),
      sectionId?host.request('/api/textbooks/'+view+'/sections/'+sectionId):null
    ]);
    if(expected!==accountId()||ticket!==generation)return;
    missing.forEach((id,index)=>catalogs.set(id,loaded[index]));
    writingContent=content;writingDirectoryId=view;
    if(data){
      payload=data;selectedTaskId=taskId||null;sectionPage();
      const point=/^point-(\d+)$/.exec(selectedTaskId||'');
      if(point)requestAnimationFrame(()=>{if(expected===accountId()&&ticket===generation)root?.querySelector('#wb-point-'+Number(point[1]))?.scrollIntoView({block:'start'})});
    }else writingDirectory();
  }
  function directory(){const rows=books.filter(book=>!selectedBook||book.id===selectedBook),needle=query.trim().toLocaleLowerCase();layout(`${heading(selectedBook?books.find(book=>book.id===selectedBook)?.title||'教材课程':'教材课程',host.guest?'按主题查找练习。读完后完成自己的表达任务。':'按学习计划进入对应章节，也可以按主题查找。读完后完成自己的表达任务。')}<nav class="tb-book-tabs" aria-label="教材分类"><a href="#textbooks" class="${!selectedBook?'active':''}">全部教材</a>${books.map(book=>`<a href="#textbooks/${esc(book.id)}" class="${selectedBook===book.id?'active':''}">${esc(book.title)}</a>`).join('')}</nav><form class="tb-search" data-tb-form="search"><label>查找主题<input name="query" type="search" value="${esc(query)}" placeholder="例如：团队、运动、科技、环境" maxlength="120"></label><button class="btn primary">查找</button></form>${rows.map(book=>{const sections=array(catalogs.get(book.id)?.sections||catalogs.get(book.id)?.book?.sections),matches=sections.filter(section=>!needle||[section.title,section.displayTitle,section.practice?.title,section.category,...array(section.keyPoints)].join(' ').toLocaleLowerCase().includes(needle));return `<section class="tb-card"><div class="tb-card-head"><div><h2>${esc(book.title)}</h2><p>${esc(bookDescriptions[book.id]||'按章节阅读并练习。')}</p><p class="tb-muted">${Number(book.pageCount)||0} 页 · ${Number(book.sectionCount)||sections.length} 个章节${Number.isInteger(book.taskCount)?' · '+book.taskCount+' 项表达任务':''}</p></div>${host.guest?'':`<a class="btn secondary small" href="/api/textbooks/${esc(book.id)}/pdf" target="_blank" rel="noopener">打开教材</a>`}</div>${matches.length?`<div class="tb-section-grid">${matches.map(section=>`<a class="tb-section" href="#textbook/${esc(book.id)}/${esc(section.id)}"><small>${esc(section.category||'')}</small><strong>${esc(section.displayTitle||section.practice?.title||section.title)}</strong>${section.displayTitle&&section.displayTitle!==section.title?`<small>原书主题：${esc(section.title)}</small>`:''}${section.taskId?'<span>含表达练习</span>':''}</a>`).join('')}</div>`:`<p class="tb-muted">${sections.length?'没有找到匹配主题，试试其他关键词。':'章节目录暂未载入，请刷新后重试。'}</p>`}</section>`;}).join('')}`);}
  function destroy(){clearTimeout(draftTimer);const form=root?.querySelector('[data-tb-form="vocabulary"]');if(form&&owner===accountId())queueVocabularyDraft(form).catch(()=>{});generation++;root=null;busy=false;}
  function reset(){destroy();owner=null;books=[];catalogs.clear();payload=null;writingContent=null;writingDirectoryId='writing';query='';writingState.writing=emptyFilters();writingState.ideas=emptyFilters();selectedBook='';selectedTaskId=null;vocabularyPage=0;vocabularyResult=null;}
  async function render(route='textbooks'){destroy();if(owner!==null&&owner!==accountId())reset();owner=accountId();const expected=owner,ticket=generation;const parts=String(route).replace(/^#/,'').split('/').map(part=>{try{return decodeURIComponent(part);}catch{return '';}});const writing=isWritingTopicRoute(route);layout(writing?writingHeading('写作题库','正在载入题目…'):heading('教材课程','正在载入章节…'));try{if(writing){await renderWritingRoute(parts,expected,ticket);}else if(parts[0]==='textbook'){if(!ids.has(parts[1])||!safeId(parts[2]))throw Error('没有找到这节教材。');payload=await host.request(`/api/textbooks/${parts[1]}/sections/${parts[2]}`);if(expected!==accountId()||ticket!==generation)return;selectedTaskId=parts[3]||null;if(selectedTaskId&&!array(payload.tasks).some(task=>task.id===selectedTaskId)&&payload.task?.id!==selectedTaskId)throw Error('没有找到计划中的教材练习，请重新打开该章节。');vocabularyPage=0;vocabularyResult=null;pageStartedAt=Date.now();sectionPage();}else{selectedBook=ids.has(parts[1])?parts[1]:'';if(!books.length){const data=await host.request('/api/textbooks');if(expected!==accountId()||ticket!==generation)return;books=array(data.books).filter(book=>ids.has(book.id)&&!['writing','ideas'].includes(book.id)&&book.imported!==false);const fetched=await Promise.allSettled(books.map(book=>host.request(`/api/textbooks/${book.id}`)));if(expected!==accountId()||ticket!==generation)return;fetched.forEach((result,index)=>{if(result.status==='fulfilled')catalogs.set(books[index].id,result.value);});}if(!books.length)throw Error('教材目录暂时不可用，请稍后刷新。');directory();}root?.querySelector('h1')?.focus({preventScroll:true});}catch(error){if(expected!==accountId()||ticket!==generation)return;layout(writing?`${writingHeading('写作题库','暂时无法打开写作题目。')}<div class="tb-message error">请刷新后重试。</div>`:`${heading('教材课程','本次未能打开材料。')}<div class="tb-message error">${esc(error.message||'请稍后重试。')}</div><a class="btn secondary" href="#textbooks">返回教材目录</a>`);}}
  function queueVocabularyDraft(form){
    const expected=owner,key=draftKey(),answers={},start=vocabularyPage*12;
    new FormData(form).forEach((value,name)=>{if(name.startsWith('word:'))answers[start+Number(name.slice(5))]=String(value);});
    const save=async()=>{if(expected!==accountId())return;const previous=profile().ui?.textbookVocabularyDrafts||{};await saveUi({textbookVocabularyDrafts:{...previous,[key]:{...previous[key],answers:{...previous[key]?.answers,...answers},updatedAt:Date.now()}}},expected);};
    savingDraft=savingDraft.catch(()=>{}).then(save);return savingDraft;
  }
  async function onSubmit(event){event.preventDefault();const form=event.target;if(form.dataset.tbForm==='writing-search'){updateWritingFilters(form);return;}if(form.dataset.tbForm==='search'){query=String(new FormData(form).get('query')||'');directory();return;}if(form.dataset.tbForm!=='vocabulary'||busy)return;busy=true;const expected=owner,ticket=generation;try{clearTimeout(draftTimer);await queueVocabularyDraft(form);if(expected!==accountId()||ticket!==generation)return;const entries=eligibleEntries(payload.section).slice(vocabularyPage*12,vocabularyPage*12+12),data=new FormData(form);const answers=entries.map((_,index)=>String(data.get('word:'+index)||''));
    const graded=gradeTextbookVocabulary(entries,answers);
    const signature=JSON.stringify(answers),page=vocabularyPage,key=draftKey();
    const receipts=()=>profile().ui?.textbookVocabularyDrafts?.[key]?.receipts||{};
    const prior=receipts()[page],submitId=prior?.signature===signature?prior.id:uid();
    async function rememberReceipt(id){
      const drafts=profile().ui?.textbookVocabularyDrafts||{};
      await saveUi({textbookVocabularyDrafts:{...drafts,[key]:{...drafts[key],receipts:{...receipts(),[page]:{id,signature}}}}},expected);
    }
    await rememberReceipt(submitId);
    try{
      await host.recordActivity({id:submitId,type:'vocabulary',unitId:'ext-spell-'+payload.section.id+'-'+(page+1),title:payload.section.title+' · 拼写 '+(page+1),
        durationSec:Math.floor((Date.now()-pageStartedAt)/1000),durationMeasured:true,
        items:graded.map((row,i)=>({questionId:String(i),prompt:row.entry.meaning||'写出英文表达',answer:row.response,expected:row.entry.term||row.entry.word,correct:row.correct,skill:'场景词汇拼写'}))});
    }catch(error){
      if(error.retryId&&expected===accountId())await rememberReceipt(error.retryId);
      throw error;
    }
    if(expected!==accountId()||ticket!==generation)return;
    vocabularyResult=graded;
    const result={id:submitId,bookId:payload.book.id,sectionId:payload.section.id,page:vocabularyPage,finishedAt:Date.now(),mode:'text_spelling',correct:vocabularyResult.filter(row=>row.correct).length,total:entries.length,rows:vocabularyResult.map(row=>({term:row.entry.term||row.entry.word,response:row.response,correct:row.correct,sourcePage:row.entry.page||payload.section.pageStart}))};await saveUi({textbookVocabularyAttempts:[...array(profile().ui?.textbookVocabularyAttempts).filter(r=>r.id!==submitId),result].slice(-200)},expected);if(expected!==accountId()||ticket!==generation)return;sectionPage();message(`已保存：${result.correct} / ${result.total} 个词条正确。对照本页词条订正后再练。`);}catch(error){if(expected===accountId()&&ticket===generation)message(error.message,true);}finally{busy=false;}}
  function updateWritingFilters(form){
    const values=new FormData(form);
    writingState[writingDirectoryId]={search:String(values.get('query')||''),category:String(values.get('category')||''),kind:String(values.get('kind')||'')};
    renderWritingResults();
  }
  function onInput(event){const writingForm=event.target.closest('[data-tb-form="writing-search"]');if(writingForm){updateWritingFilters(writingForm);return;}const form=event.target.closest('[data-tb-form="vocabulary"]');if(!form)return;clearTimeout(draftTimer);const ticket=generation;draftTimer=setTimeout(()=>{if(ticket===generation)queueVocabularyDraft(form).catch(error=>message(error.message,true));},500);}
  async function onClick(event){const button=event.target.closest('[data-tb-action]');if(!button||busy)return;busy=true;const expected=owner,ticket=generation;try{if(button.dataset.tbAction==='read'){const key=draftKey();await saveUi({textbookReading:{...profile().ui?.textbookReading,[key]:{bookId:payload.book.id,sectionId:payload.section.id,pageStart:payload.section.pageStart,pageEnd:payload.section.pageEnd,readAt:Date.now()}}},expected);if(ticket===generation)message(host.guest?'阅读进度已保存在当前浏览器。':'已记录阅读进度。完成表达任务后，再查看批改。');}else if(button.dataset.tbAction==='vocab-page'){clearTimeout(draftTimer);const form=root.querySelector('[data-tb-form="vocabulary"]');if(form)await queueVocabularyDraft(form);if(ticket!==generation||expected!==accountId())return;vocabularyPage=Math.max(0,Number(button.dataset.page)||0);vocabularyResult=null;pageStartedAt=Date.now();sectionPage();}}catch(error){if(ticket===generation&&expected===accountId())message(error.message,true);}finally{busy=false;}}
  return {handles:isTextbookRoute,render,destroy,reset};
}

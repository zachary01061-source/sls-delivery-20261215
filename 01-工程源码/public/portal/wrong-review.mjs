import {plainPaperText} from '../reading/paper-text.mjs';
import {personalGoal,rawTarget} from './growth-goal.mjs';
import {isWeek13Reading} from './reading-report.mjs';
import {reviewEntries,reviewReasons,studyDay,reviewGroupKey,reviewPaperId,reviewNumber} from './review-state.mjs';
import {reviewAudioMarkup,attachReviewAudio} from './review-audio.mjs';
import {mountPassage} from './passage-review.mjs';
import {hintLevel} from '../reading/reading-hints.mjs';
import {isListeningPartOne} from './trial-scope.mjs';

const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localUrl=s=>typeof s==='string'&&/^\/(?!\/)/.test(s)?s:'';
const displayDate=t=>t&&Number.isFinite(new Date(t).getTime())?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(t)):'日期未记';
const stateName=w=>!w.retries.length?(w.history.length?'已看解析 · 待重做':'待重做'):w.needsReview?'到期复测':'下次 '+w.due;
const choice=(v,t)=>'<option value="'+html(v)+'">'+html(t)+'</option>';
export function reviewBand(rows,targetValue){
  const target=personalGoal(targetValue);
  const components=new Map(rows.filter(r=>r.type==='reading'||r.type==='listening').map(r=>[r.id,r]));
  const independent=r=>(r.parts||[]).length===(r.type==='readingset'?3:4)&&(r.parts||[]).every(p=>{
    const part=components.get(p.attemptId);return part&&(part.readingMockId||part.listeningMockId)&&!(part.items||[]).some(i=>i.hintLevel>0);
  });
  const sets=rows.filter(r=>r.mode==='mock'&&['readingset','listeningset'].includes(r.type)&&r.total===40&&Number.isInteger(r.correct)&&!r.supported&&independent(r));
  return '<details class="review-band"><summary>听读 '+target.toFixed(1)+' 分'+(targetValue?'目标':'参考')+' · 整卷进度</summary><p>按完整模考对照参考线，实际分数线因试卷而异。</p>'+['readingset','listeningset'].map(type=>{
    const line=rawTarget(type==='readingset'?'reading':'listening',target);
    const last=sets.filter(r=>r.type===type).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    return '<p><strong>'+(type==='readingset'?'学术阅读':'听力')+'</strong>　'+(last?html(studyDay(last.createdAt))+' · '+last.correct+' / 40 · '+(last.correct<line?'距参考线 '+(line-last.correct)+' 题':'达到参考线'):'尚无整卷模考记录')+' · 参考 '+line+'/40</p>';
  }).join('')+'<a href="https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail" target="_blank" rel="noopener">IELTS 官方评分说明 ↗</a></details>';
}
function mapAnswer(slots){
  const options=slots[0].options;
  return '<div class="review-matrix" tabindex="0" role="region" aria-label="地图作答表"><table><thead><tr><th scope="col">地点</th>'+
    options.map(o=>'<th scope="col">'+html(o.value)+'</th>').join('')+'</tr></thead><tbody>'+
    slots.map(s=>'<tr><th scope="row">'+html(s.number)+'　'+html(plainPaperText(s.prompt))+'</th>'+options.map(o=>'<td><input required type="radio" name="map-'+html(s.id)+'" data-slot="'+html(s.id)+'" value="'+html(o.value)+'" aria-label="'+html(plainPaperText(s.prompt+' · '+o.value))+'"></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function formatTask(t){
  return (t.instruction?'<p>'+html(plainPaperText(t.instruction))+'</p>':'')+(t.paragraphs.length?'<details class="review-source"><summary>查看阅读原文</summary>'+t.paragraphs.map(p=>'<p><b>'+html(p.label)+'</b>　'+html(plainPaperText(p.text))+'</p>').join('')+'</details>':'')+
    reviewAudioMarkup(t)+(t.context?'<details class="review-source" open><summary>题组材料</summary><p>'+html(plainPaperText(t.context))+'</p></details>':'')+
    t.images.filter(localUrl).map(p=>'<img class="review-figure" src="'+html(p)+'" alt="本题原图">').join('')+
    (t.map==='map'&&t.slots[0].options.length?mapAnswer(t.slots):t.slots.map(s=>'<label class="retry-slot"><span>'+html(s.number)+'　'+html(plainPaperText(s.prompt))+'</span>'+(s.options.length?'<select required data-slot="'+html(s.id)+'">'+choice('','请选择')+s.options.map(o=>choice(o.value,o.text===o.value?o.value:o.value+' · '+plainPaperText(o.text))).join('')+'</select>':'<input required maxlength="500" autocomplete="off" data-slot="'+html(s.id)+'" placeholder="输入答案">')+'</label>').join(''))+
    t.slots.filter(s=>s.directionHint).map(s=>'<details class="review-source" data-retry-hint="'+html(s.id)+'"><summary>第 '+html(s.number)+' 题 Hint · 第一层定位</summary><p>'+html(s.directionHint.first)+'</p><details data-retry-second><summary>再给我一条线索</summary><p>'+html(s.directionHint.second)+'</p></details></details>').join('')+
    '<label class="retry-slot">回看这道题，我卡在<select data-reason>'+choice('','选择错因（选填）')+Object.entries(reviewReasons).map(([k,v])=>choice(k,v)).join('')+'</select></label><button type="submit">提交重做</button>';
}
function original(w){
  const q=w.q;
  return '<p>当时作答　<strong>'+html(q.answer||'未记录')+'</strong></p><p>当时参考答案　<strong>'+html(q.expected||'见原卷')+'</strong></p>'+
    (q.evidence?'<blockquote>'+html(plainPaperText(typeof q.evidence==='string'?q.evidence:q.evidence.quote))+'</blockquote>':'')+(q.explanation?'<p>'+html(plainPaperText(q.explanation))+'</p>':'')+
    ((q.keywordPairs||[]).length?'<p>同义表达　'+q.keywordPairs.map(x=>html(plainPaperText(x.question))+' → '+html(plainPaperText(x.article))).join('；')+'</p>':'');
}
function timeline(w){
  return w.history.length?'<details class="review-history"><summary>复习记录 · '+w.history.length+'</summary><ol>'+w.history.slice().reverse().map(e=>'<li><time>'+html(displayDate(e.createdAt))+'</time>　'+(e.action==='retry'?'<b>'+(e.correct?'重做答对':'重做仍错')+'</b>　'+html(e.answers?.map(x=>x.answer).join(' / '))+(e.hintLevel?' · 用过第 '+hintLevel(e.hintLevel)+' 层 Hint':'')+(e.sawSolution?' · 当天看过答案':'')+(e.priorAnswerNowCorrect?' · 原答按现行题库判对':'')+(e.expected?.length?' · 当次参考答案 '+html(e.expected.join(' / ')):'')+(reviewReasons[e.reason]?' · '+reviewReasons[e.reason]:''):'已看解析')+'</li>').join('')+'</ol></details>':'';
}
function reviewPatterns(entries){
  const counts=new Map(),reasons=new Map();
  for(const {q,retries} of entries){
    const label=q.skill||'其他题型',row=counts.get(label)||{items:0,hints:0,repeats:0};
    row.items++;if(q.hintLevel||retries.some(r=>r.hintLevel))row.hints++;if(retries.some(r=>r.correct===false))row.repeats++;counts.set(label,row);
    const latest=retries.filter(r=>reviewReasons[r.reason]).at(-1);
    if(latest)reasons.set(latest.reason,(reasons.get(latest.reason)||0)+1);
  }
  if(!counts.size)return '';
  const ranked=[...counts].sort((a,b)=>b[1].repeats-a[1].repeats||b[1].items-a[1].items);
  const cause=[...reasons].sort((a,b)=>b[1]-a[1]).map(([reason,n])=>reviewReasons[reason]+' '+n+' 题').join(' · ');
  return '<details class="review-band"><summary>题型与错因</summary><ul>'+ranked.map(([k,v])=>'<li><b>'+html(k)+'</b>　'+v.items+' 题'+(v.hints?' · 用过提示 '+v.hints+' 题':'')+(v.repeats?' · 重做仍错过 '+v.repeats+' 题':'')+'</li>').join('')+'</ul>'+(cause?'<p>学生最近一次自评　'+html(cause)+'</p>':'')+'</details>';
}
const ownerStates=new Map();
export function clearReviewState(){ownerStates.clear()}
export function mountReviewBook(root,{rows,events,name,teacher,restricted=false,startDueReview=false,labels,catalog,target,api,onSave}){
  const units=new Map(catalog.map(unit=>[unit.id,unit]));
  const sourceId=r=>r.sourceUnitId||(r.unitId?.startsWith('drill/')?r.unitId.split('/')[1]:r.unitId);
  function reviewSkill(r,q){
    const meta=units.get(q.passageId||sourceId(r));
    return Object.entries(meta?.gapDrills||{}).find(([,group])=>group.ids.some(id=>String(id)===String(q.questionId)))?.[0];
  }
  function availableEntries(){
    const entries=reviewEntries(rows,events);
    if(!restricted)return entries;
    return entries.filter(({r,q})=>{
      if(r.type==='reading')return Boolean(reviewSkill(r,q));
      if(r.type==='listening')return isListeningPartOne(units.get(sourceId(r))||{part:r.listeningPart,subject:'listening'});
      return r.type!=='synonym'||String(r.unitId).startsWith('paraphrases-');
    });
  }
  let all=availableEntries();
  const ownerKey=JSON.stringify([teacher,name]);
  if(!ownerStates.has(ownerKey))ownerStates.set(ownerKey,{subject:'',skill:'',filter:'all',limit:10,drafts:new Map(),open:'',passageDrafts:new Map(),passage:''});
  const state=ownerStates.get(ownerKey);
  const idOf=w=>JSON.stringify([w.id,w.i]);
  function grouped(entries){
    const groups=new Map();
    for(const w of entries){
      const key=reviewGroupKey(w);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(w);
    }
    for(const rows of groups.values())rows.sort((a,b)=>String(reviewNumber(a)).localeCompare(String(reviewNumber(b)),'en',{numeric:true})||a.i-b.i);
    return [...groups.values()];
  }
  let shown=[];
  function renderGroup(group,n){
    const w=group[0],unit=units.get(reviewPaperId(w.r,w.q));
    const title=unit?.title||w.r.title||labels[w.r.type];
    return '<section class="review-by-paper" data-paper="'+n+'"><header><div><div class="review-meta">'+html(labels[w.r.type]||w.r.type)+' · '+html(displayDate(w.r.createdAt))+' · '+group.length+' 道错题</div><h3>'+html(title)+'</h3></div>'+
      (!teacher&&['reading','listening'].includes(w.r.type)&&w.q.questionId!=null&&reviewPaperId(w.r,w.q)?'<button data-paper-start type="button" aria-expanded="'+(state.passage===reviewGroupKey(w))+'">'+(state.passage===reviewGroupKey(w)?'收起原篇':'原篇重做')+'</button>':'')+'</header>'+
      '<div data-paper-body></div>'+group.map(card).join('')+'</section>';
  }
  function showPaper(node){
    const entry=shown[Number(node.dataset.paper)][0],key=reviewGroupKey(entry),host=node.querySelector('[data-paper-body]');
    if(!state.passageDrafts.has(key))state.passageDrafts.set(key,{answers:{},requests:{},results:{}});
    return mountPassage(host,{entry,draft:state.passageDrafts.get(key),name,api,hasSeen:index=>Boolean(state.drafts.get(JSON.stringify([entry.id,index]))?.seen),
      save(event){onSave(event);if(!events.some(e=>e.id===event.id&&e.name===name))events=[...events,event];all=availableEntries();}});
  }
  function card(w){
    const index=all.indexOf(w),q=w.q,k=idOf(w);
    const drill=restricted&&w.r.type==='reading'
      ?'/reading/index.html#drill/'+encodeURIComponent(q.passageId||sourceId(w.r))+'/'+encodeURIComponent(reviewSkill(w.r,q))
      :q.practiceUrl||q.url||units.get(sourceId(w.r))?.url;
    const sheet=isWeek13Reading(w.r)?'/api/media/exams/week13-responses/'+encodeURIComponent(w.r.id)+'.jpg':'';
    return '<details class="review-card" data-row="'+index+'" '+(state.open===k?'open':'')+'><summary><span class="review-meta">'+(q.number!=null||q.sourceNumber!=null?'第 ':'篇内第 ')+html(reviewNumber(w))+' 题 · '+html(q.skill||'原卷')+(q.hintLevel?' · Hint '+html(q.hintLevel):'')+'</span><span class="review-prompt">'+html(plainPaperText(q.prompt||q.topic||('原卷第 '+(q.number||w.i+1)+' 题')))+'</span><span class="review-badge">'+html(stateName(w))+'</span></summary><div class="review-body"><p class="review-origin">'+html(w.r.title)+' · '+html(studyDay(w.r.createdAt))+' · '+(q.correct?'首答正确，用过提示':'首答错误')+'</p>'+
      (!teacher?'<button type="button" data-start>重新作答</button> ':'')+'<button type="button" class="soft" data-solution>查看原作答和解析</button> '+
      (localUrl(drill)?'<a href="'+html(drill)+'">练习对应篇目 ↗</a>':'')+(sheet?' <a href="'+html(sheet)+'">查看批改答题卡</a>':'')+
      '<div data-original hidden></div><form data-retry hidden></form><p data-message role="status"></p>'+timeline(w)+'</div></details>';
  }
  function draw(){
    const scoped=all.filter(w=>(!state.subject||w.r.type===state.subject)&&(!state.skill||w.q.skill===state.skill));
    const filtered=scoped.filter(w=>state.filter==='all'||(state.filter==='due'?w.needsReview:state.filter==='hint'?w.q.hintLevel>0||w.retries.some(r=>r.hintLevel>0):w.retries.length>0));
    const due=scoped.filter(w=>w.needsReview).length,skills=[...new Set(all.filter(w=>!state.subject||w.r.type===state.subject).map(w=>w.q.skill).filter(Boolean))].sort();
    shown=grouped(filtered);
    root.innerHTML='<div class="review-top"><div><h3>到期复习 <b>'+due+'</b> 题</h3></div><details class="review-rules"><summary>复习安排</summary><p>首次独立答对后，隔天再做。按期答对，间隔延至 3 天、7 天。做错、用过提示或看过解析，次日再练。</p></details></div>'+
      '<div class="review-filters"><label>科目<select data-subject>'+choice('','全部科目')+[...new Set(all.map(w=>w.r.type))].map(t=>choice(t,labels[t]||t)).join('')+'</select></label><label>题型<select data-skill>'+choice('','全部题型')+skills.map(t=>choice(t,t)).join('')+'</select></label></div>'+
      '<div class="review-tabs">'+[['all','全部错题'],['due','到期复习'],['hint','用过 Hint'],['retried','已重做']].map(([k,t])=>'<button type="button" class="soft" data-filter="'+k+'" aria-pressed="'+(state.filter===k)+'">'+t+'</button>').join('')+'</div>'+
      (filtered.length?shown.slice(0,state.limit).map(renderGroup).join(''):'<p class="empty">'+(scoped.length?'当前筛选下没有题目。':'有已作答且判错的题目后，会按原篇出现在这里。')+'</p>')+(shown.length>state.limit?'<button class="soft" data-more>显示更多篇目</button>':'')+reviewPatterns(scoped)+reviewBand(rows,target);
    root.querySelector('[data-subject]').value=state.subject;root.querySelector('[data-skill]').value=state.skill;
    if(state.passage){const index=shown.findIndex(group=>reviewGroupKey(group[0])===state.passage);const section=root.querySelector('[data-paper="'+index+'"]');if(section)void showPaper(section)}
    const opened=root.querySelector('[data-row][open]');if(opened&&state.drafts.get(idOf(all[+opened.dataset.row]))?.active)void start(opened);
  }
  function item(node){return all[Number(node.dataset.row)]}
  const hintKey=w=>'review-hints:'+JSON.stringify([name,w.id,w.i,studyDay(new Date())]);
  function draft(w){
    const k=idOf(w);
    if(!state.drafts.has(k)){
      let hints={};
      try{hints=JSON.parse(sessionStorage.getItem(hintKey(w)))||{}}catch{}
      state.drafts.set(k,{answers:{},hints,reason:'',seen:false,active:false});
    }
    return state.drafts.get(k);
  }
  async function start(node){
    const w=item(node),d=draft(w),form=node.querySelector('form'),msg=node.querySelector('[data-message]');
    const btn=node.querySelector('[data-start]');btn.disabled=true;msg.textContent='正在读取原题…';
    try{
      const {task}=await api('review-question?'+new URLSearchParams({attemptId:w.id,index:w.i}));
      if(!task){msg.textContent='这条记录保留了原批改摘要。请打开原作答和解析，或重练对应篇目。';return}
      form.innerHTML=formatTask(task);attachReviewAudio(form);for(const input of form.querySelectorAll('[data-slot]')){const value=d.answers[input.dataset.slot]||'';if(input.type==='radio')input.checked=input.value===value;else input.value=value;}
      form.querySelector('[data-reason]').value=d.reason;d.active=true;form.hidden=false;msg.textContent='';form.querySelector('[data-slot]')?.focus({preventScroll:true});
    }catch(e){msg.textContent=e.message}finally{btn.disabled=false}
  }
  async function recordRead(w,d){
    if(teacher||d.seen)return;
    const today=studyDay(new Date());
    if(w.history.some(e=>studyDay(e.createdAt)===today)){d.seen=true;return}
    d.readId||='review-read-'+crypto.randomUUID();
    d.pendingRead||=api('review',{accountName:name,attemptId:w.id,index:w.i,action:'read',id:d.readId}).then(({attempt})=>{
      onSave(attempt);if(!events.some(e=>e.id===attempt.id&&e.name===name))events=[...events,attempt];w.history.push(attempt);d.seen=true;
    }).finally(()=>{d.pendingRead=null});
    await d.pendingRead;
  }
  root.onchange=e=>{
    if(e.target.matches('[data-subject],[data-skill]')){if(e.target.hasAttribute('data-subject')){state.subject=e.target.value;state.skill=''}else state.skill=e.target.value;state.limit=10;draw()}
  };
  root.oninput=e=>{const node=e.target.closest('[data-row]');if(!node)return;const d=draft(item(node));if(e.target.hasAttribute('data-slot'))d.answers[e.target.dataset.slot]=e.target.value;else if(e.target.hasAttribute('data-reason'))d.reason=e.target.value;d.requestId=''};
  root.onclick=async e=>{
    const node=e.target.closest('[data-row]'),b=e.target.closest('button');
    if(e.target.closest('summary')?.parentElement===node&&node){for(const other of root.querySelectorAll('.review-card[open]'))if(other!==node)other.open=false;state.open=node.open?'':idOf(item(node));return}
    const detail=e.target.closest('summary')?.parentElement,box=detail?.closest('[data-retry-hint]');
    if(box&&node&&!detail.open){
      const w=item(node),d=draft(w),id=box.dataset.retryHint,level=detail===box?1:2;
      if(level>hintLevel(d.hints[id])){
        d.hints[id]=level;d.requestId='';
        try{sessionStorage.setItem(hintKey(w),JSON.stringify(d.hints))}catch{}
      }
      return;
    }
    const history=e.target.closest('.review-history > summary');
    if(history&&node&&!history.parentElement.open&&!teacher){
      e.preventDefault();const w=item(node);
      try{await recordRead(w,draft(w));history.parentElement.open=true}catch(err){node.querySelector('[data-message]').textContent=err.message}return;
    }
    if(!b)return;
    if(b.hasAttribute('data-filter')){state.filter=b.dataset.filter;state.limit=10;draw();return}
    if(b.hasAttribute('data-more')){state.limit+=10;draw();return}
    if(b.hasAttribute('data-paper-start')){
      const group=shown[Number(b.closest('[data-paper]').dataset.paper)],key=reviewGroupKey(group[0]);
      if(state.passage===key){state.passage=''}else{state.passage=key;const d=state.passageDrafts.get(key);if(d&&d.finished)state.passageDrafts.delete(key)}
      draw();return;
    }
    if(!node)return;
    if(b.hasAttribute('data-start'))return start(node);
    if(b.hasAttribute('data-solution')){
      const w=item(node),d=draft(w),out=node.querySelector('[data-original]'),msg=node.querySelector('[data-message]');
      if(!out.hidden){out.hidden=true;b.textContent='查看原作答和解析';return}
      b.disabled=true;
      try{
        await recordRead(w,d);
        out.innerHTML=original(w);out.hidden=false;b.textContent='收起原作答和解析';
      }catch(err){msg.textContent=err.message}finally{b.disabled=false}
    }
  };
  root.onsubmit=async e=>{
    e.preventDefault();const form=e.target,node=form.closest('[data-row]'),w=item(node),d=draft(w),button=form.querySelector('[type="submit"]'),msg=node.querySelector('[data-message]');
    const answers=[...form.querySelectorAll('[data-slot]')].filter(el=>el.type!=='radio'||el.checked).map(el=>{
      const questionId=el.dataset.slot,level=hintLevel(d.hints[questionId]);
      return {questionId,answer:el.value,...(level?{hintLevel:level}:{})};
    });
    button.disabled=true;d.requestId||='review-'+crypto.randomUUID();
    try{
      const res=await api('review',{accountName:name,attemptId:w.id,index:w.i,id:d.requestId,action:'retry',answers,reason:form.querySelector('[data-reason]').value,sawSolution:d.seen});
      const event=res.attempt;onSave(event);if(!events.some(x=>x.id===event.id&&x.name===event.name))events=[...events,event];
      try{sessionStorage.removeItem(hintKey(w))}catch{}
      all=availableEntries();state.drafts.delete(idOf(w));state.open=idOf(w);state.filter='retried';draw();
      const current=[...root.querySelectorAll('[data-row]')].find(n=>idOf(item(n))===state.open);
      if(current){const feedback=current.querySelector('[data-message]');feedback.textContent=(event.correct?'重做答对。':'这次仍有错误。')+'本次参考答案：'+event.expected.join('；')+'。'+(event.priorAnswerNowCorrect?'原来的作答按现行题库也判对。':'')+'下一次复习：'+item(current).due+'。';if(event.evidence){const quote=document.createElement('blockquote');quote.textContent=plainPaperText(event.evidence);feedback.append(quote)}feedback.tabIndex=-1;feedback.focus({preventScroll:true})}
    }catch(err){msg.textContent=err.message;button.disabled=false}
  };
  const requested=new URLSearchParams(location.search);
  const requestedId=requested.get('reviewAttempt'),requestedUnit=requested.get('reviewUnit');
  const ref=location.hash==='#wrong'&&(requestedId||requestedUnit)?JSON.stringify([requestedId,requestedUnit]):'';
  const targetPaper=ref&&all.find(w=>(!requestedId||w.id===requestedId)&&(!requestedUnit||reviewPaperId(w.r,w.q)===requestedUnit||w.r.unitId===requestedUnit));
  const newlySelected=targetPaper&&ref!==state.deepLink;
  if(!ref)state.deepLink='';
  if(newlySelected){
    state.deepLink=ref;state.subject='';state.skill='';state.filter='all';state.open='';
    state.limit=Math.max(10,grouped(all).findIndex(g=>reviewGroupKey(g[0])===reviewGroupKey(targetPaper))+1);
  }
  if(startDueReview&&!teacher&&all.some(w=>w.needsReview)){
    const next=all.find(w=>w.needsReview);
    state.subject='';state.skill='';state.filter='due';state.limit=10;
    state.open=idOf(next);draft(next).active=true;
  }
  draw();
  if(targetPaper){
    const n=shown.findIndex(g=>reviewGroupKey(g[0])===reviewGroupKey(targetPaper));
    const selected=root.querySelector('[data-paper="'+n+'"]');
    if(selected){selected.classList.add('review-selected');if(newlySelected)selected.scrollIntoView?.({block:'start'})}
  }
}

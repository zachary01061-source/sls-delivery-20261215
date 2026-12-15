const subjects=new Map([['listening','听力'],['reading','阅读'],['speaking','口语'],['writing','写作'],['vocabulary','词汇']]);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const subjectLabel=value=>subjects.get(value)||'练习';
const label=row=>esc(subjectLabel(row.subject));
const rowsList=items=>'<ul class="hw-list">'+items.join('')+'</ul>';
const empty=message=>'<p class="hw-empty">'+esc(message)+'</p>';
const monthDay=iso=>Number(iso.slice(5,7))+'月'+Number(iso.slice(8,10))+'日';
let mounted;

function safeExerciseLink(value){
  if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//'))return '';
  try{
    const url=new URL(value,location.origin);
    return url.origin===location.origin?url.pathname+url.search+url.hash:'';
  }catch{return '';}
}
export async function resumeAssignedExercise(id,api){
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id||''))return '';
  const data=await api('class-homework?assignment='+encodeURIComponent(id));
  const href=safeExerciseLink(data.assignments?.find(row=>row.id===id)?.url);
  if(!href)return '';
  const target=new URL(href,location.origin);
  return target.searchParams.get('classAssignment')===id?href:'';
}
function taskName(row){
  let detail=row.detail||'';
  if(row.subject==='speaking'){
    // Older assignment snapshots cut off mid-cue at the 100th character.
    detail=detail.split(/\s+You should (?:say|include)\s*:/i)[0].trim();
    if(detail.replace(/^教材 · /,'').length===100&&!/[.!?。？！]$/.test(detail))detail=detail.replace(/\s+\S*$/,'')+'…';
  }
  const missing=row.missingAnswers?'<small class="hw-missing">已交，漏答 '+esc(row.missingAnswers)+' 题</small>':'';
  return '<div class="hw-task"><span class="hw-subject">'+label(row)+'</span><strong>'+esc(row.title)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+missing+'</div>';
}
function otherCard(row,teacher){
  return (row.otherCards||[]).map(card=>'<p class="hw-alternate">'+(teacher?'<b>'+esc(card.name)+'</b>':'')+'已上传同主题的另一张口语题卡，尚未计入本题。<a href="'+esc(safeExerciseLink(card.src))+'" target="_blank" rel="noopener">听录音</a></p>').join('');
}
function studentRows(data){
  if(!data.assignments.length)return empty(data.channel==='weekend'?'这个周末没有分配给你的作业。':'当天没有已发布的作业。');
  const partial=data.assignments.filter(row=>!row.done&&row.missingAnswers>0);
  const remaining=data.assignments.filter(row=>!row.done&&!row.missingAnswers);
  const completed=data.assignments.filter(row=>row.done);
  const rowHtml=row=>{
    const link=safeExerciseLink(row.url),available=(data.weekend?.startDay||data.day)<=data.today;
    const action=available&&link?'<a class="hw-link" href="'+esc(link)+'">'+(row.done?'再练一次':row.missingAnswers?'重新作答':'开始作业')+' <span aria-hidden="true">→</span></a>':'<small>'+(available?'入口暂不可用':'到日期后开放')+'</small>';
    return '<li><div>'+taskName(row)+otherCard(row,false)+'</div>'+action+'</li>';
  };
  return (remaining.length?'<h3>待做 <span>'+remaining.length+'</span></h3>'+rowsList(remaining.map(rowHtml)):partial.length?'':'<p class="hw-finished">'+(data.weekend?'周末':'当天')+'作业已全部完成。</p>')+
    (partial.length?'<h3>已交，有漏答 <span>'+partial.length+'</span></h3>'+rowsList(partial.map(rowHtml)):'')+
    (completed.length?'<details class="hw-completed"><summary>已交 · '+completed.length+' 项</summary>'+rowsList(completed.map(rowHtml))+'</details>':'');
}
function teacherRows(data){
  if(!data.assignments.length)return empty(data.weekend?'这个周末还没有发布作业。':'当天没有已发布的作业。');
  const roster=data.students||[];
  return rowsList(data.assignments.map(row=>{
    const assigned=[...new Set(row.assignedNames||row.targets||roster)],done=new Set(row.completedNames||[]);
    const incomplete=new Map((row.partial||[]).filter(entry=>assigned.includes(entry.name)&&!done.has(entry.name)).map(entry=>[entry.name,entry.missing]));
    const names=assigned.filter(name=>done.has(name)),pending=assigned.filter(name=>!done.has(name)&&!incomplete.has(name));
    const partial=[...incomplete].map(([name,n])=>name+'（漏答 '+n+' 题）');
    return '<li class="hw-staff-row">'+taskName(row)+'<details class="hw-progress" data-hw-task="'+esc(row.id)+'"><summary>'+(names.length+partial.length)+' / '+assigned.length+' 人已交'+(partial.length?'，其中 '+partial.length+' 人有漏答':'')+(row.otherCards?.length?'，另有 '+row.otherCards.length+' 份相近题卡':'')+'</summary>'+otherCard(row,true)+
      (partial.length?'<p><b>已交，有漏答</b>'+esc(partial.join('、'))+'</p>':'')+
      (pending.length?'<p><b>待交</b>'+esc(pending.join('、'))+'</p>':'')+(names.length?'<p><b>'+(partial.length?'已交齐':'已交')+'</b>'+esc(names.join('、'))+'</p>':'')+'</details></li>';
  }));
}
export function dailyHomeworkSlot(){return '<section class="panel hw-panel" data-class-homework aria-label="班级作业"></section>';}

function saturday(day){
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+6-(d.getUTCDay()||7));
  return d.toISOString().slice(0,10);
}
const sunday=day=>new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10);
const weekendLabel=(start,end=sunday(start))=>monthDay(start)+'至'+monthDay(end);
const slotKey=data=>data.channel+'|'+(data.weekend?.startDay||data.day);
export function mountDailyHomework(node,{api,actor,teacher,today,full,forStudent=''}){
  if(!node)return;
  const context=JSON.stringify([actor,teacher,today,full,forStudent]);
  if(mounted?.context===context){
    node.replaceWith(mounted.node);mounted.refresh();return;
  }
  // Moving from the home summary to the editor keeps the chosen slot.
  const owner=JSON.stringify([actor,teacher,today,forStudent]);
  const previous=mounted?.owner===owner?mounted.state():null;
  const refs={},days=previous?.days||{daily:today,weekend:saturday(today)},drafts=previous?.drafts||new Map();
  let channel=previous?.channel||'daily',data=null,calendar=[],readVersion=0,reading=false,editor=null,lastRead=0,initial=!previous;
  const day=()=>days[channel];
  const selected=()=>channel+'|'+day();
  const recall='homework-return:'+actor+':'+today;
  // A student returning from an older assignment should see that same list.
  if(!teacher)try{
    const saved=sessionStorage.getItem(recall);
    if(saved){
      sessionStorage.removeItem(recall);
      const [kind,date]=saved.split('|');
      if(Object.hasOwn(days,kind)&&/^20\d\d-\d\d-\d\d$/.test(date)&&date<=today){
        channel=kind;days[kind]=date;initial=false;
      }
    }
  }catch{}
  node.innerHTML='<header class="hw-head"><div><div class="hw-channels" role="group" aria-label="作业类型"><button type="button" data-hw-channel="daily">每日作业</button><button type="button" data-hw-channel="weekend">周末作业</button></div>'+
    '<p><span data-hw-meta></span>　<button class="hw-text" data-hw-refresh type="button">刷新进度</button></p></div>'+
    '<div class="hw-dates"><label class="hw-date"><span>作业记录（含往期）</span><select data-hw-history><option value="">按日期查看</option></select></label>'+
    (full?'<label class="hw-date"><span data-hw-date-label>作业日期</span><input data-hw-date type="date" required value="'+esc(day())+'"'+(teacher?'':' max="'+esc(today)+'"')+'></label>':
      '<button class="soft" data-page="homework">'+(teacher?'选题布置':'全部日期')+' →</button>')+'</div></header>'+
    '<p data-hw-sync class="hw-status" role="status"></p><div data-hw-summary aria-live="polite"></div><div data-hw-editor></div><p data-hw-status class="hw-status" role="status"></p>';
  for(const key of ['meta','summary','editor','status','date','date-label','history','sync','refresh'])refs[key]=node.querySelector('[data-hw-'+key+']');
  function meta(){
    const now=data?.today||today,range=channel==='weekend',source=data?.weekend?.sourceDay;
    for(const btn of node.querySelectorAll('[data-hw-channel]')){
      const kind=btn.dataset.hwChannel,count=calendar.find(entry=>entry.channel===kind&&entry.day===days[kind])?.count;
      btn.setAttribute('aria-pressed',String(kind===channel));
      btn.textContent=(kind==='daily'?'每日作业':'周末作业')+(count?' · '+count:'');
    }
    if(refs.date){
      refs.date.value=day();
      refs['date-label'].textContent=range?'选择周末所在周':'作业日期';
    }
    const past=(range?sunday(day()):day())<now;
    const hint=source?monthDay(source)+'已交的项目直接计入':range?'周六、周日共用一份':'';
    refs.meta.textContent=[range?weekendLabel(day()):day(),hint,past?(teacher?'往期记录': '往期作业，可补交'):''].filter(Boolean).join(' · ');
    const html='<option value="">'+(range?'本周末':'今天')+'</option>'+calendar.map(entry=>{
      const range=entry.channel==='weekend';
      const description=range?entry.day+' 至 '+sunday(entry.day).slice(5)+' 周末':entry.day+' 每日';
      return '<option value="'+esc(slotKey(entry))+'">'+esc(description)+' · '+entry.count+' 项</option>';
    }).join('');
    if(refs.history.innerHTML!==html)refs.history.innerHTML=html;
    refs.history.disabled=!calendar.length&&day()===(range?saturday(today):today);
    if(calendar.some(item=>slotKey(item)===selected()))refs.history.value=selected();
    else if(day()===(range?saturday(today):today))refs.history.value='';
    else refs.history.selectedIndex=-1;
  }
  function buildEditor(){
    if(!data?.canPublish||!full||(data.weekend?.endDay||data.day)<(data.today||today)){refs.editor.replaceChildren();editor=null;return;}
    const intendedStudent=forStudent||new URLSearchParams(location.search).get('forStudent');
    if(intendedStudent&&!(data.students||[]).includes(intendedStudent)){
      refs.editor.innerHTML='<p class="hw-status" role="alert">这名学生不在当前作业名单中，请返回学生档案重新选择。</p><button type="button" class="soft" data-page="profiles">返回学生档案</button>';
      editor=null;return;
    }
    if(editor?.key===selected()){editor.update(data);return;}
    editor=newEditor(refs.editor,api,data,drafts,async()=>load(true),m=>{refs.status.textContent=m;},forStudent);
  }
  function choose(kind,date){
    initial=false;
    if(channel===kind&&day()===date){meta();return;}
    channel=kind;days[kind]=date;data=null;editor=null;
    refs.editor.replaceChildren();refs.summary.replaceChildren();refs.status.textContent='';refs.sync.textContent='';meta();void load(true);
  }
  async function load(force=false){
    if(!force&&reading)return;
    reading=true;refs.refresh.disabled=true;
    const ticket=++readVersion,requested=selected();
    try{
      const next=await api('class-homework?day='+day()+'&channel='+channel+'&calendar=1');
      if(!node.isConnected||ticket!==readVersion||requested!==selected())return;
      if(slotKey(next)!==requested||!Array.isArray(next.assignments))throw Error('作业日期或数据不完整。');
      lastRead=Date.now();refs.sync.textContent='';
      calendar=next.calendar||[];
      if(initial&&!forStudent&&!next.assignments.length){
        // On an empty day surface the active weekend, then the most recent
        // assigned slot. A manual date choice always wins over this default.
        const active=calendar.find(entry=>entry.channel==='weekend'&&entry.day<=today&&today<=sunday(entry.day));
        const fallback=active||(!teacher&&calendar.find(entry=>entry.day<=today));
        if(fallback&&slotKey(fallback)!==requested){choose(fallback.channel,fallback.day);return;}
      }
      initial=false;
      const changed=JSON.stringify(data)!==JSON.stringify(next);
      data=next;
      if(changed){
        meta();
        const opened=[...refs.summary.querySelectorAll('details[open]')].map(el=>el.dataset.hwTask||el.className);
        refs.summary.innerHTML=teacher?teacherRows(data):studentRows(data);
        for(const el of refs.summary.querySelectorAll('details'))if(opened.includes(el.dataset.hwTask||el.className))el.open=true;
      }
      buildEditor();return data;
    }catch(error){
      if(node.isConnected&&ticket===readVersion)refs.sync.textContent=(data?'进度未更新，当前显示上次结果。':'未能读取作业。')+error.message+' 请点「刷新进度」重试。';
    }finally{
      if(ticket===readVersion){reading=false;refs.refresh.disabled=false;}
    }
  }
  for(const button of node.querySelectorAll('[data-hw-channel]'))button.addEventListener('click',()=>{
    const kind=button.dataset.hwChannel;
    choose(kind,days[kind]);
  });
  refs.history.addEventListener('change',()=>{
    const entry=calendar.find(item=>slotKey(item)===refs.history.value);
    if(entry)choose(entry.channel,entry.day);else choose(channel,channel==='weekend'?saturday(today):today);
  });
  refs.summary.addEventListener('click',event=>{
    if(!teacher&&event.target.closest('.hw-link'))try{sessionStorage.setItem(recall,selected());}catch{}
  });
  refs.refresh.addEventListener('click',()=>void load());
  refs.date?.addEventListener('change',()=>{
    const next=refs.date.value;
    if(!next||!refs.date.validity.valid){refs.date.value=day();return;}
    choose(channel,channel==='weekend'?saturday(next):next);
  });
  mounted={context,node,owner,state:()=>({channel,days:{...days},drafts}),refresh:()=>{if(Date.now()-lastRead>=4500)void load();}};
  node.addEventListener('refresh-daily-homework',()=>void load());meta();void load(true);
}

function newEditor(host,api,dayData,drafts,reload,notice,forStudent=''){
  const day=dayData.day,channel=dayData.channel,key=slotKey(dayData),roster=dayData.students||[],prefill=new URLSearchParams(location.search);
  const candidate=forStudent||prefill.get('forStudent');
  const person=roster.includes(candidate)?candidate:'';
  host.innerHTML='<details class="hw-picker" data-hw-picker><summary>'+((dayData.assignments.length||drafts.has(key))?'调整作业题目':'从题库选题')+'</summary><div data-hw-form></div></details>';
  const picker=host.firstElementChild,form=picker.querySelector('[data-hw-form]');
  let draft=drafts.get(key),subject=subjects.has(prefill.get('subject'))?prefill.get('subject'):'listening',query='',cursor=0,queryVersion=0,searchTimer,saving=false,loaded=false;
  let found=[],nextTargets=person?[person]:null;
  const parts={source:'',chapter:'',volume:'',test:'',part:'',skill:'',section:''};
  const isPaper=()=>['listening','reading'].includes(subject);
  const sourceNames={jfd:'九分达人',cambridge:'剑桥雅思',bank:'真题题库',wanglu:'王陆语料库'};
  const filters=[
    ['source','题目来源','全部来源'],['chapter','章节','全部章节'],['volume','册','全部册数'],['test','套','全部 Test'],
    ['part','部分','全部部分'],['skill','作答范围','整篇题目']
  ];
  function renderFilters(facets={}){
    const area=form.querySelector('[data-hw-paper-filters]');
    area.hidden=!isPaper()&&subject!=='writing';
    if(subject==='writing'){
      const options=parts.part==='1'?[['intro','引言'],['overview','概述'],['detail1','细节一'],['detail2','细节二']]:[['intro','开头段'],['body1','主体第一段'],['body2','主体第二段'],['conclusion','结尾段']];
      const opts=([id,title])=>'<option value="'+id+'"'+(id===parts.section?' selected':'')+'>'+title+'</option>';
      area.innerHTML='<label>写作任务<select data-hw-paper="part"><option value="2">Task 2 大作文</option><option value="1">Task 1 小作文</option></select></label>'+
        '<label>写作范围<select data-hw-paper="section">'+[['full','全文'],...options].map(opts).join('')+'</select></label>';
      area.querySelector('[data-hw-paper="part"]').value=parts.part||'2';
      return;
    }
    if(!isPaper())return;
    const choices={source:Object.keys(sourceNames).filter(s=>subject==='listening'||!['jfd','wanglu'].includes(s)),chapter:facets.chapters||[],volume:facets.volumes||[],test:facets.tests||[],part:facets.parts||[],skill:facets.skills||[]};
    area.innerHTML=filters.map(([key,label,all])=>{
      const entries=[...choices[key]];
      if(key==='skill'&&parts.skill&&!entries.includes(parts.skill))entries.push(parts.skill);
      if((key==='chapter'&&parts.source!=='wanglu')||(parts.source==='wanglu'&&['skill','part'].includes(key)))return '';
      if((key==='volume'||key==='test')&&(!['jfd','cambridge'].includes(parts.source)||!entries.length))return '';
      const name=v=>key==='source'?sourceNames[v]:key==='chapter'?'第 '+v+' 章':key==='volume'?'第 '+v+' 册':key==='test'?'Test '+v:key==='part'?(subject==='reading'?'Passage ':'Part ')+v:v;
      return '<label>'+label+'<select data-hw-paper="'+key+'"><option value="">'+all+'</option>'+entries.map(v=>'<option value="'+esc(v)+'"'+(String(v)===parts[key]?' selected':'')+'>'+esc(name(v))+'</option>').join('')+'</select></label>';
    }).join('');
  }
  function baseline(data){return new Map(data.assignments.map(r=>[r.unitId,r]));}
  if(!draft||!hasEdits()&&draft.revision!==dayData.revision){
    const base=baseline(dayData);draft={base,selected:new Map(base),revision:dayData.revision};drafts.set(key,draft);
  }
  function valid(){return host.isConnected&&picker.isConnected;}
  function namesKey(targets){return targets==null?'*':JSON.stringify([...targets].sort());}
  function audience(targets){return targets==null?'全班':targets.length===0?'请选择学生':targets.length<=2?targets.join('、'):'指定 '+targets.length+' 人';}
  function audiencePicker(key,targets,title){
    return '<details class="hw-audience" data-hw-audience="'+esc(key)+'"><summary>'+esc(title)+' · <span>'+esc(audience(targets))+'</span></summary>'+
      '<div><label>布置范围<select data-hw-scope><option value="all"'+(targets==null?' selected':'')+'>全班</option><option value="group"'+(targets==null?'':' selected')+'>指定学生</option></select></label>'+
      '<fieldset class="hw-people" '+(targets==null?'hidden':'')+'><legend>选择学生</legend>'+roster.map(n=>'<label><input type="checkbox" data-hw-person value="'+esc(n)+'"'+(targets?.includes(n)?' checked':'')+'>'+esc(n)+'</label>').join('')+'</fieldset></div></details>';
  }
  function selectedHtml(){
    const rows=[...draft.selected.values()];
    return rows.length?rowsList(rows.map(r=>'<li><div>'+taskName(r)+audiencePicker(r.unitId,r.targets,'作业对象')+'</div><button type="button" class="hw-text" data-hw-remove="'+esc(r.unitId)+'" aria-label="移除 '+esc(r.title)+'">移除</button></li>')):empty('还没有选题。');
  }
  function hasEdits(){return draft.base.size!==draft.selected.size||[...draft.selected].some(([id,r])=>!draft.base.has(id)||namesKey(r.targets)!==namesKey(draft.base.get(id).targets));}
  function publishState(){
    form.querySelector('[data-hw-publish]').disabled=saving||!hasEdits()||draft.selected.size>50||[...draft.selected.values()].some(r=>r.targets?.length===0);
  }
  function selection(){
    form.querySelector('[data-hw-count]').textContent='已选 '+draft.selected.size+' 项';
    const list=form.querySelector('[data-hw-selected]'),opened=new Set([...list.querySelectorAll('details[open]')].map(el=>el.dataset.hwAudience));
    list.innerHTML=selectedHtml();
    for(const el of list.querySelectorAll('details'))el.open=opened.has(el.dataset.hwAudience);
    publishState();
    for(const box of form.querySelectorAll('[data-hw-option]'))box.checked=draft.selected.has(box.value);
  }
  async function showCatalog(offset=0){
    const ticket=++queryVersion;
    const results=form.querySelector('[data-hw-results]'),paging=form.querySelector('[data-hw-paging]');
    results.setAttribute('aria-busy','true');
    paging.replaceChildren();found=[];
    results.innerHTML=empty('正在读取题目…');
    try{
      const params=new URLSearchParams({subject,q:query,offset:String(offset)});
      if(subject==='writing'){params.set('part',parts.part||'2');params.set('section',parts.section||'full');}
      if(isPaper())for(const [key,value] of Object.entries(parts))if(value)params.set(key,value);
      const d=await api('class-homework/catalog?'+params);
      if(!valid()||ticket!==queryVersion)return;
      renderFilters(d.facets);found=d.items;cursor=Number(d.offset)||0;
      results.innerHTML=found.length?found.map(r=>'<label class="hw-option"><input type="checkbox" data-hw-option value="'+esc(r.unitId)+'"'+(draft.selected.has(r.unitId)?' checked':'')+'><span><strong>'+esc(r.title)+'</strong>'+(r.detail?'<small>'+esc(r.detail)+'</small>':'')+'</span></label>').join(''):empty('没有找到题目，请换个关键词。');
      const end=cursor+found.length;
      paging.innerHTML='<span>'+(found.length?(cursor+1)+'–'+end+' / '+d.total+' 项':'')+'</span>'+
        (cursor>0?'<button class="hw-text" type="button" data-hw-prev>上一页</button>':'')+
        (end<d.total?'<button class="hw-text" type="button" data-hw-next>下一页</button>':'');
    }catch(error){
      if(valid()&&ticket===queryVersion){results.innerHTML='<p>'+esc(error.message)+'</p><button type="button" class="hw-text" data-hw-find>重新搜索</button>';}
    }finally{if(valid()&&ticket===queryVersion)results.removeAttribute('aria-busy');}
  }
  function draw(){
    if(loaded)return;
    loaded=true;
    form.innerHTML='<div class="hw-grid"><div class="hw-bank">'+audiencePicker('',nextTargets,'新选题目布置给')+'<div class="hw-filters"><label>科目<select data-hw-subject>'+[...subjects].map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label><label>搜索题库<input type="search" placeholder="输入篇名或题目关键词" data-hw-search></label></div><div class="hw-filters" data-hw-paper-filters hidden></div><div class="hw-results" data-hw-results></div><div class="hw-paging" data-hw-paging></div></div>'+
      '<div class="hw-selection"><h3 data-hw-count></h3><div data-hw-selected></div><button type="button" data-hw-publish>'+(dayData.weekend?'发布周末作业':'发布每日作业')+'</button><p class="hw-status" data-hw-edit-status role="status"></p></div></div>';
    form.querySelector('[data-hw-subject]').value=subject;selection();void showCatalog();
  }
  picker.addEventListener('toggle',()=>{if(picker.open)draw();});
  // On an empty day a teacher can start choosing immediately.
  if(!dayData.assignments.length||person){picker.open=true;draw();}
  form.addEventListener('input',e=>{
    if(!e.target.matches('[data-hw-search]'))return;
    query=e.target.value.trim();queryVersion++;clearTimeout(searchTimer);searchTimer=setTimeout(()=>void showCatalog(),225);
  });
  form.addEventListener('change',e=>{
    if(saving)return;
    const scope=e.target.closest('[data-hw-audience]');
    if(scope&&(e.target.matches('[data-hw-scope]')||e.target.matches('[data-hw-person]'))){
      const key=scope.dataset.hwAudience,group=scope.querySelector('[data-hw-scope]').value==='group';
      const selected=group?[...scope.querySelectorAll('[data-hw-person]:checked')].map(input=>input.value):null;
      scope.querySelector('fieldset').hidden=!group;
      scope.querySelector('summary span').textContent=audience(selected);
      if(key){const row=draft.selected.get(key);if(row)draft.selected.set(key,{...row,targets:selected});}
      else nextTargets=selected;
      publishState();return;
    }
    if(e.target.matches('[data-hw-subject]')){
      subject=e.target.value;for(const key of Object.keys(parts))parts[key]='';renderFilters();clearTimeout(searchTimer);void showCatalog();return;
    }
    if(e.target.matches('[data-hw-paper]')){
      const key=e.target.dataset.hwPaper,keys=Object.keys(parts);
      parts[key]=e.target.value;
      for(const after of keys.slice(keys.indexOf(key)+1))if(after!=='skill'||parts.source==='wanglu')parts[after]='';
      if(subject==='writing')renderFilters();
      clearTimeout(searchTimer);void showCatalog();return;
    }
    if(!e.target.matches('[data-hw-option]'))return;
    const item=found.find(r=>r.unitId===e.target.value);if(!item)return;
    const hint=form.querySelector('[data-hw-edit-status]');
    if(e.target.checked&&draft.selected.size>=50){e.target.checked=false;hint.textContent='每份作业最多选 50 项。';return;}
    if(e.target.checked)draft.selected.set(item.unitId,{...item,targets:nextTargets?[...nextTargets]:null});else draft.selected.delete(item.unitId);
    hint.textContent='';selection();
  });
  form.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||saving)return;
    if(b.hasAttribute('data-hw-prev')){void showCatalog(Math.max(0,cursor-30));return;}
    if(b.hasAttribute('data-hw-next')){void showCatalog(cursor+found.length);return;}
    if(b.hasAttribute('data-hw-find')){void showCatalog();return;}
    if(b.hasAttribute('data-hw-remove')){draft.selected.delete(b.dataset.hwRemove);selection();return;}
    if(!b.hasAttribute('data-hw-publish')||!hasEdits())return;
    const hint=form.querySelector('[data-hw-edit-status]');hint.textContent='';saving=true;selection();
    try{
      await api('class-homework',{day,channel,revision:draft.revision,unitIds:[...draft.selected.keys()],targets:Object.fromEntries([...draft.selected].map(([id,r])=>[id,r.targets??null]))});
      drafts.delete(key);
      if(!valid())return;
      draft.base=new Map(draft.selected);
      picker.open=false;picker.querySelector('summary').textContent=draft.base.size?'调整作业题目':'从题库选题';
      const scope=dayData.weekend?weekendLabel(day)+' 周末作业':day+' 每日作业';
      notice(draft.selected.size?'已发布 '+scope+'，共 '+draft.selected.size+' 项。':'已撤下 '+scope+'。');
      const fresh=await reload();
      if(!valid()||!fresh)return;
      draft.base=baseline(fresh);draft.selected=new Map(draft.base);draft.revision=fresh.revision;
      drafts.set(key,draft);
    }catch(error){
      if(!valid())return;
      if(error.status===409){
        try{
          const latest=await api('class-homework?day='+day+'&channel='+channel),base=baseline(latest),selected=new Map(base);
          if(!valid())return;
          for(const id of draft.base.keys())if(!draft.selected.has(id))selected.delete(id);
          for(const [id,r] of draft.selected)if(!draft.base.has(id)||namesKey(r.targets)!==namesKey(draft.base.get(id).targets))selected.set(id,r);
          Object.assign(draft,{base,selected,revision:latest.revision});await reload();
          hint.textContent='当天题目刚有更新，已保留你的修改。请核对后再发布。';
        }catch(e){hint.textContent=e.message;}
      }else hint.textContent=error.message;
    }finally{saving=false;if(valid())selection();}
  });
  function update(latest){
    if(saving||hasEdits()||draft.revision===latest.revision)return;
    draft.base=baseline(latest);draft.selected=new Map(draft.base);draft.revision=latest.revision;
    picker.querySelector('summary').textContent=draft.base.size?'调整作业题目':'从题库选题';
    if(loaded)selection();
  }
  return {key,update};
}

import {bankFetch as fetch} from './bank-session.mjs';
import {resultText} from './raw-results.mjs';
const subjects={reading:'阅读',listening:'听力',writing:'写作',speaking:'口语',dictation:'听写',vocabulary:'词汇',synonym:'同义替换',ideas:'观点复习'};
const rubricLabels={TA:'任务完成情况',TR:'任务回应',CC:'连贯与衔接',LR:'词汇资源',GRA:'语法多样性与准确性',FC:'流利度与连贯性',P:'发音'};
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localDay=v=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(v));
const options=(entries,picked)=>entries.map(([value,label])=>'<option value="'+h(value)+'"'+(value===picked?' selected':'')+'>'+h(label)+'</option>').join('');
const isRubric=type=>['writing','speaking'].includes(type);
const codes=d=>d.type==='speaking'?['FC','LR','GRA','P']:[d.taskKind==='task1'?'TA':'TR','CC','LR','GRA'];
const pendingKey='sls-offline-pending-id-v1';
let draft=null,busy=false,message='',error=false;
function blank(today){return {date:today,name:'',type:'reading',title:'',source:'',mode:'reading-full',taskKind:'task1',notes:'',correct:'',total:''};}
function markFields(d){
  if(d.mode==='completed')return '<p class="off-note">这一次只登记完成情况。</p>';
  if(d.mode==='rubric')return '<div class="off-bands">'+codes(d).map(key=>'<label>'+rubricLabels[key]+' <small>'+key+'</small><input class="field" type="number" required min="0" max="9" step="0.5" name="'+key+'" inputmode="decimal" value="'+h(d[key])+'" placeholder="0–9"></label>').join('')+'</div>';
  const full=d.mode==='reading-full'||d.mode==='listening-full';
  let sectionPicker='';
  if(d.mode==='accuracy'&&['reading','listening'].includes(d.type)){
    const listening=d.type==='listening',section= listening?'Part':'Passage';
    const choices=Array.from({length:listening?4:3},(_,i)=>[String(i+1),'完整 '+section+' '+(i+1)+(listening?'（10 题）':'')]);
    if(listening)choices.push(['double-p1','两套完整 Part 1（共 20 题）']);
    sectionPicker='<label>本次完成的考段<select name="sectionChoice">'+options([['','其他练习 / 未标明段次'],...choices],d.sectionChoice||'')+'</select></label>';
  }
  return sectionPicker+'<div class="off-pair"><label>答对题数<input class="field" type="number" name="correct" min="0" max="'+(full?40:10000)+'" step="1" inputmode="numeric" required value="'+h(d.correct)+'"></label><label>总题数<input class="field" type="number" name="total" min="1" max="10000" step="1" inputmode="numeric" required '+(full?'readonly ':'')+'value="'+h(full?40:d.total)+'"></label></div>';
}
function taskFields(d){
  const scoreMode=isRubric(d.type)?['rubric','雅思四项评分']:['accuracy','正确题数 / 总题数'];
  return '<div class="off-pair">'+(d.type==='writing'?'<label>写作任务<select name="taskKind">'+options([['task1','Task 1 · 小作文'],['task2','Task 2 · 大作文']],d.taskKind)+'</select></label>':'')+
    '<label>登记方式<select name="mode">'+options([scoreMode,...(d.type==='reading'?[['reading-full','每周阅读单科模考（40 题）']]:d.type==='listening'?[['listening-full','听力整卷（40 题）']]:[]),['completed','只记完成']],d.mode)+'</select></label></div><div class="off-scores">'+markFields(d)+'</div>';
}
function recordList(events,date,catalog=[]){
  const rows=events.filter(row=>row.kind==='attempt'&&(row.trainingDate||localDay(row.createdAt))===date).sort((a,b)=>b.seq-a.seq);
  if(!rows.length)return '<p class="off-note">这一天还没有训练记录。</p>';
  return '<div class="table-wrap"><table><thead><tr><th>学生</th><th>项目</th><th>练习</th><th>来源</th><th>结果</th></tr></thead><tbody>'+rows.map(row=>{
    const result=resultText(row,catalog);
    return '<tr><td>'+h(row.name)+'</td><td>'+h(subjects[row.type]||({weekly:'每周打卡',material:'资料学习'}[row.type])||row.type)+'</td><td>'+h(row.title)+'</td><td>'+h(row.offline?row.sourceDetail:'在线提交')+'</td><td>'+h(result)+'</td></tr>';
  }).join('')+'</tbody></table></div>';
}
export function renderOffline({names,today,events,catalog}){
  if(!draft)draft=blank(today);
  const d=draft;
  return '<div id="offline-room"><div class="section-head"><h2>线下训练登记</h2></div><section class="panel"><form id="offline-entry"><fieldset '+(busy?'disabled':'')+'><div class="off-grid">'+
    '<label>学生<select name="name" required>'+options([['','请选择学生'],...names.map(n=>[n,n])],d.name)+'</select></label><label>训练日期<input class="field" type="date" name="date" required max="'+h(today)+'" value="'+h(d.date)+'"></label>'+
    '<label>项目<select name="type">'+options(Object.entries(subjects),d.type)+'</select></label><label>训练来源<input class="field" name="source" required list="offline-sources" placeholder="例如：课堂纸笔练习" maxlength="120" value="'+h(d.source)+'"><datalist id="offline-sources"><option value="课堂纸笔练习"><option value="课堂口头练习"><option value="课后作业"><option value="随堂测验"></datalist></label>'+
    '<label class="wide">篇目或练习名称<input class="field" name="title" required maxlength="160" placeholder="例如：剑桥雅思 5 · Test 1 · Passage 1" value="'+h(d.title)+'"></label></div><div id="offline-grade">'+taskFields(d)+'</div>'+
    '<label>课堂备注 <small>选填，学生可见</small><textarea class="field" name="notes" maxlength="1500" rows="2">'+h(d.notes)+'</textarea></label><div class="actions"><button type="submit">保存到学习档案</button><button class="soft" type="button" data-clear-offline>清空表单</button></div></fieldset>'+
    '<p class="off-message'+(error?' error':'')+'" role="status" aria-live="polite">'+h(message)+'</p></form></section>'+
    '<section class="panel off-day"><h3><span id="offline-day">'+h(d.date)+'</span> 训练结果</h3><div id="offline-list">'+recordList(events,d.date,catalog)+'</div></section></div>';
}
function feedback(room,content,failed=false){
  message=content;error=failed;
  const box=room?.querySelector('.off-message');
  if(box){box.textContent=message;box.classList.toggle('error',failed);}
}
function requestBody(d){
  const data={name:d.name,date:d.date,type:d.type,source:d.source.trim(),title:d.title.trim(),taskKind:d.taskKind,mode:d.mode,notes:d.notes.trim()};
  if(['accuracy','reading-full','listening-full'].includes(d.mode)){data.mode='accuracy';data.correct=Number(d.correct);data.total=Number(d.total);}
  if(d.mode==='reading-full'||d.mode==='listening-full'){data[d.type+'FullSet']=true;data.total=40;}
  if(d.mode==='accuracy'&&['reading','listening'].includes(d.type)&&d.sectionChoice){
    data.examPart=d.sectionChoice==='double-p1'?1:Number(d.sectionChoice);
    if(d.sectionChoice==='double-p1')data.repeatPart1Count=2;
  }
  if(d.mode==='rubric')data.criteria=Object.fromEntries(codes(d).map(k=>[k,Number(d[k])]));
  return data;
}
async function requestId(data){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
  const signature=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
  let prior;try{prior=JSON.parse(sessionStorage.getItem(pendingKey));}catch{}
  if(prior?.signature===signature&&prior.id)return prior.id;
  const id=crypto.randomUUID();try{sessionStorage.setItem(pendingKey,JSON.stringify({signature,id}));}catch{}
  return id;
}
export function mountOffline(container,context,onSaved){
  const room=container.matches('#offline-room')?container:container.querySelector('#offline-room');
  if(!room)return;
  if(!document.querySelector('link[data-offline-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/portal/offline.css';link.dataset.offlineCss='';document.head.append(link);}
  const form=room.querySelector('#offline-entry');
  const capture=()=>Object.assign(draft,Object.fromEntries(new FormData(form)));
  form.oninput=()=>capture();
  form.onchange=e=>{
    capture();const key=e.target.name;
    if(key==='type'){draft.mode=isRubric(draft.type)?'rubric':draft.type==='reading'?'reading-full':'accuracy';draft.sectionChoice='';}
    if(['type','taskKind','mode'].includes(key)){
      for(const code of Object.keys(rubricLabels))delete draft[code];
      room.querySelector('#offline-grade').innerHTML=taskFields(draft);
    }
    if(key==='date'){room.querySelector('#offline-day').textContent=draft.date;room.querySelector('#offline-list').innerHTML=recordList(context.events,draft.date,context.catalog);}
  };
  const redraw=()=>{if(room.isConnected){const host=room.parentElement;room.outerHTML=renderOffline(context);mountOffline(host,context,onSaved);}};
  form.querySelector('[data-clear-offline]').onclick=()=>{draft=blank(context.today);feedback(room,'');redraw();};
  form.onsubmit=async event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;capture();
    const data=requestBody(draft);
    if(data.mode==='accuracy'&&data.correct>data.total){feedback(room,'答对题数不能超过总题数。',true);form.elements.namedItem('correct').focus();return;}
    busy=true;form.querySelector('fieldset').disabled=true;feedback(room,'正在保存…');
    let saved;
    try{
      const id=await requestId(data);
      const res=await fetch('/api/offline',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id}),cache:'no-store'});
      const result=await res.json();
      if(!res.ok)throw Error(result.error||'暂时无法保存，请重试。');
      saved=result.attempt;
      try{sessionStorage.removeItem(pendingKey);}catch{}
      const next=context.names[context.names.indexOf(data.name)+1]||'';
      draft={...blank(context.today),type:data.type,taskKind:data.taskKind,date:data.date,source:data.source,title:data.title,mode:data.readingFullSet||data.listeningFullSet?data.type+'-full':data.mode,total:data.total??'',sectionChoice:draft.sectionChoice||'',name:next};
      if(!context.events.some(e=>e.seq===saved.seq))context={...context,events:[...context.events,saved]};
      feedback(room,'已将「'+data.title+'」存入'+data.name+'的档案。'+(next?'可继续登记'+next+'的成绩。':''));
    }catch(e){feedback(room,e.message||'连接未成功，请重试。',true);}
    finally{busy=false;const visible=document.getElementById('offline-room');if(visible===room)redraw();else if(visible){const host=visible.parentElement;visible.outerHTML=renderOffline(context);mountOffline(host,context,onSaved);}}
    if(saved&&onSaved)await onSaved(saved);
  };
}

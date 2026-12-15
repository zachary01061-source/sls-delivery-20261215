const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=rows=>rows.map(([v,label])=>'<option value="'+esc(v)+'">'+esc(label)+'</option>').join('');
let mounted;
export function vocabHomeworkSlot(){
 return '<section class="panel" data-vocab-homework aria-label="真经词汇作业"></section>';
}
export function mountVocabHomework(slot,api,actor,admin,today,assignmentPage){
 if(!slot)return;
 const context=JSON.stringify([actor,admin,today,assignmentPage]);
 // The classroom refreshes on new receipts. Keep the teacher's calendar and selected group in place.
 if(mounted?.context===context){
  slot.replaceWith(mounted.node);
  mounted.node.dispatchEvent(new Event('refresh-vocabulary'));return;
 }
 const node=slot;mounted={node,context};
 const mayPublish=admin&&assignmentPage;
 node.innerHTML='<div class="section-head"><h2>真经词汇作业</h2><a href="/vocab/zhenjing.html">教材与自选练习</a></div>'+
  '<div data-zj-controls></div><div data-zj-rows aria-live="polite"></div><p class="muted" data-zj-status role="status"></p>';
 const status=node.querySelector('[data-zj-status]'),out=node.querySelector('[data-zj-rows]');
 let day=today,stamp='',inFlight=0,queried=0;
 async function load(force=false){
  const queryDay=day;
  if(!force&&Date.now()-queried<4500)return;
  queried=Date.now();const sequence=++inFlight;
  try{
   const {assignments}=await api('vocab-assignments?day='+encodeURIComponent(day));
   if(!node.isConnected||sequence!==inFlight)return;
   const next=JSON.stringify([day,assignments]);if(stamp===next)return;
   stamp=next;
   out.innerHTML=assignments.length?'<ul>'+assignments.map(row=>{
    const query=new URLSearchParams({day:queryDay,assignment:row.id}),link='/vocab/zhenjing.html?'+query+'#'+row.unitId;
    const action=admin?'预览练习':row.done?'再练一次':'开始作业';
    const progress=admin?row.completedStudents+' 人已交':row.done?'已交':'待做';
    return '<li><strong>'+esc(row.title)+'</strong> · '+progress+'　'+(queryDay<=today||admin?'<a href="'+esc(link)+'">'+action+'</a>':'尚未开始')+'</li>';
   }).join('')+'</ul>':'<p class="muted">'+esc(day)+' 暂无词汇作业。</p>';
  }catch(e){if(node.isConnected&&sequence===inFlight){if(queryDay===day&&stamp&&!stamp.startsWith('["'+day+'"'))out.replaceChildren();status.textContent=e.message;}}
 }
 node.addEventListener('refresh-vocabulary',()=>void load());
 if(assignmentPage){
  const controls=node.querySelector('[data-zj-controls]');
  controls.innerHTML='<form class="filters" aria-label="'+(mayPublish?'布置真经词汇':'查看真经词汇作业')+'"><label>作业日期<input type="date" name="day" required value="'+esc(today)+'"></label></form>';
  const f=controls.firstElementChild;
  f.onsubmit=e=>e.preventDefault();
  f.elements.day.onchange=()=>{
   if(!f.elements.day.validity.valid||!f.elements.day.value)return;
   day=f.elements.day.value;status.textContent='';out.replaceChildren();stamp='';void load(true);
  };
  if(mayPublish)void (async()=>{
   try{
    const {tasks}=await api('zhenjing');if(!node.isConnected)return;
    const lists=[...new Set(tasks.map(t=>t.list))];
    f.insertAdjacentHTML('beforeend','<label>词表<select name="list">'+options(lists.map(n=>[n,'List '+n]))+'</select></label><label>分组<select name="group"></select></label><label>方向<select name="direction"><option value="ce">中译英</option><option value="ec">英译中</option></select></label><button>发布给 25-17 班</button>');
    function groups(){const rows=tasks.filter(t=>t.list===Number(f.elements.list.value)&&t.mode===f.elements.direction.value);const old=f.elements.group.value;f.elements.group.innerHTML=options(rows.map(t=>[t.id,t.first+'–'+t.last+' 词']));const corresponding=rows.find(t=>t.id.slice(0,-2)===old.slice(0,-2));if(corresponding)f.elements.group.value=corresponding.id;}
    f.elements.list.onchange=groups;f.elements.direction.onchange=groups;groups();
    f.onsubmit=async e=>{
     e.preventDefault();if(!f.reportValidity())return;
     const button=f.querySelector('button');button.disabled=true;
     try{const saved=await api('vocab-assignments',{day:f.elements.day.value,unitId:f.elements.group.value});
      status.textContent=saved.created?'已发布给 25-17 班。':'这份作业已经发布。';await load(true);
     }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
    };
   }catch(error){if(node.isConnected)status.textContent=error.message;}
  })();
 }
 void load(true);
}

import {bankTitle} from '../portal/bank-brand.mjs';
import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {lessons} from './lessons.mjs';
const root=document.querySelector('#library');
const types={line:'折线图',bar:'柱状图',pie:'饼图',table:'表格',process:'流程图与装置图',map:'地图与平面图',mixed:'组合图',opinion:'同意与否',discussion:'双边讨论',advantages:'优劣比较',problems:'问题与对策',development:'积极或消极发展','two-part':'双问题'};
const titles=['','小作文','大作文'];
const filter={1:{query:'',type:''},2:{query:'',type:''}};
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hashId=()=>location.hash.slice(1);
let items=[],questions=new Map();
async function getJson(url){
 const res=await fetch(url,{credentials:'same-origin'});
 if(!res.ok)throw new Error('读取失败');
 return res.json();
}
function selectorRows(task){
 const state=filter[task],all=items.filter(row=>row.task===task),query=state.query.trim().toLowerCase().normalize('NFKC');
 const rows=all.filter(row=>(!state.type||row.type===state.type)&&(!query||[row.title,row.titleEn,row.prompt,types[row.type]].join(' ').toLowerCase().normalize('NFKC').includes(query)));
 const groups=new Map();
 for(const item of rows){if(!groups.has(item.type))groups.set(item.type,[]);groups.get(item.type).push(item);}
 return '<p class="count" role="status">'+(rows.length===all.length?'共 '+all.length:'找到 '+rows.length+' / '+all.length)+' 篇</p>'+[...groups].map(([type,group])=>'<section class="group"><h2>'+h(types[type])+'<small>'+group.length+' 篇</small></h2><div class="items">'+group.map(row=>'<a class="item" href="#'+h(row.id)+'"><strong>'+h(row.title)+'</strong><span lang="en">'+h(row.titleEn)+'</span></a>').join('')+'</div></section>').join('')+(rows.length?'':'<p>可以换个关键词，或选择其他题型。</p>');
}
function directory(task){
 document.title=bankTitle(titles[task]+' · Simon 范文');
 const all=items.filter(row=>row.task===task),state=filter[task];
 root.innerHTML='<div class="intro"><div><h1>Simon 范文</h1></div></div><nav class="tabs" aria-label="作文类别">'+[1,2].map(t=>'<a href="#task'+t+'" '+(t===task?'aria-current="page"':'')+'>'+titles[t]+' · '+items.filter(r=>r.task===t).length+'</a>').join('')+'</nav><div class="filters"><label>搜索<input name="search" type="search" placeholder="输入题目或英文关键词" value="'+h(state.query)+'"></label><label>题型<select><option value="">全部题型</option>'+[...new Set(all.map(row=>row.type))].map(id=>'<option value="'+h(id)+'" '+(id===state.type?'selected':'')+'>'+h(types[id])+'</option>').join('')+'</select></label></div><div id="results">'+selectorRows(task)+'</div>';
 const results=root.querySelector('#results');
 root.querySelector('input').oninput=e=>{state.query=e.target.value;results.innerHTML=selectorRows(task)};
 root.querySelector('select').onchange=e=>{state.type=e.target.value;results.innerHTML=selectorRows(task)};
}
function detail(row){
 document.title=bankTitle(row.title+' · Simon 范文');
 const task=row.task,guide='./guide.html#task'+task+'-'+row.type;
 const assigned=row.classLesson&&lessons[row.classLesson-1];
 const peers=(row.links||[]).filter(id=>questions.has(id));
 const plan=(row.plan||[]).map(v=>'<li class="'+(/^(main |intro|conclusion)/i.test(v)?'heading':'')+'" lang="en">'+h(v)+'</li>').join('');
 const argument=row.argument?'<section class="card"><details><summary>读一段论证</summary><dl class="argument">'+row.argument.map((v,i)=>'<div><dt>'+['论点','How','What','Why'][i]+'</dt><dd>'+h(v)+'</dd></div>').join('')+'</dl></details></section>':'';
 const next=items[items.indexOf(row)+1];
 root.innerHTML='<article class="detail"><a class="back" href="#task'+task+'">← '+titles[task]+'范文</a><div class="intro"><div><p class="meta">Task '+task+' · '+h(types[row.type])+'</p><h1>'+h(row.title)+'</h1></div></div><section class="card"><h2>题目</h2><p class="english" lang="en">'+h(row.prompt)+'</p>'+(row.figure?'<a class="chart" href="./simon/'+h(row.figure)+'" target="_blank" rel="noopener" aria-label="打开原尺寸题图"><img src="./simon/'+h(row.figure)+'" alt="'+h(row.title+' · '+types[row.type])+'"></a><p class="caption">点击题图可放大</p>':'')+'<a href="'+guide+'">'+h(types[row.type])+'写法 →</a></section>'+argument+(plan?'<section class="card"><details><summary>Simon 的写作提纲</summary><ul class="outline">'+plan+'</ul></details></section>':'')+'<section class="card model"><h2>Simon 范文</h2>'+row.paragraphs.map(text=>'<p lang="en">'+h(text)+'</p>').join('')+(row.exampleNote?'<p class="note">'+h(row.exampleNote)+'</p>':'')+'</section>'+(assigned?'<section class="card"><details><summary>课堂同题 · '+h(assigned[0])+'</summary><p class="english" lang="en">'+h(assigned[2])+'</p><ul>'+assigned[3].map(v=>'<li>'+h(v)+'</li>').join('')+'</ul></details></section>':'')+(peers.length?'<section class="card compare"><h2>对照题库里的题目</h2>'+peers.map(id=>'<a href="/reading/index.html#writing/topic/'+id+'">'+h(questions.get(id))+' →</a>').join('')+'</section>':'')+'<footer class="reading-foot"><a href="#task'+task+'">返回目录</a>'+(next?.task===task?'<a href="#'+next.id+'">下一篇 · '+h(next.title)+' →</a>':'')+'</footer></article>';
}
function show(){
 const id=hashId(),row=items.find(item=>item.id===id);
 if(row)detail(row);else directory(id==='task2'?2:1);
 root.setAttribute('aria-busy','false');window.scrollTo(0,0);
}
async function start(){
 try {
  const session=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});
  if(session.status===401){const id=hashId();location.replace('/portal/?writing=simon'+(/^task[12](?:-\d{3})?$/.test(id)?'&item='+id:''));return;}
  if(!session.ok)throw Error('session');
  const account=await session.json();
  if(hasBankHome(account)){
    const home=document.querySelector('header a.school'),back=document.querySelector('header a[href="/writing/week.html"]');
    home.href='/trial/index.html';home.setAttribute('aria-label','返回个人主页');
    back.href='/trial/index.html#bank';back.textContent='自选题库';
  }
  const [library,book]=await Promise.all([getJson('./simon/library.json'),getJson('/reading/data/books/writing.json')]);
  items=library;questions=new Map(book.sections.map(q=>[q.id,q.title]));show();window.addEventListener('hashchange',show);
 }catch{root.setAttribute('aria-busy','false');root.innerHTML='<p role="alert">范文暂未载入。 <button type="button">重新打开</button></p>';root.querySelector('button').onclick=start;}
}
start();

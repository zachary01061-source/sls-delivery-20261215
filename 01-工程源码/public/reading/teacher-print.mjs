import {paperLines} from './paper-text.mjs';
import {questionsOf} from './core.mjs';
import {paperGroups} from './paper-groups.mjs';
import {instructionLines,groupRange,displayedDirections,emphasiseInstruction} from './paper-instructions.mjs';
import {gapPlan,fillGapTokens,sourceNumber,gapMarkup,gapDocumentKind} from './gap-layout.mjs';
import {diagramSlots} from './diagram-slots.mjs';
import {renderMap} from './exam-match.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base=new URL('.',import.meta.url);
function imageUrl(src){
  if(typeof src!=='string'||!src.trim())return '';
  try{const url=new URL(src,base);
    const cambridge=url.pathname.match(/^\/api\/guest\/cambridge\/media\/images\/([a-f0-9]{32}\.(?:jpg|png))$/i);
    if(cambridge&&(url.origin===base.origin||url.hostname==='sls-reading-zac.b-cdn.net'))return new URL('assets/cambridge-print/'+cambridge[1],base).href;
    return /^(?:https?:)$/.test(url.protocol)||/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(src)?url.href:''}catch{return ''}
}
function image(src,alt='原题配图'){
  const url=imageUrl(src);return url?'<img src="'+esc(url)+'" alt="'+esc(alt)+'">':'';
}
const tags=new Set('P DIV SPAN B STRONG I EM U SUP SUB BR HR UL OL LI H1 H2 H3 H4 BLOCKQUOTE TABLE CAPTION THEAD TBODY TR TD TH IMG FIGURE FIGCAPTION'.split(' '));
function clean(html){
  const doc=new DOMParser().parseFromString(String(html||''),'text/html');
  for(const el of doc.querySelectorAll('script,style,form,button,input,textarea,select,iframe,object,embed,svg,math,template'))el.remove();
  for(const el of [...doc.body.querySelectorAll('*')]){
    if(!tags.has(el.tagName)){el.replaceWith(...el.childNodes);continue}
    for(const a of [...el.attributes]){
      if(el.tagName==='IMG'&&a.name==='src'){const src=imageUrl(a.value);if(src){el.setAttribute('src',src);continue}}
      if(el.tagName==='IMG'&&a.name==='alt'||['TD','TH'].includes(el.tagName)&&['rowspan','colspan'].includes(a.name)&&/^\d{1,2}$/.test(a.value))continue;
      el.removeAttribute(a.name);
    }
  }
  return doc.body.innerHTML;
}
function inline(s){
  return String(s??'').split(/(!\[[^\]]*\]\([^)]+\))/g).map(part=>{
    const match=part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);return match?image(match[2],match[1]||'原题配图'):esc(part).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  }).join('');
}
function rich(s){
  const lines=paperLines(s).split(/\r?\n/),parts=[];let table=[];
  function flush(){if(!table.length)return;parts.push('<table>'+table.map((line,i)=>'<tr>'+line.slice(1,-1).split('|').map(c=>{
    const tag=i?'td':'th';return '<'+tag+'>'+inline(c.trim()==='无内容'?'':c.trim())+'</'+tag+'>';
  }).join('')+'</tr>').join('')+'</table>');table=[]}
  for(const line of lines){if(/^\s*\|.+\|\s*$/.test(line)){if(!/^\s*\|[ :|-]+\|\s*$/.test(line))table.push(line.trim());continue}flush();if(line.trim())parts.push(inline(line))}
  flush();return parts.join('<br>');
}
const num=r=>r.question.sourceSlotNumber?.match(/[a-z]$/i)?r.question.sourceSlotNumber:r.displayNumber??r.number;
const blank=n=>'<span class="tp-blank" data-print-slot="'+esc(n)+'"><b>'+esc(n)+'</b><span aria-hidden="true"></span></span>';
function optionList(opts){
  return (opts||[]).length?'<ul class="tp-options">'+opts.map(o=>{
    const letter=typeof o==='object'?o.value:'',content=typeof o==='object'?(o.contentHtml?clean(o.contentHtml):inline(o.text===o.value?'':o.text)):inline(o);
    return '<li>'+(letter?'<b>'+esc(letter)+'</b> ':'')+content+'</li>';
  }).join('')+'</ul>':'';
}
function questionRows(g,rows){
  const done=new Set();return rows.map((r)=>{
    const q=r.question;
    if(q.blockId&&done.has(q.blockId))return '';
    const block=q.blockId?rows.filter(row=>row.question.blockId===q.blockId):[r];if(q.blockId)done.add(q.blockId);
    const options=q.options?.length?q.options:['choice','multi'].includes(g.type)?g.options:[];
    const fixed=['ynng','tfng'].includes(g.type);
    const body=q.promptHtml?clean(q.promptHtml):rich(q.prompt);
    return '<div class="tp-question"><div><b class="tp-qnum">'+esc(block.map(num).join(' / '))+'</b> '+body+'</div>'+
      block.flatMap(({question})=>[question.image,...(question.images||[]),question.questionRequirementImage]).filter(Boolean).map(src=>image(src)).join('')+
      optionList(options)+(fixed?'<div class="tp-judgement">'+(g.type==='ynng'?'YES　 /　 NO　 /　 NOT GIVEN':'TRUE　 /　 FALSE　 /　 NOT GIVEN')+'</div>':'')+
      '<div class="tp-write">'+block.map(x=>blank(num(x))).join(' ')+'</div></div>';
  }).join('');
}
function piece(p,g,rows,directions){
  const guide=directions?instructionLines(directions).map(s=>'<p>'+rich(emphasiseInstruction(s))+'</p>').join(''):'';
  if(g.paperMap){
    const map=renderMap(g,p,rows,[],clean,r=>blank(num(r)));
    const doc=new DOMParser().parseFromString(map,'text/html');
    for(const el of doc.querySelectorAll('button'))el.remove();
    return guide+'<div class="tp-map">'+doc.body.innerHTML+'</div>';
  }
  const diagram=diagramSlots[p.id+'/'+g.id],placed=diagram?rows.filter(r=>diagram.slots[sourceNumber(r.question)]):[];
  const remaining=rows.filter(r=>!placed.includes(r));
  let context=g.contextHtml||'',figure='';
  if(placed.length){
    context=context.replace(/<img\b[^>]*>/gi,'');
    figure='<figure class="tp-diagram">'+image(diagram.src,p.title)+placed.map(r=>{
      const [x,y,w=14]=diagram.slots[sourceNumber(r.question)];
      return '<span class="tp-diagram-label" style="left:'+Number(x)+'%;top:'+Number(y)+'%;width:'+Number(w)+'%">'+blank(num(r))+'</span>';
    }).join('')+'</figure>';
  }
  const material=[g.image,...(g.images||[])].filter(Boolean).map(src=>image(src)).join('');
  const group={...g,contextHtml:context,questions:remaining.map(r=>r.question)},plan=remaining.length?gapPlan(group):null;
  const bank=!['choice','multi'].includes(g.type)?optionList(g.options):'';
  if(!plan)return guide+(g.heading?'<h4>'+esc(g.heading)+'</h4>':'')+material+clean(context)+bank+questionRows(g,remaining)+figure;
  const lookup=new Map(remaining.map(r=>[sourceNumber(r.question),num(r)]));
  const kind=gapDocumentKind(group,plan);
  return (plan[0]?.instruction?'':guide)+(g.heading?'<h4>'+esc(g.heading)+'</h4>':'')+material+(plan.some(k=>k.context)?'':clean(context))+bank+
    plan.map(k=>{
      const source=k.html?clean(k.template):rich(k.template);
      return '<div class="tp-gap">'+fillGapTokens(gapMarkup(source,kind,k.html,k.context?g.instruction:''),n=>blank(lookup.get(n)??n))+'</div>';
    }).join('')+
    remaining.map(r=>r.question.options?.length&&JSON.stringify(r.question.options)!==JSON.stringify(g.options)?'<div><b>'+esc(num(r))+'</b>'+optionList(r.question.options)+'</div>':'').join('')+
    remaining.flatMap(({question:q})=>[q.image,...(q.images||[]),q.questionRequirementImage]).filter(Boolean).map(src=>image(src)).join('')+figure;
}
function paperMarkup(p,rows){
  const listening=p.subject==='listening';
  const article=listening?'':p.articleHtml?clean(p.articleHtml):(p.paragraphs||[]).map(s=>'<p>'+(s.label?'<b>'+esc(s.label)+'</b>　':'')+inline(s.text)+'</p>').join('');
  return '<article class="tp-paper" lang="en"><header><span>'+(listening?'Listening · Part ':'Reading · Passage ')+esc(p.part||1)+'</span><h1>'+esc(p.title)+'</h1></header>'+
    (article?'<section class="tp-article">'+article+'</section>':'')+paperGroups(p,rows,diagramSlots).map(block=>
    '<section class="tp-group"><h2>'+esc(groupRange(block.numbers))+'</h2>'+block.pieces.map(({group,rows},i)=>piece(p,group,rows,i===0?displayedDirections(group.instruction,block.pieces.flatMap(x=>x.rows)):'')).join('')+'</section>').join('')+
    '<footer data-print-credit>Created By Zac</footer></article>';
}
let renderer;
function loadRenderer(){
  if(!renderer)renderer=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=new URL('./vendor/html2canvas-1.4.1.min.js',base);script.onload=()=>resolve(window.html2canvas);script.onerror=()=>{renderer=null;reject(Error('截图组件未能加载，请重试。'))};document.head.append(script);
  });
  return renderer;
}
async function readyImages(node){
  await Promise.all([...node.querySelectorAll('img')].map(async img=>{
    try{await img.decode()}catch{if(!img.naturalWidth)throw Error('有原题图片未能加载，请刷新后重试。')}
  }));
  await document.fonts?.ready;
}
// Canvas renderers may silently skip remote images that ordinary HTML can display.
// Resolve cross-origin figures before capture, or direct the teacher to the PDF export.
async function embedRemoteImages(node){
  const sources=new Map();
  const read=async src=>{
    const response=await fetch(src,{mode:'cors',credentials:'omit',signal:AbortSignal.timeout(18000)});
    if(!response.ok)throw Error('image unavailable');
    const blob=await response.blob();
    return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)});
  };
  await Promise.all([...node.querySelectorAll('img')].map(async img=>{
    const url=new URL(img.src,location.href);
    if(!/^https?:$/.test(url.protocol)||url.origin===location.origin)return;
    try{if(!sources.has(url.href))sources.set(url.href,read(url.href));img.src=await sources.get(url.href);await img.decode()}
    catch{throw Error('有站外题图无法写入长图。可使用「打印 / 保存 PDF」保留页面上显示的题图。')}
  }));
}
async function screenshot(pages,title){
  const render=await loadRenderer(),clone=pages.cloneNode(true);
  clone.classList.add('tp-capture');clone.setAttribute('aria-hidden','true');document.body.append(clone);
  try{
    await embedRemoteImages(clone);
    await readyImages(clone);
    const w=clone.offsetWidth,h=clone.offsetHeight;
    const scale=Math.min(1.8,16000/h,16000/w,Math.sqrt(15000000/(w*h)));
    const canvas=await render(clone,{scale,backgroundColor:'#fff',useCORS:true,logging:false,imageTimeout:20000,windowWidth:1100});
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('图片导出失败，请使用打印保存 PDF。');
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=(title||'试卷').replace(/[\\/:*?"<>|]/g,'-')+'.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }finally{clone.remove()}
}
export function mountTeacherPrint(root,{passages,backHref,title}){
  if(!passages?.length)throw Error('缺少可打印的试卷。');
  const rows=questionsOf(passages);
  const back=new URL(backHref||'/reading/index.html#library',location.href);
  root.innerHTML='<main class="tp-view"><nav class="tp-toolbar" aria-label="试卷导出"><a href="'+esc(back.origin===location.origin?back.href:'/reading/index.html')+'">返回题库</a><div><button data-export="png">下载整卷长图</button><button data-export="print">打印 / 保存 PDF</button></div></nav><p class="tp-message" role="status"></p><div class="tp-pages">'+passages.map(p=>paperMarkup(p,rows.filter(r=>r.passage===p))).join('')+'</div></main>';
  const pages=root.querySelector('.tp-pages'),status=root.querySelector('.tp-message');
  // Source images may be repeated in a group's heading, HTML and metadata.
  for(const g of pages.querySelectorAll('.tp-group')){
    const seen=new Set();for(const img of g.querySelectorAll('img')){
      if(seen.has(img.src)&&!img.closest('.tp-diagram')){img.remove();continue}seen.add(img.src);
    }
  }
  for(const button of root.querySelectorAll('[data-export]'))button.onclick=async()=>{
    const controls=root.querySelectorAll('[data-export]');controls.forEach(b=>b.disabled=true);status.textContent='正在准备试卷…';
    try{await readyImages(pages);if(button.dataset.export==='print'){status.textContent='';window.print()}else{await screenshot(pages,title||passages[0].title);status.textContent='长图已生成。'}}
    catch(e){status.textContent=e.message||'导出未完成，请重试。'}finally{controls.forEach(b=>b.disabled=false)}
  };
}

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const compact = value => String(value || '').replace(/\s+/g,' ').trim();
const plain = value => compact(String(value || '').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\*\*/g,''));
function rowParts(question){
  const num=Number(question.sourceSlot ?? question.sourceNumber);
  const lines=String(question.prompt||'').split(/\n+/).map(plain).filter(Boolean);
  const prefix=new RegExp('^'+num+'(?:[.)]|\\s)+','i');
  const index=lines.findIndex(line=>prefix.test(line));
  const removeMarker=text=>text.replace(prefix,'').replace(/\[\d+\]\s*_*/g,' ').replace(/_{2,}/g,' ').trim();
  return {title:index>0?lines.slice(0,index).join(' '):'',text:removeMarker((index>0?lines.slice(index):lines).join(' '))};
}
const rowPrompt=q=>rowParts(q).text;
const bankTitles = {
  people:'List of people', researchers:'List of researchers', academics:'List of academics',
  economists:'List of economists', explorers:'List of explorers', mapmakers:'List of mapmakers',
  promoters:'List of circus promoters', organisations:'List of people and organisations',
  statements:'List of statements', ideas:'List of ideas', opinions:'List of opinions',
  theories:'Theories of history', robots:'List of robots'
};
function listLabel(options){
  return options.every(({value,text})=>{
    const label=compact(text);
    if(!/^[A-Z]$/.test(value)||!label||label===value)return false;
    if(/^(?:none of the above|neither .+ nor .+|both .+ and .+)$/i.test(label))return true;
    return /^[\p{Lu}][\p{L}\p{M}.,'’& ()-]{0,90}$/u.test(label)&&(!/[.!?]$/.test(label)||/et al\.$/i.test(label));
  });
}
const peopleInstruction=/(?:list of|correct|with the|from the|match the)(?: [\w’-]+){0,3} (?:people|persons?|names?|researchers?|scientists?|writers?|speakers?|experts?|scholars?|psychologists?|authors?|academics?|economists?|explorers?|mapmakers?|promoters?)\b/i;
// The printed range includes distractors that need not occur in the answer key.
export function mapGroup(group,passage){
  const instruction=plain(group.instruction);
  const options=group.options||[];
  const range=instruction.match(/\b(A)\s*[-–—]\s*([B-Z])\b/);
  const letters=options.length>0&&options.every(o=>/^[A-Z]$/.test(o.value)&&(!o.text||o.text===o.value));
  const hasFigure=/<img\b/i.test(group.contextHtml||'')||Boolean(group.image||group.images?.length);
  const isMap=group.sourceType==='map'||hasFigure&&(
    /\bmarked on the map\b|\b(?:label|complete) (?:the )?(?:map|plan)\b/i.test(instruction)||
    passage.subject==='listening'&&group.type==='matching'&&letters
  );
  if(!isMap)return group;
  const printedOptions=range&&(letters||!options.length)
    ?Array.from({length:range[2].charCodeAt(0)-64},(_,i)=>{
      const letter=String.fromCharCode(65+i);
      return {value:letter,text:letter};
    }):options;
  return {...group,paperMap:printedOptions.length?'map':'map-text',options:printedOptions};
}
export function matchKind(group,passage){
  if(group.paperMap)return group.paperMap;
  if(group.type!=='matching'||!group.questions?.length)return '';
  const options=group.options||[], questions=group.questions;
  if(options.length<2||new Set(options.map(o=>o.value)).size!==options.length||questions.some(q=>q.unscorable||q.blockId||q.options&&JSON.stringify(q.options)!==JSON.stringify(options)))return '';
  const instruction=plain(group.instruction),type=group.sourceType;
  const listening=passage.subject==='listening';
  const bare=options.every(o=>/^[A-Z]$/.test(o.value)&&(!o.text||o.text===o.value||new RegExp('^(?:paragraph|section)\\s+'+o.value+'$','i').test(o.text)));
  if(!listening&&(type==='paragraph_main'||/correct heading|list of headings/i.test(instruction))&&options.every(o=>o.text!==o.value))return 'headings';
  if(listening&&(type==='map'||bare&&(/<img\b/i.test(group.contextHtml)||/map|plan|diagram/i.test(instruction))))return bare?'map':'locations';
  if(questions.some(q=>!rowPrompt(q)||/^(?:Answer for gap|Gap)\s+\d+\b/i.test(rowPrompt(q))))return '';
  if(!listening&&bare&&(type==='paragraph_info'||/(?:paragraph|section)s?\b/i.test(instruction)||passage.cambridge&&type==='matching'))return 'information';
  if(type==='summary_word'||type==='flow_chart'||/\b(?:summary|flow[ -]?chart|complete the (?:table|notes|diagram))\b/i.test(instruction))return '';
  if(questions.some(q=>/(?:\[\d+\]\s*)?_{2,}\s*(?:[\p{L}\p{N}].+?)(?:\.(?:\s|$)|$)/u.test(q.prompt)&&!/^\s*\[\d+\]\s*_{2,}/.test(q.prompt)))return '';
  if(type==='sentence_match'||/\bsentence.{0,40}\bending\b/i.test(instruction))return 'endings';
  if(Object.hasOwn(bankTitles,group.matchBank))return ['ideas','opinions','statements','theories','robots'].includes(group.matchBank)?'features':'people';
  if(peopleInstruction.test(instruction)&&listLabel(options))return 'people';
  if(type==='name_match'&&listLabel(options))return 'people';
  if(!bare&&['info_match','matching','name_match'].includes(type))return 'features';
  return '';
}
const skillLabels={information:'段落信息包含题',people:'人名匹配题',headings:'段落大意题',endings:'句子匹配题',features:'配对题'};
export function matchingSkill(group,passage){
  return skillLabels[matchKind(group,passage)]||'';
}
function groupID(p,g){return p.id+'/'+g.id;}
function labelFor(row){return row.displayNumber??row.number;}
function anchorLabel(question){return plain(question.prompt).match(/\b(?:paragraph|section)\s+([A-Z])\b/i)?.[1]?.toUpperCase()||'';}
function slot(x,id){
  return '<button type="button" class="match-slot" data-match-slot="'+escape(x.key)+'" data-match-group="'+escape(id)+'" data-blank="'+escape(labelFor(x))+'" aria-label="第 '+escape(labelFor(x))+' 题，选择答案"></button>';
}
function flag(x,flags){
  const checked=flags.includes(x.key);
  return '<button type="button" class="match-flag" data-action="flag" data-keys="'+escape(x.key)+'" aria-pressed="'+checked+'" aria-label="标记第 '+escape(labelFor(x))+' 题" title="标记"></button>';
}
export function matchBank(g,p,title=''){
  const id=groupID(p,g);
  return '<div class="match-bank" data-match-root="'+escape(id)+'" aria-label="'+escape(title||'选项')+'">'+
    (title?'<h3>'+escape(title)+'</h3>':'')+g.options.map(o=>
    '<button type="button" draggable="true" class="match-chip" data-match-value="'+escape(o.value)+'" aria-pressed="false" title="拖入题目空格，或先点选项再点空格"><b>'+escape(o.value)+'</b> '+escape(o.text===o.value?'':o.text)+'</button>').join('')+'</div>';
}
function bankHeading(kind,g){
  if(g.matchBank&&bankTitles[g.matchBank])return bankTitles[g.matchBank];
  if(kind==='headings')return 'List of headings';
  if(kind==='people')return 'List of people';
  if(kind==='endings')return 'Sentence endings';
  const explicit=plain(g.instruction).match(/\blist of ([a-z]+(?: and [a-z]+)?) below/i);
  return explicit?'List of '+explicit[1].toLowerCase():'';
}
function renderMatrix(g,p,rows,flags,kind,header,rowText,renderInput){
  const options=g.options||[];
  return '<div class="match-matrix-wrap" data-match-kind="'+kind+'" data-match-root="'+escape(groupID(p,g))+'"><table class="match-matrix"><thead><tr><th scope="col">'+escape(header)+'</th>'+
    (renderInput?'<th scope="col">Answer</th>':options.map(o=>'<th scope="col">'+escape(o.value)+'</th>').join(''))+'</tr></thead><tbody>'+
    rows.map(x=>{
      const label=rowText(x.question);
      const number=escape(labelFor(x));
      const cells=renderInput?'<td>'+renderInput(x)+'</td>':options.map(o=>'<td><button type="button" class="match-cell" data-match-key="'+escape(x.key)+'" data-match-value="'+escape(o.value)+'" aria-label="第 '+number+' 题，'+escape(o.value)+'" aria-pressed="false"></button></td>').join('');
      return '<tr data-block-keys="'+escape(x.key)+'"><th scope="row"><b>'+number+'</b>'+(label?'. '+escape(label):'')+(renderInput?'':' '+flag(x,flags))+'</th>'+cells+'</tr>';
    }).join('')+'</tbody></table></div>';
}
function mapRowText(q){
  const n=Number(q.sourceSlot??q.sourceNumber);
  return plain(q.prompt).replace(new RegExp('\\['+n+'\\]\\s*_*','g'),'')
    .replace(new RegExp('(?:^|:)\\s*'+n+'(?=[.)\\s_]|$)[.)\\s_]*','g'),' ')
    .replace(/_{2,}/g,' ').replace(/[:\s]+$/,'').trim();
}
export function renderMap(g,p,rows,flags,sanitize,renderInput){
  const doc=new DOMParser().parseFromString(sanitize(g.contextHtml||''),'text/html');
  const images=new Set();
  for(const img of doc.images)if(img.getAttribute('src'))images.add(img.getAttribute('src'));
  for(const src of [g.image,...(g.images||[])])if(src)images.add(src);
  for(const match of (g.instruction||'').matchAll(/!\[[^\]]*\]\(([^)]+)\)/g))images.add(match[1]);
  const figure=[...images].map(src=>sanitize('<img src="'+escape(src)+'" alt="'+escape(p.title)+'">')).join('');
  const figureTitle=doc.querySelector('table')&&doc.querySelector('p')?.textContent.trim();
  const legend=g.options.filter(o=>o.text&&o.text!==o.value);
  const labelBySlot=new Map();
  let header=rows.some(x=>mapRowText(x.question))?'Location':'Question';
  for(const table of doc.querySelectorAll('table')){
    for(const tr of table.rows){
      const cells=[...tr.cells];
      const idx=cells.findIndex(c=>/\[\d+\]/.test(c.textContent));
      if(idx<0||cells.length!==2)continue;
      const slot=Number(cells[idx].textContent.match(/\[(\d+)\]/)[1]);
      labelBySlot.set(slot,compact(cells[1-idx].textContent));
      const heading=table.rows[0]?.cells[1-idx];
      if(heading)header=compact(heading.textContent);
    }
  }
  return (figureTitle?'<h3 class="group-title">'+escape(figureTitle)+'</h3>':'')+
    '<div class="exam-map-figure">'+figure+'</div>'+
    (legend.length?'<ul class="exam-map-legend">'+legend.map(o=>'<li><b>'+escape(o.value)+'.</b> '+escape(o.text)+'</li>').join('')+'</ul>':'')+
    renderMatrix(g,p,rows,flags,g.paperMap,header,q=>labelBySlot.get(Number(q.sourceSlot??q.sourceNumber))||mapRowText(q),g.paperMap==='map-text'?renderInput:null);
}
export function renderMatch(kind,g,p,rows,flags,sanitize){
  const id=groupID(p,g);
  let figures='';
  if(sanitize&&/<img\b/i.test(g.contextHtml||'')){
    const doc=new DOMParser().parseFromString(sanitize(g.contextHtml),'text/html');
    for(const image of doc.images){
      if(!image.getAttribute('src'))continue;
      image.className='question-image';
      figures+=image.outerHTML;
    }
  }
  if(kind==='information'||kind==='map')return figures+renderMatrix(g,p,rows,flags,kind,kind==='map'?'Location':'Column 1',rowPrompt);
  const bank=matchBank(g,p,bankHeading(kind,g));
  const items=rows.map(x=>{
    const {title,text}=rowParts(x.question);
    const prompt=kind==='headings'?(anchorLabel(x.question)?'Paragraph '+anchorLabel(x.question):'Question '+labelFor(x)):
      '<b class="match-question-number">'+escape(labelFor(x))+'</b> <span class="question-prompt">'+escape(text)+'</span>';
    return (title?'<h3 class="match-row-title">'+escape(title)+'</h3>':'')+
      '<div class="match-row" data-block-keys="'+escape(x.key)+'" data-heading-label="'+escape(anchorLabel(x.question))+'" data-source-slot="'+escape(x.question.sourceSlot??x.question.sourceNumber)+'">'+prompt+' '+slot(x,id)+' '+flag(x,flags)+'</div>';
  }).join('');
  return figures+'<div class="match-task" data-match-root="'+escape(id)+'" data-match-kind="'+kind+'">'+(kind==='headings'?bank+items:items+bank)+'</div>';
}
function paragraphAnchor(article,label,sourceNumber){
  const placeholder=new RegExp('^\\s*(?:\\d+\\s*)?\\['+Number(sourceNumber)+'\\]\\s*_{2,}\\s*$');
  for(const el of article.querySelectorAll('p,div,span,strong,b,h2,h3')){
    if(placeholder.test(compact(el.textContent)))return {el,placeholder:true};
  }
  if(!label)return null;
  const marker=new RegExp('^(?:(?:paragraph|section)\\s+)?'+label+'[.：:]?$','i');
  for(const el of article.querySelectorAll('b,strong,.paragraph-label')){
    if(marker.test(compact(el.textContent)))return {el,placeholder:false};
  }
  for(const el of article.querySelectorAll('p,h2,h3,h4,div,li')){
    const first=el.firstElementChild,txt=compact(el.textContent);
    if(marker.test(txt)||first&&marker.test(compact(first.textContent))&&txt.startsWith(compact(first.textContent))||
      new RegExp('^'+label+'(?:\\.\\s+|\\s+(?=[A-Z“‘"「]))').test(txt))return {el,placeholder:false};
  }
  return null;
}
function insertAfterLetter(el,label,wrap){
  const marker=new RegExp('^\\s*(?:(?:paragraph|section)\\s+)?'+label+'[.:：]?\\s*','i');
  if(marker.test(el.textContent)&&!el.textContent.replace(marker,'').trim()){el.after(wrap);return;}
  const first=el.firstElementChild;
  if(first&&marker.test(first.textContent)&&!first.textContent.replace(marker,'').trim()){first.after(wrap);return;}
  const node=el.firstChild;
  if(node?.nodeType===3){
    const prefix=node.textContent.match(marker);
    if(prefix){node.splitText(prefix[0].length).before(wrap);return;}
  }
  el.before(wrap);
}
export function bindExamMatch(root,session,passage,rows,onChange,switchToReading){
  const groups=new Map(),article=root.querySelector('#article-body');
  for(const g of passage.groups){
    const id=groupID(passage,g),groupRoot=[...root.querySelectorAll('[data-match-root]')].find(el=>el.dataset.matchRoot===id);
    if(!groupRoot)continue;
    const kind=matchKind(g,passage),own=rows.filter(x=>x.group===g);
    const explicitlyRepeat=/more than once|as (?:many|often) as|multiple times/i.test(g.instruction);
    const explicitlySingle=/(?:once only|only once|at most once)|(?:not|never) use.{0,35}more than once/i.test(g.instruction);
    // A few older exercises omitted the NB line but the source key uses an option twice.
    const keys=own.flatMap(x=>x.question.answers?.length===1?[x.question.answers[0]]:[]);
    const repeatedKey=new Set(keys).size<keys.length;
    const singleUse=['headings','endings',''].includes(kind);
    const allowsRepeat=!explicitlySingle&&(explicitlyRepeat||!singleUse||repeatedKey);
    groups.set(id,{group:g,kind,rows:own,allowsRepeat});
    if(kind==='headings'&&article)for(const row of groupRoot.querySelectorAll('.match-row')){
      const found=paragraphAnchor(article,row.dataset.headingLabel,row.dataset.sourceSlot);
      if(!found)continue;
      const target=row.querySelector('.match-slot').cloneNode(true);
      target.classList.add('match-passage-slot');
      const wrap=document.createElement('span');wrap.className='match-passage-target';wrap.dataset.blockKeys=row.dataset.blockKeys;wrap.append(target,row.querySelector('.match-flag').cloneNode(true));
      if(found.placeholder)found.el.before(wrap);
      else insertAfterLetter(found.el,row.dataset.headingLabel,wrap);
      if(found.placeholder)found.el.classList.add('match-source-placeholder');
      row.classList.add('match-has-anchor');
      row.hidden=true;
    }
  }
  if(!groups.size)return;
  let selected=null,popup=null;
  const parentId=el=>el.dataset.matchGroup||el.closest('[data-match-root]')?.dataset.matchRoot;
  function choose(id,key,value){
    const data=groups.get(id),row=data?.rows.find(x=>x.key===key);
    if(!row||value&&!data.group.options.some(o=>o.value===value))return;
    if(!data.allowsRepeat&&value)for(const x of data.rows){
      if(x.key!==key&&session.answers[x.key]===value)session.answers[x.key]='';
    }
    session.answers[key]=value;selected=null;onChange();sync();
  }
  function sync(){
    for(const btn of root.querySelectorAll('[data-match-slot]')){
      const id=parentId(btn),val=session.answers[btn.dataset.matchSlot],opt=groups.get(id)?.group.options.find(o=>o.value===val);
      btn.dataset.shown=opt?(opt.value+'  '+opt.text):btn.dataset.blank;
      btn.title=opt?opt.text:'选择答案';btn.classList.toggle('filled',Boolean(opt));
      btn.setAttribute('aria-label','第 '+btn.dataset.blank+' 题，'+(opt?opt.text:'选择答案'));
    }
    for(const chip of root.querySelectorAll('.match-chip')){
      const id=parentId(chip),value=chip.dataset.matchValue,data=groups.get(id);
      chip.setAttribute('aria-pressed',String(selected?.id===id&&selected.value===value));
      chip.classList.toggle('placed',Boolean(data&&!data.allowsRepeat&&data.rows.some(x=>session.answers[x.key]===value)));
    }
    for(const cell of root.querySelectorAll('.match-cell'))cell.setAttribute('aria-pressed',String(session.answers[cell.dataset.matchKey]===cell.dataset.matchValue));
  }
  function openOptions(btn){
    popup?.close();const id=parentId(btn),key=btn.dataset.matchSlot,dialog=document.createElement('dialog');popup=dialog;dialog.className='match-picker';
    dialog.setAttribute('aria-label','第 '+btn.dataset.blank+' 题选项');
    dialog.innerHTML='<h3>Question '+escape(btn.dataset.blank)+'</h3>'+groups.get(id).group.options.map(o=>'<button type="button" data-pick="'+escape(o.value)+'"><b>'+escape(o.value)+'</b> '+escape(o.text)+'</button>').join('')+'<div><button type="button" data-pick="">清空答案</button><button type="button" data-dismiss>返回</button></div>';
    root.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();popup=null;btn.focus({preventScroll:true})},{once:true});
    dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-pick'))choose(id,key,b.dataset.pick);dialog.close();});
    dialog.showModal();
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('.match-chip,.match-slot,.match-cell');if(!btn)return;
    const id=parentId(btn);
    if(btn.matches('.match-chip')){
      selected=selected?.id===id&&selected.value===btn.dataset.matchValue?null:{id,value:btn.dataset.matchValue};
      sync();if(selected&&groups.get(id).kind==='headings'&&root.querySelector('.match-passage-slot'))switchToReading();return;
    }
    if(btn.matches('.match-cell')){choose(id,btn.dataset.matchKey,session.answers[btn.dataset.matchKey]===btn.dataset.matchValue?'':btn.dataset.matchValue);return;}
    if(selected?.id===id){choose(id,btn.dataset.matchSlot,selected.value);return;}
    openOptions(btn);
  });
  root.addEventListener('dragstart',e=>{const chip=e.target.closest('.match-chip');if(!chip)return;const id=parentId(chip);selected={id,value:chip.dataset.matchValue};e.dataTransfer.setData('application/x-sls-matching',JSON.stringify(selected));e.dataTransfer.effectAllowed='copy';sync();});
  root.addEventListener('dragover',e=>{const b=e.target.closest('.match-slot');if(b&&selected?.id===parentId(b)){e.preventDefault();e.dataTransfer.dropEffect='copy';b.classList.add('match-over');}});
  root.addEventListener('dragleave',e=>e.target.closest('.match-slot')?.classList.remove('match-over'));
  root.addEventListener('drop',e=>{const b=e.target.closest('.match-slot');if(!b||selected?.id!==parentId(b)||!e.dataTransfer.types.includes('application/x-sls-matching'))return;e.preventDefault();b.classList.remove('match-over');choose(parentId(b),b.dataset.matchSlot,selected.value);});
  root.addEventListener('dragend',()=>{for(const b of root.querySelectorAll('.match-over'))b.classList.remove('match-over');selected=null;sync();});
  root.addEventListener('keydown',e=>{const b=e.target.closest('.match-slot,.match-cell');if(b&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();choose(parentId(b),b.dataset.matchSlot||b.dataset.matchKey,'');}});
  sync();
}

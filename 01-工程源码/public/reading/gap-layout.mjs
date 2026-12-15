// Keep the source's text, table and diagram order. Each token represents one answer key.
const blank = /_{2,}|[.．]{3,}|…{2,}/g;
const token = n => 'SLSINLINEGAP'+n+'END';
const marker = /SLSINLINEGAP(\d+[a-z]?)END/g;
export function sourceNumber(q){return String(q.sourceSlotNumber||q.sourceSlot||q.sourceNumber||q.id);}
function prepare(source,entries,isHtml){
  const numbers=new Set(entries.map(sourceNumber));
  if(numbers.size!==entries.length||[...numbers].some(n=>!/^\d+[a-z]?$/.test(n)))return null;
  const found=new Set();
  const claim=label=>{
    const n=numbers.has(label)?label:[...numbers].find(v=>v===label+'a');
    if(!n||found.has(n))return null;
    found.add(n);return token(n);
  };
  let text=source.replace(/\[(\d{1,2}[a-z]?)\](?:\s|&nbsp;)*(?:_{2,}|[.．]{3,})?/g,(s,n)=>claim(n)??(found.has(n)?'':s))
    .replace(/(?:\*\*\s*(\d{1,2})\s*\*\*|\b(\d{1,2}))[ \t]*(?:_{2,}|[.．]{3,}|…{2,})/g,(s,bold,plain)=>claim(bold||plain)??s);
  const missing=[...numbers].filter(n=>!found.has(n));
  if(missing.length){
    // In a single source prompt, unnumbered blanks follow the order of its slots.
    const count=[...text.matchAll(blank)].length;
    if(count!==missing.length||isHtml&&entries.length>1)return null;
    if(entries.length===1)text=text.replace(new RegExp('(^|\\n)\\s*\\*\\*'+missing[0]+'\\*\\*\\s+','g'),'$1');
    let i=0;text=text.replace(blank,()=>claim(missing[i++]));
  }
  return [...text.matchAll(marker)].length===entries.length?text:null;
}
export function gapPlan(group){
  if(!['text','matching'].includes(group.type)||!group.questions.length)return null;
  const qs=group.questions;
  if(/\d\*?\*?\s*_{2,}/.test(group.instruction||'')){
    const template=prepare(group.instruction,qs,false);
    if(template)return [{html:false,instruction:true,template}];
  }
  if(group.contextHtml){
    const template=prepare(group.contextHtml,qs,true);
    if(template)return [{html:true,context:true,template}];
  }
  const prompts=new Map();
  for(const q of qs){
    const source=(q.promptHtml||q.prompt||'').trim();
    if(!prompts.has(source))prompts.set(source,[]);
    prompts.get(source).push(q);
  }
  const plan=[];
  // A few shared tables survive in more than one transcription, with different
  // number styling. Keep the complete table that identifies all its slots.
  if(prompts.size>1){
    const sources=[...prompts.keys()];
    const words=s=>s.replace(/(?:\*\*)?\d{1,2}(?:\*\*)?\s*(?:_{2,}|[.．]{3,})/g,' GAP ').replace(/\s+/g,' ').trim();
    if(sources.every(s=>s.includes('|')&&words(s)===words(sources[0]))){
      for(const s of sources){
        const template=prepare(s,qs,false);
        if(template)return [{template,html:false}];
      }
    }
  }
  for(const [source,entries] of prompts){
    const html=Boolean(entries[0].promptHtml);
    let template=prepare(source,entries,html);
    if(!template)return null;
    plan.push({html,template});
  }
  return plan;
}
export function fillGapTokens(html,render){return html.replace(marker,(_,n)=>render(n));}

// A completed gap plan can also hold option letters. Keep per-question option sets
// on their own controls if the paper does not provide one common bank.
export function commonGapBank(group) {
  const opts=group.options;
  if(group.type!=='matching'||!Array.isArray(opts)||opts.length<2||
      opts.some(o=>!o.value||!o.text)||new Set(opts.map(o=>o.value)).size!==opts.length)return false;
  return group.questions.every(q=>!q.unscorable&&!q.blockId&&(!q.options||
    q.options.length===opts.length&&q.options.every((o,i)=>o.value===opts[i].value&&o.text===opts[i].text)));
}

export function gapDocumentKind(group,plan) {
  const instruction=group.instruction||'';
  if(/flow\s*[- ]?\s*chart|bow-chart/i.test(instruction)||group.sourceType==='flow_chart')return 'flow';
  if(/\bsummary\b/i.test(instruction)||['summary_fill','summary_word'].includes(group.sourceType))return 'summary';
  if(/\btable\b/i.test(instruction)||group.sourceType==='table_fill')return 'table';
  if(/\b(?:notes?|form)\b/i.test(instruction))return 'notes';
  if(plan.some(part=>/[↓⬇]/.test(part.template)))return 'flow';
  return 'sentences';
}

// Source HTML is sanitized by the caller before it reaches this helper.
export function gapMarkup(markup,kind,html,instruction='') {
  const doc=new DOMParser().parseFromString(markup,'text/html');
  for(const par of doc.body.querySelectorAll('p')){
    if(!par.textContent.trim() && !par.querySelector('img,table,hr'))par.remove();
  }
  if(instruction){
    const compact=text=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
    let prefix=compact(instruction);
    while(doc.body.firstElementChild){
      const el=doc.body.firstElementChild;
      const line=compact(el.textContent);
      if(!line||!prefix.startsWith(line)||el.querySelector('img'))break;
      el.remove();prefix=prefix.slice(line.length);
    }
  }
  // A one-cell box in the printed paper is a background around prose. Real
  // multi-cell tables retain their rows, merged cells and header associations.
  if(kind==='summary'||kind==='notes')for(const table of doc.body.querySelectorAll('table')){
    if(table.rows.length===1&&table.rows[0].cells.length===1){
      table.replaceWith(...table.rows[0].cells[0].childNodes);
    }
  }
  if(kind==='summary'||kind==='notes'){
    const first=doc.body.firstElementChild;
    const title=first?.matches('p')&&first.querySelector('b,strong');
    if(title&&title.textContent.trim()===first.textContent.trim()&&!title.textContent.includes('SLSINLINEGAP')){
      const h=doc.createElement('h3');h.textContent=title.textContent.trim();first.replaceWith(h);
    }else if(!html&&first?.matches('b,strong')&&first.nextSibling?.nodeName==='BR'&&!first.textContent.includes('SLSINLINEGAP')){
      const h=doc.createElement('h3');h.textContent=first.textContent.trim();first.nextSibling.remove();first.replaceWith(h);
    }
  }
  if(doc.body.lastChild?.nodeName==='BR')doc.body.lastChild.remove();
  return doc.body.innerHTML;
}

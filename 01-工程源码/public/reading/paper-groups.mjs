import {mapGroup,matchKind} from './exam-match.mjs';
import {judgementGroups} from './paper-instructions.mjs';
import {gapPlan} from './gap-layout.mjs';

const plain=value=>String(value??'').normalize('NFKC').replace(/\*\*/g,'').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
function sourceRange(instruction,rows){
  const text=plain(instruction);
  const match=text.match(/^(?:part\s+\d+\s*[,.:–-]?\s*)?questions?\s+(\d{1,2})\s*(?:-|and|&)\s*(\d{1,2})\b/i);
  if(!match)return '';
  const start=Number(match[1]),end=Number(match[2]);
  const slots=rows.map(row=>Number(row.question.sourceSlot??row.question.sourceNumber));
  if(start>=end||slots.some((n,i)=>!Number.isInteger(n)||n<start||n>end||(i>0&&n!==slots[i-1]+1)))return '';
  return text;
}
function sameOption(a,b){
  if(a.value!==b.value||a.contentHtml!==b.contentHtml)return false;
  const x=plain(a.text),y=plain(b.text);
  if(x===y)return true;
  // Some source exports repeat the option letter or Roman numeral in the label.
  const withoutLabel=v=>v.replace(/^([a-z]+)[.)]?\s+/i,(prefix,value)=>value===a.value?'':prefix);
  return withoutLabel(x)===withoutLabel(y);
}
function commonOptions(a=[],b=[]){
  const longer=a.length>=b.length?a:b,shorter=a.length>=b.length?b:a;
  return shorter.every(option=>longer.some(entry=>sameOption(entry,option)))?longer:null;
}
function mergeContents(a,b,passage,diagrams){
  if(a.type!==b.type||['multi','choice'].includes(a.type))return null;
  if(diagrams[passage.id+'/'+a.id]||diagrams[passage.id+'/'+b.id])return null;
  for(const key of ['contextHtml','heading','images','image','matchBank']){
    if(JSON.stringify(a[key])!==JSON.stringify(b[key]))return null;
  }
  if(a.questions.some(q=>q.blockId)||b.questions.some(q=>q.blockId))return null;
  const options=commonOptions(a.options,b.options);
  if(!options||(Boolean(a.options?.length)!==Boolean(b.options?.length)))return null;
  const aKind=matchKind(a,passage),bKind=matchKind(b,passage);
  if(aKind!==bKind)return null;
  const joined={...a,...(options.length?{options}:{}),questions:[...a.questions,...b.questions]};
  if(matchKind(joined,passage)!==aKind)return null;
  if(!aKind&&!gapPlan(joined)&&(gapPlan(a)||gapPlan(b)))return null;
  return joined;
}

// A printed question range may span several imported control groups. Keep unlike
// option sets and figures in separate pieces under the same printed directions.
export function paperGroups(passage,rows,diagrams={}){
  const byGroup=new Map();
  for(const row of rows){
    if(!byGroup.has(row.group))byGroup.set(row.group,[]);
    byGroup.get(row.group).push(row);
  }
  const blocks=[];
  const normalized = judgementGroups(passage.groups);
  for(const [index,original] of passage.groups.entries()){
    const own=byGroup.get(original);
    if(!own?.length)continue;
    const group=mapGroup(normalized[index],passage);
    const range=sourceRange(group.instruction,own);
    const slot=q=>Number(q.sourceSlot??q.sourceNumber);
    let block=blocks.at(-1);
    if(!range||block?.range!==range||block.last+1!==slot(own[0].question)){
      block={range,last:0,pieces:[],numbers:[]};
      blocks.push(block);
    }
    const previous=block.pieces.at(-1);
    const joined=previous&&mergeContents(previous.group,group,passage,diagrams);
    if(joined){
      previous.group=joined;
      previous.rows.push(...own);
    }else block.pieces.push({group,rows:[...own]});
    for (const row of own) {
      const number=row.question.scoreTogether ? row.question.sourceSlot : row.displayNumber??row.number;
      if (block.numbers.at(-1)!==number) block.numbers.push(number);
    }
    block.last=slot(own.at(-1).question);
  }
  return blocks;
}

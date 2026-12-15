import {plainPaperText} from './paper-text.mjs';
// Select strategies using the printed stem and question format only.
const relations=[
 [/\b(?:compar\w*|differ\w*|contrast\w*|unlike|similar\w*|whereas)\b/i,'比较','圈出题干比较的两个对象，以及比较的是哪一方面。','同义改写可能交换比较的顺序。把原文的两个对象放回题干，检查差异或相同点是否成立。'],
 [/\b(?:reason\w*|caus\w*|result\w*|consequen\w*|because|led to|effect\w*|impact\w*|influenc\w*)\b/i,'因果','把题干拆成起因和结果，再找表达两者关系的句子。','原文可能先写结果，再解释原因。检查作用的方向，并区分因果关系与同时发生。'],
 [/\b(?:critic\w*|oppos\w*|controvers\w*|disagree\w*|concern\w*|doubt\w*|objection\w*)\b/i,'态度','先看题干所说的顾虑或反对意见针对什么，再找带评价的语句。','区分作者转述的意见与作者自己的判断，核对态度的对象和强弱。'],
 [/\b(?:solution\w*|overcom\w*|prevent\w*|avoid\w*|remed\w*|tackl\w*)\b/i,'问题与办法','分别记下题干里的问题和应对办法，寻找“困难—行动”相连的位置。','原文可能用行动描述办法。确认行动针对同一问题，并留意它是已实施还是仅被建议。'],
 [/\b(?:too (?:much|many|little|few)|excess\w*|lack\w*|insufficien\w*|shortage\w*|overload\w*|limit\w*)\b/i,'限制','留意题干说的是过多、缺乏还是能力受限。扫读文中描述困难及其对象的句子。','原文可能用这个限制引发的后果来表达同一意思。检查限制出现的条件。'],
 [/\b(?:repeat\w*|again|returning|regularly|recurr\w*)\b/i,'重复发生','找出是谁再次采取了什么行动，再看文中哪里解释这种重复行为。','比较题干与原文中的频率、动机和结果，一次性的行为并不足以支持重复发生。'],
 [/\b(?:purpose\w*|aims?|aimed|objective\w*|in order to|intend\w*|designed to|goal\w*)\b/i,'目的','区分打算达到的目标和为此采取的行动，先定位其中一个。','核对这句话写的是预期目的还是实际结果。找出谁在追求这个目标。'],
 [/\b(?:defin\w*|refer\w* to|meaning|term used|concept)\b/i,'定义','辨认题干要求解释的概念，寻找原文给它下定义或重新表述的地方。','用候选句解释概念，再检查解释的范围是否过宽或过窄。'],
 [/\b(?:exampl\w*|illustrat\w*|instance\w*|case study|evidence|experiment\w*|research\w*|survey\w*|studies)\b/i,'证据','先辨认题干要找的是例子、研究过程还是结论，再查找具体事例。','把例子与它支持的观点分开。核对对象、做法和观察结果是否符合题干。'],
 [/\b(?:cost\w*|price\w*|econom\w*|financ\w*|pay|expense\w*)\b/i,'费用','区分花费的项目、承担费用的人和受益的人，再找谈及支出的语句。','原文可能写谁付了钱，题干则写成本由谁承担。确认两种说法指向同一笔费用。'],
 [/\b(?:increase\w*|reduc\w*|less|more|declin\w*|rise|fell|decreas\w*|grow\w*)\b/i,'变化','找出题干中发生变化的量和变化方向，再去原文找可以比较的起点。','核对比较基准与时间范围，尤其注意数量、比例和速度是否被替换。'],
 [/\b(?:past|former\w*|before|after|histor\w*|first|origin\w*|future|predict\w*|eventual\w*)\b/i,'时间','把题干里的事件放到先后顺序中，圈出它问的是起点、变化还是预测。','检查原文是在回顾事实、描述当时的计划，还是推测将来。'],
 [/\b(?:method\w*|approach\w*|technique\w*|strateg\w*|process\w*|way[s]?)\b/i,'做法','把目的和做法分开，先寻找原文描述动作或步骤的句子。','原文可能用动词描述步骤，题干则使用名词。核对实施对象、步骤和目的。'],
 [/\b(?:only|always|never|all|every|most|some|usually|must|could|might|possible|likely)\b/i,'范围','先圈出表示范围或可能性的词，再用其余实词定位相关说法。','核对原文是否把“部分”变成了“全部”，或把一种可能写成了必然。']
];
const formats={
 information:['本题要找能支持整个陈述的一处信息。先概括题干在问什么，再扫读各段。','读候选句的前后各一句，把原文改写成自己的话。只有核心对象和关系都对应，才能确定位置。'],
 people:['先把题干概括成一句观点，再在文中寻找表示发言、发现或推测的动词。','检查观点是谁提出的。区分被引用的人、转述者和作者，再用自己的话复述这项观点。'],
 headings:['先读给定段落的开头、转折和结尾，概括整段的中心。','用一句话说出整段的作用，再判断哪项标题能概括大部分内容。'],
 endings:['先分析句首的主语和谓语，想想下半句在语法和意思上需要补什么。','把选好的结尾接回句首，检查逻辑是否和原文一致。'],
 features:['把题干中的对象和描述该对象的特征分开，再找相关论述。','核对原文的对象、属性和关系是否同时吻合，特别注意前后句提到的其他对象。'],
 tfng:['划出陈述的主语、判断和限定词，找能检验整句的原文。','先判断证据是否足够，再区分原文支持、明确矛盾和信息不足。'],
 ynng:['先把题干写成一个观点，并分清是谁持有这个观点。','核对作者本人的立场与语气。仅仅提及某种观点，不能表明作者赞同它。'],
 choice:['先只读问题，明确它问事实、原因还是观点，再回原文找证据。','用自己的话回答后再看选项，逐一核对对象、范围和语气。'],
 multi:['先确定要找的是哪类信息，并看清题目要求的选择数量。','为每个候选答案找到各自的证据，逐项检查是否符合题干条件。'],
 text:['先读空格两侧，预测所需词性和信息类别，再定位相关内容。','把候选词放回原句，核对意思、语法、单复数和题目要求的字数。']
};
export function hintsEnabled(mode,subject,assignment){
 return (mode==='practice'||mode==='drill')&&subject==='reading'&&!assignment;
}
export const hintLevel=value=>value===1||value===2?value:0;
export function stemHints(stem,format){
 const standard=formats[format]||formats.features;
 const words=String(stem??'').replace(/<[^>]*>/g,' ').trim();
 if((format==='people'||format==='features')&&/^(?:(?:Dr\.?|Professor|Mr\.?|Ms\.?)\s+)?[A-Z][a-zÀ-ž’'-]+(?:\s+[A-Z][a-zÀ-ž’'-]+){1,3}$/.test(words)){
  return ['先在文中找到题干给出的人物，顺着其姓名、代词和引述动词，读清这位人物的主张或工作。','用自己的话概括这个人的观点或贡献，再核对候选描述。特别留意同一段里其他人的评价。'];
 }
 const relation=relations.find(([pattern])=>pattern.test(words));
 if(!relation)return [...standard];
 return [relation[2]+' '+standard[0],relation[3]+' '+standard[1]];
}

function authoredLine(value){
 return typeof value==='string' && /\p{Script=Han}/u.test(value) ? value.trim() : '';
}

export function authoredDirectionHint(question){
 const first=authoredLine(question.directionHint?.first),second=authoredLine(question.directionHint?.second);
 return first||second ? {first,second} : null;
}

export function questionHints(question,format){
 const {first,second}=authoredDirectionHint(question)||{};
 if(first && second)return [first,second];
 const fallback=stemHints(question.prompt||question.promptHtml,format);
 return [first||fallback[0],second||fallback[1]];
}

export function restoreQuestionHints(saved,latest){
 if(saved.id!==latest?.id || !Array.isArray(latest.groups))return false;
 const questions=new Map(latest.groups.flatMap(group=>group.questions.map(q=>[String(q.id),q])));
 let changed=false;
 for(const group of saved.groups){
  for(const q of group.questions){
   const updated=questions.get(String(q.id));
   if(!updated || (q.prompt||q.promptHtml)!==(updated.prompt||updated.promptHtml))continue;
   const first=authoredLine(updated.directionHint?.first),second=authoredLine(updated.directionHint?.second);
   if(first && second && (q.directionHint?.first!==first || q.directionHint?.second!==second)){
    q.directionHint={first,second};
    changed=true;
   }
  }
 }
 return changed;
}

const hintHeadings = {
 information: ['这题在找什么', '怎样确认这条信息'],
 people: ['先抓住观点', '再辨别是谁的观点'],
 features: ['先看所指的特征', '再区分相近的对象'],
 headings: ['先读出段落重心', '再检验候选标题'],
 endings: ['先看句首的意思', '再检验两半的关系'],
 text: ['先看空格要补什么', '再回原文核对'],
 choice: ['先厘清问题', '再比较选项之间的差别'],
 multi: ['先确定筛选条件', '给每个选择找到依据'],
 map: ['先认出参照物', '再核对位置关系'],
 tfng: ['先拆开陈述', '再核对范围与条件'],
 ynng: ['先看这是谁的判断', '再核对观点的强弱']
};

export function attachReadingHints(shell,{rows,draft,kindOf,save,refreshHints,returnToQuestion}){
 if(!hintsEnabled(draft.mode,draft.subject||'reading',draft.readingAssignment)||draft.submissionPending)return;
 const byKey=new Map(rows.map(r=>[r.key,r])),seen=new Set();
 const dialog=document.createElement('dialog');
 dialog.className='reading-hint-dialog';dialog.setAttribute('aria-labelledby','reading-hint-title');
 dialog.innerHTML='<div class="hint-dialog-head"><h2 id="reading-hint-title"></h2><button type="button" data-close-hint aria-label="关闭提示，返回作答">×</button></div><h3 data-direction-label></h3><p data-hint-first></p><div data-hint-second hidden aria-live="polite"><h3></h3><p></p></div><div class="hint-actions"><button type="button" data-use-hint>带着线索读原文</button><button type="button" data-next-hint>再给我一条线索</button></div>';
 shell.append(dialog);
 const next=dialog.querySelector('[data-next-hint]'),close=dialog.querySelector('[data-close-hint]'),second=dialog.querySelector('[data-hint-second]');
 let selected,opener,pinned,readingFocus;
 function record(level){
  draft.hintUsage||={};
  const old=hintLevel(draft.hintUsage[selected.key]);
  if(old>=level)return;
  draft.hintUsage[selected.key]=level;
  draft.growthEvidence||={};
  const id=selected.passage.id;
  draft.growthEvidence[id]={...draft.growthEvidence[id],supported:true};
  save();
 }
 function showSecond(){
  second.hidden=false;next.hidden=true;
 }
 const use=dialog.querySelector('[data-use-hint]');
 next.onclick=()=>{record(2);showSecond();use.focus();};
 close.onclick=()=>dialog.close();
 dialog.onclose=()=>{
  const focusTarget=readingFocus||opener;
  readingFocus=null;
  if(focusTarget?.isConnected)focusTarget.focus({preventScroll:true});
 };
 use.onclick=()=>{
  const pane=shell.querySelector('.reading-pane');
  if(!pane)return;
  const row=selected,trigger=opener;
  pinned?.remove();
  pinned=document.createElement('aside');
  pinned.className='reading-pinned-hint';
  pinned.setAttribute('aria-label','原文旁的做题线索');
  pinned.innerHTML='<div><strong></strong><button type="button"></button></div><p></p>';
  const number=row.displayNumber??row.number;
  pinned.querySelector('strong').textContent='第 '+number+' 题线索';
  pinned.querySelector('p').textContent=second.hidden?dialog.querySelector('[data-hint-first]').textContent:second.querySelector('p').textContent;
  const back=pinned.querySelector('button');
  back.textContent='回第 '+number+' 题';
  back.onclick=()=>{
   pinned.remove();
   pinned=null;
   if(returnToQuestion)returnToQuestion(row.key);
   else trigger.focus();
  };
  // Outside the article so saved highlights keep their original text offsets.
  pane.prepend(pinned);
  const tab=shell.querySelector('[data-action="mobile-reading"]');
  if(tab?.getClientRects().length)tab.click();
  readingFocus=back;
  dialog.close();
 };
 function open(row,trigger){
  selected=row;opener=trigger;
  const showText=()=>{
   const format=kindOf(row)||row.group.type;
   const titles=hintHeadings[format]||['先从这里入手','再核对这个细节'];
   const lines=questionHints(row.question,format);
   dialog.querySelector('[data-direction-label]').textContent=titles[0];
   second.querySelector('h3').textContent=titles[1];
   dialog.querySelector('[data-hint-first]').textContent=plainPaperText(lines[0]);
   second.querySelector('p').textContent=plainPaperText(lines[1]);
  };
  dialog.querySelector('h2').textContent='第 '+(row.displayNumber??row.number)+' 题 · Hint';
  showText();
  record(1);second.hidden=true;next.hidden=false;
  if(draft.hintUsage[row.key]===2)showSecond();
  dialog.showModal();
  refreshHints?.(row.passage)?.then(changed=>{
   if(changed && dialog.open && selected===row)showText();
  });
 }
 for(const anchor of shell.querySelectorAll('[data-block-keys]')){
  if(anchor.hidden||anchor.closest('[hidden]'))continue;
  const keys=anchor.dataset.blockKeys.split(',');
  for(const key of keys){
   const row=byKey.get(key);if(!row||seen.has(key)||row.question.unscorable)continue;
   seen.add(key);
   const button=document.createElement('button'),num=row.displayNumber??row.number;
   button.type='button';button.className='reading-question-hint';button.dataset.hintKey=row.key;
   button.setAttribute('aria-label','第 '+num+' 题 Hint，查看做题提示');button.setAttribute('aria-haspopup','dialog');
   // Visible labels stay out of the article text offsets used by saved highlights.
   button.dataset.label=keys.length>1?'Hint '+num:'Hint';
   button.onclick=()=>open(row,button);
   if(anchor.matches('tr'))anchor.cells[0].append(button);
   else if(anchor.matches('.gap-slot'))anchor.after(button);
   else anchor.append(button);
  }
 }
}

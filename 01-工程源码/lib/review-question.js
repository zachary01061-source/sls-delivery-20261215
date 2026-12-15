import {mapGroup} from '../public/reading/exam-match.mjs';
import {diagramSlots} from '../public/reading/diagram-slots.mjs';
import {assessPassage,bankFile} from './assess-passages';
import {resultExclusionReason} from '../public/portal/result-policy.mjs';
import {reviewReasons,isAnsweredWrong,reviewPaperId,hasRecordedAnswer} from '../public/portal/review-state.mjs';
import {authoredDirectionHint,hintLevel,questionHints} from '../public/reading/reading-hints.mjs';
import {isReadingGapGroup,isListeningPartOne,trialGapGroups} from '../public/portal/trial-scope.mjs';
import {drillGroups} from '../public/reading/skill-practice.mjs';
import {trialStudents} from './preview-student';

function invalid(message,status=422){throw Object.assign(new Error(message),{status})}
export async function reviewSource(db,name,id,index){
  if(typeof id!=='string'||!id||id.length>180||!Number.isInteger(index)||index<0||index>499)
    invalid('复习题目编号无效。',400);
  const attempt=await db.prepare("SELECT payload FROM activity WHERE name=? AND event_id=? AND kind='attempt'").bind(name,id).first();
  const row=attempt||await db.prepare('SELECT payload FROM historical_attempts WHERE name=? AND unit_id=?').bind(name,id).first();
  const record=row&&JSON.parse(row.payload);
  const item=(record?.items||record?.questions||[])[index];
  if(!isAnsweredWrong(item)||resultExclusionReason(record))invalid('没有找到可复习的这道题。',404);
  return {record,item,restricted:trialStudents.includes(name)};
}
const plain=value=>String(value??'').replace(/<br\s*\/?\s*>|<\/(?:p|tr|li|div)>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\*\*/g,'').trim();
function optionRows(question,group){
  let rows=question.options||group.options;
  if(!rows?.length&&['tfng','ynng'].includes(group.type))rows=group.type==='tfng'?['TRUE','FALSE','NOT GIVEN']:['YES','NO','NOT GIVEN'];
  return (rows||[]).map(row=>typeof row==='string'?{value:row,text:row}:{value:String(row.value),text:plain(row.text??row.label??row.value)});
}
function questionFor(record,item,paper){
  if(reviewPaperId(record,item)!==paper.id)return '';
  if(record.offline&&/^week13-q\d+$/.test(item.questionId)){
    const stem=String(item.prompt||'').split('　').at(-1);
    const matches=paper.groups.flatMap(g=>g.questions).filter(q=>plain(q.prompt).replace(/^\d+(?:-\d+)?\s+/,'')===stem);
    if(matches.length===1)return String(matches[0].id);
    // Printed multi-select questions can share a stem. The saved paper order disambiguates them.
    const inPaper=(record.items||[]).filter(q=>reviewPaperId(record,q)===paper.id);
    const candidate=paper.groups.flatMap(g=>g.questions)[inPaper.indexOf(item)];
    return matches.includes(candidate)?String(candidate.id):'';
  }
  return String(item.questionId??'');
}
function originalSlots(record,paper){
  const slots=new Map();
  (record.items||record.questions||[]).forEach((item,index)=>{
    if(reviewPaperId(record,item)!==paper.id)return;
    for(const part of item.parts?.length?item.parts:[item]){
      const id=part===item?questionFor(record,item,paper):String(part.questionId);
      if(id)slots.set(id,{part,index});
    }
  });
  return slots;
}
export async function reviewTask(source,req,env){
  const {record,item}=source;
  const id=reviewPaperId(record,item);
  const file=bankFile(record.type,id);
  if(!file||item.questionId==null)return null;
  const url=new URL('/reading/data/'+file+'.json',req.url),binding=env.ASSETS||env.STATIC_ASSETS;
  const response=binding?await binding.fetch(new Request(url)):await fetch(url);
  if(!response.ok)invalid('原题暂时无法加载，请稍后再试。',503);
  const paper=await response.json();
  if(paper.id!==id)return null;
  const questionId=questionFor(record,item,paper);
  const rawGroup=paper.groups.find(g=>g.questions.some(q=>String(q.id)===questionId));
  if(!rawGroup)return null;
  if(source.restricted && (record.type==='synonym' ||
      record.type==='listening'&&!isListeningPartOne(paper) ||
      record.type==='reading'&&!isReadingGapGroup(rawGroup,paper)))
    invalid('这道题的历史作答仍然保留，当前听读训练范围为听力 Part 1 和阅读填空。',403);
  const group=mapGroup(rawGroup,paper);
  const q=group.questions.find(q=>String(q.id)===questionId);
  const siblings=group.questions.filter(other=>other===q||q.scoreTogether&&other.scoreTogether===q.scoreTogether||q.setId&&other.setId===q.setId);
  if(siblings.some(other=>other.unscorable||!other.answers?.length))return null;
  const images=[...new Set([group.image,diagramSlots[paper.id+'/'+group.id]?.src,...(group.images||[]),...siblings.flatMap(other=>other.images||[]),...Array.from(String(group.contextHtml||'').matchAll(/<img[^>]*?src=["']([^"']+)["']/gi),m=>m[1])])];
  const task={title:paper.title,audioUnitId:paper.id,map:group.paperMap||'',instruction:plain(group.instruction),context:plain(group.contextHtml),images:images.map(p=>typeof p==='string'&&p.startsWith('assets/')?'/reading/'+p:p).filter(p=>typeof p==='string'&&/^\/(?!\/)/.test(p)),
    paragraphs:record.type==='reading'?(paper.paragraphs||[]).map(p=>({label:plain(p.label),text:plain(p.text)})):[],
    audio:record.type==='listening'?paper.audio?.src||'':'',
    slots:siblings.map(other=>{
      const slot={id:String(other.id),number:String(other.sourceSlot??other.sourceNumber??other.id),prompt:plain(other.prompt||other.promptHtml),options:optionRows(other,group)};
      if(record.type==='reading'&&authoredDirectionHint(other)){
        const [first,second]=questionHints(other,group.paperMap||group.type);
        slot.directionHint={first,second};
      }
      return slot;
    })};
  return {paper,task,questionId};
}
export function passageReviewTask(source,prepared){
  if(!prepared||!['reading','listening'].includes(source.record.type))return null;
  const {paper,task}=prepared;
  const originals=originalSlots(source.record,paper);
  const groups=[];
  const skill=source.record.unitId?.startsWith('drill/')?source.record.unitId.split('/')[2]:'';
  const originalGroups=skill?(source.restricted&&source.record.type==='reading'?trialGapGroups(paper,skill):drillGroups(paper,skill)):paper.groups;
  for(const raw of originalGroups){
    const g=mapGroup(raw,paper);
    const qs=g.questions;
    if(!qs.length||(source.restricted&&source.record.type==='reading'&&!isReadingGapGroup(raw,paper)))continue;
    const images=[g.image,diagramSlots[paper.id+'/'+g.id]?.src,...(g.images||[]),...qs.flatMap(q=>q.images||[])];
    groups.push({type:g.type,map:g.paperMap||'',instruction:g.instruction||'',contextHtml:g.contextHtml||'',
      images:[...new Set(images.filter(Boolean).map(p=>typeof p==='string'&&p.startsWith('assets/')?'/reading/'+p:p).filter(p=>typeof p==='string'&&/^\/(?!\/)/.test(p)))],
      questions:qs.map(q=>{
        const id=String(q.id),prior=originals.get(id),part=prior?.part,index=prior?.index;
        const status=!prior?'unknown':isAnsweredWrong(part)?'retry':!hasRecordedAnswer(part.answer)?'blank':part.correct===true?'correct':'recorded';
        const siblings=g.questions.filter(other=>other===q||q.scoreTogether&&other.scoreTogether===q.scoreTogether||q.setId&&other.setId===q.setId);
        return {id,index,status,sourceSlot:q.sourceSlot,sourceSlotNumber:q.sourceSlotNumber,sourceNumber:q.sourceNumber,
          number:String(part?.number??q.sourceSlotNumber??q.sourceSlot??q.sourceNumber??q.id),prompt:q.prompt||'',promptHtml:q.promptHtml||'',
          answer:status==='retry'||!part||!hasRecordedAnswer(part.answer)?'':String(part.answer),options:optionRows(q,g),siblings:siblings.map(other=>String(other.id))};
      })});
  }
  return {title:paper.title,paragraphs:task.paragraphs,articleHtml:source.record.type==='reading'?paper.articleHtml||'':'',audio:task.audio,audioUnitId:paper.id,groups};
}
export async function gradeReview(source,prepared,body){
  if(!prepared)invalid('这条历史记录请对照原卷复习。');
  const {task,paper}=prepared;
  if(!Array.isArray(body.answers)||body.answers.length!==task.slots.length)invalid('请填完本题的所有答案。');
  const originals=body.passageRetry===true?originalSlots(source.record,paper):null;
  const items=task.slots.map(slot=>{
    const submitted=body.answers.find(row=>row?.questionId===slot.id);
    const prior=originals?.get(slot.id)?.part;
    const fixed=originals&&!isAnsweredWrong(prior);
    const answer=fixed?(hasRecordedAnswer(prior?.answer)?String(prior.answer):''):submitted?.answer;
    if(!submitted||typeof answer!=='string'||(!fixed&&!answer.trim())||answer.length>500)invalid('请填完本题的所有答案，每空限 500 字符。');
    const level=slot.directionHint?hintLevel(submitted.hintLevel):0;
    return {questionId:slot.id,answer:answer.trim(),...(level?{hintLevel:level}:{})};
  });
  if(body.reason&&!Object.hasOwn(reviewReasons,body.reason))invalid('请重新选择错因。');
  // Run the same word-limit, alternative-answer and unordered-set rules as the original paper.
  const graded=await assessPassage({type:source.record.type,unitId:paper.id,items},async()=>Response.json(paper));
  const byId=new Map((graded?.items||[]).flatMap(item=>item.parts||[item]).map(row=>[row.questionId,row]));
  const marks=items.map(row=>byId.get(row.questionId));
  if(marks.some(row=>!row))invalid('当前原卷没有这道题的评分依据。');
  const evidence=marks.map(row=>row.evidence).filter(Boolean);
  const highestHint=Math.max(0,...items.map(row=>row.hintLevel||0));
  let priorAnswerNowCorrect;
  const oldAnswer=source.item.answer;
  if(items.length===1&&typeof oldAnswer==='string'&&oldAnswer.trim()&&oldAnswer!==items[0].answer){
    const old=await assessPassage({type:source.record.type,unitId:paper.id,items:[{questionId:items[0].questionId,answer:oldAnswer}]},async()=>Response.json(paper));
    priorAnswerNowCorrect=old?.items.find(row=>row.questionId===items[0].questionId)?.correct;
  }else if(items.length===1&&oldAnswer===items[0].answer)priorAnswerNowCorrect=marks[0].correct;
  const targetIds=new Set((source.item.parts?.length?source.item.parts:[source.item]).filter(isAnsweredWrong).map(p=>p===source.item?prepared.questionId:String(p.questionId)));
  const evaluated=originals?marks.filter(m=>targetIds.has(m.questionId)):marks;
  if(!evaluated.length)invalid('原题已变化，请重新打开原篇。');
  return {action:'retry',questionId:String(source.item.questionId),sourceUnitId:paper.id,correct:evaluated.every(row=>row.correct),
    ...(priorAnswerNowCorrect===true&&source.item.correct===false?{priorAnswerNowCorrect:true}:{}),
    ...(evidence.length?{evidence:evidence[0].slice(0,1000)}:{}),
    answers:items,expected:evaluated.map(row=>row.expected),reason:body.reason||'',sawSolution:body.sawSolution===true,
    ...(highestHint?{hintLevel:highestHint}:{})};
}

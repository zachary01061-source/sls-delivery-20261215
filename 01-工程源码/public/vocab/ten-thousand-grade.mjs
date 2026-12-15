import {acceptsEnglish,meaningKey} from './spelling.mjs';
export const wordGoal=10000;
export const wordUnit='vocab-10000-v1';
export const questionPrefix='v10-';
export const writtenPrefix='v10-en-';
export function gradeWordRound(bank,attempt){
  if(attempt.unitId!==wordUnit||attempt.type!=='vocabulary'||!Array.isArray(attempt.items)||!attempt.items.length||attempt.items.length>20)throw Error('词汇练习的题目数量无效。');
  const meanings=new Map(bank),seen=new Set(),related=new Map();
  const written=attempt.items[0]?.questionId?.startsWith(writtenPrefix);
  if(written)for(const [word,meaning] of bank){const k=meaningKey(meaning);const group=related.get(k)||[];group.push(word);related.set(k,group);}
  const items=attempt.items.map(item=>{
    const id=item?.questionId;
    const prefix=written?writtenPrefix:questionPrefix;
    if(typeof id!=='string'||!id.startsWith(prefix)||seen.has(id)||typeof item.answer!=='string'||item.answer.length>180)throw Error('词汇练习的作答无效。');
    const word=id.slice(prefix.length),meaning=meanings.get(word);
    if(!meaning)throw Error('词库中没有这个词。');
    seen.add(id);
    return {questionId:id,prompt:written?meaning:word,word,meaning,expected:written?word:meaning,answer:item.answer,
      correct:written?acceptsEnglish(item.answer,word,related.get(meaningKey(meaning))):item.answer===meaning,
      skill:written?'词汇中译英':'英语词义辨认',practiceUrl:'/vocab/index.html?mode=test'};
  });
  return {type:'vocabulary',unitId:wordUnit,title:written?'一万词计划 · 中译英':'一万词计划 · 词义训练',items};
}
export function wordProgressFromRows(rows){
  const latest=new Map();
  const attempts=rows.filter(r=>r.unitId===wordUnit).sort((a,b)=>(a.seq||0)-(b.seq||0));
  for(const row of attempts)for(const item of row.items||[])if(item.questionId?.startsWith(questionPrefix)&&typeof item.correct==='boolean')latest.set(item.word||item.questionId.slice(item.questionId.startsWith(writtenPrefix)?writtenPrefix.length:questionPrefix.length),item.correct);
  return latest;
}
export function progressCounts(latest){
  const correct=[...latest.values()].filter(Boolean).length;
  return {seen:latest.size,correct,review:latest.size-correct,remaining:wordGoal-latest.size};
}

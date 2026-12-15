import tasks from '../private/zhenjing-tasks.json';
import words from '../private/zhenjing-words.json';
import books from '../private/zhenjing-docs.json';

const taskById=new Map(tasks.map(t=>[t.id,t]));
const wordByList=new Map();
for(const [list,index,word,meaning] of words){
  if(!wordByList.has(list))wordByList.set(list,[]);
  wordByList.get(list).push({index,word,meaning});
}
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").trim();
const enKey=s=>norm(s).replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ');
const zhKey=s=>norm(s).replace(/\b(?:n|adj|vt|vi|v|adv|pron|prep|conj|num|int|det|phrase)\./g,'').replace(/[\s，,。.；;、：:！!？?]/g,'');
function acceptsMeaning(answer,meaning){
  const variants=new Set();
  for(const part of [meaning,...meaning.split(/[;；、，,]/u)]){
    for(const candidate of [part,part.replace(/\([^)]*\)/g,''),part.replace(/[()]/g,'')]){
      const v=zhKey(candidate);
      if(v)variants.add(v);
    }
  }
  const parts=String(answer).split(/[;；、，,]/u).map(zhKey).filter(Boolean);
  return variants.has(zhKey(answer)) || (parts.length>0 && parts.every(x=>variants.has(x)));
}
const rowsFor=t=>wordByList.get(t.list).slice(t.first-1,t.last);
function invalid(message){throw Object.assign(Error(message),{status:422});}
export function zhenjingView(id){
  if(!id)return {books:books.map(b=>({...b,url:'/api/media/zhenjing/'+b.name})),tasks:tasks.map(({id,list,first,last,mode})=>({id,list,first,last,mode})),wordCount:words.length};
  const task=taskById.get(id);if(!task)return null;
  return {title:task.title,questions:rowsFor(task).map(({index,word,meaning})=>({id:String(index),prompt:task.mode==='ce'?meaning:word}))};
}
export function gradeZhenjing(body){
  const t=taskById.get(body.unitId);
  if(!t||body.type!=='vocabulary'||!Array.isArray(body.items))invalid('词汇练习编号无效。');
  const questions=rowsFor(t),answers=new Map(body.items.map(a=>[a?.questionId,a?.answer]));
  if(answers.size!==questions.length||body.items.length!==answers.size)invalid('请完整提交本组词汇。');
  const items=questions.map(({index,word,meaning})=>{
    const id=String(index),answer=answers.get(id);
    if(typeof answer!=='string'||!answer.trim()||answer.length>280)invalid('请先填写本组全部答案。');
    const english=t.mode==='ce';
    return {questionId:id,word,prompt:english?meaning:word,expected:english?word:meaning,answer:answer.trim(),practiceUrl:'/vocab/zhenjing.html#'+t.id,
      correct:english?enKey(answer)===enKey(word):acceptsMeaning(answer,meaning),skill:english?'中译英':'英译中'};
  });
  return {type:'vocabulary',unitId:t.id,title:t.title,items};
}

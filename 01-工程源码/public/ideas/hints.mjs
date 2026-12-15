import {ideaArgument} from './grade.mjs';
let cached;
async function readBookPart(file){
  const response=await fetch('/ideas/'+file);
  if(!response.ok)throw Error('观点库暂未载入');
  return response.json();
}
export function loadIdeas(){
  if(!cached)cached=Promise.all([readBookPart('topics.json'),readBookPart('reasoning.json')])
    .then(([topics,reasoning])=>topics.map(topic=>({...topic,reasoning:reasoning[topic.id],argument:ideaArgument(topic)})))
    .catch(error=>{cached=undefined;throw error;});
  return cached;
}
const writingTopics={
  '图书馆':[36], '通勤':[18,20], '水资源':[33], '课后活动':[28,8],
  '粮食与浪费':[14], '能源':[32,24], '公园':[21,28], '博物馆':[12,39],
  '培训':[24,5], '住房':[19,45], '邮件与快递':[40,20], '社区课程':[24,42]
};
function scoreTopic(row,query){
  const queryWords=new Set(query.match(/[a-z]+/g)||[]);
  const keys=[row.topic,...row.keywords.filter(k=>k.length>=2)];
  let score=0;
  for(const key of new Set(keys)){
    const word=key.toLowerCase();
    if(/[\u3400-\u9fff]/.test(word)){
      if(query.includes(word))score+=word===row.topic?14:Math.min(8,key.length+1);
    }else if(queryWords.has(word)){score+=4;}
  }
  return score;
}
export async function findIdeaHints(query,limit=3){
  const text=String(query||'').toLowerCase();
  const rows=await loadIdeas();
  const linked=writingTopics[text];
  if(linked)return linked.slice(0,limit).map(id=>rows.find(row=>row.id===id)).filter(Boolean);
  return rows.map(row=>({row,score:scoreTopic(row,text)})).filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score||a.row.id-b.row.id)
    .slice(0,Math.max(0,Math.min(10,limit))).map(({row})=>row);
}

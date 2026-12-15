import {lessons} from './lessons.mjs';
const sets=[
  {
    "theme": "图书馆",
    "prompt": "Some people believe that the main purpose of a public library should be to lend books. Others think it should also provide study space, classes and digital services. Discuss both views and give your own opinion. Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "通勤",
    "prompt": "Some cities offer lower public transport fares to persuade people to leave their cars at home. To what extent do you think lower fares alone can change the way people travel? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "水资源",
    "prompt": "Some people think households should pay more for water as their consumption rises. Others believe everyone should pay the same price per litre. Discuss both views and give your own opinion. Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "课后活动",
    "prompt": "Schools often have to choose between providing a wider range of clubs and spending more time on academic lessons. Which should receive greater priority, and why? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "粮食与浪费",
    "prompt": "In some places, food shops are encouraged to donate unsold food to community groups. What challenges could this create, and how could these be addressed? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "能源",
    "prompt": "When planning a change in energy supply, governments should give equal attention to new technology and to the needs of workers in existing industries. To what extent do you agree or disagree? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "公园",
    "prompt": "Some city residents want more space in parks for organised sports. Others want more quiet areas for walking and resting. Discuss both views and give your own opinion. Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "博物馆",
    "prompt": "Some museums now put much of their collection online. Do the advantages of this approach outweigh the disadvantages for museums and their visitors? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "培训",
    "prompt": "Some employers offer training only in skills that staff need for their present jobs. Others also pay for courses that prepare staff for future roles. Discuss both views and give your own opinion. Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "住房",
    "prompt": "In some cities, more young adults are choosing to live with their parents for longer. What might explain this choice? What effects might it have on families? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "邮件与快递",
    "prompt": "Customers are often offered very fast delivery when they shop online. Some believe that reducing delivery speed would benefit the community. To what extent do you agree or disagree? Give reasons for your answer and include relevant examples from your own knowledge or experience."
  },
  {
    "theme": "社区课程",
    "prompt": "Some people think adult education should focus on helping people find employment. Others think its social and cultural benefits are just as important. Discuss both views and give your own opinion. Give reasons for your answer and include relevant examples from your own knowledge or experience."
  }
];
export const writingWordCount=(text='')=>(text.match(/[A-Za-z0-9]+(?:[-’'][A-Za-z0-9]+)*/g)||[]).length;
const epoch=Date.UTC(2026,10,23);
const weekMs=7*86400000;
export function weeklyWriting(weekKey) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(weekKey))throw Error('周次无效');
  const date=new Date(weekKey+'T00:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==weekKey||date.getUTCDay()!==1)throw Error('周次应从星期一开始');
  const index=Math.floor((date.getTime()-epoch)/weekMs);
  return writingForIndex(index,'weekly-writing-'+weekKey);
}
export function writingForIndex(index,id) {
  const n=((index%(sets.length*2))+sets.length*2)%(sets.length*2);
  const first=n%2===0,lessonIndex=Math.floor(n/2),offset=sets.length/2;
  const i=(lessonIndex+(first?0:offset))%sets.length;
  const set=sets[(lessonIndex+(first?offset:0))%sets.length];
  const [name,kind,instruction,notes,vocabulary,facts]=lessons[i];
  return {
    task1:{id:id+'-task1',required:first,title:'本周小作文 · '+name,
      prompt:instruction+' Summarise the main features and make comparisons where relevant.',
      chart:{title:name,kind,src:'/writing/figures/figure-'+String(i+1).padStart(2,'0')+'.webp',facts},notes,vocabulary,
      minimumWords:150,minutes:20},
    task2:{id:id+'-task2',required:!first,title:'本周大作文 · '+set.theme,prompt:set.prompt,minimumWords:250,minutes:40}
  };
}
export function writingStatus(attempts,weekKey) {
  const tasks=weeklyWriting(weekKey);
  return Object.fromEntries(Object.entries(tasks).map(([key,task])=>{
    const attempt=(attempts||[]).filter(a=>a.type==='writing'&&a.unitId===task.id)
      .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))||Number(b.seq||0)-Number(a.seq||0))[0]||null;
    const marking=attempt?.marking?.source==='teacher'&&attempt.marking.status==='completed'?attempt.marking:null;
    const status=attempt?(marking?'completed':'submitted'):'unsubmitted';
    const overall=typeof marking?.overall==='number'?marking.overall:null;
    return [key,{task,attempt,status,label:marking?'老师已批改':attempt?'已交，待老师批改':'未提交',overall}];
  }));
}

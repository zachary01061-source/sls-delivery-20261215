import {writingForIndex} from '../writing/tasks.mjs';
import {speakingTopic} from '../speaking/tasks.mjs';
import {trialDateOK} from './trial-date.mjs';

export function trialProductive(day){
  if(!trialDateOK(day,day))throw Error('练习日期无效。');
  const index=(Date.parse(day+'T00:00:00Z')-Date.UTC(2026,10,30))/86400000;
  const taskKind=index%2?'task2':'task1';
  const essay=writingForIndex(index,'trial-writing-'+day)[taskKind];
  const topic=speakingTopic(index);
  const writing={...essay,title:essay.title.replace('本周','每日'),unitId:essay.id,taskKind,trialDay:day,url:'/writing/week.html?trial='+day};
  const speaking={unitId:'trial-speaking-'+day,taskKind:'speaking',title:'每日口语 · '+topic.title_zh,
    url:'/speaking/week.html?trial='+day,trialDay:day,weekKey:day,topicId:topic.id,
    parts:[{label:'Part 1',type:topic.title_zh,lines:topic.questions}],
    prompt:['Part 1 · '+topic.title_en,...topic.questions.map((q,i)=>(i+1)+'. '+q)].join('\n')};
  return {writing,speaking};
}

export function trialProductiveUnit(type,unitId){
  const match=/^trial-(writing|speaking)-(\d{4}-\d{2}-\d{2})(?:-task[12])?$/.exec(unitId);
  if(!match||type!==match[1]||!trialDateOK(match[2]))return null;
  const task=trialProductive(match[2])[type];
  return task.unitId===unitId?task:null;
}

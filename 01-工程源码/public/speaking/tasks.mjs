import {seasonalSpeakingData as bank} from '../reading/seasonal-speaking-content.mjs';
export function speakingWeek(weekKey) {
  const start=Date.parse(weekKey+'T00:00:00Z');
  if(!Number.isFinite(start)||new Date(start).getUTCDay()!==1)throw new Error('周次无效');
  const sequence=Math.max(0,Math.floor((start-Date.UTC(2026,10,23))/604800000));
  const topic=speakingTopic(sequence);
  const weekNumber=sequence+1;
  const title='第 '+weekNumber+' 周口语 · Part 1 · '+topic.title_zh;
  return {unitId:'speaking-week-'+weekKey,title,weekKey,weekNumber,topicId:topic.id,
    parts:[{label:'Part 1',type:topic.title_zh,title:topic.title_zh,lines:topic.questions}],
    prompt:['Part 1 · '+topic.title_en,...topic.questions.map((q,i)=>(i+1)+'. '+q)].join('\n')};
}

export function speakingTopic(index){return bank.part1[index%bank.part1.length];}

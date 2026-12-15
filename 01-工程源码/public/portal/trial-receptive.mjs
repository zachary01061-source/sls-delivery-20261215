import {isBankReading} from './trial-bank-reading.mjs';
import {trialDateOK,trialStart} from './trial-date.mjs';
import {trialReadingSkills,isListeningPartOne} from './trial-scope.mjs';
import {drillUnit} from '../reading/skill-practice.mjs';

// trialSlot is the permanent sequence of original daily papers.
export function trialReceptive(catalog,dateKey){
  if(!trialDateOK(dateKey,dateKey))throw Error('练习日期无效。');
  const offset=(Date.parse(dateKey+'T00:00:00Z')-Date.parse(trialStart+'T00:00:00Z'))/86400000;
  const eligible=catalog.filter(p=>p.trialSlot&&p.bankEligible&&p.questionCount>0&&p.file)
    .sort((a,b)=>a.trialSlot-b.trialSlot);
  const readingPool=eligible.filter(p=>isBankReading(p)&&trialReadingSkills(p).length);
  const listeningPool=eligible.filter(isListeningPartOne);
  const reading=readingPool[offset%readingPool.length],listening=listeningPool[offset%listeningPool.length];
  if(!reading||!listening)throw Error('当天的练习题目暂时无法读取。');
  const skills=trialReadingSkills(reading);
  const skill=skills[Math.floor(offset/readingPool.length)%skills.length];
  const href=(type,id)=>'/reading/index.html#daily/'+dateKey+'/'+type+'/'+id;
  return {
    reading:{unitId:drillUnit(reading.id,skill),sourceUnitId:reading.id,skill,title:reading.title+' · '+skill,
      questionCount:reading.gapDrills[skill].count,url:href('reading',reading.id)},
    listening:{unitId:listening.id,sourceUnitId:listening.id,title:listening.title,
      questionCount:listening.questionCount,url:href('listening',listening.id)}
  };
}
export function trialReceiptId(type,dateKey,id,planSlot){return planSlot?'trial-receptive-'+dateKey+'-'+id+'-'+planSlot:'trial-receptive-'+type+'-'+dateKey;}

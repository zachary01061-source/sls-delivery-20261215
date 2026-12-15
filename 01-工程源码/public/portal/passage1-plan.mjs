import {isBankReading} from './trial-bank-reading.mjs';
import {passage1Days} from './passage1-december.mjs?v=20261213-p1-bank';
import {drillUnit} from '../reading/skill-practice.mjs';
import {trialReadingSkills} from './trial-scope.mjs';

export const planStart='2026-12-06',planEnd='2026-12-20';
const dayMillis=86400000;
export function scheduledPassage1(catalog){
  const index=new Map(catalog.map(row=>[row.id,row]));
  return passage1Days.map((ids,i)=>{
    const day=new Date(Date.parse(planStart+'T00:00:00Z')+i*dayMillis).toISOString().slice(0,10);
    const papers=ids.map(id=>{
      const row=index.get(id);
      if(!isBankReading(row)||Number(row.part)!==1||!trialReadingSkills(row).length)throw Error('Passage 1 专项目录未能载入，请刷新重试。');
      const skills=trialReadingSkills(row).sort();
      return {title:row.title,id,drills:skills.map((skill,i)=>{
        const slot='p1-'+(i+1);
        return {skill,slot,sourceUnitId:id,unitId:drillUnit(id,skill),questionCount:row.gapDrills[skill].count,
          receiptId:'trial-receptive-'+day+'-'+id+'-'+slot,
          url:'/reading/index.html#daily/'+day+'/reading/'+id+'/'+slot};
      })};
    });
    return {day,papers};
  });
}
export function passage1Task(catalog,day,id,slot){
  return scheduledPassage1(catalog).find(d=>d.day===day)?.papers.find(p=>p.id===id)?.drills.find(d=>d.slot===slot);
}

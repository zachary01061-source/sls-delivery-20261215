import {groupProfile} from '../reading/practice-levels.mjs';

const gapSkills=new Set(['句子填空题','Summary填空题','Summary选词填空题','图表流程填空题','流程填图题','填空题']);
export const isReadingGapSkill=label=>gapSkills.has(label);
export function trialGapSkill(group,paper){
  if(group.type!=='text'&&group.type!=='matching')return '';
  // Cambridge uses matching controls even when candidates complete a printed summary with words.
  if(group.type==='matching'&&/\bcomplete\s+(?:(?:the|this|following)\s+)+summary\b/i.test(group.instruction||''))
    return 'Summary选词填空题';
  if(group.type==='text'&&/\bfill(?:ing)? (?:in )?the blanks\b/i.test(group.instruction||'')&&/!\[|<img\b/i.test(group.instruction||''))
    return '图表流程填空题';
  const label=groupProfile(group,paper).label;
  return isReadingGapSkill(label)?label:'';
}
export const isReadingGapGroup=(group,paper)=>Boolean(trialGapSkill(group,paper));
export const trialGapGroups=(paper,skill)=>isReadingGapSkill(skill)?paper.groups.filter(g=>trialGapSkill(g,paper)===skill):[];
export const trialReadingSkills=paper=>Object.keys(paper.gapDrills||{}).filter(isReadingGapSkill);
export const isListeningPartOne=paper=>(paper.subject||paper.type)==='listening'&&Number(paper.part)===1;

import {fullPaperBand} from './reading-band.mjs';
export function personalGoal(value){return [6,6.5,7,7.5].includes(value)?value:6.5}
export function rawTarget(subject,goal){
  if(subject!=='listening'&&subject!=='reading')return null;
  for(let score=0;score<=40;score++)if(fullPaperBand(subject,score)?.band>=goal)return score;
  return null;
}

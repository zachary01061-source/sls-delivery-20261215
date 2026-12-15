// Refresh reading drill metadata from the rendered group types and their scoring units.
import {readFile,writeFile} from 'node:fs/promises';
import {markGroups} from '../public/reading/question-marks.mjs';
import {trialGapSkill} from '../public/portal/trial-scope.mjs';

const publicDir=new URL('../public/',import.meta.url);
const catalogFile=new URL('reading/catalog.json',publicDir);
const catalog=JSON.parse(await readFile(catalogFile,'utf8'));
for(const row of catalog.filter(row=>row.type==='reading')){
  const paper=JSON.parse(await readFile(new URL(row.file.slice(1),publicDir),'utf8'));
  const bySkill=new Map();
  for(const group of paper.groups){
    const skill=trialGapSkill(group,paper);
    if(!skill)continue;
    if(!bySkill.has(skill))bySkill.set(skill,[]);
    bySkill.get(skill).push(...group.questions);
  }
  row.gapDrills={};
  for(const [skill,questions] of bySkill){
    const marks=markGroups(questions,q=>q.scoreTogether).filter(mark=>mark.every(q=>!q.unscorable&&q.answers?.length));
    if(marks.length)row.gapDrills[skill]={ids:marks.flat().map(q=>q.id),count:marks.length};
  }
}
await writeFile(catalogFile,JSON.stringify(catalog)+'\n');

// Rebuild with the same group classifier as the native exercise and server grader.
import {readFile, writeFile} from 'node:fs/promises';
import {groupProfile} from '../public/reading/practice-levels.mjs';
import {drillGroups,drillQuestionNumber} from '../public/reading/skill-practice.mjs';
import {questionsOf} from '../public/reading/core.mjs';
import {paperMarkCount} from '../public/reading/question-marks.mjs';

const publicDir=new URL('../public/',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,publicDir),'utf8'));
const entries=await read('reading/catalog.json'),index={};
for(const entry of entries){
  if(!['reading','listening'].includes(entry.type)||entry.practiceOnly||entry.schoolAuthored)continue;
  const paper=await read(entry.file.replace(/^\//,''));
  if(paper.practiceOnly||paper.schoolAuthored||!paper.groups?.length)continue;
  const rows=questionsOf([paper]);
  const labels=new Set(paper.groups.map(g=>groupProfile(g,paper).label));
  for(const label of labels){
    const groups=drillGroups(paper,label),selected=rows.filter(row=>groups.includes(row.group));
    if(!selected.length||selected.some(row=>row.question.unscorable||row.question.schoolAuthored||!row.question.answers?.length))continue;
    const questionNumbers=[...new Set(selected.map(drillQuestionNumber))];
    index['drill/'+entry.id+'/'+label]={questionNumbers,questionCount:paperMarkCount({groups}),questionIds:selected.map(row=>String(row.question.id))};
  }
}
await writeFile(new URL('reading/data/homework-drills.json',publicDir),JSON.stringify(index)+'\n');
console.log(Object.keys(index).length+' marked question-type exercises.');

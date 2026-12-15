// Only reference original, automatically graded questions; two superficially similar labels
// are not enough to prove that every answer is an IELTS judgment.
import {readFile,writeFile} from 'node:fs/promises';
import {drillGroups} from '../public/reading/skill-practice.mjs';
const root=new URL('../',import.meta.url);
const read=async file=>JSON.parse(await readFile(new URL(file,root),'utf8'));
const catalog=await read('public/reading/catalog.json'),marks=await read('public/reading/data/homework-drills.json');
const types=[['判断题','tfng',new Set(['TRUE','FALSE','NOT GIVEN'])],['观点判断','ynng',new Set(['YES','NO','NOT GIVEN'])]];
const valid=[];
for(const paper of catalog){
  if(paper.type!=='reading'||paper.practiceOnly||paper.schoolAuthored)continue;
  const available=types.filter(([name])=>marks['drill/'+paper.id+'/'+name]);
  if(!available.length)continue;
  const content=await read('public'+paper.file);
  for(const [name,type,answers] of available){
    const id='drill/'+paper.id+'/'+name,selection=marks[id],groups=drillGroups(content,name);
    const questions=groups.flatMap(g=>g.questions);
    const referenceIds=new Set(selection.questionIds.map(String));
    if(!groups.length||!groups.every(g=>g.type===type)||questions.length!==selection.questionCount||
       new Set(questions.map(q=>String(q.id))).size!==referenceIds.size||
       !questions.every(q=>referenceIds.has(String(q.id))&&!q.unscorable&&!q.schoolAuthored&&q.answers?.length&&
         q.answers.every(answer=>answers.has(String(answer).trim().toUpperCase()))))continue;
    valid.push(id);
  }
}
const output=new URL('private/reading-judgment-drills.json',root),serialized=JSON.stringify(valid)+'\n';
if(process.argv.includes('--check')){
  if((await readFile(output,'utf8'))!==serialized)throw Error('The verified reading judgment list is stale.');
}else await writeFile(output,serialized);
console.log('Verified',valid.length,'scorable judgment drills from their original questions.');

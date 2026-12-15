import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {passage1Task,scheduledPassage1} from '../public/portal/passage1-plan.mjs';
import {trialReadingSkills,trialGapGroups} from '../public/portal/trial-scope.mjs';
import {trialReceptive,trialReceiptId} from '../public/portal/trial-receptive.mjs';
import {passage1Panel} from '../public/trial/passage1-ui.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../public'+path,import.meta.url),'utf8'));
const catalog=read('/reading/catalog.json'), plan=scheduledPassage1(catalog);
const papers=plan.flatMap(day=>day.papers);
// The published December plan keeps its original 104 titles as new library entries arrive.
const bank=catalog.filter(r=>(!r.addedOn||r.addedOn<='2026-12-13')&&r.type==='reading'&&Number(r.part)===1&&trialReadingSkills(r).length&&!/cambridge/i.test(r.id+' '+r.file));
assert.equal(plan.length,15);
assert.equal(bank.length,104);
const added=catalog.filter(r=>r.addedOn==='2026-12-14'&&r.type==='reading'&&r.part===1&&trialReadingSkills(r).length);
assert(added.length>0);
assert.deepEqual(scheduledPassage1(catalog.filter(r=>!added.includes(r))),plan);
assert.deepEqual(papers.map(p=>p.id).sort(),bank.map(p=>p.id).sort());
assert.equal(new Set(papers.map(p=>p.id)).size,104);
const current=plan.filter(d=>d.day>='2026-12-13');
assert.equal(current.length,8);
const removed=catalog.filter(r=>r.type==='reading'&&Number(r.part)===1&&trialReadingSkills(r).length&&r.id.startsWith('cambridge-'));
assert.equal(removed.length,52);
let count=0;
for(const {day,papers} of plan){
  if(day>='2026-12-13')assert.equal(papers.length,10);
  for(const p of papers){
    const meta=bank.find(r=>r.id===p.id);
    const source=read(meta.file);
    assert.equal(source.id,p.id);
    assert(p.drills.length>0);
    for(const d of p.drills){
      const questions=trialGapGroups(source,d.skill).flatMap(g=>g.questions.filter(q=>q.answers?.length&&!q.unscorable));
      assert(questions.length>0);
      assert.equal(questions.length,d.questionCount);
      assert.equal(d.receiptId,trialReceiptId('reading',day,p.id,d.slot));
      assert.equal(d.url,'/reading/index.html#daily/'+day+'/reading/'+p.id+'/'+d.slot);
      assert.deepEqual(passage1Task(catalog,day,p.id,d.slot),d);
      count+=questions.length;
    }
  }
  const stale=removed.map(r=>({unitId:'drill/'+r.id+'/填空题',id:r.id,total:5}));
  for(const teacher of [true,false]){
    const {panel,bank:summary,dailyDone}=passage1Panel(plan,day,stale,teacher);
    assert(!dailyDone);
    assert(!/cambridge-/i.test(panel+summary));
    assert(panel.includes('本日 0 / '+papers.length+' 篇'));
  }
}
assert.equal(count,669);
for(const r of removed)assert.equal(passage1Task(catalog,'2026-12-13',r.id,'p1-1'),undefined);
const today=current[0];
const receipts=today.papers.flatMap(p=>p.drills.map(d=>({id:d.receiptId,unitId:d.unitId,total:d.questionCount,trialDay:today.day})));
for(const teacher of [false,true]){
  const view=passage1Panel(plan,today.day,receipts,teacher);
  assert(view.dailyDone&&view.panel.includes('本日 10 / 10 篇'));
  assert(view.panel.includes('累计完成 10 / 104 篇'));
  assert(!passage1Panel(plan,current[1].day,receipts,teacher).dailyDone);
}
// Even if a Cambridge paper later gets a daily sequence number, keep it out of daily reading.
const extra={...removed[0],trialSlot:-1,bankEligible:true};
const withCambridge=[extra,...catalog.filter(r=>r.id!==extra.id)];
assert.deepEqual(trialReceptive(withCambridge,'2026-11-30'),trialReceptive(catalog,'2026-11-30'));
console.log('PASS: 104 distinct bank passages, 669 blanks, 52 Cambridge passages excluded, 8 x 10 through 20 December.');

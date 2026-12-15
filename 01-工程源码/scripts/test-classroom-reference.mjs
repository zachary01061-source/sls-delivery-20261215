import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeForResult,classRawSummary,resultText,classroomReferenceBasis} from '../public/portal/raw-results.mjs';
import {buildClassStats} from '../public/portal/class-stats.mjs';
import {buildTrainingPath,renderTrainingPath} from '../public/portal/training-path.mjs';

const papers={
  a:{type:'reading',total:40,sourceDetail:'课堂阅读测评',title:'A卷 · 冥王星、睡眠与语言起源',
    correct:[37,19,20,28,20,19,22,21],bands:[8.5,5.5,5.5,6.5,5.5,5.5,5.5,5.5],sum:186,median:20.5,meanBand:6,medianBand:5.5},
  b:{type:'reading',total:39,sourceDetail:'课堂阅读测评',title:'B卷 · 悉尼歌剧院、骆驼与名片',
    correct:[35,30,19,24,16,25,20,21,13,22,16],bands:[8,7,5.5,6,5,6,5.5,5.5,4.5,5.5,5],sum:241,median:21,meanBand:5.5,medianBand:5.5},
  listening:{type:'listening',total:20,sourceDetail:'课堂听力训练',
    title:'P1 Accommodation on Po Shan island + P4 Public monument assignment',
    correct:[15,7,16,16,12,10,18,9,10,12,17,11,5,9,9,17,17,17,11],
    bands:[7,4.5,7.5,7.5,6,5.5,8,5.5,5.5,6,7.5,5.5,3.5,5.5,5.5,7.5,7.5,7.5,5.5],
    sum:238,median:12,meanBand:6,medianBand:6}
};
function records(key){
  const p=papers[key],{type,total,sourceDetail,title}=p;
  return p.correct.map((correct,i)=>({
    type,total,sourceDetail,title,correct,name:'测试学生'+i,kind:'attempt',
    id:key+'-'+i,unitId:'classroom-'+key,offline:true,status:'completed',
    trainingDate:'2026-12-09',createdAt:'2026-12-09',seq:i+1,items:[]
  }));
}
const context=events=>({names:Array.from({length:22},(_,i)=>'测试学生'+i),events,catalog:[],history:[],targetsData:{profiles:{}}});

test('all 38 recorded classroom results receive references without changing their original scores',()=>{
  let count=0;
  for(const key of Object.keys(papers)){
    const rows=records(key),before=JSON.stringify(rows);
    assert.deepEqual(rows.map(r=>gradeForResult(r)?.band),papers[key].bands);
    for(const row of rows){
      const grade=gradeForResult(row);
      assert.equal(grade.basis,classroomReferenceBasis);
      assert.equal(grade.raw40,row.correct*40/row.total);
      assert.equal(grade.fullPaper,key==='a');
      assert.match(resultText(row),new RegExp(row.correct+' / '+row.total+' 题'));
      assert.match(resultText(row),/课堂参考估分/);
      assert.ok(grade.method&&grade.source&&grade.referenceId);
      assert.equal(row.parts,undefined);
      count++;
    }
    assert.equal(JSON.stringify(rows),before);
  }
  assert.equal(count,38);
});

test('39-question fractional references do not round up; existing listening boundaries stay consistent',()=>{
  const b=records('b').find(r=>r.correct===22);
  assert.equal(gradeForResult(b).band,5.5);
  assert.equal(gradeForResult({...b,correct:23}).band,6);
  assert.equal(gradeForResult(records('listening').find(r=>r.correct===5)).band,3.5);
  assert.match(gradeForResult(b).method,/未取整/);
});

test('reference rules do not guess scores for other dates, sources, exercises, or invalid records',()=>{
  const base=records('listening')[0];
  for(const patch of [
    {trainingDate:'2026-12-08'},{sourceDetail:'另一来源'},{title:'另一练习'},
    {offline:false},{absent:true},{status:'absent'},{correct:21},{correct:null},
    {correct:1.5},{total:19},{practiceOnly:true}
  ])assert.equal(gradeForResult({...base,...patch}),null,JSON.stringify(patch));
  const full={...records('a')[0],readingFullSet:true,title:'已标记的旧整卷',trainingDate:'2026-12-08',correct:28};
  assert.equal(gradeForResult(full).band,6.5);
  assert.equal(gradeForResult(full).basis,'参考换算');
});

test('class means and medians retain raw-score semantics, sample sizes and separate A/B cohorts',()=>{
  for(const key of Object.keys(papers)){
    const rows=records(key),p=papers[key],summary=classRawSummary(rows);
    assert.equal(summary.n,rows.length);
    assert.equal(summary.total,p.total);
    assert.equal(summary.mean,p.sum/rows.length);
    assert.equal(summary.median,p.median);
    assert.equal(summary.meanGrade.band,p.meanBand);
    assert.equal(summary.medianGrade.band,p.medianBand);
    assert.equal(summary.meanGrade.raw40,summary.mean*40/p.total);
    const model=buildClassStats(context(rows));
    assert.equal(model.groups.length,1);
    assert.equal(model.groups[0].n,rows.length);
    assert.equal(model.groups[0].meanGrade.band,p.meanBand);
    assert.equal(model.records.size,rows.length);
  }
  const model=buildClassStats(context([...records('a'),...records('b')]));
  assert.equal(model.groups.length,2);
  assert.deepEqual(model.groups.map(g=>g.n).sort((a,b)=>a-b),[8,11]);
});

test('a personal archive uses the class benchmark count when showing the class equivalent score',()=>{
  const rows=records('listening'),teacher=buildClassStats(context(rows)),g=teacher.groups[0];
  const personal=buildClassStats({...context([rows[2]]),names:[rows[2].name],
    benchmarks:[{key:g.comparisonKey,n:g.n,mean:g.mean,median:g.median,
      meanBand:g.meanGrade.band,medianBand:g.medianGrade.band}]},{includePersonal:true}).groups[0];
  assert.equal(personal.rows.get(rows[2].name).grade.band,7.5);
  assert.equal(personal.meanGrade.band,6);
  assert.equal(personal.meanGrade.raw40,g.mean*2);
  assert.equal(personal.medianGrade.raw40,24);
  assert.notEqual(personal.meanGrade.raw40,32);
});

test('20- and 39-question classroom references never become a full-paper achievement',()=>{
  for(const key of ['listening','b']){
    const row=records(key)[0],data=context([row]),path=buildTrainingPath(data,row.name);
    const subject=path.subjects.find(s=>s.key===row.type);
    assert.equal(subject.full,undefined);
    assert.equal(subject.single,undefined);
    assert.equal(subject.met,false);
    assert.equal(subject.projection.grade.basis,classroomReferenceBasis);
    const html=renderTrainingPath(data,row.name);
    assert.match(html,/课堂参考估分/);
    assert.doesNotMatch(html,/整卷实测 · 课堂参考估分/);
  }
  const row=records('a')[0],subject=buildTrainingPath(context([row]),row.name).subjects.find(s=>s.key==='reading');
  assert.equal(subject.full.raw.correct,37);
  assert.equal(subject.single.grade.band,8.5);
});

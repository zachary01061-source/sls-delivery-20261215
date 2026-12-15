import test from 'node:test';
import assert from 'node:assert/strict';
import {buildProgress} from '../public/portal/school-progress.mjs';
import {buildTeachingEvidence,hasFourCriteria} from '../public/portal/teaching-evidence.mjs';

const pupils=Array.from({length:6},(_,i)=>({id:'s'+i,name:'同学'+i,classId:'25-17'}));
let sequence=0;
const point=(student,date,subject,raw,extra={})=>({id:'p'+(++sequence),student,date,subject,raw,
  state:'scored',scope:'Part 1',paper:'paper-'+sequence,title:'练习 '+sequence,source:'考试题库',basis:'分段预估',...extra});
const pair=(student,subject,start,end,extra={})=>[
  point(student,'2026-11-01',subject,start,extra),point(student,'2026-11-08',subject,end,extra)
];

test('mixed, support, stable, improved and unpaired are disjoint at both levels',()=>{
  const points=[...pair('s0','reading',[5,10],[7,10]),...pair('s0','listening',[7,10],[5,10]),
    ...pair('s1','reading',[5,10],[7,10]),...pair('s2','reading',[7,10],[5,10]),
    ...pair('s3','reading',[5,10],[5,10])];
  const data=buildTeachingEvidence(buildProgress(pupils,points));
  assert.deepEqual(data.statuses,{improved:1,mixed:1,support:1,stable:1,unpaired:2});
  assert.equal(Object.values(data.statuses).reduce((a,b)=>a+b,0),pupils.length);
  assert.deepEqual(data.coverage,{total:6,active:4,paired:4,coveragePercent:100*4/6});
  const reading=data.subjects.find(s=>s.key==='reading');
  assert.equal(reading.rising,2);assert.equal(reading.falling,1);assert.equal(reading.mixed,0);assert.equal(reading.stable,1);
  const within=[...pair('s0','reading',[1,10],[3,10]),...pair('s0','reading',[3,20],[1,20])];
  const withinData=buildTeachingEvidence(buildProgress(pupils,within));
  const withinReading=withinData.subjects.find(s=>s.key==='reading');
  assert.equal(withinReading.mixed,1);assert.equal(withinReading.falling,0);assert.equal(withinReading.rising,0);
});

test('records distinguish pending, unscored, absent and excluded, retaining valid zero',()=>{
  const points=[point('s0','2026-11-01','reading',[0,10]),
    point('s1','2026-11-01','writing',null,{state:'pending'}),
    point('s2','2026-11-01','reading',null,{state:'unscored'}),
    point('s3','2026-11-01','reading',[9,10],{state:'absent'}),
    point('s4','2026-11-01','reading',[9,10],{state:'excluded'})];
  const data=buildTeachingEvidence(buildProgress(pupils,points));
  assert.deepEqual(data.records,{total:3,scored:1,pending:1,fourCriteria:0});
  assert.equal(data.coverage.active,1);
});

test('four-criterion count requires the applicable writing or speaking rubric',()=>{
  const cases=[
    ['speaking',{FC:6,LR:6,GRA:6,P:6},'',true],
    ['speaking',{FC:6,LR:6,GRA:6,PR:6},'',true],
    ['speaking',{CC:6,LR:6,GRA:6,P:6},'',false],
    ['writing',{TA:6,CC:6,LR:6,GRA:6},'task1',true],
    ['writing',{TR:6,CC:6,LR:6,GRA:6},'task2',true],
    ['writing',{TR:6,CC:6,LR:6,GRA:6},'task1',false],
    ['writing',{TA:6,CC:6,LR:6,GRA:6},'task2',false],
    ['writing',{TR:6,CC:6,LR:6},'task2',false],
    ['writing',{TR:6,CC:6,LR:6,GRA:null},'task2',false]
  ];
  for(const [subject,criteria,scope,expected] of cases){
    const model=buildProgress([pupils[0]],[point('s0','2026-11-01',subject,null,{band:6,criteria,scope})]);
    assert.equal(hasFourCriteria(model.students[0].allRecords[0]),expected,JSON.stringify({subject,criteria,scope}));
    assert.equal(buildTeachingEvidence(model).records.fourCriteria,Number(expected));
  }
  assert.equal(hasFourCriteria({subject:'speaking',state:'pending',metric:null,value:null,criteria:{FC:6,LR:6,GRA:6,P:6}}),false);
});

test('a small group remains inspectable without a class-level median',()=>{
  const model=buildProgress(pupils,pupils.slice(0,4).flatMap(s=>pair(s.id,'reading',[5,10],[7,10])));
  const group=buildTeachingEvidence(model).subjects.find(s=>s.key==='reading').representative;
  assert.equal(group.n,4);assert.equal(group.eligible,false);
  assert.equal(group.deltaMedian,null);assert.equal(group.firstMedian,null);assert.equal(group.lastMedian,null);
  assert.deepEqual(group.studentIds,pupils.slice(0,4).map(s=>s.id));
});

test('median change is calculated within each student, not by subtracting group medians',()=>{
  const first=[0,0,0,1,1],last=[0,1,1,0,1];
  const points=pupils.slice(0,5).flatMap((s,i)=>pair(s.id,'reading',[first[i],1],[last[i],1]));
  const group=buildTeachingEvidence(buildProgress(pupils,points)).subjects.find(s=>s.key==='reading').representative;
  assert.equal(group.n,5);assert.equal(group.eligible,true);
  assert.equal(group.deltaMedian,0);assert.equal(group.firstMedian,0);assert.equal(group.lastMedian,100);
  assert.notEqual(group.deltaMedian,group.lastMedian-group.firstMedian);
  assert.equal(group.firstDate,'2026-11-01');assert.equal(group.lastDate,'2026-11-08');
  assert.equal(group.rising,2);assert.equal(group.falling,1);assert.equal(group.stable,2);
});

test('source, scale, part, denominator and vocabulary direction remain independent',()=>{
  const variants=[{}, {source:'课堂登记'}, {basis:'课堂情景估分'}, {scope:'Part 2'}];
  const points=variants.flatMap(extra=>pair('s0','reading',[3,10],[4,10],extra));
  points.push(...pair('s0','reading',[3,20],[4,20]),...pair('s0','reading',null,null,{band:6,basis:'教师评分'}));
  const model=buildProgress(pupils,points);
  const reading=buildTeachingEvidence(model).subjects.find(s=>s.key==='reading');
  assert.equal(reading.groups.length,6);assert.equal(reading.paired,1);
  const vocabulary=[point('s0','2026-11-01','vocabulary',[5,10],{paper:'zj-l1-1-ce'}),
    point('s0','2026-11-08','vocabulary',[8,10],{paper:'zj-l1-2-ce'}),
    point('s0','2026-11-01','vocabulary',[5,10],{paper:'zj-l1-1-ec'}),
    point('s0','2026-11-08','vocabulary',[8,10],{paper:'zj-l1-2-ec'})];
  const vocab=buildTeachingEvidence(buildProgress(pupils,vocabulary)).subjects.find(s=>s.key==='vocabulary');
  assert.equal(vocab.groups.length,2);assert.deepEqual(new Set(vocab.groups.map(g=>g.direction)),new Set(['ce','ec']));
});

test('same-day practice and retakes do not create a new paired student',()=>{
  const points=[point('s0','2026-11-01','reading',[3,10],{paper:'same-a'}),
    point('s0','2026-11-01','reading',[4,10],{paper:'same-b'}),
    point('s0','2026-11-08','reading',[10,10],{paper:'same-a'})];
  const data=buildTeachingEvidence(buildProgress(pupils,points));
  assert.equal(data.coverage.active,1);assert.equal(data.coverage.paired,0);assert.equal(data.records.scored,3);
  assert.equal(data.subjects.find(s=>s.key==='reading').representative,null);
});

test('retakes before a date window stay retakes and do not become baseline scores',()=>{
  const points=[point('s0','2026-10-01','reading',[1,10],{paper:'old'}),
    point('s0','2026-11-01','reading',[9,10],{paper:'old'}),
    point('s0','2026-11-08','reading',[8,10],{paper:'new'})];
  const data=buildTeachingEvidence(buildProgress(pupils,points,{from:'2026-11-01'}));
  assert.equal(data.records.scored,2);assert.equal(data.coverage.paired,0);
});

test('subject, class and date filters govern every count without changing the model',()=>{
  const points=[...pair('s0','reading',[1,10],[2,10]),...pair('s0','listening',[3,10],[1,10]),
    ...pair('s1','listening',[1,10],[2,10]),point('s0','2026-12-01','reading',[10,10])];
  const model=buildProgress(pupils,points,{to:'2026-11-30'});
  const before=JSON.stringify(model.students);
  const data=buildTeachingEvidence(model,{subject:'reading'});
  assert.deepEqual(data.subjects.map(s=>s.key),['reading']);
  assert.equal(data.coverage.active,1);assert.equal(data.coverage.paired,1);assert.equal(data.records.scored,2);
  assert.deepEqual(data.statuses,{improved:1,mixed:0,support:0,stable:0,unpaired:5});
  assert.equal(JSON.stringify(model.students),before);
  const other={id:'s6',name:'其他班',classId:'25-16'};
  const filtered=buildProgress([...pupils,other],[...points,...pair('s6','reading',[1,10],[9,10])],{classIds:['25-16']});
  assert.equal(buildTeachingEvidence(filtered).coverage.total,1);
});

test('representative group is selected by sample size, including a negative result',()=>{
  const points=[...pupils.slice(0,5).flatMap(s=>pair(s.id,'reading',[8,10],[3,10])),
    ...pupils.slice(0,2).flatMap(s=>pair(s.id,'reading',[3,20],[18,20]))];
  const groups=buildTeachingEvidence(buildProgress(pupils,points)).subjects.find(s=>s.key==='reading').groups;
  assert.deepEqual(groups.map(g=>g.n),[5,2]);assert.equal(groups[0].deltaMedian,-50);
});

test('an already filtered model retains its selected subject without a second options argument',()=>{
  const points=[...pair('s0','reading',[1,10],[2,10]),...pair('s1','listening',[9,10],[1,10])];
  const model=buildProgress(pupils,points,{subject:'reading'});
  const data=buildTeachingEvidence(model);
  assert.deepEqual(data.subjects.map(row=>row.key),['reading']);
  assert.equal(data.records.scored,2);assert.equal(data.coverage.active,1);
  assert.deepEqual(data.statuses,{improved:1,mixed:0,support:0,stable:0,unpaired:5});
});

test('empty roster reports no invented percentage or representative',()=>{
  const data=buildTeachingEvidence(buildProgress([],[]));
  assert.deepEqual(data.coverage,{total:0,active:0,paired:0,coveragePercent:null});
  assert.deepEqual(data.records,{total:0,scored:0,pending:0,fourCriteria:0});
  assert.equal(data.subjects.length,5);assert.ok(data.subjects.every(s=>s.representative===null));
});

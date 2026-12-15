import {rawResult,formatCount} from './raw-results.mjs';
import {buildClassStats} from './class-stats.mjs?v=20261128-overview';
import {hasAnalysisCohort,MIN_COHORT_SIZE,analysisRecordKey} from './minimum-cohort.mjs';

const percent=(right,total)=>formatCount(100*right/total)+'%';
export function accuracy(record){
  const raw=rawResult(record);
  return raw?percent(raw.correct,raw.total):'—';
}
export function rosterAccuracy(names,records,esc){
  const totals=new Map(),types=['listening','reading','vocabulary'];
  for(const row of records){
    const raw=rawResult(row);
    if(!raw||!types.includes(row.type))continue;
    if(!totals.has(row.name))totals.set(row.name,new Map());
    const scores=totals.get(row.name);
    const sum=scores.get(row.type)||{right:0,total:0};
    sum.right+=raw.correct;sum.total+=raw.total;scores.set(row.type,sum);
  }
  const stat=s=>s?formatCount(s.right)+' / '+formatCount(s.total)+' 题 · '+percent(s.right,s.total):'暂无成绩';
  return '<div class="table-wrap" id="scope-roster"><table><thead><tr><th>学生</th><th>听力</th><th>阅读</th><th>词汇</th><th></th></tr></thead><tbody>'+
    names.map(n=>'<tr><th scope="row">'+esc(n)+'</th>'+types.map(type=>'<td>'+stat(totals.get(n)?.get(type))+'</td>').join('')+'<td><button class="linkbtn" data-student="'+esc(n)+'">查看档案 →</button></td></tr>').join('')+'</tbody></table></div>';
}
export function paperComparisons(data){
  const model=buildClassStats(data,{includePersonal:true}),rows=new Map();
  for(const g of model.groups){
    if(g.unit!=='题'||!(g.total>0))continue;
    const cell=n=>formatCount(n)+' / '+g.total+' 题 · '+percent(n,g.total);
    const none='同卷不足 '+MIN_COHORT_SIZE+' 人';
    const comparison=hasAnalysisCohort(g.n)?[cell(g.mean),cell(g.median)]:[none,none];
    for(const row of g.rows.values())if(row.result)rows.set(analysisRecordKey(row.result),comparison);
  }
  return rows;
}
export function samePaper(row,comparisons){
  return comparisons.get(analysisRecordKey(row))||['—','—'];
}

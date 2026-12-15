import {rawResult} from './raw-results.mjs';
import {isExcludedResult,validResultEvents} from './result-policy.mjs';

export const vocabularySeries='vocabulary-accuracy';
const types=new Set(['vocabulary','dictation','synonym','weekly']);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dayOf(row){
  const value=row.trainingDate||row.createdAt;
  if(typeof value!=='string'||!value)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const timestamp=Date.parse(value);
  return Number.isFinite(timestamp)?new Date(timestamp+8*3600000).toISOString().slice(0,10):'';
}

export function vocabularyDays(data,student='',filter={}){
  const roster=new Set(data.names||[]),seen=new Set(),days=new Map(),catalog=data.catalog||[];
  const history=(data.history||[]).filter(r=>!isExcludedResult({...r,source:'历史报告'},catalog));
  const events=validResultEvents(data.events||[],catalog).filter(r=>r.kind==='attempt');
  for(const row of [...events,...history]){
    if(!roster.has(row.name)||student&&row.name!==student||!types.has(row.type)||row._verificationCleanup)continue;
    const raw=rawResult(row),date=dayOf(row);
    if(!raw||!date||filter.from&&date<filter.from||filter.to&&date>filter.to)continue;
    const key=JSON.stringify([row.name,row.id||[row.unitId,row.sourceFile||'',row.createdAt||date,row.seq||'']]);
    if(seen.has(key))continue;
    seen.add(key);
    const d=days.get(date)||{date,correct:0,total:0,names:new Set(),titles:new Set(),attempts:0};
    d.correct+=raw.correct;d.total+=raw.total;d.attempts++;d.names.add(row.name);
    if(row.title)d.titles.add(row.title);
    days.set(date,d);
  }
  return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(d=>({...d,names:d.names.size,titles:[...d.titles],rate:Math.round(d.correct/d.total*1000)/10}));
}

export function renderVocabularyGrowth(data,student,filter){
  const days=vocabularyDays(data,student,filter),heading='<h2>'+escape(student||'全班')+' · 词汇正确率</h2>';
  if(!days.length)return '<section class="panel paper-trend">'+heading+'<p>所选日期内暂无已计分的词汇作答。</p></section>';
  const width=Math.max(560,days.length*72+74),left=55,right=width-27,top=24,bottom=160;
  const x=i=>days.length===1?(left+right)/2:left+i*(right-left)/(days.length-1);
  const y=rate=>bottom-rate/100*(bottom-top);
  const grid=[0,25,50,75,100].map(v=>'<line x1="'+left+'" x2="'+right+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#d5dfda"/><text x="'+(left-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v+'%</text>').join('');
  const dots=days.map((d,i)=>'<circle cx="'+x(i)+'" cy="'+y(d.rate)+'" r="4" fill="#17654c"><title>'+d.date+'　'+d.correct+' / '+d.total+' 题　'+d.rate+'%</title></circle><text x="'+x(i)+'" y="'+(bottom+24)+'" text-anchor="middle">'+d.date.slice(5)+'</text>').join('');
  const title=days.length===1?'当日正确率':'按作答日期排列的词汇正确率';
  const chart='<div style="overflow-x:auto"><svg role="img" aria-label="'+title+'" viewBox="0 0 '+width+' 198" style="display:block;min-width:'+width+'px;width:100%;height:210px" fill="#465d52" font-size="12">'+grid+'<polyline fill="none" stroke="#17654c" stroke-width="2.5" points="'+days.map((d,i)=>x(i)+','+y(d.rate)).join(' ')+'"/>'+dots+'</svg></div>';
  const rows=[...days].reverse().map(d=>'<tr><th scope="row">'+d.date+'</th><td>'+d.rate+'%</td><td>'+d.correct+' / '+d.total+'</td><td>'+d.attempts+'</td>'+(student?'':'<td>'+d.names+'</td>')+'<td>'+escape(d.titles.join('、'))+'</td></tr>').join('');
  return '<section class="panel paper-trend">'+heading+'<p>按当天有效词汇练习的答对题数 ÷ 总题数计算，含复练。</p>'+chart+'<details><summary>查看逐日题数与练习名称</summary><div class="table-wrap"><table><thead><tr><th>作答日期</th><th>正确率</th><th>答对 / 总题数</th><th>作答次数</th>'+(student?'':'<th>参与人数</th>')+'<th>练习名称</th></tr></thead><tbody>'+rows+'</tbody></table></div></details></section>';
}

export function vocabularySheet(data,student,filter){
  const days=vocabularyDays(data,student,filter);
  const columns=['作答日期','正确率（%）','答对题数','总题数','作答次数','参与人数','练习名称'].map((label,i)=>({label,width:i===6?48:17}));
  return {name:'词汇正确率',title:(student||'全班')+' · 词汇正确率',subtitle:'每日按有效词汇作答的答对题数与总题数加权，含复练。',columns,
    rows:days.map(d=>[d.date,d.rate,d.correct,d.total,d.attempts,d.names,d.titles.join('、')]),
    charts:days.length?[{title:'逐日词汇正确率',categories:0,min:0,max:100,unit:'%',series:[{column:1,label:'词汇正确率',color:'17654C',labels:true}]}]:[]};
}

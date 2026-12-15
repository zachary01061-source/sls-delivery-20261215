import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {labels} from '../portal/analysis.mjs';
import {isExcludedResult} from '../portal/result-policy.mjs';

export function freeAttempt(row){
  return row.kind==='attempt'&&!row._verificationCleanup&&!row.trialDay&&!row.weeklyAssignmentWeek&&row.practiceContext==='independent'&&
    (row.type!=='speaking'||Boolean(row.recording?.url||row.submissionText?.trim()));
}
const sectionNames={corpus:'语料库',...labels};
function link(row){
  const query=new URLSearchParams({attempt:row.id,entry:String(row.seq)});
  if(row.type==='speaking')return '/speaking/week.html?'+query;
  if(row.type==='writing')return '/writing/week.html?'+query;
  if(row.items?.length||row.submissionText||row.parts?.length)return '#bank-receipt/'+encodeURIComponent(row.id);
  return '';
}
function status(row){
  if(row.type==='writing'||row.type==='speaking'){
    if(row.type==='speaking'&&!row.recording?.url)return '已提交文字作答';
    if(row.marking?.status!=='completed')return '已提交，待批改';
    return Number.isFinite(row.marking.overall)?'已批改 · '+row.marking.overall.toFixed(1)+' 分':'已批改';
  }
  return Number.isInteger(row.correct)&&row.total>0?'答对 '+row.correct+' / '+row.total+' 题':'已提交';
}
export async function bankHistory(name,esc,stillOpen){
  let cursor=0;
  const work=[];
  do{
    const res=await fetch('/api/events?limit=64&after='+cursor,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Object.assign(Error('暂时无法读取练习记录。'),{status:res.status});
    const data=await res.json();
    if(data.owner!==name||!Array.isArray(data.events))throw Error('账号已切换，请重新打开练习记录。');
    if(!stillOpen())return '';
    for(const row of data.events){
      if(row.name!==name||!freeAttempt(row))continue;
      const path=link(row),label=row.type==='writing'||row.type==='speaking'?'查看作业':'查看作答';
      const time=new Date(row.createdAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short',hour12:false});
      work.push('<article class="record-row"><div class="record-main"><small>'+esc(time)+' · '+esc(sectionNames[row.type]||'练习')+'</small><h3>'+esc(row.title)+'</h3><p>'+esc(status(row))+(isExcludedResult(row)?' · 未计入成绩':'')+'</p></div>'+
        (path?'<a class="btn secondary small" href="'+esc(path)+'">'+label+'</a>':'')+'</article>');
    }
    cursor=data.next;
  }while(cursor);
  return work.length?work.reverse().join(''):'<p>还没有提交过自选练习。</p>';
}

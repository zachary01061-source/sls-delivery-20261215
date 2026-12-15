export const reviewReasons={locate:'定位偏了',speaker:'认错人物或观点',paraphrase:'没认出同义替换',qualifier:'漏看限定词',hearing:'没听清或跟丢',format:'拼写、字数或格式',other:'其他'};
const key=(name,id,index)=>JSON.stringify([name,id,index]);
export function studyDay(time){const t=new Date(time).getTime();return Number.isFinite(t)?new Date(t+28800000).toISOString().slice(0,10):''}
function addDays(day,n){return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
export function hasRecordedAnswer(value){
  if(Array.isArray(value))return value.some(hasRecordedAnswer);
  return value!=null&&!/^(?:[\s/／—–_-]*|未(?:作答|做答|答题|填写|记录|答)|无作答|无答案|未填|未选择|unanswered|not answered)$/i.test(String(value).trim());
}
export function isAnsweredWrong(q){
  if(!q||q.correct!==false||q.pending||q.unscorable)return false;
  if(q.parts?.length)return q.parts.some(isAnsweredWrong);
  if(Array.isArray(q.answer)&&q.answer.some(v=>!hasRecordedAnswer(v)))return false;
  if(typeof q.answer==='string'&&/\s[/／]\s/.test(q.answer)&&q.answer.split(/\s+[/／]\s+/).some(v=>!hasRecordedAnswer(v)))return false;
  return hasRecordedAnswer(q.answer);
}
export function reviewPaperId(record,item){
  const linked=/^\/reading\/index\.html#(?:unit|drill)\/([a-z0-9-]+)/i.exec(item.practiceUrl||item.url||'');
  const id=String(item.passageId||linked?.[1]||record.sourceUnitId||record.unitId||'');
  return id.startsWith('drill/')?id.split('/')[1]:id;
}
export function reviewNumber(w){
  return w.q.number??w.q.sourceNumber??(/^\d+$/.test(w.q.questionId)?w.q.questionId:w.i+1);
}
export const reviewGroupKey=w=>JSON.stringify([w.r.name,w.id,reviewPaperId(w.r,w.q)]);
export function reviewDirection(entry){
  const last=entry.retries.at(-1);
  if(last?.correct===false){
    const reason=reviewReasons[last.reason];
    return reason?'上次重做仍有错误，你记录的错因是「'+reason+'」。':'上次重做仍有错误，这次先独立试一次。';
  }
  const level=last?last.hintLevel:entry.q.hintLevel;
  if(level===1||level===2)return '上次用到了第 '+level+' 层提示，这次试着自己找到依据。';
  if(last?.sawSolution)return '上次看过解析，这次重新判断一次。';
  if(last?.correct)return '已连续独立答对 '+entry.streak+' 次，今天再检验一次。';
  return '这道题首答有误，还没重做过。';
}
export function reviewEntries(rows,events,now=new Date()){
  const byKey=new Map(),today=studyDay(now);
  for(const e of events){
    if(e.kind!=='review')continue;
    const k=key(e.name,e.attemptId,e.index);
    if(!byKey.has(k))byKey.set(k,[]);
    byKey.get(k).push(e);
  }
  const entries=[];
  for(const r of rows){
    const id=r.id||r.unitId;
    (r.items||r.questions||[]).forEach((q,i)=>{
      if(!isAnsweredWrong(q))return;
      const history=[...(byKey.get(key(r.name,id,i))||[])].sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))||(a.seq||0)-(b.seq||0));
      const retries=history.filter(e=>e.action==='retry');
      let streak=0,lastDay='',due='';
      for(const e of retries){
        const d=studyDay(e.createdAt);if(!d)continue;
        if(!e.correct||e.sawSolution||e.hintLevel>0){streak=0;due=addDays(d,1)}
        else if(!streak||d!==lastDay&&d>=due){streak++;due=addDays(d,streak===1?1:streak===2?3:7)}
        lastDay=d;
      }
      entries.push({q,i,r,id,history,retries,streak,due,needsReview:!due||due<=today,reviewed:streak>0&&due>today});
    });
  }
  return entries.sort((a,b)=>String(b.r.createdAt||'').localeCompare(String(a.r.createdAt||''))||
    String(a.id).localeCompare(String(b.id))||a.i-b.i);
}

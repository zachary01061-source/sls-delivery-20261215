import {isExcludedResult} from './result-policy.mjs';
// Each part comes from the server's grading of that passage. Only combine parts
// submitted under the same student's saved four-part exam session.
export function listeningMockSets(events,catalog=[]){
  const sessions=new Map();
  for(const row of events){
    if(row.kind!=='attempt'||row.type!=='listening'||!row.listeningMockId||row.offline)continue;
    const key=JSON.stringify([row.name,row.listeningMockId]);
    if(!sessions.has(key))sessions.set(key,new Map());
    sessions.get(key).set(row.id,row);
  }
  const sets=[];
  for(const receipts of sessions.values()){
    const rows=[...receipts.values()].sort((a,b)=>a.listeningPart-b.listeningPart);
    if(rows.length!==4||new Set(rows.map(r=>r.unitId)).size!==4)continue;
    if(!rows.every((r,i)=>r.listeningPart===i+1&&r.listeningQuestionCount===10&&r.total===10&&Number.isInteger(r.correct)&&r.correct>=0&&r.correct<=10))continue;
    const parts=rows.map(r=>({unitId:r.unitId,title:r.title,attemptId:r.id,listeningPart:r.listeningPart,subjectQuestionCount:10,correct:r.correct,total:10}));
    const explicit=rows.map(r=>r.sessionDurationSec).filter(Number.isFinite);
    const measured=rows.every(r=>Number.isFinite(r.durationSec)&&r.durationMeasured!==false&&r.durationSec>=0);
    const duration=explicit.length?Math.max(...explicit):measured?rows.reduce((sum,r)=>sum+r.durationSec,0):null;
    const set={
      kind:'attempt',type:'listeningset',mode:'mock',listeningFullSet:true,
      id:'listening-mock-'+rows[0].listeningMockId,unitId:'listening-mock-'+parts.map(p=>p.unitId).join('/'),
      name:rows[0].name,createdAt:rows.map(r=>r.createdAt).sort().at(-1),title:'整套听力 · '+rows.map(r=>r.title).join(' / '),
      ...(duration===null?{}:{sessionDurationSec:duration,durationSec:duration,durationMeasured:true}),
      correct:rows.reduce((n,r)=>n+r.correct,0),total:40,parts,source:'听力模考'
    };
    if(!isExcludedResult(set,catalog))sets.push(set);
  }
  return sets;
}

// Some older links opened the correct exercise without carrying the assignment ID.
// Reconcile at read time. Never copy an attempt, rewrite a grade or transfer a
// receipt between students, or grant credit just because two titles are alike.
const midnight=day=>Date.parse(day+'T00:00:00+08:00');
const oneDay=86400000;

function outcome(task,row){
 const a=JSON.parse(row.proof);
 if(task.source==='wanglu')return row.linked&&a.graded&&a.transcribed&&a.items?.length?0:null;
 if(a.type!==task.subject||a.status&&a.status!=='submitted')return null;
 if(a.type==='speaking')return a.status==='submitted'&&a.bytes>0&&a.audio?0:null;
 if(a.type==='writing')return a.status==='submitted'&&a.written?0:null;
 if(!['vocabulary','listening','reading'].includes(task.subject))return null;
 if(!Array.isArray(a.items)||!a.items.length||task.questionCount&&a.items.length!==task.questionCount)return null;
 const answers=a.items.flatMap(item=>item.parts||[item]);
 if(task.skill){
  const expected=new Set(task.questionIds.map(String));
  if(a.skill!==task.skill||a.paper!==task.paperId||answers.length!==expected.size||
     !answers.every(item=>expected.delete(String(item.questionId))))return null;
 }else if(a.skill)return null;
 const blanks=answers.filter(item=>!(Array.isArray(item.answer)?item.answer:[item.answer]).some(v=>String(v??'').trim())).length;
 return blanks===answers.length?null:blanks;
}

export async function recoverHomework(db,tasks,day,weekend,actor,canRecover=()=>true,otherCards=new Map()){
 const receipts=new Map();
 if(!tasks.length)return receipts;
 const start=midnight(weekend?.startDay||day),end=midnight(weekend?.endDay||day)+oneDay;
 const source=weekend?.sourceDay?midnight(weekend.sourceDay):start;
 if(Date.now()<source)return receipts;
 const byUnit=new Map(tasks.map(t=>[t.unitId,t]));
 // Two cards on the same subject were linked during a weekend handover.
 // Their cues differ. Surface the other recording for checking, never grade
 // it again or silently satisfy the assigned card with a different prompt.
 const similar=new Map();
 if(byUnit.has('textbook:speaking-topic-087')&&!byUnit.has('season-2026-09-p2-07'))
   similar.set('season-2026-09-p2-07',byUnit.get('textbook:speaking-topic-087'));
 const links=[...new Set(tasks.flatMap(t=>[t.id,...(t.receiptSources||[]).map(s=>s.id)]))];
 const names=actor?[actor]:[...new Set(tasks.flatMap(t=>Object.keys(t.grants)))];
 // Only server-scored exercises and actually submitted responses are evidence.
 // Do not send essays, recordings, or answer keys to the homework view.
 const {results}=await db.prepare(`SELECT name,seq,event_id,created_at AS at,json_extract(payload,'$.unitId') AS unit,json_extract(payload,'$.dailyHomeworkId') AS linked,
   json_object('type',json_extract(payload,'$.type'),'status',json_extract(payload,'$.status'),
    'graded',json_extract(payload,'$.wangluGraded'),'transcribed',length(trim(json_extract(payload,'$.transcription')))>0,
    'bytes',json_extract(payload,'$.recording.bytes'),'audio',json_extract(payload,'$.recording.url') IS NOT NULL,
    'written',length(trim(json_extract(payload,'$.submissionText')))>0,
    'skill',json_extract(payload,'$.practiceSkill'),'paper',json_extract(payload,'$.sourceUnitId'),
    'items',json_extract(payload,'$.items')) AS proof
   FROM activity WHERE kind='attempt' AND name IN (SELECT value FROM json_each(?))
   AND created_at>=? AND json_extract(payload,'$.unitId') IN (SELECT value FROM json_each(?))
   AND (json_extract(payload,'$.dailyHomeworkId') IN (SELECT value FROM json_each(?))
     OR (created_at<? AND json_extract(payload,'$.dailyHomeworkId') IS NULL AND json_extract(payload,'$.practiceContext')='independent'))
   AND json_extract(payload,'$._verificationCleanup') IS NULL
   AND json_extract(payload,'$.readingMockId') IS NULL AND json_extract(payload,'$.listeningMockId') IS NULL
   AND json_extract(payload,'$.weeklyAssignmentWeek') IS NULL AND json_extract(payload,'$.trialDay') IS NULL
   AND json_extract(payload,'$.zjAssignmentId') IS NULL AND json_extract(payload,'$.classAssignmentId') IS NULL
   AND NOT coalesce(json_extract(payload,'$.offline'),0) AND NOT coalesce(json_extract(payload,'$.absent'),0)
   AND NOT coalesce(json_extract(payload,'$.practiceOnly'),0)`)
  .bind(JSON.stringify(names),new Date(source).toISOString(),JSON.stringify([...byUnit.keys(),...similar.keys()]),JSON.stringify(links),new Date(end).toISOString()).all();
 for(const row of results){
  const related=similar.get(row.unit);
  const task=byUnit.get(row.unit)||related,when=Date.parse(row.at);
  if(!task||!Object.hasOwn(task.grants,row.name)||!Number.isFinite(when))continue;
  if(row.linked&&related)continue;
  if(row.linked){
   const grants=row.linked===task.id?task.grants:task.receiptSources?.find(s=>s.id===row.linked)?.grants;
   if(!grants?.[row.name]||!(when>=Date.parse(grants[row.name])))continue;
  }else{
  if(!(when>=source&&when<end)||!canRecover(task,row))continue;
  // Friday's original grant can carry forward. A student added on the weekend
  // cannot use a pre-grant attempt, even if a classmate had the same prompt.
  const inherited=weekend&&task.receiptSources?.find(s=>s.id===task.sourceAssignmentId)?.grants?.[row.name];
  const original=inherited&&when>=Date.parse(inherited)&&(when<source+oneDay||when>=start);
  if(!original&&!(when>=start&&when>=Date.parse(task.grants[row.name])))continue;
  }
  const missing=outcome(task,row);
  if(missing===null)continue;
  if(related){
    if(/^[a-zA-Z0-9_-]{1,180}$/.test(row.event_id)){
      const people=otherCards.get(task.id)||new Map();
      if((people.get(row.name)?.seq||0)<row.seq)people.set(row.name,{seq:row.seq,id:row.event_id});
      otherCards.set(task.id,people);
    }
    continue;
  }
  const people=receipts.get(task.id)||new Map();
  people.set(row.name,Math.min(people.get(row.name)??Infinity,missing));
  receipts.set(task.id,people);
 }
 return receipts;
}

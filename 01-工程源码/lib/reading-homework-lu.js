import verifiedUnits from '../private/reading-judgment-drills.json' with {type:'json'};

const student='示例同学',startsOn='2026-12-12';
const verified=new Set(verifiedUnits);
const preferred=[
  'drill/a83ead2d-5ef0-4db2-924d-9f59ef98d5d1/判断题',
  'drill/14459076-e066-45dd-836d-f1cb42fb003e/观点判断',
  'drill/38e84b09-65a0-4640-907d-28845effabe4/判断题',
  'drill/cambridge-18-test-4-reading-2/观点判断',
  'drill/cambridge-20-test-2-reading-3/观点判断',
  'drill/8285004d-ef04-4ba2-b886-718cd8582dfb/判断题'
];
const orderedUnits=[...new Set([...preferred,...verifiedUnits])].filter(id=>verified.has(id));
const baseOf=id=>id?.startsWith('drill/')?id.split('/')[1]:id;
const assigned=t=>Object.hasOwn(t.grants||{},student);
const normalize=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
function identities(id,title,catalog){
  const base=baseOf(id),paper=catalog.get(base);
  const keys=[base,normalize(paper?.title||title?.split(' · ')[0])];
  const cn=paper?.detail?.split(' · ')[0];
  if(cn&&/[\u4e00-\u9fff]/.test(cn)&&!/^\d+\s*题/.test(cn))keys.push(normalize(cn));
  return keys.filter(Boolean);
}
function archivedTitles(passages){
  if(typeof passages!=='string'||!passages.trimStart().startsWith('['))return [];
  const list=JSON.parse(passages);
  return Array.isArray(list)?list.flatMap(p=>typeof p==='string'?[p]:[p?.title,p?.titleCn,p?.name]).filter(Boolean):[];
}

async function studentHistory(db,day,catalog){
  const [attempts,previousDates]=await db.batch([
    db.prepare(`SELECT json_extract(a.payload,'$.unitId') unitId,json_extract(a.payload,'$.title') title,
      json_extract(a.payload,'$.sourceUnitId') sourceUnitId,json_extract(a.payload,'$.passages') passages,
      h.assignment_id receiptId,a.created_at submittedAt FROM activity a LEFT JOIN class_homework_submissions h ON h.attempt_seq=a.seq
      WHERE a.name=? AND a.kind='attempt' AND json_extract(a.payload,'$.type')='reading'
        AND json_extract(a.payload,'$._verificationCleanup') IS NULL AND COALESCE(json_extract(a.payload,'$.absent'),0)=0
        AND COALESCE(json_extract(a.payload,'$.status'),'') NOT IN ('absent','void','draft')
      UNION ALL SELECT unit_id,json_extract(payload,'$.title'),NULL,json_extract(payload,'$.passages'),NULL,NULL
      FROM historical_attempts WHERE name=? AND json_extract(payload,'$.type')='reading' AND COALESCE(json_extract(payload,'$.absent'),0)=0`).bind(student,student),
    db.prepare(`SELECT DISTINCT json_extract(i.value,'$.unitId') unitId,json_extract(i.value,'$.title') title,json_extract(i.value,'$.id') assignmentId
      FROM class_homework_versions v,json_each(v.items) i WHERE v.day<>? AND json_extract(i.value,'$.subject')='reading'
      AND json_type(i.value,?) IS NOT NULL`).bind(day,'$.grants."'+student+'"')
  ]);
  const completed=new Set(),receipts=new Map(),previouslyAssigned=new Map();
  for(const r of attempts.results){
    for(const key of identities(r.sourceUnitId||r.unitId,r.title,catalog))completed.add(key);
    for(const title of archivedTitles(r.passages))completed.add(normalize(title));
    if(r.receiptId&&(!receipts.has(r.receiptId)||receipts.get(r.receiptId)<r.submittedAt))receipts.set(r.receiptId,r.submittedAt);
  }
  for(const row of previousDates.results){
    for(const key of identities(row.unitId,row.title,catalog)){
      if(!previouslyAssigned.has(key))previouslyAssigned.set(key,new Set());
      previouslyAssigned.get(key).add(row.assignmentId);
    }
  }
  return {completed,receipts,previouslyAssigned};
}

export async function adaptLuReadingHomework(db,{day,canonicalDay=day,tasks,previous=[],catalog,fallbackTime,completedSourceIds=[]}){
  if(day<startsOn||!tasks.some(t=>t.subject==='reading'&&assigned(t)))return tasks;
  const {completed,receipts,previouslyAssigned}=await studentHistory(db,canonicalDay,catalog);
  const input=new Map(tasks.map(t=>[t.unitId,t])),prior=new Map(previous.map(t=>[t.unitId,t]));
  const carriedCompleted=new Set(completedSourceIds);
  const protectedReceipt=t=>carriedCompleted.has(t.sourceAssignmentId)||(receipts.has(t.id)&&receipts.get(t.id)>=t.grants[student]);
  const chosen=new Set(),needs=[],existingPairs=new Map(),result=[];
  const keys=t=>identities(t.paperId||t.unitId,t.title,catalog);
  const occupy=t=>keys(t).forEach(k=>chosen.add(k));
  const withoutStudent=t=>{const grants={...t.grants};delete grants[student];return {...t,grants};};
  function previouslyOffered(t,carriedId){
    return keys(t).some(k=>[...(previouslyAssigned.get(k)||[])].some(id=>id!==carriedId));
  }
  for(const original of tasks){
    if(original.subject!=='reading'||!assigned(original)){result.push(original);continue;}
    const old=prior.get(original.unitId),source=old?.luReadingSourceUnitId;
    const t=source?{...original,luReadingSourceUnitId:source}:original;
    if(protectedReceipt(t)){result.push(t);occupy(t);continue;}
    if(source){
      const parent=input.get(source);
      // A personal-only parent was represented solely by its replacement in the editor.
      if(!parent&&!prior.has(source)){result.push(t);occupy(t);continue;}
      if(parent&&assigned(parent)){existingPairs.set(source,t);continue;}
      const rest=withoutStudent(t);
      if(Object.keys(rest.grants).length)result.push({...rest,targets:Object.keys(rest.grants),luReadingSourceUnitId:undefined});
      continue;
    }
    if(verified.has(t.unitId)&&(old&&assigned(old)||!keys(t).some(k=>chosen.has(k)||completed.has(k))&&!previouslyOffered(t,t.sourceAssignmentId))){
      result.push(t);occupy(t);continue;
    }
    const rest=withoutStudent(t);
    if(Object.keys(rest.grants).length)result.push(rest);
    needs.push(t);
  }

  const candidates=orderedUnits.map(id=>catalog.get(id)).filter(Boolean);
  for(const source of needs){
    const oldPair=existingPairs.get(source.unitId);
    if(oldPair){existingPairs.delete(source.unitId);result.push(oldPair);occupy(oldPair);continue;}
    const old=previous.find(t=>t.luReadingSourceUnitId===source.unitId&&assigned(t));
    if(old&&result.some(t=>t.unitId===old.unitId))continue;
    if(old&&!input.has(old.unitId)&&verified.has(old.unitId)){
      const restored={...old,targets:[student],grants:{[student]:old.grants[student]}};
      result.push(restored);occupy(restored);continue;
    }
    const available=candidates.filter(t=>!input.has(t.unitId)&&!keys(t).some(k=>chosen.has(k)||completed.has(k)));
    const base=baseOf(source.paperId||source.unitId);
    const same=available.find(t=>t.paperId===base&&!previouslyOffered(t,source.sourceAssignmentId));
    const other=available.filter(t=>!previouslyOffered(t));
    const next=same||([1,2,3].includes(Number(source.part))?other.find(t=>Number(t.part)===Number(source.part)):other[0]);
    if(!next)throw Object.assign(Error('没有可继续布置的未练判断题专项，请调整阅读作业。'),{status:422});
    result.push({...next,id:crypto.randomUUID(),targets:[student],grants:{[student]:fallbackTime},luReadingSourceUnitId:source.unitId});
    occupy(next);
  }
  // A source may have been completed since the previous revision. Remove only its
  // personal extra; any other students added to that exercise keep their grants.
  for(const pair of existingPairs.values()){
    const rest=withoutStudent(pair);
    if(Object.keys(rest.grants).length)result.push({...rest,targets:Object.keys(rest.grants),luReadingSourceUnitId:undefined});
  }
  return result;
}

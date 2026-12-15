import {aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis} from '../public/portal/raw-results.mjs';
import {classGradeModel} from './grade-benchmarks';
import {classroom,parseEvent} from './classroom';
import {hasAnalysisCohort} from '../public/portal/minimum-cohort.mjs';

const day=stamp=>new Date(stamp+8*3600000).toISOString().slice(0,10);
const key=date=>'staff/dot/daily/'+date+'.json';
export function reportGroups(groups){
  const latest=new Map();
  for(const g of groups){
    const subject=g.series.match(/(?:^|[-])(reading|listening|speaking|writing)(?:set)?(?:[-]|$)/)?.[1];
    if(!subject||!hasAnalysisCohort(g.n)||!Number.isFinite(g.mean)||!Number.isFinite(g.median))continue;
    // A later absence or ungraded submission does not make this a new score.
    const date=[...g.rows.values()].filter(row=>Number.isFinite(row.value)&&row.date).map(row=>row.date).sort().at(-1);
    const prior=latest.get(subject);
    if(!date||prior&&date<prior.date)continue;
    if(!prior||date>prior.date)latest.set(subject,{date,rows:[]});
    latest.get(subject).rows.push({subject,series:g.series,title:[g.title,g.variant].filter(Boolean).join(' · '),date,
      unit:g.unit,total:g.unit==='题'?g.total??null:null,n:g.n,mean:g.mean,median:g.median,
      ...([aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis].includes(g.meanGrade?.basis)?{bandBasis:g.meanGrade.basis}:{}),
      ...(g.meanGrade?.basis===classroomReferenceBasis?{bandMethod:g.meanGrade.method,bandSource:g.meanGrade.source,
        meanRaw40:g.meanGrade.raw40,medianRaw40:g.medianGrade?.raw40}:{}),
      meanBand:g.unit==='分'?g.mean:g.meanGrade?.band??null,medianBand:g.unit==='分'?g.median:g.medianGrade?.band??null});
  }
  return [...latest.values()].flatMap(g=>g.rows);
}
function eligibleReport(report){
  return {...report,groups:report.groups.filter(group=>hasAnalysisCohort(group.n))};
}
export async function refreshDailyReport(req,env){
  const stamp=Date.now(),date=day(stamp),bucket=env.BUCKET;
  const entry=key(date),prior=await bucket.head(entry);
  const model=await classGradeModel(env,req,parseEvent);
  const report={date,updatedAt:new Date(stamp).toISOString(),classSize:model.names.length,groups:reportGroups(model.groups)};
  const stored=await bucket.put(entry,JSON.stringify(report),{
    onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
  const saved=await bucket.get(entry);
  if(!saved)throw Error('日报未能读回，请重试。');
  const receipt=await saved.json();
  if(stored&&receipt.updatedAt<report.updatedAt)throw Error('日报版本未能确认。');
  return eligibleReport(receipt);
}
export async function recentReports(env){
  const now=Date.now(),days=Array.from({length:7},(_,i)=>day(now-i*86400000));
  const reports=await Promise.all(days.map(async date=>{const item=await env.BUCKET.get(key(date));return item?item.json():null;}));
  return {reports:reports.filter(Boolean).map(eligibleReport)};
}
export async function staffReport(req,env){
  const headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
  const auth=await classroom(new Request(new URL('/api/me',req.url),{headers:req.headers}),env);
  if(!auth.ok)return auth;
  const actor=await auth.json();
  if(actor.role!=='admin')return Response.json({error:'仅教师可查看日报。'},{status:403,headers});
  if(req.method==='POST'){
    if(req.headers.get('Origin')!==new URL(req.url).origin||req.headers.get('Content-Type')?.split(';')[0]!=='application/json'){
      return Response.json({error:'请从教师后台刷新日报。'},{status:403,headers});
    }
    try{return Response.json({report:await refreshDailyReport(req,env)},{headers});}
    catch{return Response.json({error:'暂时无法刷新班级日报。'},{status:503,headers});}
  }
  try{return Response.json(await recentReports(env),{headers});}
  catch{return Response.json({error:'暂时无法读取班级日报。'},{status:503,headers});}
}

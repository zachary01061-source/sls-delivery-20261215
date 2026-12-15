import {writingFigures,writingSections} from '../public/reading/writing-sections.mjs';
import {recoverHomework} from './homework-receipts';
import {adaptLuReadingHomework} from './reading-homework-lu';
import {wangluTasks} from './wanglu';
import papers from '../public/reading/catalog.json';
import drills from '../public/reading/data/homework-drills.json';
import markedTasks from '../private/marking-tasks.json';
import vocabulary from '../private/zhenjing-tasks.json';
import {seasonalSpeakingUnits} from '../public/reading/seasonal-speaking.mjs';
import {mainClassExclusionsJson} from './preview-student';
import {classVocabularyStudent} from './vocab-assignments';
import {isPlatformAdmin} from './platform-admin';
import {resultExclusionReason} from '../public/portal/result-policy.mjs';

const labels={listening:'听力',reading:'阅读',speaking:'口语',writing:'写作',vocabulary:'词汇'};
const invalid=(message,status=422)=>{throw Object.assign(new Error(message),{status});};
const missing=()=>invalid('这项作业不可用。',404);
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const validDay=s=>typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&new Date(s+'T12:00:00Z').toJSON()?.slice(0,10)===s;
const validId=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const productive=(id,subject,title,detail)=>({unitId:id,subject,title,detail,url:'/reading/#'+subject+'/'+encodeURIComponent(id)});
function paperTask(p){
 const jfd=p.jfd6||p.jfd7,cambridge=/^cambridge-(\d+)-test-(\d+)-/.exec(p.id);
 const source=jfd?'jfd':cambridge?'cambridge':'bank';
 const volume=jfd?.volume||Number(cambridge?.[1])||null,test=jfd?.test||Number(cambridge?.[2])||null;
 const detail=[p.titleCn,p.part&&(p.type==='reading'?'Passage ':'Part ')+p.part,p.questionCount+' 题',...(p.skills||[])].filter(Boolean).join(' · ');
 return {unitId:p.id,subject:p.type,title:p.title,detail,source,volume,test,part:p.part,questionCount:p.questionCount,url:'/reading/#unit/'+encodeURIComponent(p.id)};
}
const paperAliases=new Map(papers.filter(p=>p.aliases?.length).map(p=>[p.id,p.aliases.join(' ')]));
const fullPapers=papers.filter(p=>['listening','reading'].includes(p.type)&&!p.practiceOnly&&!p.schoolAuthored).map(paperTask);
const paperMap=new Map(fullPapers.map(p=>[p.unitId,p]));
const drillTasks=Object.entries(drills).map(([unitId,selection])=>{
 const [,paperId,skill]=unitId.split('/'),paper=paperMap.get(paperId);
 if(!paper)throw Error('未知专项来源 '+paperId);
 return {...paper,...selection,unitId,paperId,skill,title:paper.title+' · '+skill,
   detail:'原题 '+selection.questionNumbers.join('、')+' · '+selection.questionCount+' 题',url:'/reading/#drill/'+paperId+'/'+encodeURIComponent(skill)};
});
const items=[
 ...fullPapers,...drillTasks,...wangluTasks,
 ...[...Object.entries(markedTasks),...writingFigures.map(id=>[id,{type:"writing"}])].flatMap(([id,t])=>{
  if(t.type==='writing')return writingSections(id,t).map(({unitId,title,detail,section,part})=>({...productive(unitId,t.type,title,detail),section,part}));
  return t.type==='speaking'?[productive(id,t.type,t.title,(id.startsWith('textbook:')?'教材 · ':'')+t.prompt.slice(0,100))]:[];
 }),
 ...seasonalSpeakingUnits.map(t=>productive(t.id,'speaking',t.title,'当季口语 · Part '+t.seasonalPart+' · '+t.title_en)),
 ...vocabulary.map(t=>({unitId:t.id,subject:'vocabulary',title:t.title,detail:t.detail,url:'/vocab/zhenjing.html#'+t.id}))
];
const catalog=new Map(items.map(t=>[t.unitId,t]));
const canPublish=name=>name==='zac';
async function roster(db) {
 return (await db.prepare('SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?)) ORDER BY position').bind(mainClassExclusionsJson).all()).results.map(row=>row.name);
}
const latest=(db,day)=>db.prepare('SELECT revision,items FROM class_homework_versions WHERE day=? ORDER BY revision DESC LIMIT 1').bind(day).first();
const weekendAt=(db,day)=>db.prepare('SELECT start_day AS startDay,end_day AS endDay,source_day AS sourceDay,source_revision AS sourceRevision FROM class_homework_weekends WHERE start_day=? OR end_day=?').bind(day,day).first();
// A slot's database key stays stable across edits and late submissions. Older
// Friday continuations already own the plain Saturday key, including its IDs.
function weekOf(day){
 const d=new Date(day+'T12:00:00Z');
 d.setUTCDate(d.getUTCDate()+6-(d.getUTCDay()||7));
 const startDay=d.toISOString().slice(0,10);
 d.setUTCDate(d.getUTCDate()+1);
 return {startDay,endDay:d.toISOString().slice(0,10)};
}
async function resolveSlot(db,day,channel){
 if(!validDay(day)||channel!=null&&!['daily','weekend'].includes(channel))invalid('请选择有效的作业日期和类型。',400);
 const dates=weekOf(day);
 if(channel==='weekend'&&day<dates.startDay)day=dates.startDay;
 const legacy=day>=dates.startDay?await weekendAt(db,day):null;
 const weekend=channel==='weekend'||(!channel&&legacy)?legacy||dates:null;
 const key=weekend?(legacy?.startDay||dates.startDay+':weekend'):(legacy?day+':daily':day);
 return {day,key,weekend,legacy,channel:weekend?'weekend':'daily'};
}
async function homeworkCalendar(db,name){
 const staff=canPublish(name);
 const query=`SELECT substr(v.day,1,10) AS day,count(*) AS count,
   CASE WHEN w.start_day IS NOT NULL OR v.day LIKE '%:weekend' THEN 'weekend' ELSE 'daily' END AS channel
   FROM class_homework_versions v LEFT JOIN class_homework_weekends w ON w.start_day=v.day,
    json_each(v.items) j
   WHERE v.revision=(SELECT max(x.revision) FROM class_homework_versions x WHERE x.day=v.day)
   ${staff?'':"AND substr(v.day,1,10)<=? AND EXISTS(SELECT 1 FROM json_each(j.value,'$.grants') g WHERE g.key=?)"}
   GROUP BY v.day ORDER BY v.day DESC`;
 return (await db.prepare(query).bind(...(staff?[]:[today(),name])).all()).results;
}
// An attempt without an assignment ID cannot identify two different grants.
// Never give both slots credit for one unlinked exercise on an overlapping day.
async function recoveryFilter(db,slot,tasks){
 const {day,weekend,legacy}=slot;
 const {startDay,endDay}=weekend||weekOf(day);
 if(!tasks.length||day<startDay)return;
 const others=weekend?[startDay,endDay].map(d=>legacy?d+':daily':d):[legacy?.startDay||startDay+':weekend'];
 const overlaps=new Map();
 const versions=await Promise.all(others.map(key=>latest(db,key)));
 for(const [i,v] of versions.entries())if(v){
  const onDay=weekend?others[i].slice(0,10):day;
  for(const task of JSON.parse(v.items))overlaps.set(onDay+'/'+task.unitId,task.grants);
 }
 if(!overlaps.size)return;
 return (task,row)=>{
  const date=new Date(Date.parse(row.at)+8*3600000).toISOString().slice(0,10);
  const otherGrant=overlaps.get(date+'/'+task.unitId)?.[row.name];
  return !otherGrant||row.at<otherGrant;
 };
}
const receiptSources=task=>[{id:task.id,grants:task.grants},...(task.receiptSources||[])];
function preserveReceiptSources(sources,grants){
 return (sources||[]).map(source=>({
  id:source.id,grants:Object.fromEntries(Object.entries(source.grants).filter(([name])=>Object.hasOwn(grants,name)))
 })).filter(source=>Object.keys(source.grants).length);
}
function linkStatements(db,day,revision){
 return db.prepare("INSERT INTO class_homework_links(id,day) SELECT json_extract(j.value,'$.id'),v.day FROM class_homework_versions v,json_each(v.items) j WHERE v.day=? AND v.revision=? ON CONFLICT(id) DO NOTHING").bind(day,revision);
}
function catalogPage(url){
 const subject=url.searchParams.get('subject')||'',query=(url.searchParams.get('q')||'').trim();
 const offset=Number(url.searchParams.get('offset')||0);
 if(subject&&!Object.hasOwn(labels,subject)||query.length>120||!Number.isSafeInteger(offset)||offset<0)invalid('请检查搜索条件。',400);
 const tokens=query.toLowerCase().split(/\s+/).filter(Boolean);
 const term=key=>url.searchParams.get(key)||'';
 const source=term('source'),volume=term('volume'),test=term('test'),part=term('part'),skill=term('skill');
 const section=term('section')||'full';
 const candidates=items.filter(t=>(!subject||t.subject===subject)&&(!t.section||t.section===section));
 const values=(rows,key)=>[...new Set(rows.map(r=>r[key]).filter(Boolean))].sort((a,b)=>typeof a==='number'?a-b:String(a).localeCompare(b,'zh'));
 const bySource=candidates.filter(t=>!source||t.source===source);
 const chapter=term('chapter'),byChapter=bySource.filter(t=>!chapter||String(t.chapter)===chapter);
 const byVolume=byChapter.filter(t=>!volume||String(t.volume)===volume);
 const byTest=byVolume.filter(t=>!test||String(t.test)===test);
 const byPart=byTest.filter(t=>!part||String(t.part)===part);
 const found=byPart.filter(t=>(skill==='*'?t.skill:skill?t.skill===skill:!t.skill)&&tokens.every(w=>[t.title,t.detail,t.unitId,labels[t.subject],paperAliases.get(t.paperId||t.unitId)].join(' ').toLowerCase().includes(w)));
 const facets={chapters:values(bySource,'chapter'),volumes:values(bySource,'volume'),tests:values(byVolume,'test'),parts:values(byTest,'part'),skills:values(byPart,'skill')};
 return {items:found.slice(offset,offset+30),total:found.length,offset,facets};
}
function linkFor(item){
 const url=new URL(item.url,'https://sls2517growth.b-cdn.net');
 url.searchParams.set('classAssignment',item.id);
 // Keep the exact prompt through in-app browsers and login redirects that strip fragments.
 if(['speaking','writing'].includes(item.subject))url.searchParams.set('classTarget',item.subject+'/'+item.unitId);
 return url.pathname+url.search+url.hash;
}
async function grant(db,name,id){
 if(!validId(id))missing();
 const key=await db.prepare('SELECT day FROM class_homework_links WHERE id=?').bind(id).first();
 if(!key||key.day.slice(0,10)>today())missing();
 const current=await latest(db,key.day);
 const item=current&&JSON.parse(current.items).find(i=>i.id===id);
 if(!item||!Object.hasOwn(item.grants,name))missing();
 const [day,channel]=key.day.split(':');
 return {day,channel,item};
}
async function read(db,name,requested,channel){
 const staff=canPublish(name);
 const slot=await resolveSlot(db,requested,channel);
 const {day,weekend}=slot;
 const current=await latest(db,slot.key);
 const tasks=(current?JSON.parse(current.items):[]).filter(item=>staff||(weekend?.startDay||day)<=today()&&Object.hasOwn(item.grants,name));
 const students=staff?await roster(db):undefined;
 const ids=[...new Set(tasks.flatMap(t=>receiptSources(t).map(s=>s.id)))];
 let submissions=[];
 if(ids.length){
  const query=`SELECT h.assignment_id AS id,a.name,a.created_at AS at
   FROM class_homework_submissions h JOIN activity a ON a.seq=h.attempt_seq
   WHERE h.assignment_id IN (SELECT value FROM json_each(?))
   AND json_extract(a.payload,'$._verificationCleanup') IS NULL
   AND coalesce(json_extract(a.payload,'$.partialHomework'),0)=0
   AND (json_extract(a.payload,'$.type')<>'speaking' OR json_extract(a.payload,'$.recording.bytes')>0)`;
  submissions=(await db.prepare(query+(staff?'':' AND a.name=?')).bind(JSON.stringify(ids),...(staff?[]:[name])).all()).results;
 }
 const otherCards=new Map();
 const recovered=await recoverHomework(db,tasks,day,weekend,staff?null:name,await recoveryFilter(db,slot,tasks),otherCards);
 const assignments=tasks.map(t=>{
  const assignedNames=Object.keys(t.grants);
  const sources=new Map(receiptSources(t).map(s=>[s.id,s.grants]));
  const finished=new Set(submissions.filter(row=>{
   const when=sources.get(row.id)?.[row.name];
   return when && Object.hasOwn(t.grants,row.name) && row.at>=when;
  }).map(row=>row.name));
  const partial=[];
  for(const [person,missing] of recovered.get(t.id)||[]){
   if(finished.has(person))continue;
   if(missing===0)finished.add(person);
   else partial.push({name:person,missing});
  }
  const data={id:t.id,unitId:t.unitId,subject:t.subject,title:t.title,detail:t.detail,url:linkFor(t),...(t.section?{part:t.part,section:t.section}:{}),...(t.skill?{paperId:t.paperId,skill:t.skill,questionNumbers:t.questionNumbers,questionCount:t.questionCount}:{})};
  const related=[...(otherCards.get(t.id)||[])].filter(([person])=>!finished.has(person)&&(!staff?person===name:true));
  if(related.length)data.otherCards=related.map(([person,{seq,id}])=>({...(staff?{name:person}:{}),src:'/api/recordings/'+encodeURIComponent(id)+'?entry='+seq}));
  return staff?{...data,targets:t.targets,assignedNames,assignedStudents:assignedNames.length,completedNames:assignedNames.filter(n=>finished.has(n)),completedStudents:finished.size,...(partial.length?{partial}:{})}:
   {...data,done:finished.has(name),...(partial.length?{missingAnswers:partial[0].missing}:{})};
 });
 return {day,channel:slot.channel,today:today(),revision:(staff||tasks.length)?current?.revision||0:0,canPublish:staff,assignments,...(staff?{students}:{}),...(weekend&&(staff||tasks.length)?{weekend:{startDay:weekend.startDay,endDay:weekend.endDay,sourceDay:weekend.sourceDay}}:{})};
}
async function publish(db,name,body){
 const {day:requested,revision,unitIds,targets={}}=body||{};
 const slot=await resolveSlot(db,requested,body?.channel);
 const {day,weekend,key:canonicalDay}=slot;
 if((weekend?.endDay||day)<today()||!Number.isSafeInteger(revision)||revision<0||!Array.isArray(unitIds)||unitIds.length>50||!unitIds.every(k=>typeof k==='string')||new Set(unitIds).size!==unitIds.length||!targets||typeof targets!=='object'||Array.isArray(targets)||Object.keys(targets).some(k=>!unitIds.includes(k)))invalid('请检查日期、题目和布置范围。');
 const current=await latest(db,canonicalDay);
 if((current?.revision||0)!==revision)invalid('当天作业已更新，请刷新后重试。',409);
 if(!current&&!unitIds.length)invalid('请先选择题目。');
 const previous=current?JSON.parse(current.items):[],byUnit=new Map(previous.map(r=>[r.unitId,r]));
 const students=await roster(db),allowed=new Set(students);
 const now=new Date().toISOString();
 let tasks=unitIds.map(unitId=>{
  const old=byUnit.get(unitId);
  // Archived writing tasks can still be completed on an existing assignment.
  if(!old&&!catalog.has(unitId))invalid('此题已下架，请从题库重新选题。');
  let target=Object.hasOwn(targets,unitId)?targets[unitId]:old?.targets??null;
  if(target!==null&&(!Array.isArray(target)||!target.length||target.length>students.length||target.some(n=>!allowed.has(n))||new Set(target).size!==target.length))invalid('请从 25-17 正式班级名单选择作业对象。');
  if(target)target=students.filter(n=>target.includes(n));
  const selected=target??students;
  if(!selected.length)invalid('本次作业没有获派学生。');
  const grants=Object.fromEntries(selected.map(n=>[n,old?.grants[n]||now]));
  const task={...old,...catalog.get(unitId),id:old?.id||crypto.randomUUID(),targets:target,grants};
  if(old?.receiptSources)task.receiptSources=preserveReceiptSources(old.receiptSources,grants);
  return task;
 });
 const completedSourceIds=weekend?.sourceDay?await completedForLu(db,name,weekend.sourceDay):[];
 tasks=await adaptLuReadingHomework(db,{day:weekend?.startDay||day,canonicalDay,tasks,previous,catalog,fallbackTime:now,completedSourceIds});
 const stored=JSON.stringify(tasks);
 if(current?.items===stored)return read(db,name,day,slot.channel);
 const [written]=await db.batch([
  db.prepare(`INSERT INTO class_homework_versions(day,revision,items,author,published_at) SELECT ?,?,?,?,?
   WHERE (SELECT COALESCE(MAX(revision),0) FROM class_homework_versions WHERE day=?)=?
    AND (?=1 OR NOT EXISTS(SELECT 1 FROM class_homework_weekends WHERE start_day=? OR end_day=?))
   ON CONFLICT(day,revision) DO NOTHING`).bind(canonicalDay,revision+1,stored,name,now,canonicalDay,revision,slot.legacy?1:0,day,day),
  linkStatements(db,canonicalDay,revision+1)
 ]);
 if(!written.meta.changes)invalid('当天作业已更新，请刷新后重试。',409);
 return read(db,name,day,slot.channel);
}
async function completedForLu(db,name,sourceDay){
 const {assignments}=await read(db,name,sourceDay);
 return assignments.filter(t=>t.completedNames.includes('示例同学')).map(t=>t.id);
}
async function continueWeekend(db,name,{sourceDay,sourceRevision,targetDays}){
 if(!validDay(sourceDay)||!Number.isSafeInteger(sourceRevision)||sourceRevision<1||!Array.isArray(targetDays)||targetDays.length!==2||!targetDays.every(validDay))invalid('请选择来源作业和周六、周日两个日期。');
 const [startDay,endDay]=targetDays;
 const start=new Date(startDay+'T00:00:00Z'),end=new Date(endDay+'T00:00:00Z');
 if(start.getUTCDay()!==6||end-start!==86400000||sourceDay>=startDay)invalid('请选择来源日期之后的同一个周末。');
 const same=w=>w?.startDay===startDay&&w.endDay===endDay&&w.sourceDay===sourceDay&&w.sourceRevision===sourceRevision;
 const existing=await weekendAt(db,startDay);
 if(same(existing))return read(db,name,startDay);
 if(existing||await weekendAt(db,endDay))invalid('所选周末已有其他共用作业。',409);
 if(startDay<today())invalid('请选择今天或今后的周末。');
 const previousWeekend=await weekendAt(db,sourceDay),sourceCanonicalDay=previousWeekend?.startDay||sourceDay;
 const [source,students]=await Promise.all([latest(db,sourceCanonicalDay),roster(db)]);
 if(!source||source.revision!==sourceRevision)invalid('来源作业已更新，请核对后再延续。',409);
 const allowed=new Set(students),now=new Date().toISOString();
 const selected=JSON.parse(source.items);
 if(!selected.length)invalid('来源日期没有可延续的作业。');
 const inherited=selected.flatMap(item=>{
  const recipients=Object.keys(item.grants).filter(n=>allowed.has(n));
  if(!recipients.length)return [];
  const grants=Object.fromEntries(recipients.map(n=>[n,now]));
  const targets=item.targets===null&&recipients.length===students.length?null:recipients;
  return [{...item,id:crypto.randomUUID(),sourceAssignmentId:item.id,targets,grants,
   receiptSources:preserveReceiptSources(receiptSources(item),grants)}];
 });
 if(!inherited.length)invalid('来源作业目前没有本班接收人。');
 const completedSourceIds=await completedForLu(db,name,sourceDay);
 const tasks=await adaptLuReadingHomework(db,{day:startDay,canonicalDay:startDay,previous:[],tasks:inherited,catalog,fallbackTime:now,completedSourceIds});
 const op=crypto.randomUUID();
 const [result]=await db.batch([
  db.prepare(`INSERT INTO class_homework_weekends(start_day,end_day,source_day,source_revision,operation_id)
   SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM class_homework_versions WHERE day IN (?,?,?))
    AND NOT EXISTS(SELECT 1 FROM class_homework_weekends WHERE start_day IN (?,?) OR end_day IN (?,?))
    AND (SELECT MAX(revision) FROM class_homework_versions WHERE day=?)=? ON CONFLICT DO NOTHING`)
    .bind(startDay,endDay,sourceDay,sourceRevision,op,startDay,endDay,startDay+':weekend',startDay,endDay,startDay,endDay,sourceCanonicalDay,sourceRevision),
  db.prepare(`INSERT INTO class_homework_versions(day,revision,items,author,published_at)
   SELECT start_day,1,?,?,? FROM class_homework_weekends WHERE operation_id=? AND start_day=?`).bind(JSON.stringify(tasks),name,now,op,startDay),
  linkStatements(db,startDay,1)
 ]);
 if(!result.meta.changes&&!same(await weekendAt(db,startDay)))invalid('所选日期已有作业或来源发生变化，请刷新后重试。',409);
 return read(db,name,startDay);
}
export async function classHomework(db,name,path,method,url,body){
 const staff=canPublish(name);
 if(path==='class-homework/catalog'){
  if(!staff)invalid('此账号没有选题权限。',403);
  if(method!=='GET')invalid('请求方式无效。',405);
  return catalogPage(url);
 }
 if(method==='POST'){
  if(!staff)invalid('此账号没有发布权限。',403);
  return body?.action==='continue'?continueWeekend(db,name,body):publish(db,name,body);
 }
 if(method!=='GET')invalid('请求方式无效。',405);
 if(!staff&&!await canViewClassHomework(db,name))invalid('此账号没有 25-17 班级作业权限。',403);
 const id=url.searchParams.get('assignment');
 if(id!==null){
  const granted=await grant(db,name,id);
  const {weekend}=await resolveSlot(db,granted.day,granted.channel);
  return read(db,name,weekend?.endDay===today()?weekend.endDay:granted.day,granted.channel);
 }
 const result=await read(db,name,url.searchParams.get('day')||today(),url.searchParams.get('channel'));
 if(url.searchParams.get('calendar')==='1')result.calendar=await homeworkCalendar(db,name);
 return result;
}
export async function canViewClassHomework(db,name){
 return canPublish(name)||!isPlatformAdmin(name)&&await classVocabularyStudent(db,name);
}
export async function requireWangluGrant(db,name,assignment,unitId){
 const {item}=await grant(db,name,assignment);
 if(item.source!=='wanglu'||item.unitId!==unitId)missing();
}
export async function verifyDailyWork(db,name,body,payload){
 const {item}=await grant(db,name,body.classAssignmentId);
 if(item.unitId!==payload.unitId||item.subject!==payload.type||body.mode==='mock'||body.weeklyAssignmentWeek||body.zjAssignmentId||body.trialDay||(!item.skill&&item.source!=='wanglu'&&payload.practiceSkill)||payload.practiceOnly||payload.readingMockId||payload.listeningMockId)invalid('请从本人获派的题目入口完成原题。');
 if(item.source==='wanglu'){
  if(!payload.wangluGraded||!payload.transcription||!payload.items?.length)invalid('请完成本页段的听写后提交。');
 }else if(['reading','listening','vocabulary'].includes(item.subject)){
  const answers=(payload.items||[]).flatMap(i=>i.parts||[i]);
  if(item.skill){
   const ids=new Set(item.questionIds),raw=body.items||[];
   const exact=rows=>rows.length===ids.size&&new Set(rows.map(q=>String(q.questionId))).size===ids.size&&rows.every(q=>ids.has(String(q.questionId)));
   if(body.mode!=='drill'||payload.sourceUnitId!==item.paperId||payload.practiceSkill!==item.skill||payload.items.length!==item.questionCount||!exact(raw)||!exact(answers))invalid('请按老师所选题型和原题号完成本次作业。');
  }
  const missing=answers.filter(x=>typeof x.answer!=='string'||!x.answer.trim()).length;
  if(!answers.length||missing===answers.length||missing&&body.partialHomework!==true)invalid('请答完这份作业的全部题目后交卷。');
  // Timed submissions carry their assignment ID for late recovery. Only the
  // answers just graded on the server determine whether the work is complete.
  if(missing)payload={...payload,partialHomework:true,missingAnswers:missing};
 }else if(payload.status!=='submitted'||item.subject==='writing'&&!payload.submissionText?.trim()){
  invalid('请先提交完整作答。');
 }
 return {...payload,dailyHomeworkId:item.id,dailyHomeworkEligible:!payload.partialHomework&&!resultExclusionReason(payload)};
}
export async function saveDailyWork(db,name,eventId,at,payload){
 // Pin the current membership at the same instant the official attempt is saved.
 const id=payload.dailyHomeworkId;
 const [,,read]=await db.batch([
  db.prepare(`INSERT INTO activity(name,kind,event_id,created_at,payload)
   SELECT ?,'attempt',?,?,? WHERE EXISTS(
    SELECT 1 FROM class_homework_links k JOIN class_homework_versions v ON v.day=k.day,json_each(v.items) t
    WHERE k.id=? AND v.revision=(SELECT MAX(revision) FROM class_homework_versions WHERE day=k.day)
    AND json_extract(t.value,'$.id')=k.id AND EXISTS(SELECT 1 FROM json_each(t.value,'$.grants') g WHERE g.key=? AND g.value<=?))
   AND EXISTS(SELECT 1 FROM student_accounts WHERE name=? AND name NOT IN (SELECT value FROM json_each(?)))
   ON CONFLICT(name,kind,event_id) DO NOTHING`).bind(name,eventId,at,JSON.stringify(payload),id,name,at,name,mainClassExclusionsJson),
  db.prepare("INSERT INTO class_homework_submissions(assignment_id,attempt_seq) SELECT ?,seq FROM activity WHERE name=? AND kind='attempt' AND event_id=? AND json_extract(payload,'$.dailyHomeworkId')=? AND coalesce(json_extract(payload,'$.partialHomework'),0)=0 ON CONFLICT(attempt_seq) DO NOTHING").bind(id,name,eventId,id),
  db.prepare("SELECT * FROM activity WHERE name=? AND kind='attempt' AND event_id=?").bind(name,eventId)
 ]);
 if(!read.results.length)invalid('此作业的布置范围已变化，请返回当天作业。',409);
 return read.results[0];
}

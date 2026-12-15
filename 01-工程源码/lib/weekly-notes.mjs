const subjects = new Set(['all','listening','reading','vocabulary','writing','speaking']);
const maxBody = 256000;
const own = (object,key) => Object.prototype.hasOwnProperty.call(object,key);
const json = (body,status=200) => new Response(JSON.stringify(body), {status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0',
  'CDN-Cache-Control':'no-store','Vary':'Cookie, Authorization','X-Content-Type-Options':'nosniff'
}});
class NoteError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(status,message)=>{throw new NoteError(status,message);};
const rows=async statement=>(await statement.all()).results||[];
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function field(value,label,max,required=false){
  if(value===undefined||value===null)value='';
  if(typeof value!=='string'||value.length>max)fail(400,label+'格式或长度不正确');
  value=value.trim();
  if(required&&!value)fail(400,'请填写'+label);
  return value;
}
function integer(value,label,min,max){
  if(!Number.isSafeInteger(value)||value<min||value>max)fail(400,'请检查'+label);
  return value;
}
function date(value){
  value=field(value,'截止日期',10);
  if(!value)return '';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)fail(400,'截止日期无效');
  return value;
}
const late=(dueDate,at)=>Boolean(dueDate&&at>Date.parse(dueDate+'T23:59:59.999+08:00'));
function content(value,complete=false,minEntries=1){
  if(!record(value)||!Array.isArray(value.entries)||value.entries.length>30)fail(400,'每份笔记最多填写30道错题');
  const labels={source:'题目来源',question:'题号或题目',myAnswer:'原作答',correctAnswer:'正确答案或依据',reason:'自己的错因分析',reflection:'改正方法'};
  const entries=value.entries.map((entry,i)=>{
    if(!record(entry))fail(400,'第'+(i+1)+'道错题格式不正确');
    return Object.fromEntries(Object.entries(labels).map(([key,label])=>[key,field(entry[key],'第'+(i+1)+'道错题的'+label,4000,complete&&['source','question','correctAnswer','reason'].includes(key))]));
  });
  if(complete&&entries.length<minEntries)fail(400,'本周需要完成至少'+minEntries+'道错题笔记');
  return {entries,summary:field(value.summary,'本周总结',8000)};
}
async function body(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))fail(415,'请使用JSON格式提交');
  if(Number(req.headers.get('content-length'))>maxBody)fail(413,'笔记内容过长，请适当精简');
  const reader=req.body?.getReader();
  if(!reader)fail(400,'缺少提交内容');
  let size=0,text='';const decoder=new TextDecoder();
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBody){await reader.cancel();fail(413,'笔记内容过长，请适当精简');}text+=decoder.decode(value,{stream:true});}
  text+=decoder.decode();
  let value;try{value=JSON.parse(text);}catch{fail(400,'提交内容格式不正确');}
  if(!record(value))fail(400,'提交内容格式不正确');
  return value;
}
const members=assignment=>JSON.parse(assignment.studentIds);
function assertAssigned(assignment,studentId){
  const member=members(assignment).find(student=>student.id===studentId);
  if(!member)fail(404,'没有找到这份周笔记作业');
  return member;
}
async function assignmentFor(db,classId,id,actor){
  const assignment=await db.prepare('SELECT * FROM weekly_note_assignments WHERE id=? AND classId=?').bind(id,classId).first();
  if(!assignment)fail(404,'没有找到这份周笔记作业');
  if(actor.role==='student')assertAssigned(assignment,actor.id);
  return assignment;
}
async function progressFor(db,assignment){
  const [submissions,drafts]=await Promise.all([
    rows(db.prepare(`SELECT s.studentId,s.status,s.submittedAt,s.reviewedAt,s.version,s.late FROM weekly_note_submissions s
      WHERE s.assignmentId=? AND s.version=(SELECT MAX(v.version) FROM weekly_note_submissions v WHERE v.assignmentId=s.assignmentId AND v.studentId=s.studentId)`).bind(assignment.id)),
    rows(db.prepare('SELECT studentId,updatedAt FROM weekly_note_drafts WHERE assignmentId=?').bind(assignment.id))
  ]);
  const submitted=new Map(submissions.map(s=>[s.studentId,s])),drafted=new Map(drafts.map(d=>[d.studentId,d]));
  return members(assignment).map(student=>{
    const submission=submitted.get(student.id),draft=drafted.get(student.id);
    return {studentId:student.id,name:student.name,status:submission?.status||(draft?'draft':'unsubmitted'),
      submittedAt:submission?.submittedAt||0,reviewedAt:submission?.reviewedAt||0,draftUpdatedAt:draft?.updatedAt||0,
      late:Boolean(submission?.late)};
  });
}
function summary(assignment,progress,studentId=''){
  const mine=progress.find(student=>student.studentId===studentId);
  return {id:assignment.id,week:assignment.week,title:assignment.title,subject:assignment.subject,instructions:assignment.instructions,
    dueDate:assignment.dueDate,minEntries:assignment.minEntries,active:Boolean(assignment.active),revision:assignment.revision,
    createdAt:assignment.createdAt,authorName:assignment.authorName,studentCount:progress.length,
    submittedCount:progress.filter(s=>['submitted','reviewed'].includes(s.status)).length,
    reviewedCount:progress.filter(s=>s.status==='reviewed').length,returnedCount:progress.filter(s=>s.status==='returned').length,
    myStatus:mine?.status||null,submittedAt:mine?.submittedAt||0,draftUpdatedAt:mine?.draftUpdatedAt||0,late:mine?.late||false};
}
function submissionView(row,assignment){
  return {id:row.id,version:row.version,draftVersion:row.draftVersion,content:JSON.parse(row.content),submittedAt:row.submittedAt,
    status:row.status,feedback:row.feedback,reviewedAt:row.reviewedAt,reviewedByName:row.reviewedByName,reviewVersion:row.reviewVersion,
    late:Boolean(row.late)};
}
async function detail(db,assignment,actor,studentId='',beforeVersion=0){
  const teacher=actor.role!=='student';
  if(!teacher){if(studentId&&studentId!==actor.id)fail(403,'只能查看自己的笔记');studentId=actor.id;}
  let notebook=null;
  if(studentId){
    const student=assertAssigned(assignment,studentId);
    const drafts=teacher?null:await db.prepare('SELECT version,content,updatedAt FROM weekly_note_drafts WHERE assignmentId=? AND studentId=?').bind(assignment.id,studentId).first();
    const submissions=await rows(db.prepare('SELECT * FROM weekly_note_submissions WHERE assignmentId=? AND studentId=?'+(beforeVersion?' AND version<?':'')+' ORDER BY version DESC LIMIT 21').bind(assignment.id,studentId,...(beforeVersion?[beforeVersion]:[])));
    const more=submissions.length>20,shown=submissions.slice(0,20);
    notebook={studentId,name:student.name,draft:teacher?null:drafts?{version:drafts.version,content:JSON.parse(drafts.content),updatedAt:drafts.updatedAt}:{version:0,content:{entries:[],summary:''},updatedAt:0},
      submissions:shown.map(row=>submissionView(row,assignment)),nextHistoryCursor:more?shown.at(-1).version:null};
  }
  const progress=await progressFor(db,assignment);
  return {assignment:summary(assignment,progress,teacher?studentId:actor.id),progress:teacher?progress:progress.filter(s=>s.studentId===actor.id),
    notebook,canAssign:teacher&&Boolean(actor.canAssign),canReview:teacher&&Boolean(actor.canReview)};
}
async function list(db,classId,actor,roster,url){
  const teacher=actor.role!=='student',studentId=url.searchParams.get('studentId')||(!teacher?actor.id:'');
  if(!teacher&&studentId!==actor.id)fail(403,'只能查看自己的笔记');
  const cursorValue=url.searchParams.get('cursor'),cursor=cursorValue?integer(Number(cursorValue),'周次分页',1,1000001):0;
  const membership=studentId?' AND EXISTS (SELECT 1 FROM json_each(a.studentIds) member WHERE json_extract(member.value,\'$.id\')=?)':'';
  const assignments=await rows(db.prepare('SELECT a.* FROM weekly_note_assignments a WHERE a.classId=?'+membership+(cursor?' AND a.week<?':'')+' ORDER BY a.week DESC LIMIT 21').bind(classId,...(studentId?[studentId]:[]),...(cursor?[cursor]:[])));
  const shown=assignments.slice(0,20),weeks=[];
  for(const assignment of shown)weeks.push(summary(assignment,await progressFor(db,assignment),studentId));
  const latest=await db.prepare('SELECT COALESCE(MAX(week),0) AS week FROM weekly_note_assignments WHERE classId=?').bind(classId).first();
  const count=await db.prepare(`SELECT COUNT(*) AS n FROM weekly_note_assignments a,json_each(a.studentIds) member
    WHERE a.classId=? AND a.active=1 ${studentId?"AND json_extract(member.value,'$.id')=?":''}
    AND NOT EXISTS (SELECT 1 FROM weekly_note_submissions s WHERE s.assignmentId=a.id AND s.studentId=json_extract(member.value,'$.id')
      AND s.version=(SELECT MAX(v.version) FROM weekly_note_submissions v WHERE v.assignmentId=s.assignmentId AND v.studentId=s.studentId)
      AND s.status IN ('submitted','reviewed'))`).bind(classId,...(studentId?[studentId]:[])).first();
  const students=teacher?await roster():[];
  return {classId,teacher,canAssign:teacher&&Boolean(actor.canAssign),canReview:teacher&&Boolean(actor.canReview),
    nextWeek:Number(latest.week)+1,students:students.map(({id,name})=>({id,name})),weeks,
    nextCursor:assignments.length>20?shown.at(-1).week:null,pendingCount:Number(count.n)||0};
}
async function create(db,classId,actor,roster,req){
  if(actor.role==='student'||!actor.canAssign)fail(403,'仅本班授课教师可以布置笔记');
  const input=await body(req),week=integer(input.week,'周次',1,1000000),title=field(input.title,'作业标题',160,true),
    instructions=field(input.instructions,'作业要求',8000,true),dueDate=date(input.dueDate),minEntries=integer(input.minEntries??1,'错题数量',1,30);
  if(!subjects.has(input.subject))fail(400,'请选择有效科目');
  const available=await roster();
  if(!Array.isArray(available)||available.length===0)fail(400,'本班还没有可布置作业的学生');
  if(input.studentIds!==undefined&&(!Array.isArray(input.studentIds)||!input.studentIds.length||input.studentIds.length>500||input.studentIds.some(id=>typeof id!=='string')))fail(400,'请至少选择一名本班学生');
  const ids=new Set(input.studentIds??available.map(s=>s.id)),students=available.filter(s=>ids.has(s.id)).map(({id,name})=>({id,name}));
  if(students.length!==ids.size)fail(400,'所选学生不属于本班，请重新选择');
  students.sort((a,b)=>a.id.localeCompare(b.id));
  const snapshot=JSON.stringify(students),previous=await db.prepare('SELECT * FROM weekly_note_assignments WHERE classId=? AND week=?').bind(classId,week).first();
  if(previous){
    if(previous.title===title&&previous.instructions===instructions&&previous.dueDate===dueDate&&previous.subject===input.subject&&previous.minEntries===minEntries&&previous.studentIds===snapshot&&previous.authorId===actor.id)return json(await detail(db,previous,actor));
    fail(409,'W'+week+'已经布置过，请打开原作业或选择下一周');
  }
  const id=crypto.randomUUID(),at=Date.now();
  const result=await db.prepare(`INSERT INTO weekly_note_assignments
    (id,classId,week,title,subject,instructions,dueDate,minEntries,active,revision,studentIds,authorId,authorName,createdAt,updatedAt)
    VALUES (?,?,?,?,?,?,?,?,1,1,?,?,?,?,?) ON CONFLICT(classId,week) DO NOTHING`)
    .bind(id,classId,week,title,input.subject,instructions,dueDate,minEntries,snapshot,actor.id,actor.name,at,at).run();
  if(!result.meta.changes)fail(409,'这周已由另一位老师布置，请载入最新列表');
  return json(await detail(db,await assignmentFor(db,classId,id,actor),actor),201);
}
async function saveDraft(db,assignment,actor,req){
  if(actor.role!=='student')fail(403,'只有学生本人可以填写笔记');
  assertAssigned(assignment,actor.id);
  if(!assignment.active)fail(409,'老师已撤回这周作业，历史笔记仍可浏览');
  const input=await body(req),version=integer(input.version,'草稿版本',0,Number.MAX_SAFE_INTEGER-1),value=content(input.content),at=Date.now();
  if(own(input,'studentId')&&input.studentId!==actor.id)fail(403,'只能填写自己的笔记');
  const current=await db.prepare('SELECT version,content,updatedAt FROM weekly_note_drafts WHERE assignmentId=? AND studentId=?').bind(assignment.id,actor.id).first();
  if((current?.version||0)!==version)fail(409,'另一处已保存了更新的笔记，请先查看最新版本；本页内容尚未覆盖');
  if(current?.content===JSON.stringify(value))return json({draft:{version:current.version,content:value,updatedAt:current.updatedAt}});
  const result=version===0
    ?await db.prepare(`INSERT INTO weekly_note_drafts(assignmentId,studentId,version,content,updatedAt)
      SELECT ?,?,1,?,? WHERE EXISTS(SELECT 1 FROM weekly_note_assignments WHERE id=? AND active=1)
      ON CONFLICT(assignmentId,studentId) DO NOTHING`).bind(assignment.id,actor.id,JSON.stringify(value),at,assignment.id).run()
    :await db.prepare(`UPDATE weekly_note_drafts SET version=version+1,content=?,updatedAt=?
      WHERE assignmentId=? AND studentId=? AND version=? AND EXISTS(SELECT 1 FROM weekly_note_assignments WHERE id=? AND active=1)`)
      .bind(JSON.stringify(value),at,assignment.id,actor.id,version,assignment.id).run();
  if(!result.meta.changes)fail(409,'作业或草稿刚被更新，请载入最新版本后再保存');
  return json({draft:{version:version+1,content:value,updatedAt:at}});
}
async function submit(db,assignment,actor,req){
  if(actor.role!=='student')fail(403,'只有学生本人可以提交笔记');
  assertAssigned(assignment,actor.id);
  if(!assignment.active)fail(409,'老师已撤回这周作业，历史笔记仍可浏览');
  const input=await body(req),version=integer(input.version,'草稿版本',1,Number.MAX_SAFE_INTEGER);
  if(own(input,'studentId')&&input.studentId!==actor.id)fail(403,'只能提交自己的笔记');
  const draft=await db.prepare('SELECT version,content FROM weekly_note_drafts WHERE assignmentId=? AND studentId=?').bind(assignment.id,actor.id).first();
  if(!draft||draft.version!==version)fail(409,'请先保存当前笔记，再提交最新草稿');
  content(JSON.parse(draft.content),true,assignment.minEntries);
  const existing=await db.prepare('SELECT id,status FROM weekly_note_submissions WHERE assignmentId=? AND studentId=? AND draftVersion=?').bind(assignment.id,actor.id,version).first();
  if(existing?.status==='returned')fail(409,'老师要求修改，请修改笔记并保存后重新提交');
  if(existing)return json(await detail(db,assignment,actor));
  const id=crypto.randomUUID(),at=Date.now();
  await db.prepare(`INSERT INTO weekly_note_submissions
    (id,assignmentId,studentId,version,draftVersion,content,submittedAt,status,feedback,reviewedAt,reviewedByName,reviewVersion,late)
    SELECT ?,d.assignmentId,d.studentId,(SELECT COALESCE(MAX(s.version),0)+1 FROM weekly_note_submissions s WHERE s.assignmentId=d.assignmentId AND s.studentId=d.studentId),
      d.version,d.content,?,'submitted','',0,'',0,?
    FROM weekly_note_drafts d JOIN weekly_note_assignments a ON a.id=d.assignmentId
    WHERE d.assignmentId=? AND d.studentId=? AND d.version=? AND a.classId=? AND a.active=1 AND a.revision=?
    ON CONFLICT(assignmentId,studentId,draftVersion) DO NOTHING`)
    .bind(id,at,late(assignment.dueDate,at)?1:0,assignment.id,actor.id,version,assignment.classId,assignment.revision).run();
  const saved=await db.prepare('SELECT id FROM weekly_note_submissions WHERE assignmentId=? AND studentId=? AND draftVersion=?').bind(assignment.id,actor.id,version).first();
  if(!saved)fail(409,'草稿或作业刚被更新，请先查看最新版本再提交');
  return json(await detail(db,assignment,actor),201);
}
async function review(db,assignment,actor,req){
  if(actor.role==='student'||!actor.canReview)fail(403,'仅本班授课教师可以反馈笔记');
  const input=await body(req),studentId=field(input.studentId,'学生',160,true),submissionId=field(input.submissionId,'提交记录',100,true),
    revision=integer(input.reviewVersion,'反馈版本',0,Number.MAX_SAFE_INTEGER-1);
  assertAssigned(assignment,studentId);
  if(!['reviewed','returned'].includes(input.status))fail(400,'请选择已查看或退回修改');
  const feedback=field(input.feedback,'教师反馈',8000,input.status==='returned');
  const submitted=await db.prepare('SELECT id FROM weekly_note_submissions WHERE id=? AND assignmentId=? AND studentId=?').bind(submissionId,assignment.id,studentId).first();
  if(!submitted)fail(404,'没有找到这次提交');
  const result=await db.prepare(`UPDATE weekly_note_submissions SET status=?,feedback=?,reviewedAt=?,reviewedByName=?,reviewVersion=reviewVersion+1
    WHERE id=? AND assignmentId=? AND studentId=? AND reviewVersion=?
      AND NOT EXISTS(SELECT 1 FROM weekly_note_submissions newer WHERE newer.assignmentId=weekly_note_submissions.assignmentId
        AND newer.studentId=weekly_note_submissions.studentId AND newer.version>weekly_note_submissions.version)`)
    .bind(input.status,feedback,Date.now(),actor.name,submissionId,assignment.id,studentId,revision).run();
  if(!result.meta.changes)fail(409,'学生有更新提交或另一位老师已反馈，请打开最新版本');
  return json(await detail(db,assignment,actor,studentId));
}
async function settings(db,assignment,actor,req){
  if(actor.role==='student'||!actor.canAssign)fail(403,'仅本班授课教师可以调整作业');
  const input=await body(req),revision=integer(input.revision,'作业版本',1,Number.MAX_SAFE_INTEGER-1),
    title=own(input,'title')?field(input.title,'作业标题',160,true):assignment.title,
    instructions=own(input,'instructions')?field(input.instructions,'作业要求',8000,true):assignment.instructions,
    dueDate=own(input,'dueDate')?date(input.dueDate):assignment.dueDate;
  if(own(input,'active')&&typeof input.active!=='boolean')fail(400,'作业状态无效');
  const active=own(input,'active')?Number(input.active):assignment.active;
  const result=await db.prepare('UPDATE weekly_note_assignments SET title=?,instructions=?,dueDate=?,active=?,revision=revision+1,updatedAt=? WHERE id=? AND classId=? AND revision=?')
    .bind(title,instructions,dueDate,active,Date.now(),assignment.id,assignment.classId,revision).run();
  if(!result.meta.changes)fail(409,'另一位老师刚调整了作业，请查看最新要求');
  return json(await detail(db,await assignmentFor(db,assignment.classId,assignment.id,actor),actor));
}

/** Called only after the host application authenticates its existing session. */
export async function handleWeeklyNotes(req,{db,classId,actor,roster}){
  try{
    if(!actor||!actor.id||!['student','teacher','leader'].includes(actor.role)||actor.classId!==classId)fail(403,'没有本班每周笔记权限');
    const url=new URL(req.url),path=url.pathname.replace(/\/$/,''),parts=path.slice('/api/weekly-notes'.length).split('/').filter(Boolean);
    if((path!=='/api/weekly-notes'&&!path.startsWith('/api/weekly-notes/'))||parts.length>2||parts.some(p=>!/^[-a-zA-Z0-9_]{1,100}$/.test(p)))fail(404,'没有找到笔记页面');
    if(!parts.length){
      if(req.method==='GET')return json(await list(db,classId,actor,roster,url));
      if(req.method==='POST')return await create(db,classId,actor,roster,req);
      fail(405,'不支持此请求方式');
    }
    const assignment=await assignmentFor(db,classId,parts[0],actor);
    if(parts.length===1&&req.method==='GET'){
      const before=url.searchParams.get('beforeVersion');
      return json(await detail(db,assignment,actor,url.searchParams.get('studentId')||'',before?integer(Number(before),'历史版本分页',1,Number.MAX_SAFE_INTEGER):0));
    }
    if(parts[1]==='draft'&&req.method==='PUT')return await saveDraft(db,assignment,actor,req);
    if(parts[1]==='submit'&&req.method==='POST')return await submit(db,assignment,actor,req);
    if(parts[1]==='review'&&req.method==='POST')return await review(db,assignment,actor,req);
    if(parts[1]==='settings'&&req.method==='POST')return await settings(db,assignment,actor,req);
    fail(405,'不支持此请求方式');
  }catch(error){
    if(error instanceof NoteError)return json({error:error.message},error.status);
    console.error('Weekly notebook error',error?.name);
    return json({error:'笔记服务暂时无法处理，请稍后重试。未保存的内容请先保留。'},500);
  }
}

import {wangluPublicTask,latestWangluAttempt} from './wanglu';
import {schoolGrowth} from './school-growth.mjs';
import {classHomework,canViewClassHomework,verifyDailyWork,saveDailyWork,requireWangluGrant} from './class-homework';
import {classVocabularyStudent,listVocabularyAssignments,publishVocabulary,checkVocabularyAssignment} from './vocab-assignments';
import {zhenjingView} from './zhenjing';
import {bankPreviewIdentity,redeemBankSso,logoutBankSso} from './bank-sso';
import {reviewSource,reviewTask,gradeReview,passageReviewTask} from './review-question';
import {bankClasses,bankStudentClass,bankTeacherClass,isBankStudent,s12Bank} from './bank-access';
import {passage1Task} from '../public/portal/passage1-plan.mjs';
import {trialReceiptId,trialReceptive} from '../public/portal/trial-receptive.mjs';
import {trialDateOK} from '../public/portal/trial-date.mjs';
import {trialProgress} from './trial-progress';
import {getWordProgress} from './word-goal';
import {authenticate,changePassword,initializePasswords,initializePreviewStudent,initializePlatformAdmin,initializeBankAccounts,initializeS12BankAccounts} from './passwords';
import {isPlatformAdmin} from './platform-admin';
import {assignedWeek,schoolWeek} from './academic-week';
import {readingCatalog,weeklyTask,publishedWeekTask,quotaState,saveWeeklyAttempt} from './weekly-quota';
import importManifest from '../private/import-manifest.json';
import {verifyWork} from './verify-work';
import {PREVIEW_STUDENT,previewAccounts,mainClassExclusionsJson,trialStudents} from './preview-student';
import {projectSections} from '../public/portal/reading-band.mjs';
import {gradeBenchmarks} from './grade-benchmarks';
import {importWeek13Items} from './week13-item-import';
import {resultExclusionReason,validResultEvents,withResultContext} from '../public/portal/result-policy.mjs';
const types=new Set(['reading','readingset','listening','writing','speaking','dictation','vocabulary','synonym','material','weekly','ideas']);
const reply = (data,status=200,extra={}) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...extra}});
const digest=async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
const text=(val,n=300)=>String(val??'').slice(0,n);
function error(message,status){throw Object.assign(new Error(message),{status});}
function day(){return new Date(Date.now()+8*3600000).toISOString().slice(0,10);}
function identity(name){
  const preview=bankPreviewIdentity(name);
  if(preview)return {...preview,today:day()};
  const scopedTeacher=Boolean(bankTeacherClass(name)),studentGroup=bankStudentClass(name)||bankTeacherClass(name);
  return {name,role:isPlatformAdmin(name)?'admin':scopedTeacher?'teacher':'student',today:day(),
    dailyPractice:trialStudents.includes(name),bankOnly:isBankStudent(name),scopedTeacher,
    ...(studentGroup?(studentGroup===s12Bank?{growthClass:'25-S1/2',growthUrl:'https://sls25s12growth.b-cdn.net/portal/'}:{growthClass:'25-16',growthUrl:'https://sls2516growth.b-cdn.net/portal/'}):{})};
}
const pageAccount = name => digest('sls-bank-page-account-v1:'+name);
function measured(seconds){
  return typeof seconds==='number' && Number.isFinite(seconds) && seconds>=0 ? Math.min(86400,seconds) : null;
}
async function requestBody(req){
  if(!req.headers.get('content-type')?.includes('application/json'))error('请求格式无效',415);
  if(Number(req.headers.get('content-length'))>500000)error('本次提交过长',413);
  const raw=await req.text();if(raw.length>500000)error('本次提交过长',413);
  try{return JSON.parse(raw)}catch{error('无法读取提交内容',400)}
}
export function classroomRecordAccount(req,env){
  return classroom(new Request(new URL('/api/me',req.url),{headers:req.headers}),env,{classRecords:true});
}

export async function classroom(req,env,{classRecords=false}={}){
 try {
  const url=new URL(req.url),path=url.pathname.replace(/\/$/,'').slice(5),db=env.DB;
  if(!db)error('班级数据库暂未连接',503);
  const post=req.method==='POST';
  if(path==='bank-sso'&&post)return await redeemBankSso(req,db);
  if(path==='bank-logout'&&post)return await logoutBankSso(req,db);
  if(post && req.headers.get('origin') && new URL(req.headers.get('origin')).host!==url.host && req.headers.get('sec-fetch-site')!=='same-origin')error('请求来源无效',403);
  const cookie=(val,ttl)=>'sls_session='+val+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+ttl+(url.protocol==='https:'?'; Secure':'');
  if(path==='login' && post){
    const {name,salt}=await authenticate(db,req,await requestBody(req));
    const token=crypto.randomUUID()+crypto.randomUUID(),ttl=14*86400;
    const [,created]=await db.batch([
      db.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()),
      db.prepare('INSERT INTO sessions(token,name,expires) SELECT ?,?,? WHERE (SELECT salt FROM login_passwords WHERE name=?) IS ?')
        .bind(await digest(token),name,Date.now()+ttl*1000,name,salt)
    ]);
    if(!created.meta.changes)error('密码刚刚变更，请重新登录。',409);
    return reply(identity(name),200,{'Set-Cookie':cookie(token,ttl),'X-SLS-Page-Account':await pageAccount(name)});
  }
  const token=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)sls_session=([a-z0-9-]{72})(?:;|$)/)?.[1];
  const hash=token&&await digest(token);
  const session=hash&&await db.prepare('SELECT name FROM sessions WHERE token=? AND expires>?').bind(hash,Date.now()).first();
  if(!session) return reply({error:'请先登录'},401);
  const {name}=session,admin=isPlatformAdmin(name);
  const expected=req.headers.get('X-SLS-Page-Account');
  if(expected!==null&&expected!==await pageAccount(name))
    return reply({error:'浏览器已切换账号，请重新打开题库。'},409,{'X-SLS-Account-Changed':'1'});
  if(bankPreviewIdentity(name)){
    if(classRecords)return reply({error:'请在本班成长站查看班级记录。'},403);
    if(req.method==='GET'&&path==='attempts'&&!url.search)return reply({attempts:[]});
    if(!(req.method==='GET'&&['me','zhenjing','week'].includes(path))&&!(post&&path==='logout'))
      return reply({error:'此账号在题库中可预览试题。班级管理请返回本班成长站。'},403);
  }
  if(path==='school-growth')return await schoolGrowth(req,env,name);
  const outsideWeekendClass=trialStudents.includes(name)||isBankStudent(name);
  const supervisedBank=bankTeacherClass(name);
  if(supervisedBank){
    const allowed=post?['password','logout']:['me','class','events','attempts','week','grade-benchmarks'];
    if(!allowed.includes(path))error('此账号可查看授权学生的学习情况。',403);
  }
  if(path==='class-homework'||path==='class-homework/catalog'){
    return reply(await classHomework(db,name,path,req.method,url,post?await requestBody(req):undefined));
  }
  if(path==='vocab-assignments'){
    if(req.method==='GET'){
      if(!admin&&!await classVocabularyStudent(db,name))error('请从本班作业列表打开这份作业。',403);
      return reply(await listVocabularyAssignments(db,name,admin,url.searchParams.get('day')||day()));
    }
    if(post){
      if(!admin)error('仅本班管理员可以发布作业。',403);
      return reply(await publishVocabulary(db,name,await requestBody(req)));
    }
  }
  if(path==='wanglu'&&req.method==='GET'){
   const unit=url.searchParams.get('unit'),assignment=url.searchParams.get('assignment');
   if(!wangluPublicTask(unit))error('没有这份听写作业。',404);
   if(admin)return reply({task:wangluPublicTask(unit,true),preview:true});
   if(!await classVocabularyStudent(db,name))error('请从本班作业列表打开这份作业。',403);
   const attempt=await latestWangluAttempt(db,name,unit,assignment);
   if(!attempt)await requireWangluGrant(db,name,assignment,unit);
   return reply({task:wangluPublicTask(unit,Boolean(attempt)),attempt});
 }
 if(path==='zhenjing'&&req.method==='GET'){
    const data=zhenjingView(url.searchParams.get('unit'));
    return data?reply(data):reply({error:'这组练习不存在。'},404);
  }
  if(path==='import/platform-admin'&&post){
    if(!admin)error('仅平台管理员可以开通管理账号。',403);
    return reply(await initializePlatformAdmin(db,await requestBody(req)));
  }
  if(path==='import/bank-accounts-s12'&&post){
    if(!admin)error('仅平台管理员可以开通题库账号。',403);
    return reply(await initializeS12BankAccounts(db,(await requestBody(req)).accounts));
  }
  if(path==='import/bank-accounts'&&post){
    if(!admin)error('仅平台管理员可以开通题库账号。',403);
    return reply(await initializeBankAccounts(db,(await requestBody(req)).accounts));
  }
  if(path==='trial-progress'&&req.method==='GET')return reply(await trialProgress(db,name,url));
  if(path==='word-progress'&&req.method==='GET')return reply(await getWordProgress(db,name));
  if(path==='weekly-quota'&&!post){
    const type=url.searchParams.get('type'),unitId=url.searchParams.get('unitId'),week=url.searchParams.get('week')||undefined;
    if(!types.has(type)||!unitId||unitId.length>200)error('缺少作业编号。',400);
    const lookup=await classVocabularyStudent(db,name)?publishedWeekTask:weeklyTask;
    const task=await lookup(type,unitId,week||(['reading','listening','vocabulary'].includes(type)?schoolWeek().weekKey:undefined),env,req);
    return reply({quota:task&&!(task.weekendKey&&outsideWeekendClass)?(await quotaState(db,name,task)).quota:null});
  }
  if(path==='week'&&!post){
    const key=url.searchParams.get('week');
    if(key===null)return reply(schoolWeek());
    const info=assignedWeek('weekly-'+key);
    return info?reply(info):reply({error:'作业周次无效。'},422);
  }
  if(path==='me'&&!post)return reply(identity(name),200,{'X-SLS-Page-Account':expected||await pageAccount(name)});
  if(path==='password-accounts'&&req.method==='GET'){
    if(!admin)error('仅平台管理员可以查看密码管理名单。',403);
    const {results}=await db.prepare('SELECT name FROM login_passwords ORDER BY name').all();
    return reply({names:results.map(row=>row.name),previewAccounts});
  }
  if(path==='grade-benchmarks'&&req.method==='GET')return reply(await gradeBenchmarks(name,env,req,parseEvent));
  if(path==='logout'&&post){await db.prepare('DELETE FROM sessions WHERE token=?').bind(hash).run();return reply({ok:true},200,{'Set-Cookie':cookie('',0)});}
  if(path==='password'&&post)return reply(await changePassword(db,name,hash,await requestBody(req)));
  if(path==='import/week13-reading-items'&&post){
    if(!admin)error('仅教师可以补录逐题批改。',403);
    return reply(await importWeek13Items(db,await requestBody(req)));
  }
  if(path==='import/preview-student'&&post){
    if(!admin)error('仅管理员可初始化体验账号。',403);
    return reply(await initializePreviewStudent(db,await requestBody(req)));
  }
  if(post&&['import/accounts','import/history','import/passwords'].includes(path)){
    if(!admin)error('仅管理员可导入班级数据',403);
    return await importPrivateRows(req,db,path.slice(7));
  }
  const bankView=supervisedBank||(admin&&bankClasses.find(group=>group.scope===url.searchParams.get('scope')));
  if(path==='class'&&req.method==='GET'){
    const names=bankView?bankView.students:admin?(await db.prepare('SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?)) ORDER BY position').bind(mainClassExclusionsJson).all()).results.map(r=>r.name):[name];
    const {results}=await db.prepare('SELECT payload FROM historical_attempts WHERE name IN (SELECT value FROM json_each(?)) ORDER BY position')
      .bind(JSON.stringify(names)).all();
    return reply({names,classHomework:!bankView&&await canViewClassHomework(db,name),vocabularyHomework:!bankView&&(admin||await classVocabularyStudent(db,name)),history:results.map(r=>classPayload(JSON.parse(r.payload),bankView)),today:day(),...(admin&&!bankView?{previewAccount:PREVIEW_STUDENT,previewAccounts,trialStudents}:{})});
  }
  if(path==='events'&&req.method==='GET'){
    const after=Math.max(0,Number(url.searchParams.get('after'))||0);
    const limit=Math.min(128,Math.max(1,Math.trunc(Number(url.searchParams.get('limit')))||32));
    const predicate=bankView?'seq>? AND name IN (SELECT value FROM json_each(?))':admin?'seq>? AND name NOT IN (SELECT value FROM json_each(?))':'name=? AND seq>?';
    const args=bankView?[after,JSON.stringify(bankView.students)]:admin?[after,mainClassExclusionsJson]:[name,after];
    // Read only the row keys and sizes when choosing the page. A long essay or
    // imported answer sheet can otherwise make a page of 128 records too large.
    const {results}=await db.prepare(`WITH candidates AS (
      SELECT seq,length(CAST(payload AS BLOB)) AS bytes FROM activity WHERE ${predicate} ORDER BY seq LIMIT ?
    ), sized AS (
      SELECT seq,row_number() OVER (ORDER BY seq) AS pos,count(*) OVER () AS available,
        sum(bytes) OVER (ORDER BY seq) AS payload_bytes FROM candidates
    ) SELECT a.*,s.pos,s.available FROM sized s JOIN activity a ON a.seq=s.seq
      WHERE s.pos<=? AND (s.pos=1 OR s.payload_bytes<=655360) ORDER BY a.seq`)
      .bind(...args,limit+1,limit).all();
    const last=results.at(-1);
    return reply({owner:name,events:results.map(row=>classPayload(parseEvent(row),bankView)),next:last&&last.pos<last.available?last.seq:null});
  }
  if(path==='attempts'&&req.method==='GET'){
    const bankClass=supervisedBank||(bankView===s12Bank&&s12Bank);
    const target=url.searchParams.get('name');
    if((bankClass&&target&&target!==name&&!bankClass.students.includes(target))||(isBankStudent(name)&&target&&target!==name))
      error('此账号不能查看该学生的记录。',403);
    const who=(admin||bankClass)&&target?target:name;
    const requested=url.searchParams.get('id');
    if(requested){
      const row=await db.prepare("SELECT * FROM activity WHERE name=? AND kind='attempt' AND event_id=? AND json_extract(payload,'$._verificationCleanup') IS NULL").bind(who,requested).first();
      return row?reply({attempt:classPayload(parseEvent(row),bankClass&&bankClass!==s12Bank)}):reply({error:'没有找到该作业的提交记录。'},404);
    }
    const {results}=await db.prepare("SELECT * FROM activity WHERE name=? AND kind='attempt' ORDER BY seq DESC").bind(who).all();
    const raw=results.map(parseEvent),attempts=validResultEvents(raw),valid=new Set(attempts.map(a=>a.id));
    const excluded=raw.filter(a=>!valid.has(a.id)),stripRecording=bankClass&&bankClass!==s12Bank;
    const data={attempts:attempts.map(a=>classPayload(a,stripRecording)),excludedIds:excluded.map(a=>a.id)};
    if(supervisedBank?.students.includes(who)){
      if(url.searchParams.get('receipts')==='1'){
        // Keep receipt evidence separate from reportable marks. No new access to audio.
        data.excludedHomeworkReceipts=excluded.flatMap(a=>{
          if(a._verificationCleanup||a.offline||a.absent||a.listeningMockId||a.readingMockId||
            !['reading','listening','vocabulary','writing','speaking'].includes(a.type))return [];
          const exclusionReason=resultExclusionReason(a);
          return exclusionReason?[{...classPayload(a,stripRecording),exclusionReason}]:[];
        });
      }
      data.reviewedExcludedAttempts=excluded.flatMap(a=>{
        if(a._verificationCleanup||!['writing','speaking'].includes(a.type)||a.marking?.status!=='completed'||a.marking.source!=='teacher')return [];
        const exclusionReason=resultExclusionReason(a);
        return ['band','duration'].includes(exclusionReason)?[{...classPayload(a,stripRecording),exclusionReason}]:[];
      });
    }
    return reply(data);
  }
  if(path==='review-question'&&req.method==='GET'){
    if(admin)error('请使用学生账号重做。',403);
    const ix=url.searchParams.get('index');
    const source=await reviewSource(db,name,url.searchParams.get('attemptId'),/^\d+$/.test(ix||'')?Number(ix):-1);
    const prepared=await reviewTask(source,req,env);
    return reply({task:url.searchParams.get('passage')==='1'?passageReviewTask(source,prepared):prepared?.task||null});
  }
  if(post&&['attempts','review'].includes(path)){
    const body=await requestBody(req);
    if(!expected&&!body.accountName&&req.headers.has('Sec-Fetch-Mode'))error('请刷新题页，以确认当前作答账号。',428);
    if(body.accountName&&body.accountName!==name)error('当前账号已切换，请使用原账号重新提交。',409);
    if(admin)error('请使用学生账号提交练习或打卡。',403);
    let kind,id,payload,task;
    if(path==='attempts'){
      kind='attempt';id=text(body.id,180);
      if(!id||!types.has(body.type)||!body.unitId||!body.title||!Array.isArray(body.items)||body.items.length>300)error('练习数据不完整',400);
      if(body.classAssignmentId!==undefined&&!await classVocabularyStudent(db,name))error('请从本班作业列表打开这份作业。',403);
      if(body.zjAssignmentId!==undefined&&!await classVocabularyStudent(db,name))error('请从本班作业列表打开这份作业。',403);
      if(String(body.unitId).startsWith('material-wanglu-'))await requireWangluGrant(db,name,body.classAssignmentId,body.unitId);
      const prior=await db.prepare('SELECT * FROM activity WHERE name=? AND kind=? AND event_id=?').bind(name,kind,id).first();
      if(prior){
        const stored=JSON.parse(prior.payload);
        if(stored.type!==body.type||stored.unitId!==body.unitId&&body.type!=='readingset')error('这次提交编号已用于另一份作业。',409);
        if(['reading','listening'].includes(body.type)&&(stored.trialDay||body.trialDay)&&stored.trialDay!==body.trialDay)error('练习与所选日期不符。',422);
        const week=stored.weeklyAssignmentWeek||(!stored.practiceContext?body.weeklyAssignmentWeek:null);
        const priorTask=stored.practiceContext==='independent'?null:await weeklyTask(stored.type,stored.unitId,week,env,req);
        return await attemptReceipt(prior,body,db,priorTask?(await quotaState(db,name,priorTask)).quota:null);
      }
      let trialPaper;
      if(body.planSlot!==undefined && (!/^p1-[1-9][0-9]*$/.test(body.planSlot)||!body.trialDay||body.type!=='reading'))error('专项任务编号无效。',422);
      if(body.trialDay!==undefined&&['reading','listening'].includes(body.type)){
        if(!trialStudents.includes(name)||!trialDateOK(body.trialDay,day())||body.weeklyAssignmentWeek||!(body.mode==='practice'||body.type==='reading'&&body.mode==='drill'))
          error('这项每日练习无效。',422);
        const catalog=await readingCatalog(env,req);
        const paperId=String(body.unitId).split('/')[1];
        trialPaper=body.planSlot?passage1Task(catalog,body.trialDay,paperId,body.planSlot):trialReceptive(catalog,body.trialDay)[body.type];
        if(!trialPaper||body.unitId!==trialPaper.unitId||id!==trialReceiptId(body.type,body.trialDay,paperId,body.planSlot))error('练习与所选日期不符。',422);
      }else if(id.startsWith('trial-receptive-'))error('每日练习编号无效。',422);
      const regularStudent=!outsideWeekendClass&&await classVocabularyStudent(db,name);
      const lookup=regularStudent?publishedWeekTask:weeklyTask;
      const fromClass=isBankStudent(name)&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}(:weekend)?$/.test(body.homework||'')&&
        ['writing','speaking','reading','listening','vocabulary'].includes(body.type)&&!body.weeklyAssignmentWeek&&
        !body.readingMockId&&!body.listeningMockId&&body.mode!=='mock'&&body.homework.slice(0,10)<=day();
      task=fromClass||body.classAssignmentId?null:await lookup(body.type,body.unitId,body.weeklyAssignmentWeek,env,req);
      if(!regularStudent&&body.weeklyAssignmentWeek&&!task)error('这项练习不属于指定周的作业。',422);
      if(task?.weekendKey&&outsideWeekendClass)error('请从本班作业列表打开这份作业。',403);
      if(task?.readingAssignment && body.readingAssignment!==task.readingAssignment)
        error('请从班级作业打开两篇阅读，完成后一起交卷。',422);
      payload=await verifyWork(body,env,req,name);
      if(fromClass)payload.homework=body.homework;
      if(body.zjAssignmentId!==undefined)payload.zjAssignmentId=await checkVocabularyAssignment(db,body.zjAssignmentId,payload,day());
      if(task?.questionCount){
        const answers=new Set(body.items.map(item=>String(item?.questionId)));
        if(payload.practiceSkill||payload.items?.length!==task.questionCount||payload.items.some(item=>!answers.has(item.questionId)))
          error('整篇作业的答案没有传全，请用原作答重新提交。',422);
        if(task.readingAssignment && (body.items.length!==task.questionCount||
            body.items.some(item=>typeof item.answer!=='string'||!item.answer.trim())))
          error('还有题目没答，请完成两篇阅读后再交卷。',422);
      }
      if(trialPaper){
        const requiredSlots=payload.items.flatMap(item=>item.parts||[item]);
        const submittedIds=new Set(body.items.map(item=>String(item.questionId)));
        if(payload.practiceSkill!==trialPaper.skill||payload.practiceOnly||payload.items.length!==trialPaper.questionCount||
           body.items.length!==requiredSlots.length||requiredSlots.some(i=>!i.answer?.trim()||!submittedIds.has(i.questionId))||
           body.items.some(i=>typeof i?.answer!=='string'||!i.answer.trim()))
          error('还有题目没答，请完成今天的练习后再提交。',422);
        if(body.planSlot && (measured(body.durationSec)??0)<30)error('在线作答满 30 秒才计入专项进度。',422);
        payload={...payload,trialDay:body.trialDay,practiceContext:body.planSlot?'trial-passage1':'trial-daily'};
      }else payload=task?{...payload,weeklyAssignmentWeek:task.weekKey,practiceContext:'weekly'}:{...payload,practiceContext:'independent'};
      if(payload.type!=='readingset'){
        const items=payload.items||[],graded=items.filter(i=>typeof i.correct==='boolean');
        const correct=graded.filter(i=>i.correct).length,total=graded.length;
        const seconds=measured(body.durationSec),session=measured(body.sessionDurationSec);
        payload={...payload,...(seconds===null?{}:{durationSec:seconds,durationMeasured:true}),
          ...(task?.weekendKey?{classAssignmentId:task.weekendKey}:{}),
          ...(task?.readingAssignment?{readingAssignment:task.readingAssignment}:{}),
          ...(session!==null&&(task?.readingAssignment||payload.readingMockId||payload.listeningMockId)?{sessionDurationSec:session}:{}),
          correct:total?correct:null,total,score:payload.wangluGraded?payload.wangluPercent:total?Math.round(100*correct/total):null};
        const part=payload.readingPart??payload.listeningPart;
        if(part && total===(payload.readingQuestionCount??payload.listeningQuestionCount)){
          const estimate=projectSections(payload.type,[{part,correct,total,verifiedSection:true}]);
          if(estimate)payload.sectionEstimate={...estimate,model:'section-difficulty-v1'};
        }
      }
      if(body.classAssignmentId!==undefined)payload=await verifyDailyWork(db,name,body,payload);
    }else {
      kind='review';id=text(body.id,180);const sourceId=text(body.attemptId,180),idx=Number.isSafeInteger(body.index)?body.index:-1;
      if(!id||!sourceId||!Number.isInteger(idx)||idx<0)error('错题复习记录无效',400);
      const source=await reviewSource(db,name,sourceId,idx);
      payload={attemptId:sourceId,index:idx};
      if(body.action==='retry'){
        if(!/^review-[a-zA-Z0-9-]{12,90}$/.test(id))error('重做记录编号无效。',400);
        payload={...payload,...await gradeReview(source,await reviewTask(source,req,env),body)};
        if(!payload.sawSolution){
          const since=new Date(day()+'T00:00:00+08:00').toISOString();
          const readToday=await db.prepare("SELECT 1 AS seen FROM activity WHERE name=? AND kind='review' AND created_at>=? AND json_extract(payload,'$.attemptId')=? AND json_extract(payload,'$.index')=? AND event_id<>? LIMIT 1").bind(name,since,sourceId,idx,id).first();
          payload.sawSolution=Boolean(readToday);
        }
      }else if(body.action&&body.action!=='read')error('复习操作无效。',400);
    }
    const createdAt=new Date().toISOString();
    if(payload.dailyHomeworkId){
      return await attemptReceipt(await saveDailyWork(db,name,id,createdAt,payload),body,db);
    }
    if(task){
      const result=await saveWeeklyAttempt(db,name,id,createdAt,payload,task);
      if(result.conflict)return reply(result.conflict,409);
      return await attemptReceipt(result.row,body,db,result.quota);
    }
    const [,read]=await db.batch([
      db.prepare('INSERT INTO activity(name,kind,event_id,created_at,payload) VALUES(?,?,?,?,?) ON CONFLICT(name,kind,event_id) DO NOTHING').bind(name,kind,id,createdAt,JSON.stringify(payload)),
      db.prepare('SELECT * FROM activity WHERE name=? AND kind=? AND event_id=?').bind(name,kind,id)
    ]);
    if(kind==='review'){
      const saved=JSON.parse(read.results[0].payload);
      if(saved.attemptId!==payload.attemptId||saved.index!==payload.index||saved.action!==payload.action||
        payload.action==='retry'&&(JSON.stringify(saved.answers)!==JSON.stringify(payload.answers)||saved.reason!==payload.reason))
        error('这次复习编号已用于另一份作答。',409);
    }
    return await attemptReceipt(read.results[0],body,db);
  }
  return reply({error:'没有这个接口'},404);
 }catch(e){return reply({error:e.status?e.message:'服务暂时无法读取学习记录，请重试。'},e.status||500);}
}
async function attemptReceipt(row,body,db,quota=null){
  let attempt=parseEvent(row);
  if(row.kind==='attempt'&&(attempt.dailyHomeworkId||body.classAssignmentId)&&
     (attempt.unitId!==body.unitId||attempt.type!==body.type||attempt.dailyHomeworkId!==body.classAssignmentId))
    error('这次提交编号已用于另一份作业。',409);
  if(row.kind==='attempt'&&(attempt.zjAssignmentId||body.zjAssignmentId)&&(attempt.unitId!==body.unitId||attempt.zjAssignmentId!==body.zjAssignmentId))
    error('这次提交编号已用于另一份作业。',409);
  if((attempt.readingMockId||attempt.listeningMockId)&&!Number.isFinite(attempt.sessionDurationSec)){
    const field=attempt.readingMockId?'readingMockId':'listeningMockId';
    const {results}=await db.prepare("SELECT * FROM activity WHERE name=? AND kind='attempt' AND json_extract(payload,?)=?")
      .bind(row.name,'$.'+field,attempt[field]).all();
    attempt=withResultContext(results.map(parseEvent)).find(r=>r.id===attempt.id)||attempt;
  }
  if(row.kind==='attempt'&&(attempt.type==='readingset'||body.type==='readingset')){
    if(attempt.type!==body.type||JSON.stringify(attempt.parts?.map(p=>p.attemptId))!==JSON.stringify(body.partAttemptIds))
      error('这次整卷提交编号已有不同的作答记录。',409);
  }
  const reason=row.kind==='attempt'&&resultExclusionReason(attempt);
  // Daily work has already passed verifyDailyWork. Grades and receipt of work
  // are independent. Returning 422 here would prevent the separate audio upload.
  if(reason&&((attempt.dailyHomeworkId&&body.classAssignmentId===attempt.dailyHomeworkId)||
     (isBankStudent(row.name)&&attempt.practiceContext==='independent'&&(attempt.homework||attempt.type==='speaking'&&attempt.status==='submitted'))))
    return reply({ok:true,attempt,excludedReason:reason,scoreExcluded:true,...(quota?{quota}:{})});
  if(reason){
    const retryId='retry-'+await digest(JSON.stringify([row.name,row.event_id,row.seq]));
    const error=reason==='duration'?'本次作答用时不足 30 秒，未计入成绩。请继续练习后再交。':'本次雅思分低于 2.5，未计入成绩。可以重新作答。';
    const final=quota?.limit===1&&(attempt.type!=='speaking'||attempt.recording);
    return reply({ok:false,attempt,excludedReason:reason,...(final?{}:{retryId}),...(quota?{quota}:{}),error:final?'作业已收到，本次成绩未计入统计。':error},422);
  }
  return reply({ok:true,attempt,...(quota?{quota}:{})});
}
function classPayload(data,bankClass){
  if(bankClass&&Object.hasOwn(data,'recording')){
    const {recording,...rest}=data;
    return data.type==='speaking'?{...rest,audioReceived:Boolean(recording?.bytes>0&&recording?.url)}:rest;
  }
  return data;
}
export function parseEvent(row){
  const data=JSON.parse(row.payload);
  const published=data.marking?.status==='completed'&&data.marking?.source==='teacher';
  if(!published && (row.kind==='marking'||data.marking)){
    data.marking={status:'pending'};
  }
  return {...data,seq:row.seq,id:row.event_id,kind:row.kind,name:row.name,createdAt:row.created_at};
}

async function importPrivateRows(req,db,kind){
  if(!req.headers.get('content-type')?.includes('application/json'))error('请求格式无效',415);
  if(Number(req.headers.get('content-length'))>500000)error('导入文件过大',413);
  const raw=await req.text();
  if(raw.length>500000||await digest(raw)!==importManifest.files[kind])error('导入文件与班级资料校验值不符',422);
  if(kind==='passwords')return reply(await initializePasswords(db,raw));
  const parsed=JSON.parse(raw);
  if(kind==='accounts'){
    const students=Object.entries(parsed).filter(([name])=>!isPlatformAdmin(name));
    await db.prepare(`INSERT INTO student_accounts(name,key_hash,position)
      SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),CAST(key AS INTEGER) FROM json_each(?) WHERE 1
      ON CONFLICT(name) DO UPDATE SET key_hash=excluded.key_hash,position=excluded.position`).bind(JSON.stringify(students)).run();
    return reply({ok:true,count:students.length});
  }
  await db.prepare(`INSERT INTO historical_attempts(name,unit_id,position,payload)
    SELECT json_extract(value,'$.name'),json_extract(value,'$.unitId'),CAST(key AS INTEGER),value FROM json_each(?) WHERE 1
    ON CONFLICT(name,unit_id) DO UPDATE SET payload=excluded.payload,position=excluded.position`).bind(raw).run();
  return reply({ok:true,count:parsed.length});
}

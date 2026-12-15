import {env} from 'cloudflare:workers';
import {classroomRecordAccount} from '../../../lib/classroom';
import {mainClassExclusionsJson} from '../../../lib/preview-student';
import {codesFor} from '../../../lib/marking';
import {week13ReadingScale} from '../../../public/portal/reading-report.mjs';

export const dynamic='force-dynamic';
const subjects=new Set(['reading','listening','writing','speaking','vocabulary','dictation','synonym','ideas']);
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}});
class EntryError extends Error {
  status:number;
  constructor(message:string,status=422){super(message);this.status=status;}
}
type Fields=Record<string,unknown>;
type Stored={seq:number;name:string;kind:string;event_id:string;created_at:string;payload:string};
function dateOf(value:unknown,today:string){
  if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&value<=today&&value>='1900-01-01'){
    const day=new Date(value+'T00:00:00Z');
    if(Number.isFinite(+day)&&day.toISOString().slice(0,10)===value)return value;
  }
  throw new EntryError('请填写有效的训练日期，最晚可以登记今天。');
}
function stringField(raw:unknown,label:string,limit:number,optional=false){
  if(raw==null&&optional)return '';
  if(typeof raw!=='string'||raw.trim().length>limit||(!optional&&!raw.trim()))throw new EntryError('请检查'+label+'，最多 '+limit+' 字。');
  return raw.trim();
}
function object(value:unknown):value is Fields{return Boolean(value)&&typeof value==='object'&&!Array.isArray(value);}
function scores(input:Fields,type:string,taskKind:string){
  if(input.mode==='completed')return {correct:null,total:null,score:null,marking:null};
  if(type==='speaking'||type==='writing'){
    if(input.mode!=='rubric'||!object(input.criteria))throw new EntryError('请填写完整的四项评分，或选择只记完成。');
    const submitted=input.criteria;
    const criteria=(codesFor(taskKind) as string[]).map(name=>{
      const score=submitted[name];
      if(typeof score!=='number'||score<0||score>9||!Number.isInteger(score*2))throw new EntryError('雅思四项评分均须为 0 至 9 的整数或半分。');
      return {name,score,evidence:'',suggestion:''};
    });
    const avg=criteria.reduce((sum,item)=>sum+item.score,0)/4;
    return {correct:null,total:null,score:null,marking:{criteria,avg,overall:Math.round(avg*2)/2}};
  }
  const {correct,total}=input;
  if(input.mode!=='accuracy'||typeof correct!=='number'||typeof total!=='number'||!Number.isSafeInteger(total)||!Number.isSafeInteger(correct)||total<1||total>10000||correct<0||correct>total)throw new EntryError('总题数须为 1 至 10000，答对题数须为 0 至总题数之间的整数。');
  return {correct,total,score:Math.round(1000*correct/total)/10,marking:null};
}
async function hash(value:unknown){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
function present(row:Stored){
  const payload=JSON.parse(row.payload);
  const {requestHash,...details}=payload;
  return {...details,name:row.name,id:row.event_id,seq:row.seq,kind:row.kind,createdAt:row.created_at};
}
async function readBody(req:Request){
  if(!req.headers.get('content-type')?.includes('application/json'))throw new EntryError('请使用 JSON 提交登记。',415);
  if(Number(req.headers.get('content-length'))>16000)throw new EntryError('登记内容过长。',413);
  const raw=await req.text();if(raw.length>16000)throw new EntryError('登记内容过长。',413);
  let parsed;try{parsed=JSON.parse(raw)}catch{throw new EntryError('登记格式有误。',400)}
  if(!object(parsed))throw new EntryError('登记格式有误。',400);
  return parsed;
}
async function save(req:Request,db:D1Database,actor:string,today:string){
  const data=await readBody(req);
  const name=stringField(data.name,'学生姓名',100),id=stringField(data.id,'登记编号',80);
  if(!/^[a-z\d_-]{12,80}$/i.test(id))throw new EntryError('登记编号无效，请重新打开表单。');
  const type=stringField(data.type,'训练项目',40),trainingDate=dateOf(data.date,today);
  if(!subjects.has(type))throw new EntryError('请选择支持的训练项目。');
  const taskKind=type==='writing'?data.taskKind:type==='speaking'?'speaking':'';
  if(typeof taskKind!=='string'||(type==='writing'&&!['task1','task2'].includes(taskKind)))throw new EntryError('请选择小作文或大作文。');
  const title=stringField(data.title,'练习名称',160),sourceDetail=stringField(data.source,'训练来源',120);
  const notes=stringField(data.notes,'课堂备注',1500,true),marks=scores(data,type,taskKind);
  for(const [subject,flag] of [['reading',data.readingFullSet],['listening',data.listeningFullSet]] as const){
    if(flag!=null && (typeof flag!=='boolean'||(flag && (type!==subject||data.mode!=='accuracy'||marks.total!==40))))
      throw new EntryError('阅读或听力整卷须选择对应科目，并按 40 题登记。');
  }
  const fullSet=data.readingFullSet===true||data.listeningFullSet===true;
  const readingScale=data.readingScale;
  if(readingScale!=null&&(readingScale!==week13ReadingScale||type!=='reading'||data.readingFullSet!==true))
    throw new EntryError('本卷校内估分仅适用于按 40 题登记的第 13 周完整阅读考试。');
  const examPart=data.examPart,repeat=data.repeatPart1Count;
  if(examPart!=null&&(!['reading','listening'].includes(type)||data.mode!=='accuracy'||fullSet||
     typeof examPart!=='number'||!Number.isInteger(examPart)||examPart<1||examPart>(type==='reading'?3:4)||
     marks.total==null||marks.total>=40))
    throw new EntryError('完整单段练习须选择对应科目及考段，并填写该段题数。');
  if(repeat!=null&&(repeat!==2||examPart!==1||type!=='listening'||marks.total!==20))
    throw new EntryError('两套 Part 1 须登记为听力 Part 1，共 20 题。');
  if(type==='listening'&&examPart!=null&&marks.total!==(repeat===2?20:10))
    throw new EntryError('线下听力请按一个完整 Part 的 10 题登记，两套 Part 1 请合计 20 题。');
  const scope=fullSet?[type==='reading'?'academic-reading-full':'listening-full']:examPart!=null?['section',examPart,repeat??1]:[];
  if(readingScale===week13ReadingScale)scope.push(week13ReadingScale);
  const student=await db.prepare('SELECT name FROM student_accounts WHERE name=?').bind(name).first('name');
  if(!student)throw new EntryError('班级里没有这个学生。',404);
  const registeredAt=new Date().toISOString();
  // Teachers supply a calendar day. Keep the exact entry time only in registeredAt.
  const createdAt=trainingDate;
  const canonical=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const unitKey=await hash([trainingDate,type,taskKind,canonical(title),canonical(sourceDetail),data.mode,marks.total,...scope]);
  const requestHash=await hash([name,type,trainingDate,taskKind,title,sourceDetail,notes,data.mode,marks,...scope]);
  const payload={...(data.readingFullSet===true?{readingMock:true}:{}),...(readingScale?{readingScale}:{}),...(examPart!=null?{examPart}:{}),...(repeat!=null?{repeatPart1Count:repeat}:{}),...(fullSet?{[type+'FullSet']:true}:{}),offline:true,source:'线下训练',sourceDetail,trainingDate,registeredAt,recordedBy:actor,type,taskKind,
    unitId:'offline-'+trainingDate+'-'+unitKey.slice(0,32),title,notes,items:[],mode:data.mode,status:'completed',
    correct:marks.correct,total:marks.total,score:marks.score,requestHash,
    ...(marks.marking?{marking:{...marks.marking,source:'teacher',status:'completed',reviewer:actor,summary:notes,publishedAt:registeredAt}}:{})};
  const [,read]=await db.batch([
    db.prepare("INSERT INTO activity(name,kind,event_id,created_at,payload) VALUES(?,'attempt',?,?,?) ON CONFLICT(name,kind,event_id) DO NOTHING").bind(name,id,createdAt,JSON.stringify(payload)),
    db.prepare("SELECT * FROM activity WHERE name=? AND kind='attempt' AND event_id=?").bind(name,id)
  ]);
  const saved=read.results[0] as Stored;
  if(!saved||JSON.parse(saved.payload).requestHash!==requestHash)throw new EntryError('这个编号已保存了另一份记录，请在训练清单中核对。',409);
  return reply({attempt:present(saved)});
}
async function handle(req:Request){
  try{
    const me=await classroomRecordAccount(req,env);
    if(!me.ok)return me;
    const {name,role,today}=await me.json() as {name:string;role:string;today:string};
    const db=env.DB;if(!db)return reply({error:'班级数据库暂未连接。'},503);
    if(req.method==='GET'){
      const date=dateOf(new URL(req.url).searchParams.get('date')||today,today);
      const where="kind='attempt' AND json_extract(payload,'$.offline')=1 AND json_extract(payload,'$.trainingDate')=?";
      const query=role==='admin'?db.prepare('SELECT * FROM activity WHERE name NOT IN (SELECT value FROM json_each(?)) AND '+where+' ORDER BY seq DESC').bind(mainClassExclusionsJson,date):
        db.prepare('SELECT * FROM activity WHERE name=? AND '+where+' ORDER BY seq DESC').bind(name,date);
      const {results}=await query.all<Stored>();
      return reply({date,records:results.map(present)});
    }
    if(role!=='admin')return reply({error:'仅教师可登记线下训练。'},403);
    const origin=req.headers.get('origin');
    if(origin&&origin!==new URL(req.url).origin&&req.headers.get('sec-fetch-site')!=='same-origin')return reply({error:'请求来源无效。'},403);
    return await save(req,db,name,today);
  }catch(e){return e instanceof EntryError?reply({error:e.message},e.status):reply({error:'暂时无法读取或保存线下训练，请重试。'},500);}
}
export const GET=handle;
export const POST=handle;

import {env} from 'cloudflare:workers';
import {classroomRecordAccount} from '../../../lib/classroom';
import {mockScores} from '../../../public/portal/mock-scores.mjs';
import {isPreviewStudent} from '../../../lib/preview-student';

export const dynamic='force-dynamic';

type Exam = {id:string; date:string; source:string; batch:string|null; listening:number; reading:number; writing:number; speaking:number};
type Profile = {target:number|null; exams:Array<Exam & ReturnType<typeof mockScores>>};
const sections=['listening','reading','writing','speaking'] as const;
const goals=[6,6.5,7,7.5];
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
}});

async function readProfiles(db:D1Database,admin:boolean,name:string){
  if(!admin&&isPreviewStudent(name))return {profiles:{[name]:{target:null,exams:[]}}};
  const query=db.prepare(
    'SELECT a.name, g.target FROM student_accounts a LEFT JOIN graduation_targets g ON g.name=a.name '+
    (admin?'':'WHERE a.name=? ')+'ORDER BY a.position'
  );
  const names=await (admin?query:query.bind(name)).all<{name:string;target:number|null}>();
  const profiles:Record<string,Profile>=Object.create(null);
  for(const row of names.results)profiles[row.name]={target:row.target,exams:[]};
  const tests=db.prepare(
    'SELECT name,id,date,source,batch,listening,reading,writing,speaking FROM mock_exams '+
    (admin?'':'WHERE name=? ')+'ORDER BY date DESC,seq DESC'
  );
  const {results}=await (admin?tests:tests.bind(name)).all<Exam & {name:string}>();
  for(const {name:owner,...exam} of results){
    profiles[owner]?.exams.push({...exam,...mockScores(exam)});
  }
  return {profiles};
}

function actualDate(value:unknown,today:string){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value>today)return false;
  const d=new Date(value+'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10)===value;
}
function band(value:unknown):value is number{
  return typeof value==='number' && value>=0 && value<=9 && Number.isInteger(value*2);
}
async function handle(request:Request){
  try {
    const sessionResponse=await classroomRecordAccount(request,env);
    if(!sessionResponse.ok)return sessionResponse;
    const {name,role,today}=await sessionResponse.json() as {name:string;role:string;today:string};
    const db=env.DB;
    if(!db)return respond({error:'班级数据库暂未连接。'},503);
    const admin=role==='admin';
    if(request.method==='GET')return respond(await readProfiles(db,admin,name));
    if(!admin)return respond({error:'仅教师可登记目标与模拟考试成绩。'},403);
    const origin=request.headers.get('origin');
    if(origin && origin!==new URL(request.url).origin && request.headers.get('sec-fetch-site')!=='same-origin')return respond({error:'请求来源无效。'},403);
    if(!request.headers.get('content-type')?.includes('application/json'))return respond({error:'请求格式无效。'},415);
    if(Number(request.headers.get('content-length'))>6000)return respond({error:'登记信息过长。'},413);
    const raw=await request.text();
    if(raw.length>6000)return respond({error:'登记信息过长。'},413);
    let input;
    try{input=JSON.parse(raw)}catch{return respond({error:'登记信息格式有误。'},400)}
    if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.name!=='string'||input.name.length>100)return respond({error:'请选择班级学生。'},422);
    const student=await db.prepare('SELECT name FROM student_accounts WHERE name=?').bind(input.name).first('name');
    if(!student)return respond({error:'没有找到这名学生。'},404);
    if(input.action==='target'){
      if(!goals.includes(input.target))return respond({error:'请选择 6.0、6.5、7.0 或 7.5 分的毕业目标。'},422);
      await db.prepare('INSERT INTO graduation_targets(name,target) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET target=excluded.target')
        .bind(student,input.target).run();
    }else if(input.action==='exam'){
      if(typeof input.id!=='string'||!/^[-a-z0-9]{12,80}$/i.test(input.id))return respond({error:'成绩记录编号无效。'},422);
      if(!actualDate(input.date,today))return respond({error:'请填写有效的模考日期，且不晚于今天。'},422);
      if(typeof input.source!=='string' || !input.source.trim() || input.source.trim().length>160)return respond({error:'请填写成绩来源（最多 160 字）。'},422);
      if(!sections.every(s=>band(input[s])))return respond({error:'请完整填写听、说、读、写四科成绩，每科为 0–9 分，步长 0.5。'},422);
      if(input.batch!=null && (typeof input.batch!=='string'||input.batch.trim().length>100))return respond({error:'统一模考批次最多 100 字。'},422);
      const source=input.source.trim(),batch=input.batch?.trim()||null;
      const result=await db.prepare('INSERT INTO mock_exams(name,id,date,source,batch,listening,reading,writing,speaking) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(name,id) DO NOTHING')
        .bind(student,input.id,input.date,source,batch,...sections.map(s=>input[s])).run();
      if(result.meta.changes===0){
        const saved=await db.prepare('SELECT * FROM mock_exams WHERE name=? AND id=?').bind(student,input.id).first<Exam>();
        if(!saved || saved.date!==input.date || saved.source!==source || (saved.batch||null)!==batch || sections.some(s=>saved[s]!==input[s]))return respond({error:'这份登记已保存，请刷新后核对。'},409);
      }
    }else{return respond({error:'未知登记操作。'},422)}
    return respond(await readProfiles(db,admin,name));
  }catch{return respond({error:'暂时无法读取或保存目标档案，请稍后重试。'},500)}
}
export const GET=handle;
export const POST=handle;

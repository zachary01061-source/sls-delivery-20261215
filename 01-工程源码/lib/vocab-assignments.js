import tasks from '../private/zhenjing-tasks.json';
import {mainClassExclusionsJson} from './preview-student';
const units=new Map(tasks.map(t=>[t.id,t]));
const invalid=(message,status=422)=>{throw Object.assign(new Error(message),{status});};
function validDay(day){
 if(typeof day!=='string'||!/^20\d\d-\d\d-\d\d$/.test(day))return false;
 const value=Date.parse(day+'T12:00:00Z');
 return Number.isFinite(value)&&new Date(value).toISOString().slice(0,10)===day;
}
export async function classVocabularyStudent(db,name){
 return Boolean(await db.prepare('SELECT 1 AS enrolled FROM student_accounts WHERE name=? AND name NOT IN (SELECT value FROM json_each(?))')
  .bind(name,mainClassExclusionsJson).first());
}
export async function publishVocabulary(db,actor,body){
 const day=body?.day,unit=units.get(body?.unitId);
 if(!unit||!validDay(day))invalid('请选择有效的日期和本书词组。');
 const id=day+':'+unit.id;
 const created=await db.prepare('INSERT INTO vocabulary_assignments(id,day,unit_id,assigned_by,created_at) VALUES(?,?,?,?,?) ON CONFLICT(day,unit_id) DO NOTHING')
  .bind(id,day,unit.id,actor,new Date().toISOString()).run();
 return {ok:true,id,created:created.meta.changes===1};
}
export async function checkVocabularyAssignment(db,id,payload,today){
 if(typeof id!=='string'||id.length>80||payload.type!=='vocabulary'||!units.has(payload.unitId))invalid('词汇作业编号无效。');
 const row=await db.prepare('SELECT day,unit_id FROM vocabulary_assignments WHERE id=?').bind(id).first();
 if(!row||row.unit_id!==payload.unitId)invalid('这份练习与所选作业不一致。');
 if(row.day>today)invalid('这份作业尚未开始，可以先进入教材自选练习。');
 return id;
}
export async function listVocabularyAssignments(db,actor,admin,day){
 if(!validDay(day))invalid('请选择有效日期。');
 const where=admin?'a.name IN (SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?)))':'a.name=?';
 const rows=await db.prepare(`SELECT t.id,t.day,t.unit_id,t.assigned_by,
    (SELECT count(DISTINCT a.name) FROM activity a WHERE a.kind='attempt' AND `+where+`
     AND json_extract(a.payload,'$.type')='vocabulary' AND json_extract(a.payload,'$.zjAssignmentId')=t.id
     AND json_extract(a.payload,'$.total')>0 AND json_extract(a.payload,'$._verificationCleanup') IS NULL
     AND (json_extract(a.payload,'$.durationSec') IS NULL OR json_extract(a.payload,'$.durationSec')>=30)) AS completed
    FROM vocabulary_assignments t WHERE t.day=? ORDER BY t.created_at,t.id`).bind(admin?mainClassExclusionsJson:actor,day).all();
 return {day,assignments:rows.results.map(row=>{
  const unit=units.get(row.unit_id);
  return {id:row.id,unitId:row.unit_id,title:unit.title,assignedBy:row.assigned_by,...(admin?{completedStudents:row.completed}:{done:row.completed>0})};
 })};
}

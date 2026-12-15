import {buildClassStats} from '../public/portal/class-stats.mjs';
import {hasAnalysisCohort} from '../public/portal/minimum-cohort.mjs';
import {completedSets} from '../public/portal/assignments.mjs';
import {listeningMockSets} from '../public/portal/listening-sets.mjs';
import advancedCatalog from '../public/extra-vocab/catalog.json';
import {mainClassExclusionsJson,isPreviewStudent} from './preview-student';
import {bankStudentsJson,bankTeacherClass,bankStudentClass} from './bank-access';
import {isPlatformAdmin} from './platform-admin';

// Retain question IDs for matching variants of a paper. Answer text, essays,
// feedback and audio are unnecessary for calculating a class benchmark.
const compactActivity=`SELECT a.name,a.seq,a.kind,a.event_id,a.created_at,
  json_set(json_remove(a.payload,'$.items','$.annotations','$.recording','$.submissionText',
    '$.notes','$.marking.criteria','$.marking.summary'), '$.items',
    json((SELECT json_group_array(json_object('questionId',json_extract(q.value,'$.questionId')))
     FROM json_each(a.payload,'$.items') AS q))) AS payload
  FROM activity AS a WHERE a.kind IN ('attempt','marking') AND a.name`;

export async function classGradeModel(env,req,parseEvent,bankClass=false){
  const db=env.DB;
  const rosterSql=bankClass?'SELECT value AS name FROM json_each(?)':'SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?))';
  const rosterArg=bankClass===true?bankStudentsJson:bankClass?JSON.stringify(bankClass.students):mainClassExclusionsJson;
  const belongs=' IN ('+rosterSql+')';
  const catalogRequest=new Request(new URL('/reading/catalog.json',req.url));
  const assets=env.ASSETS||env.STATIC_ASSETS;
  const [catalogResponse,tables]=await Promise.all([
    assets?assets.fetch(catalogRequest):fetch(catalogRequest),
    db.batch([
      db.prepare(rosterSql+(bankClass?' ORDER BY CAST(key AS INTEGER)':' ORDER BY position')).bind(rosterArg),
      db.prepare("SELECT json_remove(payload,'$.questions','$.skills','$.items','$.weaknesses','$.recommendations','$.notes') AS payload FROM historical_attempts WHERE name"+belongs+" ORDER BY position").bind(rosterArg),
      db.prepare(compactActivity+belongs+' ORDER BY a.seq').bind(rosterArg),
      db.prepare('SELECT name,id,date,source,batch,listening,reading,writing,speaking FROM mock_exams WHERE name'+belongs+' ORDER BY date DESC,seq DESC').bind(rosterArg)
    ])
  ]);
  if(!catalogResponse.ok)throw Error('无法读取训练目录');
  const catalog=await catalogResponse.json();
  const [roster,history,activity,exams]=tables;
  const events=activity.results.map(parseEvent),profiles=Object.create(null);
  for(const {name:owner,...exam} of exams.results){
    profiles[owner]??={exams:[]};
    profiles[owner].exams.push(exam);
  }
  return buildClassStats({
    names:roster.results.map(row=>row.name),
    history:history.results.map(row=>JSON.parse(row.payload)),
    events:[...events,...completedSets(events,catalog),...listeningMockSets(events,catalog)],
    catalog:[...catalog,...advancedCatalog],targetsData:{profiles}
  });
}
export async function gradeBenchmarks(name,env,req,parseEvent){
  if(isPreviewStudent(name)||isPlatformAdmin(name)||bankTeacherClass(name))return {benchmarks:[]};
  const model=await classGradeModel(env,req,parseEvent,bankStudentClass(name));
  return {classSize:model.names.length,benchmarks:model.groups.filter(g=>g.rows.has(name)&&hasAnalysisCohort(g.n)).map(g=>({
    key:g.comparisonKey,n:g.n,mean:g.mean,median:g.median,
    meanBand:g.meanGrade?.band??null,medianBand:g.medianGrade?.band??null
  }))};
}

import museums from '../public/reading/data/passages/28e983f8-557a-4350-9a8e-1674d4455a50.json';
import advertising from '../public/reading/data/passages/f3db54f9-62d4-414a-9061-b7966824da23.json';
import communication from '../public/reading/data/passages/8959c23e-0f51-4e9b-a35b-beb7ce87102d.json';
import {isWeek13Reading} from '../public/portal/reading-report.mjs';

const skills={paragraph_info:'段落信息匹配',sentence_fill:'句子填空题',name_match:'人物观点匹配',summary_fill:'摘要填空',summary_word:'摘要填空',tfng:'观点判断'};
const questions=[museums,advertising,communication].flatMap((paper,i)=>paper.groups.flatMap(group=>group.questions.map(q=>({paper,part:i+1,group,q}))));
function fail(message,status){throw Object.assign(Error(message),{status});}

export async function importWeek13Items(db,body){
  if(typeof body?.name!=='string'||!/^wk13-reading-[0-9a-f]{32}$/.test(body.id)||!Array.isArray(body.marks)||body.marks.length!==40)
    fail('请选择本次阅读考试的记录并提交全部40个题位。',422);
  const row=await db.prepare("SELECT seq,payload FROM activity WHERE name=? AND kind='attempt' AND event_id=?").bind(body.name,body.id).first();
  if(!row||!isWeek13Reading(JSON.parse(row.payload)))fail('未找到对应的第13周阅读考试。',404);
  const original=JSON.parse(row.payload);
  const items=questions.map(({paper,part,group,q},i)=>{
    const mark=body.marks[i],number=i+1;
    if(!mark||mark.number!==number||![true,false,null].includes(mark.correct)||
       !(mark.answer===null||typeof mark.answer==='string'&&mark.answer.length<=300))
      fail('请核对第'+number+'题的转录。',422);
    const multi=group.type==='multi';
    const options=q.options||group.options||[];
    const expected=q.answers.map(a=>{
      const caption=options.find(o=>o.value===a)?.text;
      return caption&&caption!==a?a+' · '+caption:a;
    }).join(multi?'；':' / ')+(multi?'（同组多选，顺序不限，每个选项只计一次）':'');
    const prompt=q.prompt.replace(/\*\*/g,'').replace(/^\d+(?:-\d+)?\s+/,'');
    return {number,questionId:'week13-q'+number,skill:multi?'多选题':group.type==='choice'?'单选题':skills[group.sourceType],prompt:'第'+part+'篇 · 第'+number+'题　'+prompt,
      answer:mark.answer===null?'见批改答题卡':mark.answer.trim()||'未作答',expected,correct:mark.correct,
      explanation:q.evidence?.quote?'原文定位（'+q.evidence.paragraph+'） '+q.evidence.quote:'',
      practiceUrl:'/reading/index.html#unit/'+paper.id};
  });
  const right=items.filter(q=>q.correct===true).length,pending=items.filter(q=>q.correct===null).length;
  const paperCorrect=original.paperCorrect??original.correct;
  const corrected=Math.max(right,paperCorrect);
  if(corrected>right+pending||corrected!==paperCorrect&&body.verifiedPaperScore!==paperCorrect)
    fail('请核对逐题作答和原登记的纸质成绩。',422);
  const encoded=JSON.stringify(items);
  if(original.items?.length&&JSON.stringify(original.items)!==encoded)fail('已有不同的逐题记录，请核对后再修改。',409);
  const notice={attemptId:body.id};
  const [, , confirmed]=await db.batch([
    db.prepare("UPDATE activity SET payload=json_set(payload,'$.items',json(?),'$.paperCorrect',?,'$.correct',?,'$.score',?) WHERE seq=? AND json_array_length(payload,'$.items')=0")
      .bind(encoded,paperCorrect,corrected,Math.round(1000*corrected/40)/10,row.seq),
    db.prepare("INSERT INTO activity(name,kind,event_id,created_at,payload) SELECT ?, 'attempt-items', ?, ?, ? WHERE EXISTS(SELECT 1 FROM activity WHERE seq=? AND json_extract(payload,'$.items')=?) ON CONFLICT(name,kind,event_id) DO NOTHING")
      .bind(body.name,body.id,new Date().toISOString(),JSON.stringify(notice),row.seq,encoded),
    db.prepare('SELECT payload FROM activity WHERE seq=?').bind(row.seq)
  ]);
  const saved=JSON.parse(confirmed.results[0].payload);
  if(JSON.stringify(saved.items)!==encoded||saved.correct!==corrected)fail('此记录已更新，请重新核对。',409);
  return {ok:true,correct:corrected,wrong:40-right-pending,pending};
}

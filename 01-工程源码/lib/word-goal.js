import {wordUnit,gradeWordRound} from '../public/vocab/ten-thousand-grade.mjs';
import {isExcludedResult} from '../public/portal/result-policy.mjs';

export async function getWordProgress(db,name){
  const {results}=await db.prepare(`
    SELECT json_extract(a.payload,'$.durationSec') AS durationSec,
      json_extract(a.payload,'$.durationMeasured') AS durationMeasured,
      (SELECT json_group_array(json_array(json_extract(i.value,'$.word'),json_extract(i.value,'$.correct')))
       FROM json_each(a.payload,'$.items') i) AS answers
    FROM activity a WHERE a.name=? AND a.kind='attempt' AND json_extract(a.payload,'$.unitId')=?
    ORDER BY a.seq
  `).bind(name,wordUnit).all();
  const known=new Map();
  for(const row of results){
    const attempt={type:'vocabulary',unitId:wordUnit,durationSec:row.durationSec,
      ...(row.durationMeasured===null?{}:{durationMeasured:row.durationMeasured===1})};
    if(isExcludedResult(attempt))continue;
    for(const [word,correct] of JSON.parse(row.answers))if(typeof word==='string')known.set(word,Boolean(correct));
  }
  return {owner:name,known:[...known]};
}

export async function verifyWordGoal(body,env,req){
  const url=new URL('/vocab/ten-thousand.json',req.url);
  const binding=env.ASSETS||env.STATIC_ASSETS;
  const response=await (binding?binding.fetch(new Request(url)):fetch(url));
  if(!response.ok)throw Object.assign(Error('暂时无法读取词库，请重试。'),{status:503});
  const bank=await response.json();
  try{return gradeWordRound(bank,body);}catch(e){throw Object.assign(e,{status:422});}
}

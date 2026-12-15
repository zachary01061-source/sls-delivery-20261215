import {planStart} from '../public/portal/passage1-plan.mjs';
import {trialStudents} from './preview-student';
import {isPlatformAdmin} from './platform-admin';
import {trialDateOK,shanghaiDay} from '../public/portal/trial-date.mjs';

export async function trialProgress(db,actor,url){
  const today=shanghaiDay(),day=url.searchParams.get('day')??today;
  const owner=url.searchParams.get('name');
  const admin=isPlatformAdmin(actor);
  const names=admin?(owner?[owner]:trialStudents):[actor];
  if(!names.every(name=>trialStudents.includes(name))||(!admin&&owner&&owner!==actor))
    throw Object.assign(Error('此账号无法查看该独立练习记录。'),{status:403});
  if(!trialDateOK(day,today))throw Object.assign(Error('请选择已开放的作业日期。'),{status:422});
  const {results}=await db.prepare(`SELECT name,seq,event_id AS id,
    json_extract(payload,'$.type') AS type,json_extract(payload,'$.unitId') AS unitId,
    json_extract(payload,'$.correct') AS correct,json_extract(payload,'$.total') AS total,
    json_extract(payload,'$.marking.overall') AS band,
    json_extract(payload,'$.marking.status')='completed' AS marked
    FROM activity WHERE kind='attempt' AND name IN (SELECT value FROM json_each(?))
    AND json_extract(payload,'$.trialDay')=?
    AND json_extract(payload,'$._verificationCleanup') IS NULL
    AND (json_extract(payload,'$.type')<>'speaking' OR json_extract(payload,'$.recording.url') IS NOT NULL)
    ORDER BY seq`).bind(JSON.stringify(names),day).all();
  // Accept complete submissions from the daily plan and the same drill in the library.
  // Multi-input marks count only when every printed blank has a saved answer.
  const planReceipts=today<planStart?[]:(await db.prepare(`SELECT name,event_id AS id,json_extract(payload,'$.trialDay') AS trialDay,
    json_extract(payload,'$.unitId') AS unitId,json_extract(payload,'$.total') AS total,seq
    FROM activity WHERE kind='attempt' AND name IN (SELECT value FROM json_each(?)) AND created_at>=?
    AND json_extract(payload,'$.type')='reading' AND json_extract(payload,'$.practiceSkill') IS NOT NULL
    AND json_extract(payload,'$._verificationCleanup') IS NULL AND json_extract(payload,'$.offline') IS NOT 1
    AND json_extract(payload,'$.durationSec')>=30 AND json_array_length(payload,'$.items')>0
    AND NOT EXISTS (SELECT 1 FROM json_each(payload,'$.items') item WHERE
      trim(coalesce(json_extract(item.value,'$.answer'),''))=''
      OR EXISTS (SELECT 1 FROM json_each(item.value,'$.parts') part
        WHERE trim(coalesce(json_extract(part.value,'$.answer'),''))=''))
    ORDER BY seq`).bind(JSON.stringify(names),new Date(planStart+'T00:00:00+08:00').toISOString()).all()).results;
  return {today,day,students:names.map(name=>({name,receipts:results.filter(r=>r.name===name),
    passage1:planReceipts.filter(r=>r.name===name)}))};
}

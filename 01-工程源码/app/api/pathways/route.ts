import {env} from 'cloudflare:workers';
import {classroomRecordAccount} from '../../../lib/classroom';
import {mainClassExclusionsJson,isPreviewStudent} from '../../../lib/preview-student';
import {pathways} from '../../../public/portal/pathway-catalog.mjs';

export const dynamic = 'force-dynamic';

type Selection = {action:'select'; routeId:string};
type Progress = {action:'progress'; routeId:string; stageId:string; status:'working'|'done'; note?:string};
type Change = Selection | Progress;
type Entry = Change & {id:string; seq:number; createdAt:string};
type Profile = {routeId:string|null; version:number; history:Entry[]};
type Row = {name:string; event_id:string; seq:number; created_at:string; payload:string};

const respond = (data:unknown, status=200) => Response.json(data, {status, headers:{
  'Cache-Control':'private, no-store', Vary:'Cookie', 'X-Content-Type-Options':'nosniff'
}});

class PathwayError extends Error {
  constructor(message:string, readonly status=422){super(message);}
}

async function readProfiles(db:D1Database, name:string|null) {
  const profiles:Record<string,Profile> = Object.create(null);
  const people = name === null
    ? (await db.prepare('SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?)) ORDER BY position').bind(mainClassExclusionsJson).all<{name:string}>()).results
    : [{name}];
  for (const person of people) profiles[person.name] = {routeId:null,version:0,history:[]};

  const query = name === null
    ? db.prepare("SELECT a.* FROM activity a JOIN student_accounts s ON s.name=a.name WHERE a.kind='pathway' AND a.name NOT IN (SELECT value FROM json_each(?)) ORDER BY a.seq DESC").bind(mainClassExclusionsJson)
    : db.prepare("SELECT * FROM activity WHERE kind='pathway' AND name=? ORDER BY seq DESC").bind(name);
  const {results} = await query.all<Row>();
  for (const row of results) {
    const profile = profiles[row.name];
    if (!profile) continue;
    const {baseVersion:_, ...change} = JSON.parse(row.payload) as Change & {baseVersion:number};
    if (!profile.version) {
      profile.version = row.seq;
      profile.routeId = change.routeId;
    }
    profile.history.push({...change,seq:row.seq,id:row.event_id,createdAt:row.created_at});
  }
  return {profiles};
}

async function readChange(req:Request, name:string) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin && req.headers.get('sec-fetch-site') !== 'same-origin')
    throw new PathwayError('请求来源无效。',403);
  if (!req.headers.get('content-type')?.includes('application/json'))
    throw new PathwayError('请使用 JSON 提交。',415);
  if (Number(req.headers.get('content-length')) > 10000) throw new PathwayError('记录太长。',413);
  const raw = await req.text();
  if (raw.length > 10000) throw new PathwayError('记录太长。',413);
  let body;
  try {body = JSON.parse(raw);} catch {throw new PathwayError('提交内容格式有误。',400);}
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new PathwayError('请检查提交内容。');
  if (body.accountName !== name) throw new PathwayError('账号已切换，请重新打开自己的升学项目。',403);
  const {id,baseVersion,action,routeId,stageId,status} = body;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{12,80}$/.test(id)) throw new PathwayError('记录编号无效。');
  if (!Number.isSafeInteger(baseVersion) || baseVersion < 0) throw new PathwayError('请刷新后查看当前进度。');
  const route:{id:string;stages:Goal[]}|undefined = pathways.find(item=>item.id === routeId);
  if (!route) throw new PathwayError('请选择目录中的升学项目。');
  let change:Change;
  if (action === 'select') {
    change = {action,routeId};
  } else if (action === 'progress') {
    if (!route.stages.some(stage=>stage.id === stageId)) throw new PathwayError('请选择这个项目的目标。');
    if (status !== 'working' && status !== 'done') throw new PathwayError('请选择目标的达标状态。');
    if (body.note != null && (typeof body.note !== 'string' || body.note.trim().length > 1200))
      throw new PathwayError('补充说明最多 1200 字。');
    const note = body.note?.trim();
    change = {action,routeId,stageId,status,...(note ? {note} : {})};
  } else {
    throw new PathwayError('请选择要修改的升学项目或目标。');
  }
  return {id,baseVersion,change,route};
}

type Goal = {id:string;title:string;requires?:string[]};

async function checkRequirements(db:D1Database, name:string, version:number, change:Progress, goals:Goal[]) {
  const goal = goals.find(item=>item.id === change.stageId)!;
  const checking = change.status === 'done';
  const relatedIds = checking ? (goal.requires || []) :
    goals.filter(item=>item.requires?.includes(goal.id)).map(item=>item.id);
  if (!relatedIds.length) return;

  // This snapshot is only accepted by the INSERT below if its revision is still current.
  // A retry of an earlier, successful action is instead matched by its existing event ID.
  const profile = (await readProfiles(db,name)).profiles[name];
  if (profile.version !== version || profile.routeId !== change.routeId) return;
  const latest = new Map<string,string>();
  for (const entry of profile.history) {
    if (entry.action === 'progress' && entry.routeId === change.routeId && !latest.has(entry.stageId))
      latest.set(entry.stageId,entry.status);
  }
  const blocked = relatedIds.find(id=>checking ? latest.get(id) !== 'done' : latest.get(id) === 'done');
  if (blocked) {
    const label = goals.find(item=>item.id === blocked)?.title || blocked;
    throw new PathwayError(checking ? '请先完成「'+label+'」，再勾选这个目标。' :
      '请先取消后续目标「'+label+'」的达标勾选，再修改前置目标。');
  }
}

async function handle(req:Request) {
  try {
    const session = await classroomRecordAccount(req,env);
    if (!session.ok) return session;
    const {name,role} = await session.json() as {name:string;role:string};
    const db = env.DB;
    if (!db) return respond({error:'班级数据库暂未连接。'},503);
    if (req.method === 'GET') {
      const requested = new URL(req.url).searchParams.get('name');
      if (role !== 'admin') {
        if (requested !== null && requested !== name) return respond({error:'仅能查看本人的升学项目。'},403);
        return respond(await readProfiles(db,name));
      }
      if (requested !== null && !isPreviewStudent(requested) &&
          !await db.prepare('SELECT name FROM student_accounts WHERE name=?').bind(requested).first())
        return respond({error:'没有找到这名学生。'},404);
      return respond(await readProfiles(db,requested));
    }
    if (role !== 'student') return respond({error:'请用学生本人账号选择升学项目或勾选目标。'},403);
    const {id,baseVersion,change,route} = await readChange(req,name);
    if (change.action === 'progress') await checkRequirements(db,name,baseVersion,change,route.stages);
    const payload = JSON.stringify({...change,baseVersion});

    // The version and active route checks share the insert's SQLite snapshot.
    // After a lost response an identical request still finds its original row.
    const insert = db.prepare(`
      INSERT INTO activity(name,kind,event_id,created_at,payload)
      SELECT ?, 'pathway', ?, ?, ?
      FROM (SELECT COALESCE(MAX(seq),0) AS version FROM activity WHERE name=? AND kind='pathway') current
      LEFT JOIN activity last ON last.seq=current.version
      WHERE current.version=?
        AND CASE WHEN ?='select'
            THEN json_extract(last.payload,'$.routeId') IS NOT ?
            ELSE json_extract(last.payload,'$.routeId') IS ? END
      ON CONFLICT(name,kind,event_id) DO NOTHING
    `).bind(name,id,new Date().toISOString(),payload,name,baseVersion,change.action,change.routeId,change.routeId);
    const [, matched] = await db.batch([
      insert, db.prepare("SELECT payload FROM activity WHERE name=? AND kind='pathway' AND event_id=?").bind(name,id)
    ]);
    const saved = matched.results[0] as {payload:string}|undefined;
    if (!saved) throw new PathwayError('项目或目标状态已更新，请刷新核对后再保存。',409);
    if (saved.payload !== payload) throw new PathwayError('该记录编号已用于其他内容，请重新核对。',409);
    return respond(await readProfiles(db,name));
  } catch (error) {
    if (error instanceof PathwayError) return respond({error:error.message},error.status);
    return respond({error:'暂时无法读取或保存升学项目，请稍后重试。'},500);
  }
}

export const GET = handle;
export const POST = handle;

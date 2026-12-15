import {env} from 'cloudflare:workers';
import {classroomRecordAccount} from '../../../../lib/classroom';
import {s12Bank,s12Teacher} from '../../../../lib/bank-access';
import {singleRange} from '../../../../lib/http-range';
export const dynamic='force-dynamic';
const fail=(msg:string,status:number)=>Response.json({error:msg},{status,headers:{'Cache-Control':'no-store'}});
async function handle(req:Request){
 const url=new URL(req.url),id=decodeURIComponent(url.pathname.split('/').pop()||'');
 if(!/^[a-zA-Z0-9_-]{1,180}$/.test(id))return fail('录音编号无效',400);
 const current=await classroomRecordAccount(req,env);
 if(!current.ok)return current;
 const {role,name}=await current.json() as {name:string,role:string};
 const db=env.DB!,bucket=env.BUCKET!,post=req.method==='POST';
 if(post&&!req.headers.has('X-SLS-Page-Account')&&req.headers.has('Sec-Fetch-Mode'))return fail('请刷新题页，以确认录音所属账号。',428);
 if(post&&(role==='admin'||name===s12Teacher))return fail('请用学生账号提交',403);
 const seq=Number(url.searchParams.get('entry'));
 const byId="SELECT * FROM activity WHERE seq=? AND event_id=? AND kind='attempt'";
 const stmt=name===s12Teacher
   ?db.prepare(byId+" AND name IN (SELECT value FROM json_each(?))").bind(seq,id,JSON.stringify(s12Bank.students))
   :role==='admin'?db.prepare(byId).bind(seq,id):db.prepare("SELECT * FROM activity WHERE name=? AND event_id=? AND kind='attempt'").bind(name,id);
 const row=await stmt.first<{payload:string,seq:number,name:string}>();if(!row)return fail('未找到这次作答',404);
 const data=JSON.parse(row.payload);if(data._verificationCleanup)return fail('未找到这次作答',404);if(data.type!=='speaking')return fail('这项作业不含口语录音',400);
 const recorded=data.recording;
 if(post){
  if(req.headers.get('origin')&&new URL(req.headers.get('origin')!).host!==url.host && req.headers.get('sec-fetch-site')!=='same-origin')return fail('请求来源无效',403);
  const mime=(req.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
  const ext:Record<string,string>={'audio/webm':'webm','audio/mp4':'m4a','audio/ogg':'ogg','audio/wav':'wav','audio/mpeg':'mp3'};
  if(!ext[mime])return fail('不支持这个录音格式',415);
  // Some browsers and proxies stream a Blob without a Content-Length header.
  // Count bytes as they arrive. Enforce the same limit even for chunked uploads.
  const limit=mime==='audio/wav'?10485760:5242880;
  const declared=req.headers.get('Content-Length');
  if(declared!==null&&Number(declared)>limit)return fail('录音超过上传大小限制',413);
  const reader=req.body?.getReader();
  if(!reader)return fail('没有收到录音，请重新上传。',400);
  const chunks:Uint8Array[]=[];
  let size=0;
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>limit){void reader.cancel().catch(()=>{});return fail('录音超过上传大小限制',413);}
   chunks.push(value);
  }
  if(!size||(declared!==null&&Number(declared)!==size))return fail('未收到完整录音',400);
  const bytesIn=new Uint8Array(size);
  let at=0;
  for(const chunk of chunks){bytesIn.set(chunk,at);at+=chunk.byteLength;}
  const buf=bytesIn.buffer;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('');
  if(recorded)return recorded.sha256===hash?new Response(null,{status:204}):fail('这次作答已有录音',409);
  const weekly=/^(?:speaking-week|trial-speaking)-\d{4}-\d{2}-\d{2}$/.test(data.unitId);
  if(weekly&&data.durationMeasured&&data.durationSec<30)return fail('请先完成至少 30 秒的口语作答。',422);
  const file={url:'/api/recordings/'+encodeURIComponent(id)+'?entry='+row.seq,mime,ext:ext[mime],bytes:size,sha256:hash};
  const objectKey='submissions/'+row.seq+'/'+hash;
  await bucket.put(objectKey,buf,{httpMetadata:{contentType:mime},sha256:hash});
  // Persist one immutable winner. Inspect it inside the same D1 transaction.
  const slot="name=? AND kind='attempt' AND json_extract(payload,'$.type')='speaking' AND json_extract(payload,'$.unitId')=? AND json_extract(payload,'$.recording.url') IS NOT NULL AND json_extract(payload,'$._verificationCleanup') IS NULL AND coalesce(json_extract(payload,'$.offline'),0)=0 AND seq<>?";
  const guard=weekly?' AND NOT EXISTS (SELECT 1 FROM activity WHERE '+slot+')':'';
  const outcomes=await db.batch([
   db.prepare("UPDATE activity SET payload=json_set(payload,'$.recording',json(?)) WHERE seq=? AND json_extract(payload,'$.recording') IS NULL AND json_extract(payload,'$._verificationCleanup') IS NULL"+guard).bind(JSON.stringify(file),row.seq,...(weekly?[row.name,data.unitId,row.seq]:[])),
   db.prepare("INSERT OR IGNORE INTO activity(name,kind,event_id,created_at,payload) SELECT name,'recording',event_id,?,json_object('attemptId',event_id,'recording',json_extract(payload,'$.recording')) FROM activity WHERE seq=? AND json_extract(payload,'$.recording.sha256')=? AND json_extract(payload,'$._verificationCleanup') IS NULL").bind(new Date().toISOString(),row.seq,hash),
   db.prepare("SELECT json_extract(payload,'$.recording.sha256') AS winner FROM activity WHERE seq=? AND json_extract(payload,'$._verificationCleanup') IS NULL").bind(row.seq)
  ]);
  const winner=(outcomes[2].results[0] as {winner?:string}|undefined)?.winner;
  if(winner!==hash){
    // A different immutable winner (or a deleted attempt) can never point at this staged key.
    await bucket.delete(objectKey);
    if(weekly&&!winner){
      const existing=await db.prepare('SELECT event_id AS id FROM activity WHERE '+slot+' ORDER BY seq LIMIT 1').bind(row.name,data.unitId,row.seq).first<{id:string}>();
      if(existing)return Response.json({error:'这份口语作业已有录音。',code:'weekly_limit',quota:{type:'speaking',unitId:data.unitId,weekKey:data.weekKey,used:1,remaining:0,limit:1,lastAttemptId:existing.id,bestAttemptId:null,pendingAttemptId:null}},{status:409,headers:{'Cache-Control':'no-store'}});
    }
    return winner?fail('这次作答已有另一段录音',409):fail('未找到这次作答',404);
  }
  return new Response(null,{status:204});
 }
 if(!recorded)return fail('这次作答没有提交录音',404);
 const bytes=recorded.bytes,etag='"'+recorded.sha256+'"';
 const headers=new Headers({'Content-Type':recorded.mime,'Content-Length':String(bytes),'Cache-Control':'private, no-store','Vary':'Cookie','Accept-Ranges':'bytes','ETag':etag,'X-Content-Type-Options':'nosniff'});
 const requested=req.headers.get('Range'),ifRange=req.headers.get('If-Range');
 const range=requested&&(!ifRange||ifRange===etag)?singleRange(requested,bytes):undefined;
 if(range===null)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes,'Cache-Control':'private, no-store'}});
 const key='submissions/'+row.seq+'/'+recorded.sha256;
 const object=req.method==='HEAD'?await bucket.head(key):await bucket.get(key,range?{range}:undefined);
 if(!object||object.size!==bytes)return fail('录音暂时无法读取',503);
 if(range){headers.set('Content-Range','bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+bytes);headers.set('Content-Length',String(range.length));}
 return new Response(req.method==='HEAD'?null:(object as R2ObjectBody).body,{status:range?206:200,headers});
}
export const GET=handle;
export const HEAD=handle;
export const POST=handle;

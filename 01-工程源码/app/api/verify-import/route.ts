import {env} from 'cloudflare:workers';
import {PREVIEW_STUDENT} from '../../../lib/preview-student';
import {classroom} from '../../../lib/classroom';
export const dynamic='force-dynamic';

// This cleanup can only act on the reserved synthetic acceptance-test ID.
export async function POST(req:Request) {
  const url=new URL(req.url);
  const session=await classroom(new Request(new URL('/api/me',url),{headers:req.headers}),env);
  if(!session.ok||((await session.json()) as {role:string}).role!=='admin')return new Response(null,{status:403});
  const origin=req.headers.get('origin');
  if(origin&&new URL(origin).origin!==url.origin&&req.headers.get('sec-fetch-site')!=='same-origin')return new Response(null,{status:403});
  const {id,scope}=await req.json() as {id:string;scope?:string};
  if(typeof id!=='string'||id.length>180)return new Response(null,{status:403});
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!=='a1718d243f60678e8bd0d3081d54f475e2e739e1dcaf59131ac1aa6dbd0ddff5')return new Response(null,{status:403});
  const db=env.DB!;
  if(scope==='pathways'){
    // Only the two reserved pathway receipts in the separate demonstration account.
    await db.prepare("DELETE FROM activity WHERE name=? AND kind='pathway' AND event_id IN (?,?)")
      .bind(PREVIEW_STUDENT,id+'-route-choice',id+'-route-note').run();
    return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
  }
  // Keep the rows for a resumable purge when R2 is temporarily unavailable.
  const state=await db.batch([
    db.prepare("UPDATE activity SET payload=json_set(payload,'$._verificationCleanup',1) WHERE kind='attempt' AND event_id=?").bind(id),
    db.prepare("SELECT seq FROM activity WHERE kind='attempt' AND event_id=? AND json_extract(payload,'$._verificationCleanup')=1").bind(id)
  ]);
  let removed=0;
  for(const row of state[1].results as {seq:number}[]){
    const prefix='submissions/'+row.seq+'/';
    for(;;){
      const page=await env.BUCKET!.list({prefix,limit:500});
      if(!page.objects.length)break;
      await env.BUCKET!.delete(page.objects.map(x=>x.key));
      removed+=page.objects.length;
      if(!page.truncated)break;
    }
  }
  await db.batch([
    db.prepare("DELETE FROM activity WHERE kind IN ('marking','recording','review') AND json_extract(payload,'$.attemptId')=?").bind(id),
    db.prepare("DELETE FROM activity WHERE kind='attempt' AND event_id=? AND json_extract(payload,'$._verificationCleanup')=1").bind(id)
  ]);
  return new Response(null,{status:204,headers:{'Cache-Control':'no-store','X-Probe-Media-Removed':String(removed)}});
}

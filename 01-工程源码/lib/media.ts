import {wangluPageAllowed} from './wanglu';
import lexicon from '../private/zhenjing-media.json';
import {singleRange} from './http-range';
import manifest from '../private/media-manifest.json';
import listeningManifest from '../private/listening-media-manifest.json';
import { classroom } from './classroom';
import { wordClipResponse } from './word-clips';

type Asset = { bytes:number; mime:string; sha256:string; source:string; access:string };
const assets:Record<string,Asset> = {...manifest,...listeningManifest,...lexicon};
const error = (message:string,status:number,extra:HeadersInit={}) => Response.json({error:message},{status,headers:{'Cache-Control':'no-store','Vary':'Cookie',...extra}});

export async function media(request:Request,env:Cloudflare.Env) {
  try {
    const url=new URL(request.url);
    const current=await classroom(new Request(new URL('/api/me',url),{headers:request.headers}),env);
    if (!current.ok) return current;
    const actor=await current.json() as {role:string;name:string;bankPreviewTeacher?:boolean};
    const key=url.pathname.slice('/api/media/'.length).replace(/\/$/,'');
    const clip=/^vocab\/clips\/w(\d{2})-(\d{2})\.(?:m4a|wav)$/.exec(key);
    if(clip)return wordClipResponse(request,env.BUCKET,clip[1],Number(clip[2])-1,singleRange);
    if (!Object.prototype.hasOwnProperty.call(assets,key)) return error('没有该项课程资料',404);
    const info=assets[key], bucket=env.BUCKET;
    if(info.access==='wanglu-review'&&request.method!=='PUT'&&actor.role!=='admin'&&actor.role!=='teacher'&&!actor.bankPreviewTeacher){
      if(!env.DB)return error('成绩数据库暂未连接',503);
      if(!await wangluPageAllowed(env.DB,actor.name,key))return error('没有该项课程资料',404);
    }
    if(info.access==='student-attempt'&&actor.bankPreviewTeacher)return error('没有该项课程资料',404);
    if(info.access==='student-attempt' && actor.role!=='admin'){
      if(!env.DB)return error('成绩数据库暂未连接',503);
      const entryId=/^exams\/week13-responses\/([a-z0-9-]+)\.jpg$/.exec(key)?.[1];
      const own=entryId && await env.DB.prepare(
        "SELECT 1 FROM activity WHERE name=? AND kind='attempt' AND event_id=? AND json_extract(payload,'$.offline')=1 AND json_extract(payload,'$.readingScale')='week13-hard-v1'"
      ).bind(actor.name,entryId).first();
      if(!own)return error('没有该项课程资料',404);
    }
    if (!bucket) return error('课程资源存储尚未连接',503);
    const storageKey='classroom/v1/'+info.sha256;
    const etag='"'+info.sha256+'"';
    const headers=new Headers({'Content-Type':info.mime,'Cache-Control':'private, no-store','Vary':'Cookie','Content-Length':String(info.bytes),'ETag':etag,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'});
    const listening=Object.hasOwn(listeningManifest,key);
    if(listening)headers.set('Cache-Control','private, max-age=86400');
    if(request.method==='PUT') {
      if(actor.role!=='admin') return error('仅管理员可以同步课程资源',403);
      const origin=request.headers.get('Origin');
      if(origin && new URL(origin).origin!==url.origin && request.headers.get('Sec-Fetch-Site')!=='same-origin') return error('请求来源无效',403);
      if(request.headers.get('X-Content-SHA256')!==info.sha256 || Number(request.headers.get('Content-Length'))!==info.bytes || !request.body) return error('资源校验信息与目录不符',422);
      const bytes=await request.arrayBuffer();
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      if(bytes.byteLength!==info.bytes || actual!==info.sha256) return error('文件内容与指定资源不匹配',422);
      const old=await bucket.head(storageKey);
      if(old && old.size===info.bytes && old.customMetadata?.sha256===info.sha256) return new Response(null,{status:204,headers:{'ETag':etag,'Cache-Control':'no-store'}});
      await bucket.put(storageKey,bytes,{sha256:info.sha256,httpMetadata:{contentType:info.mime},customMetadata:{sha256:info.sha256}});
      return new Response(null,{status:204,headers:{'ETag':etag,'Cache-Control':'no-store'}});
    }
    const rangeHeader=request.headers.get('Range');
    const ifRange=request.headers.get('If-Range');
    const hasRange=Boolean(rangeHeader && (!ifRange || ifRange===etag));
    const range=hasRange?singleRange(rangeHeader!,info.bytes):undefined;
    if(hasRange&&!range) return error('请求范围超出文件长度',416,{'Content-Range':'bytes */'+info.bytes});
    const object=request.method==='HEAD'?await bucket.head(storageKey):await bucket.get(storageKey,range?{range}:undefined);
    if(!object&&listening)return new Response(null,{status:307,headers:{Location:info.source,'Cache-Control':'no-store'}});
    if(!object||object.size!==info.bytes||object.customMetadata?.sha256!==info.sha256) return error('该课程资源尚未同步',404);
    if(request.headers.get('If-None-Match')===etag) {
      if('body' in object) await (object as R2ObjectBody).body.cancel();
      headers.delete('Content-Length');return new Response(null,{status:304,headers});
    }
    if(range){headers.set('Content-Range','bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+info.bytes);headers.set('Content-Length',String(range.length));}
    const body=request.method==='HEAD'?null:(object as R2ObjectBody).body;
    return new Response(body,{status:range?206:200,headers});
  } catch {
    return error('课程资料读取或校验失败，请重试。',503);
  }
}

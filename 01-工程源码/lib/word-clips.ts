import chapterData from '../private/word-clip-index.json';
import manifest from '../private/media-manifest.json';
import {chapterPronunciation} from '../public/vocab/chapter-pronunciation.mjs';

const chapterIndex:Record<string,string>=chapterData;
const tracks:Record<string,{bytes:number;sha256:string}>=manifest;
type Entry=[number,number,string];
const cache=new Map<string,Promise<Entry[]>>();
function base64(text:string){
  return Uint8Array.from(atob(text),s=>s.charCodeAt(0));
}
function chapter(id:string){
  let result=cache.get(id);
  if(!result){
    const data=base64(chapterIndex[id]);
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    result=new Response(stream).json() as Promise<Entry[]>;
    cache.set(id,result);
  }
  return result;
}
type Slice={offset:number;length:number};
export async function wordClipResponse(
  request:Request,bucket:R2Bucket|undefined,chapterId:string,wordIndex:number,
  singleRange:(header:string,size:number)=>Slice|null,
){
  const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store',Vary:'Cookie'}});
  if(!chapterIndex[chapterId]||wordIndex<0)return missing();
  const entry=(await chapter(chapterId))[wordIndex];
  if(!entry)return missing();
  if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{Allow:'GET, HEAD','Cache-Control':'no-store'}});
  function fallback(){
    const path=chapterPronunciation('w'+chapterId+'-'+String(wordIndex+1).padStart(2,'0'));
    if(!path)return missing();
    return new Response(null,{status:307,headers:{Location:new URL(path,request.url).href,'Cache-Control':'private, no-store',Vary:'Cookie'}});
  }
  if(!bucket)return fallback();
  const [sourceOffset,payloadSize,encodedHeader]=entry;
  const prefix=base64(encodedHeader),size=prefix.length+payloadSize;
  const asset=tracks['vocab/audio/'+chapterId+'.m4a'];
  const etag='"m4a1-'+asset.sha256+'-'+sourceOffset+'-'+payloadSize+'"';
  const headers=new Headers({'Content-Type':'audio/mp4','Accept-Ranges':'bytes','Cache-Control':'private, no-store',Vary:'Cookie',ETag:etag,'X-Content-Type-Options':'nosniff'});
  const requested=request.headers.get('Range'),ifRange=request.headers.get('If-Range');
  const partial=!!requested&&(!ifRange||ifRange===etag);
  const slice=partial?singleRange(requested!,size):{offset:0,length:size};
  if(!slice){headers.set('Content-Range','bytes */'+size);return new Response(null,{status:416,headers});}
  if(request.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers});
  const start=slice.offset,end=start+slice.length,bodyStart=Math.max(start,prefix.length);
  const needsAudio=request.method!=='HEAD'&&end>bodyStart;
  const key='classroom/v1/'+asset.sha256;
  let object:R2ObjectBody|R2Object|null;
  try{
    object=needsAudio?await bucket.get(key,{range:{offset:sourceOffset+bodyStart-prefix.length,length:end-bodyStart}}):await bucket.head(key);
  }catch{return fallback();}

  if(!object||object.size!==asset.bytes||object.customMetadata?.sha256!==asset.sha256)return fallback();
  headers.set('Content-Length',String(slice.length));
  if(partial)headers.set('Content-Range','bytes '+start+'-'+(end-1)+'/'+size);
  let output:Uint8Array<ArrayBuffer>|null=null;
  if(request.method!=='HEAD'){
    output=new Uint8Array(slice.length);
    if(start<prefix.length)output.set(prefix.subarray(start,Math.min(end,prefix.length)));
    if(needsAudio){
      try{
        const payload=new Uint8Array(await (object as R2ObjectBody).arrayBuffer());
        if(payload.length!==end-bodyStart)return fallback();
        output.set(payload,bodyStart-start);
      }catch{return fallback();}
    }
  }
  return new Response(output,{status:partial?206:200,headers});
}

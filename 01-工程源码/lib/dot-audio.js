// The recorder produces PCM WAV. Split on sample frames and give each excerpt a playable WAV header.
export function audioExcerpt(buffer,mime,part){
  const data=new Uint8Array(buffer),view=new DataView(buffer);
  const tag=i=>String.fromCharCode(...data.subarray(i,i+4));
  let rate=0,align=0;
  if(data.length>=44&&tag(0)==='RIFF'&&tag(8)==='WAVE'){
    for(let i=12;i+8<=data.length;){
      const type=tag(i),size=view.getUint32(i+4,true),start=i+8;
      if(start+size>data.length)break;
      if(type==='fmt '&&size>=16&&view.getUint16(start,true)===1){
        rate=view.getUint32(start+8,true);align=view.getUint16(start+12,true);
      }
      if(type==='data'&&rate&&align){
        const bytes=Math.max(align,Math.floor(Math.min(rate*align*12,384000)/align)*align);
        const offset=bytes*part;
        if(offset>=size)throw Error('录音分段编号无效。');
        const copy=data.slice(0,start+Math.min(size-offset,bytes)),out=new DataView(copy.buffer);
        copy.set(data.subarray(start+offset,start+offset+copy.length-start),start);
        out.setUint32(4,copy.length-8,true);out.setUint32(i+4,copy.length-start,true);
        return {bytes:copy,mime:'audio/wav',parts:Math.ceil(size/bytes)};
      }
      i=start+size+(size%2);
    }
  }
  if(!data.length||mime==='audio/wav'&&(data.length<44||tag(0)!=='RIFF'||tag(8)!=='WAVE'))throw Error('原录音格式不完整。');
  if(part!==0)throw Error('此录音只有一个文件。');
  return {bytes:data,mime,parts:1};
}
export function audioBase64(bytes){
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
}

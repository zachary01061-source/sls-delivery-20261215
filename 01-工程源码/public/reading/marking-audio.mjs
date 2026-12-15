const prepared=new WeakMap();
async function convert(source){
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Context||!Offline)throw Error('浏览器无法准备评分音频，请使用支持录音的浏览器重试。');
  const ctx=new Context();
  let decoded;
  try{decoded=await ctx.decodeAudioData(await source.arrayBuffer());}catch{throw Error('无法读取录音，请重新录制或换一个音频文件。');}
  finally{await ctx.close().catch(()=>{});}
  if(!Number.isFinite(decoded.duration)||decoded.duration<=0||decoded.duration>300)throw Error('每份评分录音最长 5 分钟。');
  const rate=16000,frames=Math.ceil(decoded.duration*rate);
  const offline=new Offline(1,frames,rate),node=offline.createBufferSource();
  node.buffer=decoded;node.connect(offline.destination);node.start(0);
  const pcm=(await offline.startRendering()).getChannelData(0),size=pcm.length*2;
  const buffer=new ArrayBuffer(44+size),v=new DataView(buffer);
  const label=(index,name)=>{for(let i=0;i<name.length;i++)v.setUint8(index+i,name.charCodeAt(i));};
  label(0,'RIFF');v.setUint32(4,36+size,true);label(8,'WAVE');label(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);label(36,'data');v.setUint32(40,size,true);
  for(let i=0;i<pcm.length;i++){const x=Math.max(-1,Math.min(1,pcm[i]));v.setInt16(44+2*i,Math.round(x*(x<0?32768:32767)),true);}
  return new Blob([buffer],{type:'audio/wav'});
}
export async function recordedSeconds(source){
  const wav=await markingAudio(source);
  return Math.floor((wav.size-44)/(16000*2));
}
export async function markingAudio(source){
  if(!source?.size||source.size>5*1024*1024)throw Error('原录音须在 5 MiB 以内。');
  if(!prepared.has(source))prepared.set(source,convert(source));
  try{return await prepared.get(source);}catch(error){prepared.delete(source);throw error;}
}

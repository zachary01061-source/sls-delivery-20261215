const storeName='pending';
let opening;
function open(){
  if(!opening)opening=new Promise((resolve,reject)=>{
    const request=indexedDB.open('sls-speaking-drafts',1);
    request.onupgradeneeded=()=>request.result.createObjectStore(storeName);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  }).catch(error=>{opening=null;throw error;});
  return opening;
}
async function transaction(mode,run){
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,mode),req=run(tx.objectStore(storeName));
    tx.oncomplete=()=>resolve(req?.result);
    tx.onabort=()=>reject(tx.error||Error('无法保存本机录音'));
  });
}
export const pendingRecording=owner=>transaction('readonly',s=>s.get(owner));
export const saveRecording=(owner,record)=>transaction('readwrite',s=>s.put(record,owner));
export const forgetRecording=(owner,version)=>transaction('readwrite',s=>{
  const get=s.get(owner);
  get.onsuccess=()=>{if(get.result?.version===version)s.delete(owner);};
});

// Carry forward time spent in the visible exercise when a student reopens a draft.
export function practiceClock(storage,key,active=()=>true){
  let elapsed=0,since=null,closed=false;
  try{const value=Number(storage.getItem(key));if(Number.isFinite(value)&&value>0)elapsed=value;}catch{}
  function pause(){
    if(since===null)return;
    elapsed+=Math.max(0,performance.now()-since);since=null;
    try{storage.setItem(key,String(Math.round(elapsed)));}catch{}
  }
  function sync(){pause();if(!closed&&!document.hidden&&active())since=performance.now();}
  function close(){
    pause();closed=true;document.removeEventListener('visibilitychange',sync);
    window.removeEventListener('pagehide',pause);window.removeEventListener('pageshow',sync);
  }
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',pause);window.addEventListener('pageshow',sync);sync();
  return {sync,seconds(){sync();return Math.floor(elapsed/1000);},close,finish(){close();try{storage.removeItem(key);}catch{}}};
}

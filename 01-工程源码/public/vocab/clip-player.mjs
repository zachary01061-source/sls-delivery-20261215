// Word clips are independent recordings; playback never depends on seeking a chapter file.
export {chapterPronunciation as chapterClip} from './chapter-pronunciation.mjs';

export function createClipPlayer(){
  let active=null;
  function stop(message=''){
    if(!active)return;
    const {audio,button,notice,label,text,timeout}=active;
    active=null;
    clearTimeout(timeout);
    audio.onended=audio.onerror=audio.onplaying=null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    button.textContent=text;
    if(label===null)button.removeAttribute('aria-label');else button.setAttribute('aria-label',label);
    button.removeAttribute('data-playing');
    button.setAttribute('aria-pressed','false');
    notice.textContent=message;
  }
  function toggle(src,button,notice){
    const same=active?.button===button;
    stop();
    if(same)return;
    const audio=new Audio();
    const state={audio,button,notice,label:button.getAttribute('aria-label'),text:button.textContent,timeout:null};
    active=state;
    button.dataset.playing='';
    button.setAttribute('aria-label','停止播放');
    button.setAttribute('aria-pressed','true');
    button.textContent=button.id==='play'?'■':'■ 停止';
    notice.textContent='正在载入音频…';
    const fail=()=>{if(active===state)stop('未能播放，请点播放键重试。');};
    state.timeout=setTimeout(fail,30000);
    audio.onplaying=()=>{if(active===state){clearTimeout(state.timeout);notice.textContent='正在播放';}};
    audio.onended=()=>{if(active===state)stop('播放完毕，可以再听一遍。');};
    audio.onerror=fail;
    // Start directly from the tap so browsers that require a user gesture can play it.
    audio.src=src;
    audio.play().catch(fail);
  }
  return {stop,toggle};
}

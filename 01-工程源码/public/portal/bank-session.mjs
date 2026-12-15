import {applyBankClass,classLogin} from './bank-brand.mjs';
let originalAccount;
async function bindClass(response,expected){
  if(!expected)return;
  const data=await response.clone().json();
  if(invalidation||expected!==owner)return;
  originalAccount=data.user||data;
  applyBankClass(originalAccount);
}

// A page keeps the account that originally opened it. This identifier is only a
// consistency check; the HttpOnly login cookie still determines access.
const header='X-SLS-Page-Account';
const eventKey='sls.bank.active-account.v1';
const changedMessage='浏览器已切换账号，请在新页面继续作答。';
let owner,initial,invalidation=false,check,channel;
let signInSignal=0,concealed=false;

function hidePage(hidden){
  if(hidden)document.documentElement.style.setProperty('visibility','hidden','important');
  else document.documentElement.style.removeProperty('visibility');
}

// Keep a recorded answer in this tab while the original student signs back in.
// Only a verified match to the page's original account may reveal the form again.
let signInDialog;
function holdForLogin(){
  if(!owner||!document.querySelector('#g-work[data-assignment][data-skill="speaking"]'))return false;
  if(signInDialog)return true;
  concealed=true;hidePage(true);
  document.querySelectorAll('audio,video').forEach(media=>media.pause());
  const dialog=document.createElement('dialog');
  signInDialog=dialog;
  dialog.style.cssText='visibility:visible;max-width:min(26rem,88vw);padding:1.5rem;border:0;border-radius:1rem;color:#143f34';
  dialog.innerHTML='<h2>请重新登录</h2><p>请保留这一页，在新窗口用原学生账号登录。再回到这里，继续提交录音。</p><p><a class="btn primary" href="/portal/" target="_blank" rel="noopener">打开班级登录</a> <button class="btn secondary" type="button">我已登录</button></p>';
  const login=classLogin(originalAccount);
  if(login)dialog.querySelector('a').href=login;
  dialog.addEventListener('cancel',e=>e.preventDefault());
  dialog.querySelector('button').onclick=()=>recheck(false);
  document.body.append(dialog);dialog.showModal();
  return true;
}
function leaveStalePage(){
  if(!invalidation){
    invalidation=true;
    signInDialog?.remove();signInDialog=null;
    hidePage(true);
    document.querySelectorAll('audio,video').forEach(media=>media.pause());
    // A private deep link (for example an old receipt or an ongoing exam)
    // must not be reopened under the incoming account.
    const home=location.pathname.startsWith('/portal/')||new URLSearchParams(location.search).has('classAssignment')?'/portal/':'/portal/?practice=bank#library';
    location.replace(home);
  }
  return Error(changedMessage);
}

function announce(value,force=false){
  let different=true;
  try{
    different=localStorage.getItem(eventKey)!==value;
    if(different)localStorage.setItem(eventKey,value);
  }catch{}
  if(different||force)channel?.postMessage(value);
}

function responseOwner(response){
  if(response.status===401)return '';
  const value=response.headers.get(header);
  if(!response.ok||!value||!/^[a-f0-9]{64}$/.test(value))throw Error('暂时无法确认题库账号，请刷新重试。');
  return value;
}

async function readSession(){
  return globalThis.fetch('/api/me',{credentials:'same-origin',cache:'no-store'});
}

function initialSession(){
  if(!initial)initial=readSession().then(async response=>{
    const value=responseOwner(response);
    if(owner===undefined){owner=value;announce(value);}
    else if(owner!==value)throw leaveStalePage();
    await bindClass(response,value);
    return response;
  }).catch(error=>{initial=null;throw error;});
  return initial;
}

function recheck(conceal){
  if(invalidation||owner===undefined)return;
  if(conceal){signInSignal++;concealed=true;hidePage(true);}
  if(check)return check;
  const signal=signInSignal,expected=owner;
  check=readSession().then(response=>{
    if(signal!==signInSignal||expected!==owner)return;
    if(response.status===401&&holdForLogin())return;
    if(responseOwner(response)!==expected)leaveStalePage();
    else if(!invalidation){signInDialog?.remove();signInDialog=null;concealed=false;hidePage(false);}
  }).catch(()=>{
    // Keep previously bound offline practice available after a focus event.
    // A sign-in signal from a different account requires positive confirmation.
    if(!concealed&&!invalidation)hidePage(false);
  }).finally(()=>{
    check=null;
    if(signal!==signInSignal&&!invalidation)void recheck(false);
  });
  return check;
}

if(typeof window!=='undefined'){
  try{channel=new BroadcastChannel(eventKey);channel.onmessage=e=>{if(e.data!==owner)void recheck(true);};}catch{}
  window.addEventListener('storage',e=>{if(e.key===eventKey&&e.newValue!==owner)void recheck(true);});
  window.addEventListener('focus',()=>void recheck(false));
  window.addEventListener('pageshow',e=>{if(e.persisted)void recheck(true);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void recheck(false);});
  // Detect session changes from old clients and plain form redirects if both
  // windows stay visible and the browser disallows cross-window notifications.
  setInterval(()=>{if(!document.hidden)void recheck(false);},15000);
}

export async function bankFetch(input,options={}){
  if(typeof window==='undefined')return globalThis.fetch(input,options);
  const request=input instanceof Request?input:null;
  const url=new URL(request?.url||input,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return globalThis.fetch(input,options);
  if(invalidation)throw Error(changedMessage);
  const method=(options.method||request?.method||'GET').toUpperCase();
  const signingIn=url.pathname==='/api/login'&&method==='POST';
  const signingOut=url.pathname==='/api/logout'&&method==='POST';
  const sessionRead=url.pathname==='/api/me'&&method==='GET';
  if(!signingIn&&owner===undefined){
    const response=await initialSession();
    if(sessionRead)return response.clone();
  }
  if(invalidation)throw Error(changedMessage);
  const expected=owner;
  const headers=new Headers(options.headers||request?.headers);
  if(expected&&!signingIn)headers.set(header,expected);
  const response=await globalThis.fetch(input,{...options,headers});
  if(invalidation||response.headers.has('X-SLS-Account-Changed'))throw leaveStalePage();
  if(expected&&response.status===401&&holdForLogin())throw Error('请用原账号登录后重试。');
  if(signingIn&&response.ok){
    owner=responseOwner(response);initial=null;announce(owner,true);
    await bindClass(response,owner);
  }else if(signingOut&&response.ok){
    owner='';initial=null;announce('',true);
    originalAccount=null;applyBankClass(null);
  }else if(expected!==owner||(expected&&response.status===401)){
    throw leaveStalePage();
  }else if(sessionRead&&responseOwner(response)!==expected){
    throw leaveStalePage();
  }
  return response;
}

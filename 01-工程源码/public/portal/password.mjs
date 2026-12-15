import {bankFetch as fetch} from './bank-session.mjs';
const get=id=>document.getElementById(id);
const form=get('password-form'),status=get('status'),sel=get('person');
async function api(path,body){
  const opts={cache:'no-store'};
  if(body!==undefined)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const response=await fetch('/api/'+path,opts);
  if(response.status===401){location.replace('/portal/');throw Error('请先登录。')}
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'请求失败，请重试。');
  return data;
}
try{
  const me=await api('me'),admin=me.role==='admin';
  const accounts=admin?await api('password-accounts'):null;
  const names=new Set([me.name,...(accounts?.names||[])]);
  for(const name of names){
    const label=accounts?.previewAccounts?.includes(name)?name+'（测试账号）':name;
    sel.add(new Option(label,name));
  }
  get('selection').hidden=!admin;
  get('owner').textContent=me.name;
  status.textContent=admin?'选择要重置密码的账号，并输入你自己的当前密码。':'';
  form.hidden=false;
  form.onsubmit=async event=>{
    event.preventDefault();
    const owner=sel.value,pw=get('new').value;
    if(pw!==get('repeat').value){status.textContent='两次输入的新密码不一致。';return}
    const btn=form.querySelector('button');btn.disabled=true;
    try{
      await api('password',{name:owner,currentPassword:get('current').value,newPassword:pw});
      form.reset();status.textContent=owner+' 的新密码已保存。';
    }catch(e){status.textContent=e.message;}
    finally{btn.disabled=false;}
  };
}catch(e){status.textContent=e.message;}

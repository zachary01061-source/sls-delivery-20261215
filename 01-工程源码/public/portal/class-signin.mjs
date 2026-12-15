import {classLoginLinks} from './bank-destination.mjs?v=20261207-class-teacher';

export function classSignIn(form){
  const name=form.elements.namedItem('name'),password=form.elements.namedItem('password');
  const heading=form.querySelector('h2'),intro=form.querySelector('.muted'),submit=form.querySelector('button');
  const selector=document.createElement('div');
  selector.className='bank-class-select';
  selector.innerHTML='<label>其他班级入口<select aria-label="选择学生或教师入口"><option value="student">学生</option><option value="teacher">教师</option></select></label><nav class="bank-class-signin" aria-label="选择自己的班级"></nav>';
  const title=new URLSearchParams(location.search).has('practice')?'进入考试题库':heading.textContent;
  const nav=selector.querySelector('nav'),role=selector.querySelector('select');
  intro.after(selector);
  let selected='',preferredRole='student';
  const michelle=()=>name.value.trim().toLowerCase()==='michelle';
  function update(){
    const teacher=michelle();
    role.value=teacher?'teacher':preferredRole;
    const selectedKey=role.value+':'+teacher;
    if(selected===selectedKey)return;
    selected=selectedKey;
    role.disabled=teacher;
    heading.textContent=teacher?'Michelle，请选择班级':title;
    intro.textContent=teacher?'用所选班级的教师账号进入题库。':'可用本站账号登录，或选择所在班级进入题库。';
    nav.replaceChildren(...classLoginLinks(location.search,location.hash,role.value).map(({label,href})=>{
      const a=document.createElement('a');a.href=href;a.textContent=label;return a;
    }));
    password.closest('label').hidden=teacher;
    password.required=!teacher;
    submit.hidden=teacher;
    if(teacher)form.querySelector('.formerror').textContent='';
  }
  role.addEventListener('change',()=>{preferredRole=role.value;update();});
  for(const event of ['input','change','focusin','animationstart'])form.addEventListener(event,update);
  window.addEventListener('pageshow',update,{once:true});
  form.noValidate=true;
  update();
  return ()=>{
    update();
    if(michelle()){nav.querySelector('a')?.focus();return false;}
    return form.reportValidity();
  };
}

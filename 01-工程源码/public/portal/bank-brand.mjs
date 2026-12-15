import {validHomeworkKey,withHomework} from './bank-destination.mjs';

// Only a successful account response supplies the class. URL parameters
// describe the homework view, never which class the visitor belongs to.
const classrooms=new Map([
  ['25-16','https://sls2516growth.b-cdn.net/portal/'],
  ['25-S1/2','https://sls25s12growth.b-cdn.net/portal/']
]);
export function classNameFor(account){
  if(classrooms.has(account?.growthClass))return account.growthClass;
  if(!account?.name||account.dailyPractice||account.bankOnly||account.bankPreviewTeacher||account.scopedTeacher)return 'SLS';
  return '25-17';
}
export function returnToClass(account,search=location.search){
  const home=classrooms.get(account?.growthClass);
  if(!home)return '';
  const key=new URLSearchParams(search).get('homework');
  return home+(validHomeworkKey(key)?'?homework='+encodeURIComponent(key):'');
}
export function classLogin(account,search=location.search){
  const home=classrooms.get(account?.growthClass);
  if(!home)return '';
  const target=withHomework('/reading/#library',new URLSearchParams(search).get('homework'));
  return home+'?'+new URLSearchParams({open:'bank',dest:target});
}

let label='SLS',originalTitle;
export function bankTitle(title){return title+' · '+label;}
export function applyBankClass(account){
  if(typeof document==='undefined'||!document.documentElement)return;
  label=classNameFor(account);
  const home=returnToClass(account);
  originalTitle??=document.title;
  document.title=originalTitle.includes('SLS')?originalTitle.replace('SLS',label):bankTitle(originalTitle);
  document.documentElement.dataset.bankClass=label;
  for(const span of document.querySelectorAll('[data-class-label]'))span.textContent=label;
  if(!home)return;
  for(const link of document.querySelectorAll('[data-class-home]')){
    link.href=home;
    link.setAttribute('aria-label','返回 '+label+' 成长站');
    if(link.hasAttribute('data-class-return'))link.textContent='返回 '+label+' 成长站';
  }
}

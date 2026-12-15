import {hasBankHome} from '../portal/study-access.mjs';
const paths={vocab:'/vocab/index.html','extra-vocab':'/extra-vocab/index.html'};

export function weeklyVocabQuery(params){
  const week=params.get('week');
  return /^\d{4}-\d{2}-\d{2}$/.test(week||'')?'?week='+week:'';
}

function options(page,source){
  const values=new URLSearchParams();
  function add(name,pattern){
    const value=source.get(name);
    if(value&&pattern.test(value))values.set(name,value);
  }
  if(page==='vocab'){
    add('chapter',/^(?:0?[1-9]|[1-5]\d|6[0-4])$/);
    add('mode',/^(?:dictation|test)$/);
    add('scope',/^mistakes$/);
    add('words',/^w\d{2}-\d{2,3}(?:,w\d{2}-\d{2,3}){0,11}$/);
  }else{
    add('group',/^[a-z][a-z0-9-]{0,45}$/);
    add('batch',/^[1-9]\d{0,2}$/);
    add('mode',/^(?:cards|test|dictation)$/);
    add('week',/^\d{4}-\d{2}-\d{2}$/);
  }
  return values;
}
export function vocabDestination(page,source){
  if(!Object.hasOwn(paths,page))return null;
  const params=options(page,source);
  return paths[page]+(params.size?'?'+params:'');
}
export function vocabSignIn(page){
  if(!Object.hasOwn(paths,page))return;
  const params=options(page,new URLSearchParams(location.search));
  params.set('practice',page);
  location.replace('/portal/index.html?'+params);
}

export function setVocabularyHome(user){
  if(!hasBankHome(user))return;
  for(const link of document.querySelectorAll('header a[href="/"]')){
    link.href='/trial/index.html#bank';
    link.setAttribute('aria-label','返回自选题库');
    if(link.classList.contains('home'))link.textContent='返回自选题库 ↗';
    if(link.classList.contains('school-home'))link.querySelector('span').textContent='返回自选题库';
  }
}

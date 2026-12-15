import {isListeningPartOne,trialReadingSkills} from '../portal/trial-scope.mjs';

export function renderTrialLibrary(catalog,subject,{shell,esc,icon,resumeBar}){
 const listening=subject==='listening';
 const title=listening?'听力 Part 1':'阅读填空专项';
 const entries=catalog.filter(p=>p.file&&p.questionCount>0&&(listening?isListeningPartOne(p):p.type==='reading'&&trialReadingSkills(p).length));
 const skills=listening?[]:[...new Set(entries.flatMap(trialReadingSkills))].sort();
 const options=skills.map(s=>'<option>'+esc(s)+'</option>').join('');
 shell('<section class="bank-browser" data-trial-library><header class="bank-masthead"><div class="bank-heading"><span class="bank-emblem">'+icon(listening?'headphones':'book')+'</span><div><h1>'+title+'</h1><p>'+(listening?'选择一段对话，听录音作答。':'选择篇目和填空类型，直接练习这一组原题。')+'</p></div></div></header>'+resumeBar()+'<div class="bank-controls"><div class="bank-filter-body"><div class="bank-search-line"><label class="bank-search">'+icon('search')+'<input type="search" data-trial-search placeholder="搜索篇名或剑雅卷号" aria-label="搜索篇名或剑雅卷号"></label>'+(listening?'':'<select data-trial-skill aria-label="填空题型"><option value="">全部填空题型</option>'+options+'</select>')+'</div></div></div><div data-trial-results></div></section>');
 const root=document.querySelector('[data-trial-library]'),results=root.querySelector('[data-trial-results]'),search=root.querySelector('[data-trial-search]'),select=root.querySelector('[data-trial-skill]');
 let page=0;
 function render(){
  const needle=search.value.toLocaleLowerCase().trim(),chosen=select?.value;
  const rows=entries.filter(p=>(!chosen||trialReadingSkills(p).includes(chosen))&&(!needle||[p.title,p.titleCn,p.id,edition(p)].some(x=>String(x||'').toLocaleLowerCase().includes(needle))));
  const size=15;page=Math.max(0,Math.min(page,Math.ceil(rows.length/size)-1));
  const list=rows.slice(page*size,(page+1)*size).map(p=>{
   const buttons=listening?'<a class="bank-start" href="#unit/'+esc(p.id)+'">开始练习</a>':trialReadingSkills(p).filter(s=>!chosen||chosen===s).map(s=>'<a class="bank-start" href="#drill/'+esc(p.id)+'/'+encodeURIComponent(s)+'">'+esc(s)+'</a>').join(' ');
   return '<article class="bank-item catalog-row"><div class="bank-item-copy"><h2 class="bank-title">'+esc(p.title)+'</h2>'+(p.titleCn&&p.titleCn!==p.title?'<p class="bank-cn">'+esc(p.titleCn)+'</p>':'')+'<div class="bank-detail">'+esc(edition(p))+(listening?' · '+p.questionCount+' 题':'')+'</div></div><div class="bank-item-actions">'+buttons+'</div></article>';
  }).join('');
  const pages=Math.ceil(rows.length/size);
  const paging=pages>1?'<nav class="bank-paging" aria-label="题库分页"><span>第 '+(page+1)+' / '+pages+' 页</span><div><button class="page-button" data-prev '+(!page?'disabled':'')+' aria-label="上一页">‹</button> <button class="page-button" data-next '+(page+1>=pages?'disabled':'')+' aria-label="下一页">›</button></div></nav>':'';
  results.innerHTML='<div class="bank-result-head"><h2>练习目录</h2><span role="status">'+rows.length+(listening?' 段':' 篇')+'</span></div>'+(list?'<div class="bank-list">'+list+'</div>':'<div class="bank-empty">'+(entries.length?'没有符合当前筛选的练习。':'当前没有可用练习。')+'</div>')+paging;
 }
 function edition(p){
  const c=/^cambridge-(\d+)-test-(\d+)-/.exec(p.id);
  return c?'剑雅 '+c[1]+' · Test '+c[2]:'真题';
 }
 search.oninput=()=>{page=0;render()};
 if(select)select.onchange=()=>{page=0;render()};
 results.onclick=e=>{if(e.target.closest('[data-prev],[data-next]')){page+=e.target.closest('[data-prev]')?-1:1;render();root.scrollIntoView({block:'start'});}};
 render();
}

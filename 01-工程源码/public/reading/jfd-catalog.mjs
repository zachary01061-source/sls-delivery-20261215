const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const parts=[1,2,3,4];

/** Build this collection from the same listening index used by the native bank. */
export function jfdCatalog(entries){
  const volumes=new Map(),ids=new Set();
  for(const meta of entries||[]){
    const source=meta?.jfd6||meta?.jfd7;
    if(!source)continue;
    const {volume,test,part}=source;
    if(meta.subject!=='listening'||!Number.isInteger(volume)||volume<1||!Number.isInteger(test)||test<1||!parts.includes(part)||meta.part!==part||ids.has(meta.id))throw Error('九分达人目录中的题目编号不一致。');
    ids.add(meta.id);
    if(!volumes.has(volume))volumes.set(volume,{volume,tests:new Map()});
    const book=volumes.get(volume);
    if(!book.tests.has(test))book.tests.set(test,{test,parts:[]});
    const paper=book.tests.get(test);
    if(paper.parts.some(row=>row.part===part))throw Error('九分达人目录出现重复 Part。');
    paper.parts.push(meta);
  }
  return [...volumes.values()].sort((a,b)=>a.volume-b.volume).map(book=>({...book,tests:[...book.tests.values()].sort((a,b)=>a.test-b.test).map(test=>({...test,parts:test.parts.sort((a,b)=>a.part-b.part)}))}));
}

export function jfdPartReady(meta){
  return Boolean(meta&&meta.subject==='listening'&&meta.status==='ready'&&meta.questionCount===10&&parts.includes(meta.part)&&meta.audio?.status==='ready'&&meta.audio?.src&&Number.isFinite(meta.audio.durationSeconds)&&meta.audio.durationSeconds>0&&!['missing','pending','failed'].includes(meta.audioStatus));
}

export function jfdTestReady(test){
  return Boolean(test?.parts?.length===4&&parts.every(part=>test.parts.filter(meta=>meta.part===part).length===1)&&test.parts.every(jfdPartReady));
}

export function jfdSelection(books,route='jfd'){
  const match=/^jfd(?:\/(\d+)(?:\/(\d+))?)?$/.exec(String(route).replace(/^#/,''));
  if(!match)return {book:null,test:null};
  const book=match[1]?books.find(row=>row.volume===Number(match[1])):books[0];
  const test=book&&(match[2]?book.tests.find(row=>row.test===Number(match[2])):book.tests[0]);
  return {book:book||null,test:test||null};
}

const shortTitle=meta=>String(meta.title||'').replace(/^九分达人听力\d+\s*·\s*Test\s*\d+\s*·\s*Part\s*\d+\s*·\s*/i,'');

/** Only collection navigation lives here; the host owns exams, accounts and receipts. */
export function createJfdUI(host){
  let root=null,revision=0,busy=false;
  function styles(){
    if(document.querySelector('link[data-jfd-catalog-style]'))return;
    const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./jfd-catalog.css?v=20261209',import.meta.url).href;link.dataset.jfdCatalogStyle='true';document.head.append(link);
  }
  function partCard(meta){
    const ready=jfdPartReady(meta);
    return `<article class="jfd-part-card"><div class="bank-part" data-part="${meta.part}"><span>PART</span><b>${meta.part}</b></div><div class="jfd-part-copy"><h3>${esc(shortTitle(meta))}</h3>${meta.titleCn?'<p>'+esc(meta.titleCn)+'</p>':''}<p>${meta.questionCount} 题 · ${esc((meta.types||[]).join(' · '))}</p><p class="panel-note">原音 ${Math.ceil((meta.audio?.durationSeconds||0)/60)} 分钟</p><div class="jfd-part-actions">${ready?`<a class="btn secondary small" href="#unit/${esc(meta.id)}">开始 Part ${meta.part}</a>`:'<span class="bank-unavailable">题目或原音待补齐</span>'}${host.printPaperLink?.([meta.id])||''}</div></div></article>`;
  }
  function render(route='jfd'){
    const current=++revision;busy=false;styles();
    const books=jfdCatalog(host.getEntries()),selected=jfdSelection(books,route),{book,test}=selected;
    const tests=books.flatMap(book=>book.tests),sections=tests.flatMap(test=>test.parts),ready=jfdTestReady(test);
    host.shell(`<div class="bank-browser jfd-browser" data-jfd-catalog><header class="bank-masthead"><div class="bank-heading"><span class="bank-emblem">${host.icon?.('headphones')||''}</span><div><h1>九分达人听力</h1><p>按 Test 练习整套听力，也可以单独完成一个 Part。</p></div></div><div class="bank-numbers"><dl><div><dt>完整 Test</dt><dd>${tests.filter(jfdTestReady).length}</dd></div><div><dt>听力部分</dt><dd>${sections.length}</dd></div><div><dt>答题位</dt><dd>${sections.reduce((sum,row)=>sum+row.questionCount,0)}</dd></div></dl></div></header>${host.resumeBar?.()||''}<section class="bank-controls jfd-controls" aria-label="选择卷册与 Test"><div class="bank-collections">${books.map(row=>`<a class="bank-tab" href="#jfd/${row.volume}/${row.tests[0]?.test||1}" ${row===book?'aria-current="page"':''}>九分达人 ${row.volume}<span>${row.tests.length} 套</span></a>`).join('')}<a class="bank-import" href="#listening">全部听力题库</a></div>${book?`<nav class="jfd-test-tabs" aria-label="Test">${book.tests.map(row=>`<a href="#jfd/${book.volume}/${row.test}" ${row===test?'aria-current="page"':''}>Test ${row.test}</a>`).join('')}</nav>`:''}</section>${test?`<section class="jfd-selected-test"><header class="section-heading"><div><h2>九分达人 ${book.volume} · Test ${test.test}</h2><p>4 个 Part · 40 题 · 原音总时长加 2 分钟检查时间</p></div><div class="jfd-set-actions"><button class="btn primary" type="button" data-jfd-start ${ready?'':'disabled'}>${ready?'开始整套听力':'题目或原音待补齐'}</button>${host.printPaperLink?.(test.parts.map(row=>row.id),'整套打印')||''}</div></header><div class="jfd-part-grid">${test.parts.map(partCard).join('')}</div><p class="panel-note jfd-test-note">按题库现有方式计时、保存答案和提交成绩。交卷后可重听原音，并逐题核对参考答案。</p></section>`:'<section class="panel bank-empty"><h2>这套题目暂未收录</h2><p>请选择已收录的卷册与 Test。</p></section>'}</div>`);
    root=document.querySelector('[data-jfd-catalog]');
    const view=root;
    root?.querySelector('[data-jfd-start]')?.addEventListener('click',async event=>{
      const button=event.currentTarget;
      if(busy||!ready||current!==revision||view!==root)return;
      busy=true;button.disabled=true;button.textContent='正在准备试卷…';
      try{await host.startExam(test.parts.map(meta=>meta.id),'mock');}
      catch(error){if(current===revision)host.toast?.(error.message||'暂时无法开始，请重新打开。');}
      finally{if(current===revision){busy=false;if(button.isConnected){button.disabled=false;button.textContent='开始整套听力';}}}
    });
  }
  return {render,destroy(){revision++;root=null;busy=false;}};
}

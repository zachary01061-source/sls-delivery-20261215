import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {hasBankHome} from '../portal/study-access.mjs';
import {weeklyQuota,savedAttempt,settledAttempt} from '../portal/weekly-receipt.mjs';
import { reviewGroups, reviewList } from './schedule.mjs';

import {practiceClock} from '../portal/practice-clock.mjs';

const main = document.querySelector('#pairs');
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);
const courseSource = id => /^synonym-\d{2}$/.test(id);
const readView = () => ['all', 'groups'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'week';
const fold = value => value.normalize('NFKC').toLowerCase().replace(/[‘’]/g,"'").replace(/\s+/g, ' ').trim();
const perPage = 30;
function sourceUrl(id) {
  return '/reading/index.html#unit/' + encodeURIComponent(id);
}
async function request(path, body) {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: body ? {'Content-Type':'application/json'} : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (response.status === 401) {
    const params = new URLSearchParams({practice:'paraphrases'});
    if (readView() !== 'week') params.set('view', readView());
    location.replace('/portal/?' + params);
    throw Error('请先登录。');
  }
  if (!response.ok) {const data=await response.json().catch(()=>({}));throw Object.assign(Error(data.error||'读取失败，请重试。'),{...data});}
  return response.json();
}
function csvCell(value) {
  const s = String(value);
  return '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"';
}
function exportCsv(rows) {
  const data = [['表达','对应说法','中文释义'], ...rows.map(r => [r.left, r.right, r.sense || ''])];
  const url = URL.createObjectURL(new Blob(['\uFEFF',data.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=(document.documentElement.dataset.bankClass||'SLS').replace('/','-')+'同义替换.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

async function start() {
  const user = await request('/api/me');
  const [book, ids, week, history] = await Promise.all([
    request('table.json'), request('weekly-ids.json'), request('/api/week'), request('/api/attempts')
  ]);
  const byId = new Map([...book.rows, ...(book.archived || [])].map(r => [r.id,r]));
  const unitId = 'paraphrases-' + week.weekKey;
  const teacher = user.role === 'admin';
  const receiptRow = history.attempts.find(r => r.unitId === unitId) || (!teacher && await savedAttempt((await weeklyQuota('synonym',unitId,week.weekKey))?.lastAttemptId));
  const assigned = reviewList(ids, week.weekKey);
  const selected = reviewGroups(ids, receiptRow?.reviewIds?.length ? receiptRow.reviewIds : assigned);
  const weekly = selected.map(id => byId.get(id));
  if (weekly.some(r => !r)) throw Error('本周词表正在更新，请稍后刷新。');
  let done = Boolean(receiptRow), busy = false, view = readView(), page = 0, query = '', filter = 'all';
  const storageKey = unitId + '-' + user.name;
  let saved = {};
  try {saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};} catch {}
  const checked = new Set(done ? selected : reviewGroups(ids, Array.isArray(saved.ids) ? saved.ids : []).filter(id => selected.includes(id)));
  let receipt = saved.receipt&&!history.excludedIds?.includes(saved.receipt)?saved.receipt:crypto.randomUUID();
  const clock=practiceClock(localStorage,storageKey+':time',()=>view==='week'&&!teacher&&!done);
  const searchIndex = new Map(book.rows.map(r => [r.id, fold([
    r.left, r.right,r.sense || '', ...r.refs.flatMap(([,,lhs,rhs]) => [lhs || '', rhs || ''])
  ].join('\n'))]));
  const courses = Object.keys(book.sources).filter(courseSource).sort();
  const rowsByCourse = new Map(courses.map(id=>[id,book.rows.filter(r=>r.course && r.refs.some(([source])=>source===id))]));
  function save() {
    try {localStorage.setItem(storageKey, JSON.stringify({ids:[...checked],receipt}));} catch {}
  }
  function matching() {
    const terms = fold(query).split(' ').filter(Boolean);
    return book.rows.filter(r => (filter !== 'course' || r.course) && (filter !== 'bank' || r.refs.some(([id])=>!courseSource(id))) &&
      terms.every(t=>searchIndex.get(r.id).includes(t)));
  }
  function item(r) {
    const terms=r.course?r.right.split(' / '):[r.right];
    const control=view==='week' ? '<label class="pp-check"><input type="checkbox" data-id="'+r.id+'" aria-label="已复习 '+escape(r.left)+'" '+
      (checked.has(r.id)?'checked ':'')+(done||teacher||busy?'disabled':'')+'>已复习</label>' : '';
    return '<li class="pp-item"><div class="pp-prompt"><strong lang="en">'+escape(r.left)+'</strong>' +
      (r.sense?'<span class="pp-sense">'+escape(r.sense)+'</span>':'')+'</div><div class="pp-matches">'+
      terms.map(t=>'<span lang="en">'+escape(t)+'</span>').join('')+ '</div>'+control+'</li>';
  }
  function renderResults() {
    const panel=main.querySelector('#results');
    if (view==='groups') {
      panel.innerHTML='<ul class="pp-groups">'+courses.map(id=>{
        const rows=rowsByCourse.get(id),title=book.sources[id].replace(/^同义替换\s*\d+\s*·?\s*/,'');
        return '<li><a href="'+sourceUrl(id)+'"><span class="pp-group-no">第 '+Number(id.slice(-2))+' 组　·　'+rows.length+' 道</span><strong lang="en">'+escape(title)+'</strong><span class="pp-arrow" aria-hidden="true">→</span></a></li>';
      }).join('')+'</ul>';return;
    }
    const all=view==='week'?weekly:matching(), pages=Math.max(1,Math.ceil(all.length/perPage));
    page=Math.min(Math.max(page,0),pages-1);
    const subset=all.slice(page*perPage,(page+1)*perPage);
    const footer=view==='week'
      ? '<span id="count">'+checked.size+' / '+selected.length+' 组已复习</span>'+(teacher?'<span>教师预览</span>':done?'<span>本周已提交</span>':'<button class="pp-primary" id="submit" '+(checked.size!==selected.length||busy?'disabled':'')+'>'+(busy?'正在提交…':'提交本周复习')+'</button>')
      : '<span>共 '+all.length.toLocaleString()+' 组'+(all.length?'　·　第 '+(page+1)+' / '+pages+' 页':'')+'</span>'+(pages>1?'<div><button data-step="-1" '+(page?'':'disabled')+'>上一页</button><button data-step="1" '+(page+1<pages?'':'disabled')+'>下一页</button></div>':'');
    panel.innerHTML=(subset.length?'<ul class="pp-items '+(view==='week'?'pp-week':'')+'">'+subset.map(item).join('')+'</ul>':'<p class="pp-empty">没有找到对应表达，试试英文词组或中文释义。</p>')+'<footer>'+footer+'</footer>';
  }
  function renderView() {
    view=readView();clock.sync();page=0;
    main.querySelectorAll('nav a').forEach(a=>{if(a.dataset.view===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    main.querySelector('#state').textContent='';
    main.querySelector('#filters').innerHTML=view==='week'?'<p>本周从 '+escape(week.weekKey)+' 开始，共 '+weekly.length+' 组。逐组复习后提交。</p>':
      view==='groups'?'<p>按课堂清单分组练习。每题写出一种对应表达，交卷后可核对答案。</p>':
      '<div class="pp-filters"><label>搜索表达<input type="search" id="search" placeholder="输入英文或中文释义"></label>'+
      '<label>表达范围<select id="category"><option value="all">全部表达</option><option value="course">课内清单</option><option value="bank">题目中的表达</option></select></label><button id="export">导出当前结果</button></div>';
    if(view==='all'){main.querySelector('#search').value=query;main.querySelector('#category').value=filter;}
    renderResults();
  }
  main.innerHTML='<a class="pp-back" href="/portal/#assign">← 每周任务</a><header><h1>同义替换</h1></header><nav aria-label="同义替换"><a data-view="week" href="#week">本周复习</a><a data-view="all" href="#all">表达总表</a><a data-view="groups" href="#groups">分组练习</a></nav><section id="filters"></section><section id="results" aria-label="表达与练习"></section><p role="status" id="state"></p>';
  if(hasBankHome(user)){
    const back=main.querySelector('.pp-back');
    back.href='/trial/index.html#bank';
    back.textContent='← 返回自选题库';
  }
  addEventListener('hashchange',renderView);
  main.addEventListener('input',e=>{
    if(e.target.id==='search'){query=e.target.value;page=0;renderResults();}
  });
  main.addEventListener('change',e=>{
    const el=e.target;
    if(el.id==='category'){filter=el.value;page=0;renderResults();}
    if(el.dataset.id&&!done&&!teacher&&!busy){
      if(el.checked)checked.add(el.dataset.id);else checked.delete(el.dataset.id);
      save();main.querySelector('#count').textContent=checked.size+' / '+selected.length+' 组已复习';
      main.querySelector('#submit').disabled=checked.size!==selected.length;
    }
  });
  main.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='export'){exportCsv(matching());return;}
    if(b.dataset.step){page+=Number(b.dataset.step);renderResults();main.querySelector('#filters').scrollIntoView({block:'start'});return;}
    if(b.id!=='submit'||done||busy||teacher||checked.size!==selected.length)return;
    busy=true;save();renderResults();
    try {
      await request('/api/attempts',{id:receipt,unitId,durationSec:clock.seconds(),type:'synonym',title:'本周同义替换复习',status:'submitted',accountName:user.name,reviewIds:assigned,items:[]});
      done=true;clock.finish();main.querySelector('#state').textContent='已同步到教师后台。';
    } catch(err) {
      try{if(await settledAttempt(err)){done=true;clock.finish();main.querySelector('#state').textContent='本周复习已提交。';return;}}catch(failure){err=failure;}
      if(err.retryId){receipt=err.retryId;save();}main.querySelector('#state').textContent=err.message;}
    finally {busy=false;renderResults();}
  });
  renderView();
}
start().catch(err=>{main.textContent=err.message;});

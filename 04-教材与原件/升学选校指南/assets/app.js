'use strict';
document.addEventListener('DOMContentLoaded', () => {
  const root = document.body.dataset.root || '';
  const navigation = document.querySelector('.top nav');
  if (navigation && !navigation.querySelector('a[href$="recommend.html"]')) {
    const finder = document.createElement('a');
    finder.href = root + 'recommend.html';
    finder.textContent = '选校推荐';
    navigation.firstElementChild.after(finder);
  }
  const key = 'legloro-new-high-programmes-v1';
  const records = window.guideRecords || [];
  const directory = new Map(records.map(record => [record.id, record]));
  const get = id => document.getElementById(id);
  let selected = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) selected = [...new Set(saved.filter(x => typeof x === 'string' && /^[a-z0-9-]+$/.test(x) && (!records.length || directory.has(x))))].slice(0, 4);
  } catch (_) {}
  const announce = message => document.querySelectorAll('.memo').forEach(el => el.textContent = message);
  function updateSelection() {
    document.querySelectorAll('[data-count]').forEach(el => el.textContent = selected.length);
    document.querySelectorAll('[data-save]').forEach(button => {
      const on = selected.includes(button.dataset.save);
      button.classList.toggle('picked', on);
      button.setAttribute('aria-pressed', String(on));
      button.textContent = on ? '已加入对比' : '加入对比';
    });
    if (get('comparebox')) drawComparison();
  }
  function persist() {
    try { localStorage.setItem(key, JSON.stringify(selected)); }
    catch (_) { announce('本浏览器限制保存，对比可在允许本地存储的浏览器中使用。'); }
    updateSelection();
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-copy')) {
      try { await navigator.clipboard.writeText(location.href);announce('已复制本专业页链接。'); }
      catch (_) { announce('可复制浏览器地址栏中的网址分享本页。'); }
      return;
    }
    if (button.hasAttribute('data-print')) { window.print(); return; }
    if (button.dataset.remove) {
      selected = selected.filter(id => id !== button.dataset.remove);
      persist(); return;
    }
    const id = button.dataset.save;
    if (!id) return;
    if (selected.includes(id)) {
      selected = selected.filter(x => x !== id);
      announce('已从对比移除。');
    } else if (selected.length < 4) {
      selected.push(id); announce('已加入我的对比。');
    } else {
      announce('最多比较 4 个课程。请先移除一个已选课程。');
      const memo = document.querySelector('.memo');
      if (memo) memo.scrollIntoView({block:'nearest'});
      return;
    }
    persist();
  });
  function el(tag, value, cls) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  function drawComparison() {
    const box = get('comparebox');
    box.replaceChildren();
    const items = selected.map(id => directory.get(id)).filter(Boolean);
    if (!items.length) {
      const msg = el('div', '', 'empty');
      msg.append(el('h2','还没有选择课程'), el('p','在专业库或课程详情页点“加入对比”，即可在这里并排查看。'));
      box.append(msg); return;
    }
    const scroll = el('div', '', 'compgrid');
    const tbl = el('table');
    const header = tbl.createTHead().insertRow();
    header.append(el('th','课程'));
    for (const item of items) {
      const th = el('th'); th.scope = 'col';
      const link = el('a',item.major);
      link.href = root+'majors/'+item.id+'.html';
      const remove = el('button','移除','smallbtn'); remove.dataset.remove = item.id;
      remove.setAttribute('aria-label','移除'+item.school+item.major);
      th.append(link,remove); header.append(th);
    }
    const body = tbl.createTBody();
    const fields = [['院校','school'],['路径','label'],['学制','duration'],['费用规划参考','budget'],['课程收费','fee'],['学习内容','subjects'],['适合人群','fit'],['优势','pros'],['需要考虑','cons'],['录取与衔接','entry']];
    for (const [label,field] of fields) {
      const row = body.insertRow(); const th = el('th',label); th.scope = 'row'; row.append(th);
      for (const item of items) row.append(el('td',item[field]));
    }
    scroll.append(tbl);box.append(scroll);
  }
  if (get('topic-context')) {
    const chosen = new URLSearchParams(location.search).get('school');
    const origin = [...document.querySelectorAll('[data-context-school]')].find(node => node.dataset.contextSchool === chosen);
    if (origin) {
      const panel = get('topic-context');
      panel.append(el('h2','当前查看的院校'),origin.cloneNode(true));panel.hidden = false;
    }
  }
  if (get('query')) initCatalog();
  function initCatalog() {
    const q = get('query'), region = get('region'), school = get('school'), more = get('load');
    const schools = Array.from(school.options, opt => [opt.value,opt.text]);
    const topics = window.subjectSchools || {};
    const cards = [...document.querySelectorAll('[data-prog]')];
    const topicLinks = [...document.querySelectorAll('[data-topic]')];
    const normalize = str => (str || '').toLowerCase().replace(/[\s·．（）()]/g,'');
    const canon = str => normalize(str.replace(/（(?:UCL|KCL|英国校本部|英国|Adelaide University|NAFA|LASALLE)）/gi,'')).replace('新加坡艺术大学','').replace('国民大学','国立大学').replace('国际大学及学院','国际大学');
    const schoolMatch = (a,b) => {
      const x=canon(a), y=canon(b); return x===y;
    };
    function nameString(name) {
      const aliases = [];
      if (name.includes('SIM · 伦敦')) aliases.push('UOL SIM-UOL');
      if (name.includes('皇家墨尔本')) aliases.push('RMIT SIM-RMIT');
      if (name.includes('伯明翰')) aliases.push('Birmingham 伯大 SIM-伯明翰');
      if (name.includes('伦敦大学学院')) aliases.push('UCL');
      if (name.includes('伦敦国王')) aliases.push('KCL');
      if (name.includes('伍伦贡')) aliases.push('UOW');
      return name+' '+aliases.join(' ');
    }
    const params = new URLSearchParams(location.search);
    const costTier = get('costtier');
    costTier.value=params.get('budget')||'';
    q.value = params.get('q') || '';
    region.value = params.get('area') || '';
    let limit = 12;
    function refreshSchools(value) {
      const areas = region.value;
      const allowed = new Set(records.filter(o=>!areas||o.region===areas).map(o=>o.school));
      for (const arr of Object.values(topics)) for (const o of arr) if (!areas||o.area===areas) allowed.add(o.school);
      school.replaceChildren();
      for (const [v,t] of schools) if (!v || allowed.has(v)) school.add(new Option(t,v));
      school.value = allowed.has(value) ? value : '';
    }
    refreshSchools(params.get('school')||'');
    function filter(sync=true) {
      const term=normalize(q.value.trim());
      const words=term.split(/[,，、]+/).filter(Boolean);
      const matchText = t => words.every(w=>normalize(t).includes(w));
      let found=0, guideCount=0;
      for (const node of cards) {
        const o=directory.get(node.dataset.prog);
        const ok=!!o && (!costTier.value || costTier.value===o.tier) && (!region.value||region.value===o.region) && (!school.value||schoolMatch(o.school,school.value)) &&
          matchText([nameString(o.school),o.id,o.major,o.english,o.label,o.subjects,o.fit].join(' '));
        node.hidden=!ok || found>=limit;
        if(ok) found++;
      }
      for (const a of topicLinks) {
        const topic=a.dataset.topic;
        const ok=(topics[topic]||[]).some(o=>{
          const topicTier = o.area==='sg'?o.sgTier:o.area==='uk'?(/伦敦大学学院|伦敦国王学院/.test(o.school)?'80':'50'):'other';
          return (!costTier.value || topicTier===costTier.value) && (!region.value||o.area===region.value) && (!school.value||schoolMatch(school.value,o.school)) && matchText(topic+' '+nameString(o.school)); });
        a.hidden=!ok; if(ok) guideCount++;
      }
      get('found').textContent='课程档案 · '+found+' 项';
      get('topic-count').textContent=guideCount ? '当前筛选有 '+guideCount+' 个学科方向。' : '当前筛选没有对应的学科导读。';
      get('none').hidden=found!==0;more.hidden=found<=limit;
      more.textContent='显示更多课程（还有 '+Math.max(0,found-limit)+' 项）';
      if(sync){
        const next = new URLSearchParams();
        if(q.value.trim())next.set('q',q.value.trim());
        if(region.value)next.set('area',region.value);
        if(school.value)next.set('school',school.value);
        if(costTier.value)next.set('budget',costTier.value);
        try {history.replaceState(null,'',location.pathname+(next.size?'?'+next:'')+location.hash);} catch (_) {}
      }
    }
    region.addEventListener('change',()=>{refreshSchools(school.value);limit=12;filter();});
    costTier.addEventListener('change',()=>{limit=12;filter();});
    school.addEventListener('change',()=>{limit=12;filter();});
    q.addEventListener('input',()=>{limit=12;filter();});
    more.addEventListener('click',()=>{limit+=12;filter();});
    get('clear').addEventListener('click',()=>{q.value='';region.value='';costTier.value='';refreshSchools('');limit=12;filter();q.focus();});
    filter(false);
    for(const input of [q,region,school,costTier]) input.disabled=false;
  }
  const monthForm = get('sg-month-form');
  if (monthForm) {
    const months = get('sg-months');
    const estimate = get('sg-estimate');
    const updateEstimate = () => {
      if (!months.validity.valid || !Number.isFinite(months.valueAsNumber)) {
        estimate.textContent = '请填写 1 至 360 之间的整数月数。';
        return;
      }
      const amount = (months.valueAsNumber * 25 / 12).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
      estimate.textContent = months.valueAsNumber+' 个月 ÷ 12 × 25 万元 ≈ '+amount+' 万元';
    };
    months.addEventListener('input', updateEstimate);
    monthForm.addEventListener('submit', event => {
      event.preventDefault();
      updateEstimate();
    });
  }
  const cost = get('costform');
  if(cost) {
    const zero = '请填写目标项目的费用，未填写项按零计。';
    cost.addEventListener('reset',()=>{get('estimate').textContent=zero;});
    cost.addEventListener('submit',event=>{
      event.preventDefault();
      const num = id => Number(get(id).value)||0;
      if(!['front','degree','monthly','months','extras'].some(k=>num(k)>0)){get('estimate').textContent=zero;return;}
      if((num('monthly')>0)!==(num('months')>0)){get('estimate').textContent='核算生活费时，请同时填写每月生活费和境外月数。';return;}
      const living=num('monthly')*num('months')/10000;
      const total=num('front')+num('degree')+living+num('extras');
      const target=num('baseline'), diff=total-target;
      const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});
      let answer='已填项目合计 '+fmt(total)+' 万元，其中生活费 '+fmt(living)+' 万元。';
      if(target)answer+=diff===0?'与学校规划数相同。':(diff>0?'高于':'低于')+'学校规划数 '+fmt(Math.abs(diff))+' 万元。';
      get('estimate').textContent=answer;
    });
  }
  updateSelection();
  window.addEventListener('pageshow',()=>{
    try {const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))selected=saved.filter(x=>typeof x==='string'&&(!records.length||directory.has(x))).slice(0,4);}catch(_){}
    updateSelection();
  });
});

'use strict';

(() => {
  const panel = document.querySelector('#recommend');
  if (!panel) return;
  const field = id => panel.querySelector('#match-' + id);
  const area = field('area');
  const overall = field('score');
  const results = field('results');
  const initial = results.firstElementChild.cloneNode(true);
  const bands = [...panel.querySelectorAll('[data-band]')];
  const interestButtons = [...panel.querySelectorAll('[data-interest]')];
  const bandLabels = {listening:'听力', reading:'阅读', writing:'写作', speaking:'口语'};
  const labels = {untested:'兴趣与路径参考', partial:'待补雅思成绩', meets:'达到列出的语言要求', gap:'语言目标尚有差距', unknown:'语言条件待核实'};
  let choseRegion = false;

  function element(tag, text, style) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (style) node.className = style;
    return node;
  }
  function link(text, url, cls) {
    const a = element('a',text,cls);
    a.href = url;
    return a;
  }
  function ruleLine(rule) {
    if (!rule) return '该阶段的雅思分数待核实';
    const terms = ['总分 ' + rule.overall.toFixed(1)];
    if (rule.minimum != null) terms.push('各项 ≥ ' + rule.minimum.toFixed(1));
    if (rule.bands) {
      const grouped = new Map();
      for (const [key, value] of Object.entries(rule.bands)) {
        if (!grouped.has(value)) grouped.set(value,[]);
        grouped.get(value).push(bandLabels[key]);
      }
      for (const [score, subjects] of grouped) terms.push(subjects.join('、') + ' ≥ ' + score.toFixed(1));
    }
    if (!rule.bands && rule.minimum == null) terms.push('单项要求请核对');
    return terms.join(' · ');
  }
  function makeCard({candidate, status, reasons, missing}, position) {
    const card = element('article', '', 'match-card');
    card.dataset.programme = candidate.id;
    card.dataset.status = status;
    const head = element('div', '', 'match-card-head');
    let statusText = labels[status];
    if (status === 'meets' && !candidate.rule.bands && candidate.rule.minimum == null) statusText = '达到列出的总分要求';
    if (status === 'partial' && overall.value) statusText = '总分已达 · 待补单项';
    head.append(element('span', candidate.school, 'match-school'), element('span', statusText, 'match-status ' + status));
    const title = element('h4');
    const detailUrl = 'majors/' + candidate.id + '.html';
    title.append(link(candidate.major, detailUrl));
    const line = element('p', candidate.fit, 'match-fit');
    const facts = element('dl', '', 'match-facts');
    function fact(label, value) {
      facts.append(element('dt',label),element('dd',value));
    }
    fact('学制',candidate.duration);
    fact('预算',candidate.budget);
    const foot = element('div', '', 'match-card-foot');
    const explain = element('details', '', 'match-reason');
    explain.open = position === 0;
    explain.append(element('summary','匹配依据与语言要求'));
    const body = element('div','','match-evidence');
    const rule = candidate.rule;
    if (rule) {
      body.append(element('b',rule.stage + ' · 学术类雅思'), element('p',ruleLine(rule)));
    }
    const bullets = element('ul');
    for (const message of [...reasons,...missing]) bullets.append(element('li',message));
    body.append(bullets);
    if (rule) {
      body.append(element('p',rule.qualifier));
      const ref = link('查看院校要求 ↗',rule.source,'match-source');
      ref.target = '_blank';
      ref.rel = 'noopener noreferrer';
      body.append(ref);
    }
    explain.append(body);
    foot.append(link('查看专业详情 →',detailUrl,'match-detail'));
    card.append(head,title,line,facts,explain,foot);
    return card;
  }
  function draw() {
    const interests = interestButtons.filter(b => b.getAttribute('aria-pressed') === 'true').map(b=>b.dataset.interest);
    const answers = {overall:overall.value || null, bands:Object.fromEntries(bands.map(b=>[b.dataset.band, b.value || null])),
                     interests, areas:area.value ? [area.value] : []};
    const anyScore = overall.value || bands.some(b=>b.value);
    const firstVisit = !anyScore && !interests.length && !choseRegion;
    if (firstVisit) {
      field('title').textContent = '先看 SIM 的三个本科出口';
      field('summary').textContent = '选择兴趣或填写分数后，这里会显示与你相关的院校。';
      field('count').textContent = '';
      results.replaceChildren(initial.cloneNode(true));
      field('jump').textContent = '查看院校示例 ↓';
      return;
    }
    // An explicit selection of all regions without other criteria uses the full catalogue.
    if (!interests.length && !anyScore && !area.value) answers.areas = ['sg','uk','my','au','cn'];
    const matches = window.PathwayMatch.recommend(window.pathwayCandidates, answers);
    field('title').textContent = '可以探索的院校与专业';
    field('count').textContent = matches.length ? matches.length + ' 项' : '';
    field('jump').textContent = matches.length ? '查看 ' + matches.length + ' 项推荐 ↓' : '查看筛选结果 ↓';
    let note = !matches.length ? '当前课程库暂时没有同时对应这些条件的专业。'
      : '按所选条件列出 ' + matches.length + ' 个院校或项目，每个展示一个专业。' +
        (anyScore ? '雅思按具体入学阶段比较，录取还需结合学历、成绩或作品。' : '填入雅思成绩，可以进一步比较语言要求。');
    if (overall.value && bands.every(b=>b.value)) {
      const calculated = Math.round(bands.reduce((sum,b)=>sum+Number(b.value),0) / 2) / 2;
      if (calculated !== Number(overall.value)) note += ' 总分与四项折算不一致，请对照成绩单确认。';
    }
    field('summary').textContent = note;
    if (!matches.length) {
      const blank = element('div','','match-empty');
      blank.append(element('p','可以保留兴趣并扩大地区，或直接查看课程目录。'));
      if (area.value) {
        const widen = element('button','扩大到全部地区','btn white');
        widen.type='button';
        widen.addEventListener('click',()=>{area.value='';choseRegion=true;draw();field('title').scrollIntoView({block:'nearest'});});
        blank.append(widen);
      }
      blank.append(link('浏览专业库 →','catalog.html','match-detail'));
      results.replaceChildren(blank);
    } else {
      results.replaceChildren(...matches.map(makeCard));
    }
  }
  interestButtons.forEach(button=>button.addEventListener('click',()=>{
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    draw();
  }));
  area.addEventListener('change',()=>{choseRegion=true;draw();});
  for (const select of [overall,...bands]) select.addEventListener('change',draw);
  field('reset').addEventListener('click',()=>{
    area.value='sg';overall.value='';choseRegion=false;
    bands.forEach(b=>b.value='');
    interestButtons.forEach(b=>b.setAttribute('aria-pressed','false'));
    panel.querySelector('.match-bands').open=false;
    draw();
  });
  draw();
})();

import {bankFetch as fetch} from './bank-session.mjs';
import * as projectCatalog from './pathway-catalog.mjs';

const {pathways, archivedPathwayTitles, consultationDestinations} = projectCatalog;

const byId = new Map(pathways.map(project => [project.id, project]));
const groups = [...new Set(pathways.map(project => project.group))];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const emptyProfile = {routeId:null, version:0, history:[]};
const viewState = new Map();
const stamp = new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false});

function stateFor(me) {
  if (!viewState.has(me.name)) viewState.set(me.name, {view:null, browseId:'', roster:'', notice:'', pending:false, retry:null});
  return viewState.get(me.name);
}

function dateLabel(value) {
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? '' : stamp.format(time);
}

function completedGoals(profile, projectId) {
  const latest = new Map();
  for (const entry of profile.history) {
    if (entry.routeId === projectId && entry.action === 'progress' && !latest.has(entry.stageId)) latest.set(entry.stageId, entry.status);
  }
  return new Set([...latest].filter(([,status]) => status === 'done').map(([stageId]) => stageId));
}

function countDone(profile, project) {
  const achieved = completedGoals(profile,project.id);
  return project.stages.filter(goal => achieved.has(goal.id)).length;
}

function option(value, label, selected) {
  return '<option value="'+esc(value)+'"'+(selected === value ? ' selected' : '')+'>'+esc(label)+'</option>';
}

function projectOptions(selected) {
  return groups.map(group => '<optgroup label="'+esc(/\bSIM\b/i.test(group)?'优先了解 · '+group:group)+'">'+pathways.filter(project => project.group === group).map(project => option(project.id,project.title,selected)).join('')+'</optgroup>').join('');
}

function historyList(profile) {
  if (!profile.history.length) return '';
  return '<details class="pw-history"><summary>项目与进度记录 <span>'+profile.history.length+'</span></summary><ol>'+profile.history.map(entry => {
    const project = byId.get(entry.routeId);
    const goal = project?.stages.find(item => item.id === entry.stageId);
    const heading = entry.action === 'select' ? '选择项目' : entry.status === 'done' ? '本人标记已达成' : '本人标记待达成';
    const title = project?.title || archivedPathwayTitles?.[entry.routeId] || entry.routeId;
    const archivedStageTitles = {explore:'了解项目',practise:'准备练习',develop:'阶段成果',review:'复核计划'};
    const stageTitle = goal?.title || archivedStageTitles[entry.stageId] || entry.stageId;
    const text = stageTitle ? title+' · '+stageTitle : title;
    return '<li><time datetime="'+esc(entry.createdAt)+'">'+esc(dateLabel(entry.createdAt))+'</time><div><b>'+heading+'</b><span>'+esc(text)+'</span>'+(entry.note?'<p>'+esc(entry.note)+'</p>':'')+'</div></li>';
  }).join('')+'</ol></details>';
}

function goalList(project, mode, profile = emptyProfile, pending = false) {
  const achieved = completedGoals(profile,project.id);
  return '<ul class="pw-goals">'+project.stages.map(goal => {
    const done = achieved.has(goal.id);
    const requires = (goal.requires || []).find(id => !achieved.has(id));
    const dependent = done && project.stages.find(item => (item.requires || []).includes(goal.id) && achieved.has(item.id));
    const toggle = mode === 'edit';
    const blocked = toggle && (requires || dependent);
    const prerequisite = requires && project.stages.find(item => item.id === requires);
    const reason = !blocked ? '' : prerequisite ? '先达成「'+prerequisite.title+'」' : '如需取消，请先取消「'+dependent.title+'」';
    const status = done ? '已达成' : '待达成';
    const body = '<div class="pw-goal-text"><b>'+esc(goal.title)+'</b>'+(goal.action?'<p>'+esc(goal.action)+'</p>':'')+(reason?'<small>'+esc(reason)+'</small>':'')+'</div>';
    const button = '<button type="button" class="pw-goal-toggle" data-pw-goal="'+esc(goal.id)+'" data-pw-stage="'+esc(goal.id)+'" aria-label="'+esc(goal.title+'，'+status)+'" aria-pressed="'+done+'"'+(blocked||pending?' disabled':'')+'><span class="pw-check" aria-hidden="true">'+(done?'✓':'')+'</span>'+status+'</button>';
    return '<li>'+body+(toggle ? button : mode==='read' ? '<span class="pw-status'+(done?' is-done':'')+'">'+status+'</span>' : '')+'</li>';
  }).join('')+'</ul>';
}

export function renderPathwayProfile(name, data) {
  const profile = data?.profiles?.[name];
  if (!profile) return '<section class="pw-profile"><h2>升学项目</h2><p>升学记录暂未载入。</p></section>';
  const project = byId.get(profile.routeId);
  const overview = project ? '<div class="pw-profile-head"><strong>'+esc(project.title)+'</strong><span>学生已标记达成 '+countDone(profile,project)+' / '+project.stages.length+' 项</span></div>'+goalList(project,'read',profile) :
    '<p>'+esc(profile.routeId?'原项目已存档：'+(archivedPathwayTitles?.[profile.routeId]||profile.routeId):'尚未选择项目。')+'</p>';
  return '<section class="pw-profile"><h2>升学项目</h2>'+overview+historyList(profile)+'</section>';
}

function tab(key, label, active) {
  return '<button type="button" data-pw-view="'+key+'" aria-pressed="'+(key === active)+'">'+label+'</button>';
}

function sourceLink(project) {
  const href = project.source?.href || project.sourceUrl;
  return typeof href === 'string' && href.startsWith('https://')
    ? '<a class="pw-source" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(project.source?.label || '项目官网')+' ↗</a>' : '';
}

function catalogue(ctx, state, profile) {
  const current = byId.get(state.browseId) || pathways[0];
  if (!current) return '<p>尚无可选项目。</p>';
  const admin = ctx.me.role === 'admin';
  const selected = current.id === profile.routeId;
  const choose = admin ? '' : '<button type="button" class="pw-primary" '+(selected?'data-pw-view="plan"':'data-pw-choose="'+esc(current.id)+'"')+(state.pending?' disabled':'')+'>'+(selected?'返回我的项目':profile.routeId?'改选这个项目':'选择这个项目')+'</button>';
  const consultation = consultationDestinations?.length
    ? '<p class="pw-consult">其他升学咨询 · '+esc(consultationDestinations.join('、'))+'，请联系升学指导老师。</p>' : '';
  return '<div class="pw-select-box"><label>升学项目<select data-pw-route-select data-pw-mobile-route>'+projectOptions(current.id)+'</select></label>'+choose+'</div>'+
    '<article class="pw-card"><header class="pw-card-head"><div><small>'+esc(/\bSIM\b/i.test(current.group)?'优先了解 · '+current.group:current.group)+'</small><h2>'+esc(current.title)+'</h2></div>'+sourceLink(current)+'</header>'+
    (current.summary?'<p class="pw-summary">'+esc(current.summary)+'</p>':'')+'<h3>需要达到的目标</h3>'+goalList(current,'preview')+'</article>'+consultation;
}

function selectedProject(profile, project, state) {
  return '<article class="pw-card pw-selected"><header class="pw-card-head"><div><small>我的项目 · '+esc(project.group)+'</small><h2>'+esc(project.title)+'</h2></div>'+
    '<button type="button" class="soft" data-pw-view="catalogue">更换项目</button></header><div class="pw-goal-head"><h3>我的升学准备</h3><span class="pw-completion">本人已标记达成 <b>'+countDone(profile,project)+' / '+project.stages.length+'</b></span></div>'+
    goalList(project,'edit',profile,state.pending)+sourceLink(project)+'</article>'+historyList(profile);
}

function roster(ctx, state) {
  const names = ctx.names || [];
  const profiles = ctx.data.profiles;
  const chosen = names.filter(name => profiles[name]?.routeId);
  const filters = option('', '全部项目',state.roster)+option('unselected','尚未选择',state.roster)+projectOptions(state.roster);
  const filtered = names.filter(name => !state.roster || (profiles[name]?.routeId || 'unselected') === state.roster);
  return '<div class="pw-roster-head"><div><h2>升学准备记录</h2><p>'+chosen.length+' / '+names.length+' 人已选项目；完成情况由学生本人标记。</p></div><label>筛选项目<select data-pw-roster>'+filters+'</select></label></div><div class="pw-roster">'+
    (filtered.length ? filtered.map(name => {
      const profile = profiles[name] || emptyProfile;
      const project = byId.get(profile.routeId);
      return '<button type="button" data-pw-profile="'+esc(name)+'"><b>'+esc(name)+'</b><span>'+esc(project?.title || (profile.routeId?'已存档 · '+(archivedPathwayTitles?.[profile.routeId]||profile.routeId):'尚未选择'))+'</span><small>'+esc(project?'学生已标记达成 '+countDone(profile,project)+' / '+project.stages.length+' 项':'—')+'</small><em>查看档案 →</em></button>';
    }).join('') : '<p>这个筛选条件下没有学生。</p>')+'</div>';
}

export function pathwayGuideLink(icon = '') {
  return '<a class="btn soft" data-pathway-guide href="https://sls-reading-zac.b-cdn.net/media/legloro-pathways/releases/20261201-undergraduate/index.html" target="_blank" rel="noopener noreferrer" title="在新标签页打开新高方向选校系统">'+icon+'新高方向选校</a>';
}

export function renderPathways(ctx) {
  const admin = ctx.me.role === 'admin';
  const state = stateFor(ctx.me);
  if (!ctx.data?.profiles) return '<section class="pw"><h1>升学项目</h1>'+pathwayGuideLink()+'<p role="status">项目记录暂未载入。</p><button type="button" data-pw-reload>重新载入</button></section>';
  const profile = ctx.data.profiles[ctx.me.name] || emptyProfile;
  const project = byId.get(profile.routeId);
  const view = state.view === 'catalogue' ? 'catalogue' : admin ? 'class' : project ? 'plan' : 'catalogue';
  const heading = admin ? '班级升学项目' : view === 'plan' ? '我的升学项目' : '选择升学项目';
  return '<section class="pw"><header class="pw-head"><h1>'+heading+'</h1><div class="pathway-actions">'+pathwayGuideLink()+(admin?'<button type="button" class="soft" data-action="export-pathways">导出升学记录</button>':view==='catalogue'&&project?'<button type="button" class="soft" data-pw-view="plan">返回我的项目</button>':'')+'</div></header>'+
    (admin?'<div class="pw-tabs" aria-label="升学项目视图">'+tab('class','班级总览',view)+tab('catalogue','项目目录',view)+'</div>':'')+
    '<p class="pw-notice" role="status" aria-live="polite">'+esc(state.notice)+'</p>'+
    (view === 'class' ? roster(ctx,state) : view === 'plan' ? selectedProject(profile,project,state) : catalogue(ctx,state,profile))+'</section>';
}

async function loadProfileData() {
  const response = await fetch('/api/pathways', {cache:'no-store'});
  if (!response.ok) throw Error('无法载入最新进度，请重试。');
  return response.json();
}

export function mountPathways(container, ctx) {
  const panel = container.matches('.pw') ? container : container.querySelector('.pw');
  if (!panel) return;
  const state = stateFor(ctx.me);
  const profile = ctx.data?.profiles?.[ctx.me.name] || emptyProfile;
  function repaint(focus) {
    const template = document.createElement('template');
    template.innerHTML = renderPathways(ctx);
    const next = template.content.firstElementChild;
    panel.replaceWith(next);
    mountPathways(next,ctx);
    if (focus) next.querySelector(focus)?.focus({preventScroll:true});
  }
  function notify(message) {
    state.notice = message;
    const node = panel.querySelector('.pw-notice, [role=status]');
    if (node) node.textContent = message;
  }
  async function save(change) {
    if (ctx.me.role === 'admin' || state.pending) return;
    const baseVersion = profile.version;
    const signature = JSON.stringify([change,baseVersion]);
    const id = state.retry?.signature === signature ? state.retry.id : crypto.randomUUID();
    state.retry = {signature,id};
    state.pending = true;
    notify('正在保存…');
    const controls = [...panel.querySelectorAll('button,select')].filter(control => !control.disabled);
    controls.forEach(control => control.disabled = true);
    let updated;
    try {
      const response = await fetch('/api/pathways',{method:'POST', cache:'no-store', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...change,id,baseVersion,accountName:ctx.me.name})});
      const result = await response.json();
      if (response.status === 409) {
        updated = await loadProfileData();
        state.retry = null;
        notify('进度已有更新，请核对后再操作。');
      } else if (!response.ok) {
        throw Error(result.error || '这次修改还没保存，请重试。');
      } else {
        updated = result;
        state.retry = null;
        state.view = 'plan';
        notify(change.action === 'select' ? '已保存项目选择。' : '目标状态已保存。');
      }
    } catch (error) {
      notify(error.message === 'Failed to fetch' ? '连接中断，请重试。' : error.message);
    } finally {
      state.pending = false;
      controls.forEach(control => control.disabled = false);
      if (updated) await ctx.onSaved(updated);
      else if (!panel.isConnected) {
        // The surrounding portal can refresh while a mutation is in flight.
        await ctx.onSaved(await loadProfileData().catch(() => ctx.data));
      }
    }
  }
  panel.onclick = async event => {
    const btn = event.target.closest('button');
    if (!btn || btn.disabled) return;
    const data = btn.dataset;
    if (data.pwReload !== undefined) {
      btn.disabled = true;
      try { await ctx.onSaved(await loadProfileData()); }
      catch (error) { notify(error.message);btn.disabled=false; }
      return;
    }
    if (data.pwProfile) { ctx.openProfile(data.pwProfile);return; }
    if (data.pwView) {
      state.notice='';state.view=data.pwView;
      if (state.view==='catalogue') state.browseId='';
      repaint(state.view==='catalogue'?'[data-pw-route-select]':'[data-pw-view=catalogue]');
    } else if (data.pwChoose) {
      await save({action:'select',routeId:data.pwChoose});
    } else if (data.pwGoal && profile.routeId) {
      await save({action:'progress',routeId:profile.routeId,stageId:data.pwGoal,status:btn.getAttribute('aria-pressed')==='true'?'working':'done'});
    }
  };
  panel.onchange = event => {
    const field = event.target;
    let focus;
    if (field.matches('[data-pw-route-select]')) { state.browseId=field.value;focus='[data-pw-route-select]'; }
    if (field.matches('[data-pw-roster]')) { state.roster=field.value;focus='[data-pw-roster]'; }
    if (focus) { state.notice='';repaint(focus); }
  };
}

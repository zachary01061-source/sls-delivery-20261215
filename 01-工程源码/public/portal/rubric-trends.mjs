import {buildClassStats, describe, trend} from './class-stats.mjs';
import {rubricCodes, rubricReference, rubricItems, rubricKind, rubricKinds, rubricNames, scoreGap} from './rubric-feedback.mjs';
import {renderRubricOverview} from './rubric-overview.mjs';
import {MIN_COHORT_SIZE,hasAnalysisCohort} from './minimum-cohort.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const show = value => Number.isFinite(value) ? Number(value.toFixed(2)).toLocaleString('zh-CN', {minimumFractionDigits:1, maximumFractionDigits:2}) : '—';

export function buildRubricGroups(groups, includeOverall = false, student = '') {
  const result = [];
  for (const group of groups) {
    if (!['writing-reference', 'speaking-reference'].includes(group.series)) continue;
    const scores = new Map();
    for (const [name, row] of group.rows) {
      const attempt = row.result, mark = attempt?.marking;
      if (!Number.isFinite(row.value) || mark?.status !== 'completed' || mark.source !== 'teacher') continue;
      const kind = rubricKind(attempt);
      if (!kind) continue;
      const items = rubricItems(mark);
      for (const item of includeOverall ? [...items, {name:'overall', score:mark.overall}] : items) {
        const code = item.name || item.key, value = item.score ?? item.band;
        if (!(rubricCodes[kind].includes(code) || includeOverall && code === 'overall') || !Number.isFinite(value) || value < 0 || value > 9) continue;
        const id = kind + '-' + code;
        if (!scores.has(id)) scores.set(id, {kind, code, rows:new Map()});
        scores.get(id).rows.set(name, {...row, value});
      }
    }
    for (const {kind, code, rows} of scores.values()) {
      const enough=hasAnalysisCohort(rows.size);
      if (!enough && !rows.has(student)) continue;
      const week = /^\d{4}-\d\d-\d\d$/.test(group.period) ? group.period : group.sort;
      const first = rows.values().next().value.result;
      const weekLabel = first.weekNumber ? '第 ' + first.weekNumber + ' 周 · ' + week : week;
      const firstSubmission = [...rows.values()].map(row => row.stamp || row.date || '').sort()[0];
      result.push({...group, kind, code, rows, n:rows.size, sort:week, through:week, weekLabel, firstSubmission,
        ...describe(enough?[...rows.values()].map(row => row.value):[])});
    }
  }
  return result.sort((a,b) => a.sort.localeCompare(b.sort) || a.firstSubmission.localeCompare(b.firstSubmission) || a.title.localeCompare(b.title,'zh-CN'));
}
function options(pairs, selected) {
  return pairs.map(([value,label]) => '<option value="' + escape(value) + '"' + (value===selected?' selected':'') + '>' + escape(label) + '</option>').join('');
}
function card(points, code, name, rosterCount, target) {
  const reference=rubricReference(target);
  const latest = name ? points.findLast(g=>Number.isFinite(g.rows.get(name)?.value)) : points.at(-1);
  if (!latest) return '';
  const own = latest.rows.get(name)?.value;
  const stats = [[name,own], ['班级均分',latest.mean], ['班级中位数',latest.median]];
  const summary = stats.filter(([label])=>label).map(([label,score])=>'<div><small>'+escape(label)+'</small><b>'+show(score)+'</b></div>').join('');
  const detail = [...points].reverse().map(g => {
    const value = name ? g.rows.get(name)?.value : g.mean;
    const cells = [g.weekLabel,g.title+(g.variant?' · '+g.variant:''),g.n+' / '+rosterCount,...(name?[show(value)]:[]),show(g.mean),show(g.median),Number.isFinite(value)?scoreGap(value,target):'—'];
    return '<tr>'+cells.map(c=>'<td>'+escape(c)+'</td>').join('')+'</tr>';
  }).join('');
  const columns = ['作业周','题目','已评分人数',...(name?['个人']:[]),'班级均分','班级中位数',(name?'个人与':'班均与')+reference.label];
  return '<section class="panel rubric-card"><h3>'+escape(rubricNames[code])+' <small>'+code+'</small></h3>'+
    '<small>'+escape(latest.weekLabel)+' · '+escape(latest.title)+' · 已评分 '+latest.n+' / '+rosterCount+' 人</small>'+
    '<div class="rubric-stats">'+summary+'</div><p class="subtle">'+escape((name ? name+' · ' : '班级均分 · ')+scoreGap(name ? own : latest.mean,target))+'</p>'+
    trend(points,name,reference.value,reference.label)+'<details><summary>逐次作业分数</summary><div class="table-wrap"><table><thead><tr>'+
    columns.map(c=>'<th scope="col">'+escape(c)+'</th>').join('')+'</tr></thead><tbody>'+detail+'</tbody></table></div></details></section>';
}
export function renderRubricTrends(data, selection = {}) {
  const relevant = r => ['writing','speaking'].includes(r.type);
  const {groups, names} = buildClassStats({...data, history:(data.history||[]).filter(relevant),
    events:(data.events||[]).filter(r=>relevant(r)||r.kind==='marking'),targetsData:null}, {includePersonal:Boolean(selection.student)});
  const name = names.includes(selection.student) ? selection.student : '';
  const target = name ? data.targetsData?.profiles?.[name]?.target : undefined;
  const points = buildRubricGroups(groups, true, name);
  const kind = Object.hasOwn(rubricKinds, selection.kind) ? selection.kind : points.at(-1)?.kind || 'task2';
  const filtered = points.filter(g=>g.kind===kind);
  const filters = '<div class="rubric-filters"><label>作业<select id="rubric-task">'+options(Object.entries(rubricKinds),kind)+
    '</select></label><label>学生<select id="rubric-student">'+options([['','全班'],...names.map(n=>[n,n])],name)+'</select></label>'+(filtered.length?'<button class="soft" data-action="export-rubrics">导出四项折线图</button>':'')+'</div>';
  const heading = '<section class="panel"><h2>写作与口语 · 四项评分趋势</h2>'+filters+'</section>';
  if (!filtered.length) return heading+'<section class="panel"><p class="subtle">'+(name?escape(rubricKinds[kind])+'暂无可显示的评分。':'同题至少 '+MIN_COHORT_SIZE+' 人有有效评分后，这里会显示'+escape(rubricKinds[kind])+'的班级趋势。')+'</p></section>';
  return heading+renderRubricOverview(filtered,kind,name,names.length,target)+'<details class="rubric-optional"><summary>并排查看四项评分</summary><div class="rubric-charts">'+
    rubricCodes[kind].map(code=>card(filtered.filter(g=>g.code===code),code,name,names.length,target)).join('')+'</div></details>';
}

import {personalGoal} from './growth-goal.mjs';

export const rubricNames = {
  TA: '任务完成情况', TR: '任务回应', CC: '连贯与衔接',
  LR: '词汇资源', GRA: '语法多样性与准确性', FC: '流利度与连贯性', P: '发音'
};
export const rubricCodes = {
  task1: ['TA', 'CC', 'LR', 'GRA'], task2: ['TR', 'CC', 'LR', 'GRA'],
  speaking: ['FC', 'LR', 'GRA', 'P']
};
export const rubricKinds = {task1: '小作文', task2: '大作文', speaking: '口语'};
export const rubricGoal = personalGoal();
export function rubricReference(target) {
  const value = personalGoal(target);
  return {value, label:(value === target ? '校内目标 ' : '参考线 ') + value.toFixed(1)};
}
export function isPublishedRubric(mark) {
  // Imported results may predate the source field. Generated suggestions carry
  // a source or model, and become grades only after the teacher publishes them.
  return mark?.status === 'completed' &&
    (mark.source === 'teacher' || (!mark.source && !mark.model));
}
export function scoreGap(score, target) {
  if (!Number.isFinite(score)) return '尚无评分';
  const {value, label} = rubricReference(target);
  const difference = Math.abs(score - value);
  if (difference < 0.000001) return '达到' + label;
  return score < value ? '距' + label + ' 差 ' + Number(difference.toFixed(2)) + ' 分' :
    '高于' + label + ' ' + Number(difference.toFixed(2)) + ' 分';
}
export function rubricItems(mark) {
  if (!mark || !mark.criteria) return [];
  if (Array.isArray(mark.criteria)) return mark.criteria;
  return Object.entries(mark.criteria).map(([name, item]) => ({name, ...item}));
}
export function rubricKind(row) {
  if (row?.type === 'speaking') return 'speaking';
  if (row?.type !== 'writing') return '';
  const codes = rubricItems(row.marking).map(item => item.name || item.key);
  if (codes.includes('TA')) return 'task1';
  if (codes.includes('TR')) return 'task2';
  return '';
}
function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
}
function paragraph(value, label = '') {
  const text = Array.isArray(value) ? value.join('\n') : value;
  return text ? '<p class="rubric-comment">' + (label ? '<strong>' + label + '</strong>　' : '') + escape(text) + '</p>' : '';
}
export function renderPublishedFeedback(mark, target) {
  if (mark?.status !== 'completed' || mark.source !== 'teacher') return '';
  const criteria = rubricItems(mark).map(item => {
    const key = item.name || item.key;
    const score = item.score ?? item.band;
    return '<article class="criterion"><h3>' + escape(rubricNames[key] || item.label || key) +
      '</h3><p class="rubric-score"><b>' + escape(score ?? '—') + '</b><span>' + scoreGap(score,target) + '</span></p>' +
      paragraph(item.evidence, '本次表现') + paragraph(item.suggestion, '下一次练习') + '</article>';
  }).join('');
  return '<div class="published-rubric"><p class="rubric-score"><strong>' + escape(mark.overall ?? '—') +
    '</strong><span>本次作业参考分 · ' + scoreGap(mark.overall,target) + '</span></p>' + paragraph(mark.summary) +
    '<div class="rubric-criteria">' + criteria + '</div></div>';
}

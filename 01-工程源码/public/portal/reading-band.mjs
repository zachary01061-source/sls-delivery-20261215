import {estimateListeningSections,listeningStudySource} from './listening-estimate.mjs';
import {estimateReadingSections,readingStudySource} from './reading-estimate.mjs';

// IDP Academic Reading reference for a fully scored 40-question paper.
export const readingBandSource = 'https://ielts.idp.com/egypt/results/scores/reading';
export const readingBandThresholds = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6],
  [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]
];

function validRawScore(correct, total) {
  return total === 40 && Number.isInteger(correct) && correct >= 0 && correct <= total;
}

export function readingBand(correct, total) {
  if (!validRawScore(correct, total)) return null;
  return readingBandThresholds.find(([minimum]) => correct >= minimum)?.[1] ?? null;
}

export function readingBandLabel(correct, total) {
  if (!validRawScore(correct, total)) return '—';
  return readingBand(correct, total)?.toFixed(1) ?? '低于 2.5';
}

export function readingBandTable() {
 const conversion=readingBandThresholds.map(([min,band],index)=>{
   const max=index?readingBandThresholds[index-1][0]-1:40;
   return `<tr><td>${min}–${max}</td><td>${band.toFixed(1)}</td></tr>`;
 }).join('');
 return `<details><summary>查看 40 题答对数与雅思分数对照</summary><p>每题 1 分。下表为参考区间，实际考试的分数线可能随试卷略有不同。</p>
 <table><thead><tr><th scope="col">答对题数（共 40 题）</th><th scope="col">雅思阅读参考分</th></tr></thead><tbody>${conversion}<tr><td>0–3</td><td>低于 2.5</td></tr></tbody></table>
 <p><a href="${readingBandSource}" target="_blank" rel="noopener noreferrer">IDP 雅思学术类阅读换算表 ↗</a></p></details>`;
}

export const listeningBandSource = 'https://ielts.idp.com/egypt/results/scores/listening';
// Lower bands use the approximate ranges in https://www.ielts.edu.lk/docs/Listening%20Marking%20Scheme.pdf
const listeningBandThresholds = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6],
  [18, 5.5], [16, 5], [13, 4.5], [11, 4], [8, 3.5], [6, 3], [4, 2.5]
];


// A class average or median can fall between whole-question scores.
export function fullPaperBand(type, correct) {
  if (!Number.isFinite(correct) || correct < 0 || correct > 40) return null;
  const thresholds = type === 'reading' ? readingBandThresholds : type === 'listening' ? listeningBandThresholds : null;
  if (!thresholds) return null;
  const band = thresholds.find(([minimum]) => correct >= minimum)?.[1] ?? null;
  return {band, label:band?.toFixed(1) ?? '低于 2.5'};
}

export function projectSections(type, sections, {classStatistic=false}={}) {
  if (!Array.isArray(sections) || sections.some(s => !s || s.pending)) return null;
  const reading = type === 'reading';
  if (!reading && type !== 'listening') return null;
  const result = reading ? estimateReadingSections(sections,classStatistic) : estimateListeningSections(sections,classStatistic);
  if (!result) return null;
  const grade = fullPaperBand(type,result.raw40);
  const method = reading
    ? '保留已做题的实分。模型假定三篇逐步变难，难度差参考 IELTS《评分指南》的两篇样文。这是校内粗估，参考范围会随新作答更新。'
    : '保留已做部分的表现，用一项 376 人模拟听力研究中各段的得分关系估计其余部分。范围反映模型的不确定性，尚未用本班多套试卷验证。';
  return {...result, ...grade,
    lowLabel:fullPaperBand(type,result.lowRaw).label, highLabel:fullPaperBand(type,result.highRaw).label, method,
    source:reading ? readingStudySource : listeningStudySource};
}

/* Shared by the static recommendation page and the Node regression tests. */
(function (root) {
  'use strict';

  const subjects = {listening: '听力', reading: '阅读', writing: '写作', speaking: '口语'};
  const regions = {sg: '新加坡', uk: '英国', my: '马来西亚', au: '澳大利亚', cn: '国内国际本科'};
  const statuses = {meets: 0, partial: 1, gap: 2, unknown: 3, untested: 4};

  function score(value) {
    if (value === '' || value == null || typeof value === 'boolean') return null;
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 && n <= 9 && Number.isInteger(n * 2) ? n : null;
  }

  function assess(rule, overall, bands, hasScores) {
    const result = {status: 'untested', reasons: [], missing: [], gap: 0, totalGap: 0};
    const stage = rule?.stage || '本课程申请阶段';
    const minimumOverall = score(rule?.overall);

    if (!hasScores) {
      result.reasons.push('已按选校偏好筛选，尚未比较雅思成绩。');
      return result;
    }
    if (minimumOverall === null) {
      result.status = 'unknown';
      result.missing.push('尚无可据此判断的雅思总分门槛，需核对该阶段的官方招生要求。');
      return result;
    }

    const needed = [];
    const missingScores = [];
    function check(label, actual, threshold) {
      if (actual === null) {
        missingScores.push(label + '（要求 ' + threshold + '）');
      } else if (actual < threshold) {
        const difference = threshold - actual;
        result.gap = Math.max(result.gap, difference);
        result.totalGap += difference;
        needed.push(label + ' ' + actual + '，距 ' + threshold + ' 还差 ' + difference + ' 分');
      }
    }

    check('总分', overall, minimumOverall);
    const allBandsMinimum = score(rule.minimum);
    let checksBands = false;
    for (const [key, name] of Object.entries(subjects)) {
      const specific = score(rule.bands?.[key]);
      if (allBandsMinimum === null && specific === null) continue;
      checksBands = true;
      const threshold = Math.max(allBandsMinimum ?? 0, specific ?? 0);
      check(name, bands[key], threshold);
    }

    if (overall !== null) result.reasons.push(stage + '要求雅思总分 ' + minimumOverall + '，你填写了 ' + overall + '。');
    if (needed.length) {
      result.status = 'gap';
      result.missing.push(...needed);
    } else if (missingScores.length) {
      result.status = 'partial';
    } else {
      result.status = 'meets';
      if (checksBands) result.reasons.push('已填写的单项均达到该阶段列出的门槛。');
    }
    if (missingScores.length) result.missing.push('还需填写' + missingScores.join('、') + '。');
    return result;
  }

  function schoolKey(candidate) {
    // These two colleges occur in the catalogue under both long and short names.
    const school = candidate.school.includes('南洋艺术学院') ? '南洋艺术学院'
      : candidate.school.includes('拉萨尔艺术学院') ? '拉萨尔艺术学院'
      : candidate.school.split(' → ')[0].trim();
    return candidate.area + '/' + school;
  }

  function recommend(candidates, answers = {}) {
    const interests = new Set(answers.interests || []);
    const areas = new Set(answers.areas || []);
    const overall = score(answers.overall);
    const bands = {};
    for (const key of Object.keys(subjects)) bands[key] = score(answers.bands?.[key]);
    const hasScores = overall !== null || Object.values(bands).some(n => n !== null);
    if (!interests.size && !areas.size && !hasScores) return [];

    const ranked = [];
    for (const candidate of candidates) {
      if (areas.size && !areas.has(candidate.area)) continue;
      const matched = [...new Set(candidate.interest || [])].filter(name => interests.has(name));
      if (interests.size && !matched.length) continue;

      const result = assess(candidate.rule, overall, bands, hasScores);
      if (areas.size) result.reasons.unshift('符合所选路径：' + (regions[candidate.area] || candidate.area) + '。');
      if (matched.length) result.reasons.unshift('对应你的兴趣：' + matched.join('、') + '。');
      ranked.push({candidate, matched, ...result});
    }

    // Compare only the published English conditions. Ties keep catalogue order.
    const totalOnly = overall !== null && Object.values(bands).every(n => n === null);
    // With just the overall score, published subscore requirements are an open
    // question. Their presence alone should not demote an otherwise relevant course.
    const rank = item => totalOnly && item.status === 'partial' ? statuses.meets : statuses[item.status];
    ranked.sort((a, b) => rank(a) - rank(b)
      || b.matched.length - a.matched.length || a.gap - b.gap || a.totalGap - b.totalGap);

    const results = [];
    const chosenSchools = new Set();
    for (const {candidate, status, reasons, missing} of ranked) {
      const key = schoolKey(candidate);
      if (chosenSchools.has(key)) continue;
      chosenSchools.add(key);
      results.push({candidate, status, reasons, missing});
      if (results.length === 4) break;
    }
    return results;
  }

  const api = {recommend};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PathwayMatch = api;
})(typeof window !== 'undefined' ? window : globalThis);

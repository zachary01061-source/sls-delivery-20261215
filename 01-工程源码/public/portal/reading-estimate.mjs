// Classroom scenario, not an IELTS conversion for individual passages.
// The Scores Guide gives facilities .56 and .37 for two sample passages.
// We use that difference to choose a provisional difficulty span for Parts 1–3.
export const readingStudySource = 'https://s3.eu-west-2.amazonaws.com/ielts-web-static/production/Guides/ielts-scores-guide.pdf';
const logit = p => Math.log(p / (1 - p));
const difficultyStep = (logit(.56) - logit(.37)) / 2;
const usualSizes = [13, 13, 14];
const cache = new Map();

function distribution(known, missing, remaining) {
  const counts = Array(remaining + 1).fill(0);
  // Integrate over a uniform prior for the probability of a correct Part 2 answer.
  // The observed sections determine the weights. Only the unattempted questions vary.
  for (let i = 0; i < 100; i++) {
    const ability = logit((i + .5) / 100);
    const chances = usualSizes.map((_, j) => 1 / (1 + Math.exp(-(ability + (1 - j) * difficultyStep))));
    const weight = known.reduce((w, s) => {
      const p = chances[s.part - 1];
      return w * p ** s.correct * (1 - p) ** (s.total - s.correct);
    }, 1);
    const possible = Array(remaining + 1).fill(0);
    possible[0] = 1;
    let length = 0;
    for (const {part, size} of missing) {
      const p = chances[part - 1];
      for (let n = 0; n < size; n++) {
        length++;
        for (let k = length; k > 0; k--) possible[k] = possible[k] * (1 - p) + possible[k - 1] * p;
        possible[0] *= 1 - p;
      }
    }
    possible.forEach((v, k) => { counts[k] += weight * v; });
  }
  const mass = counts.reduce((a, b) => a + b, 0);
  return counts.map(p => p / mass);
}

export function estimateReadingSections(sections,classStatistic=false) {
  const validCorrect=classStatistic?Number.isFinite:Number.isInteger;
  if (!Array.isArray(sections) || sections.length < 1 || sections.length > 2) return null;
  const known = [...sections].sort((a,b) => (a?.part || 0) - (b?.part || 0));
  if (new Set(known.map(s => s?.part)).size !== known.length || !known.every(s => s && [1,2,3].includes(s.part) &&
      Number.isInteger(s.total) && s.total >= 1 && s.total <= 20 && validCorrect(s.correct) &&
      s.correct >= 0 && s.correct <= s.total)) return null;
  const key = known.map(s => [s.part,s.correct,s.total].join('/')).join(':');
  if (cache.has(key)) return cache.get(key);
  const remaining = 40 - known.reduce((sum,s) => sum + s.total, 0);
  const observed = known.reduce((sum,s) => sum + s.correct, 0);
  const missing = usualSizes.map((size,i) => ({part:i+1,size})).filter(s => !known.some(k => k.part === s.part));
  if (remaining < missing.length || remaining > 20 * missing.length) return null;
  if (missing.length === 2) {
    const first = Math.round(remaining * missing[0].size / (missing[0].size + missing[1].size));
    missing[0].size = first;
    missing[1].size = remaining - first;
  } else missing[0].size = remaining;
  const probabilities = distribution(known, missing, remaining);
  const quantile = q => {
    let sum = 0;
    for (let k = 0; k < probabilities.length; k++) {
      sum += probabilities[k];
      if (sum >= q) return Math.round(observed + k);
    }
    return Math.round(observed + remaining);
  };
  const raw40 = Math.round(observed + probabilities.reduce((sum,p,k) => sum + k * p, 0));
  const estimate = {raw40, lowRaw:quantile(.1), highRaw:quantile(.9)};
  if (cache.size >= 2048) cache.clear();
  cache.set(key,estimate);
  return estimate;
}

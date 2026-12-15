const launch = Date.UTC(2026, 10, 23);
const weekLength = 7 * 86400000;

export function reviewList(ids, week) {
  if (ids.published?.[week]) return [...ids.published[week]];
  const index = Math.max(0, Math.floor((Date.parse(week) - launch) / weekLength));
  function pick(pool, count) {
    return Array.from({length: Math.min(pool.length, count)}, (_, n) => pool[(index * count + n) % pool.length]);
  }
  return [...pick(ids.course, 8), ...pick(ids.context, 4)];
}

export function reviewGroups(ids, entries) {
  return [...new Set(entries.map(id => ids.aliases?.[id] || id))];
}

export function isCompleteReview(ids, expected, submitted) {
  if (!Array.isArray(submitted) || !submitted.length || submitted.length > expected.length ||
      submitted.some(id => typeof id !== 'string' || !/^[a-f0-9]{16}$/.test(id))) return false;
  const assigned = reviewGroups(ids, expected);
  const received = new Set(reviewGroups(ids, submitted));
  return received.size === assigned.length && assigned.every(id => received.has(id));
}

// A printed question can contain several inputs that earn a single mark.
export function markGroups(rows, keyFor) {
  const groups = [], shared = new Map();
  for (const row of rows) {
    const key = keyFor(row);
    if (key && shared.has(key)) shared.get(key).push(row);
    else {
      const group = [row];
      groups.push(group);
      if (key) shared.set(key, group);
    }
  }
  return groups;
}
export function paperMarkCount(paper) {
  return markGroups(paper.groups.flatMap(g => g.questions), q => q.scoreTogether).length;
}
export const rowMarkKey = row => row.question.scoreTogether && row.passage.id + ':' + row.question.scoreTogether;
export function answerProgress(rows, answers) {
  const marks = markGroups(rows, rowMarkKey);
  return {total:marks.length, answered:marks.filter(mark => mark.every(row => String(answers[row.key] ?? '').trim())).length};
}

// A resumed session keeps the student's saved input IDs. Earlier snapshots
// already recorded which source questions had multiple blanks.
export function restoreDraftMarks(paper) {
  if (paper.subject !== 'listening' || !paper.migrationNotes?.length) return;
  const ids = new Set(paper.migrationNotes.filter(note => note.code === 'multiple_blanks_under_one_source_number').map(note => note.questionId));
  if (!ids.size) return;
  for (const g of paper.groups) for (const q of g.questions) {
    if (q.sourceSubSlot && ids.has(q.blockId)) q.scoreTogether = q.blockId;
  }
  paper.questionCount = paperMarkCount(paper);
}

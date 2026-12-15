// Imported papers can carry the same emphasis across a printed line break.
export function paperLines(value) {
  return String(value ?? '').replace(/\\\*/g, '*')
    .replace(/\*\*([^*]+?)\*\*/g, (match, body) =>
      body.includes('\n') ? body.split(/\r?\n/).map(line => line ? '**' + line + '**' : '').join('\n') : match);
}

// Text-only surfaces (select options, review summaries and hints) cannot render emphasis.
export function plainPaperText(value) {
  return paperLines(value).replace(/\*\*([^*]+?)\*\*/g, '$1');
}

// Scope only the independent daily reading assignments. The elective library is separate.
export function isBankReading(row){
  return row?.type==='reading' && !/^cambridge-/i.test(row.id) &&
    /^\/reading\/data\/(?:reading-additions\/)?passages\/[^/]+\.json$/.test(row.file);
}

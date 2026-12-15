export function wordAudioUrl(word) {
  const text = word.normalize('NFKC').trim().toLowerCase();
  let hash = 2166136261;
  for (const ch of text) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619);
  return '/extra-vocab/pronunciations/'+(hash>>>0).toString(16).padStart(8,'0')+'.mp3';
}

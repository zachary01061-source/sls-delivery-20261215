import {balancedRecordings} from './balanced-recordings.mjs';

export const LEGACY_LISTENING_ORIGIN = 'https://sls-reading-zac.b-cdn.net';

/** Resolve the recording stored in new papers and in older homework snapshots. */
export function resolveAudioSource(value, baseUrl) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const site = new URL(baseUrl);
    const legacyPath = /^\/media\/listening\/[A-Za-z0-9_-]+\.mp3$/.test(value);
    const url = new URL(value, legacyPath ? LEGACY_LISTENING_ORIGIN : site);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    if (url.origin === LEGACY_LISTENING_ORIGIN || url.origin === site.origin) {
      const original = url.pathname.match(/^\/media\/listening\/([A-Za-z0-9_-]+\.mp3)$/);
      if (original && balancedRecordings.has(original[1])) {
        return new URL('/api/media/listening/balanced-listening/' + original[1], site).href;
      }
    }
    if (url.origin === site.origin) {
      const local = url.pathname.match(/^\/reading\/assets\/((?:restored|balanced)-listening\/[A-Za-z0-9_-]+\.mp3)$/);
      if (local) url.pathname = '/api/media/listening/' + local[1];
    }
    return url.href;
  } catch {
    return '';
  }
}

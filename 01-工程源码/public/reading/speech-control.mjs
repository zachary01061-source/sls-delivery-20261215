import {attachSpeechClarity,isSpeechClarityCandidate,prepareSpeechClaritySource} from './speech-clarity.mjs';

// Only the recordings with a confirmed frequency imbalance need special source preparation.
export const speechSourceAttribute = url => isSpeechClarityCandidate(url) ? 'data-speech-src' : 'src';
const managed = new Map();
let observer;
let listener = '';

export function setSpeechListener(name) {
  listener = String(name || '');
}

function watchPlayer(audio, control) {
  managed.set(audio, control);
  if (observer) return;
  observer = new MutationObserver(() => {
    for (const [player, entry] of managed) {
      if (!player.isConnected) {
        entry.dispose();
        managed.delete(player);
      }
    }
    if (!managed.size) {
      observer.disconnect();
      observer = undefined;
    }
  });
  observer.observe(document.body, {childList:true,subtree:true});
}

export function bindSpeechControl(audio, host, sourceUrl = audio?.dataset.speechSrc) {
  if (!audio || !host || !sourceUrl || !isSpeechClarityCandidate(sourceUrl) || managed.has(audio)) return;
  const deferred = audio.hasAttribute('data-speech-src');
  try {
    if (!prepareSpeechClaritySource(audio, sourceUrl)) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'speech-control';
    button.setAttribute('aria-label','清晰人声');
    const preference = 'sls-speech-clarity:' + listener;
    const storage = () => listener ? localStorage : sessionStorage;
    let preferOriginal = false, autoAttempted = false, busy = false;
    try { preferOriginal = storage().getItem(preference) === 'original'; } catch {}
    function reflect(enabled) {
      button.textContent = enabled ? '切回原声' : '清晰人声';
      button.setAttribute('aria-pressed', String(enabled));
      button.title = enabled ? '当前已开启清晰人声，点击恢复原声' : '调整这段录音的人声清晰度';
    }
    const control = attachSpeechClarity(audio, {sourceUrl,onChange:reflect});
    if (!control.available) {
      control.dispose();
      return;
    }
    function syncAccess() {
      button.hidden = !control.available;
      button.disabled = busy || audio.readyState < 1 || Boolean(audio.error);
    }
    async function apply(enabled, manual) {
      busy = true;
      syncAccess();
      try {
        const actual = await control.setEnabled(enabled);
        reflect(actual);
        if (manual && (!enabled || actual)) {
          preferOriginal = !enabled;
          try { storage().setItem(preference, preferOriginal ? 'original' : 'clear'); } catch {}
        }
      } catch { reflect(false); }
      finally {busy = false; syncAccess();}
    }
    function firstPlayback() {
      if (autoAttempted || preferOriginal || busy || audio.paused || audio.readyState < 2 || audio.error || !control.available) return;
      autoAttempted = true;
      void apply(true, false);
    }
    reflect(control.enabled);
    syncAccess();
    audio.addEventListener('loadedmetadata', syncAccess);
    audio.addEventListener('emptied', syncAccess);
    audio.addEventListener('error', syncAccess);
    audio.addEventListener('play', firstPlayback);
    audio.addEventListener('playing', firstPlayback);
    button.addEventListener('click', () => {
      autoAttempted = true;
      void apply(!control.enabled, true);
    });
    host.append(button);
    watchPlayer(audio, control);
  } catch {
    // The optional audio processing must leave the browser player available.
  } finally {
    if (deferred) {
      audio.src = sourceUrl;
      audio.removeAttribute('data-speech-src');
    }
  }
}

export function bindAssignmentAudio(container) {
  for (const audio of container.querySelectorAll('.weekend-audio audio[data-replay-src]')) {
    const source = audio.dataset.replaySrc;
    bindSpeechControl(audio, audio.parentElement, source);
    audio.src = source;
    audio.removeAttribute('data-replay-src');
  }
}

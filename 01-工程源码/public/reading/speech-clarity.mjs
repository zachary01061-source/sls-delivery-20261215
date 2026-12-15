// Selected from three speech windows and independently confirmed throughout each recording.
const candidates = new Set([
  'a266617b-de22-4943-99ef-96eb4dd58b15',
  'b7452e64-b656-4679-a2ab-3702ceeb4acb',
  '130da205-04fb-4a67-9809-f167a3cc2d97',
  '6e2d78ac-96b1-4f4d-8069-9fc11ba1b569',
  '1f1e0787-0677-4dff-9d0a-aa06bb6b2f47',
  '4d21363e-7bf2-4b09-8d82-204fa3b80353',
  '3282bcdd-c7b7-4a93-a0e9-2f9147da21b0',
  'd029a1c9-c737-4172-a91a-88d3e7d4e284',
]);
// Reserve additional headroom for each recording whose measured true peak needs it.
const extraHeadroom = new Map([
  ['130da205-04fb-4a67-9809-f167a3cc2d97.mp3', 2.7],
  ['1f1e0787-0677-4dff-9d0a-aa06bb6b2f47.mp3', 1.4],
]);
const legacyOrigin = 'https://sls-reading-zac.b-cdn.net';
const graphs = new WeakMap();
const preparations = new WeakMap();
let sharedContext;

function source(value) {
  try {
    const base = globalThis.location?.href || 'https://sls2517growth.b-cdn.net/';
    const url = new URL(value, base);
    if (![new URL(base).origin, legacyOrigin].includes(url.origin)) return null;
    const match = /^\/media\/listening\/([\da-f-]+)\.mp3$/.exec(url.pathname);
    return match && candidates.has(match[1]) ? url : null;
  } catch {
    return null;
  }
}

export function isSpeechClarityCandidate(sourceUrl) {
  return Boolean(source(sourceUrl));
}

function contextConstructor() {
  return globalThis.AudioContext || globalThis.webkitAudioContext;
}

// Call before setting src. A previously verified CDN may temporarily lose CORS.
// If its initial load fails, retry native playback before Web Audio is attached.
export function prepareSpeechClaritySource(audio, sourceUrl) {
  preparations.get(audio)?.cleanup();
  preparations.delete(audio);
  const url = source(sourceUrl);
  if (!url || !contextConstructor()) return false;
  if (url.origin === globalThis.location.origin) return true;
  const state = {failed: false, cleanup() { audio.removeEventListener('error', fallback); }};
  function fallback() {
    if (state.failed || graphs.has(audio) || audio.src !== url.href) return;
    state.failed = true;
    state.cleanup();
    const position = audio.currentTime;
    const wasPlaying = !audio.paused;
    audio.removeAttribute('crossorigin');
    audio.addEventListener('loadedmetadata', () => {
      if (audio.src !== url.href) return;
      if (position > 0) audio.currentTime = position;
      if (wasPlaying) audio.play().catch(() => {});
    }, {once: true});
    audio.load();
  }
  audio.crossOrigin = 'anonymous';
  audio.addEventListener('error', fallback);
  preparations.set(audio, state);
  return true;
}

function trimFor(sourceUrl) {
  const file = source(sourceUrl)?.pathname.split('/').pop();
  return 10 ** (-(1.5 + (extraHeadroom.get(file) || 0)) / 20);
}

// Both shelves are linear, time-invariant filters. No gating, compression or time stretching.
export function createSpeechClarityFilter(context, sourceUrl) {
  const bass = context.createBiquadFilter();
  bass.type = 'lowshelf';
  bass.frequency.value = 310;
  bass.gain.value = -1.5;
  const presence = context.createBiquadFilter();
  presence.type = 'highshelf';
  presence.frequency.value = 1150;
  presence.gain.value = 2.7;
  const trim = context.createGain();
  trim.gain.value = trimFor(sourceUrl);
  bass.connect(presence).connect(trim);
  return {input: bass, output: trim};
}

function graphFor(audio, context, sourceUrl) {
  const existing = graphs.get(audio);
  if (existing) {
    existing.trim.gain.value = trimFor(sourceUrl);
    existing.connect();
    return existing;
  }
  const dry = context.createGain();
  const wet = context.createGain();
  wet.gain.value = 0;
  const filter = createSpeechClarityFilter(context, sourceUrl);
  const input = context.createMediaElementSource(audio);
  let connected = false;
  const graph = {
    dry, wet, trim: filter.output,
    connect() {
      if (connected) return;
      dry.connect(context.destination);
      filter.output.connect(wet).connect(context.destination);
      input.connect(dry);
      input.connect(filter.input);
      connected = true;
    },
    disconnect() {
      if (!connected) return;
      for (const node of [input, dry, filter.output, wet]) node.disconnect();
      connected = false;
    },
  };
  graph.connect();
  graphs.set(audio, graph);
  return graph;
}

function mix(graph, context, enabled) {
  const now = context.currentTime;
  for (const [gain, value] of [[graph.wet.gain, Number(enabled)], [graph.dry.gain, Number(!enabled)]]) {
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
    }
    gain.linearRampToValueAtTime(value, now + 0.025);
  }
}

export function attachSpeechClarity(audio, {sourceUrl, onChange} = {}) {
  const url = source(sourceUrl);
  let enabled = false;
  let disposed = false;
  let sequence = 0;
  let context;
  function available() {
    if (disposed || !url || !contextConstructor() || preparations.get(audio)?.failed) return false;
    return url.origin === globalThis.location.origin || audio.crossOrigin === 'anonymous';
  }
  function report(value) {
    if (enabled !== value) {
      enabled = value;
      onChange?.(value);
    }
  }
  function neutral() {
    const graph = graphs.get(audio);
    if (graph && context) mix(graph, context, false);
    report(false);
  }
  function resumeGraph() {
    if (!audio.paused && context && context.state !== 'running' && document.visibilityState !== 'hidden') {
      context.resume().catch(neutral);
    }
  }
  function onSourceChange() {
    if (audio.src !== url?.href) neutral();
  }
  audio.addEventListener('play', resumeGraph);
  audio.addEventListener('loadstart', onSourceChange);
  globalThis.document?.addEventListener('visibilitychange', resumeGraph);
  return {
    get available() { return available(); },
    get enabled() { return enabled; },
    async setEnabled(value) {
      const request = ++sequence;
      if (!value || !available()) {
        neutral();
        return false;
      }
      try {
        const Constructor = contextConstructor();
        context = sharedContext ||= new Constructor();
        if (context.state !== 'running') await context.resume();
        if (request !== sequence || disposed || context.state !== 'running' || !available()) return enabled;
        if (audio.error || audio.src !== url.href) return false;
        const graph = graphFor(audio, context, url.href);
        mix(graph, context, true);
        report(true);
        return true;
      } catch {
        neutral();
        return false;
      }
    },
    dispose() {
      ++sequence;
      neutral();
      disposed = true;
      preparations.get(audio)?.cleanup();
      if (!audio.isConnected) graphs.get(audio)?.disconnect();
      audio.removeEventListener('play', resumeGraph);
      audio.removeEventListener('loadstart', onSourceChange);
      globalThis.document?.removeEventListener('visibilitychange', resumeGraph);
    },
  };
}

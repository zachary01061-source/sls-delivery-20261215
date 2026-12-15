import {bindSpeechControl} from '../reading/speech-control.mjs';
import {resolveAudioSource} from '../reading/audio-source.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
let cueIndex;
let active;
function loadIndex() {
  if (!cueIndex) {
    cueIndex = fetch(new URL('./listening-review-cues.json', import.meta.url)).then(response => {
      if (!response.ok) throw Error('cue index unavailable');
      return response.json();
    }).catch(error => { cueIndex = null; throw error; });
  }
  return cueIndex;
}

export function reviewAudioMarkup(task) {
  if (!task.audio) return '';
  const seen = new Set();
  const slots = (task.slots || []).filter(s => !seen.has(String(s.id)) && seen.add(String(s.id)));
  if (!slots.length) return '';
  const buttons = slots.map(s => '<button type="button" class="soft" disabled data-cue-id="'+escape(s.id)+'" data-number="'+escape(s.number)+'">第 '+escape(s.number)+' 题</button>').join(' ');
  return '<div data-review-audio data-unit="'+escape(task.audioUnitId)+'" data-source="'+escape(task.audio)+'"><strong>错题精听</strong><div data-audio-choices>'+buttons+'</div><div data-cue-manual hidden><label>自选起点 <input type="text" inputmode="text" maxlength="8" placeholder="如 2:15" data-cue-time></label> <button class="soft" type="button" data-custom-play>试听 20 秒</button></div><small role="status" data-audio-status>正在读取录音位置…</small></div>';
}

const players = new WeakMap();
function mount(box) {
  const buttons = [...box.querySelectorAll('[data-cue-id]')];
  const status = box.querySelector('[data-audio-status]');
  const manualBox = box.querySelector('[data-cue-manual]');
  const manualButton = box.querySelector('[data-custom-play]');
  const manualTime = box.querySelector('[data-cue-time]');
  const player = document.createElement('audio');
  player.preload = 'none';
  box.append(player);
  const src = resolveAudioSource(box.dataset.source, location.origin);
  bindSpeechControl(player,box.querySelector('[data-audio-choices]'),src);
  let chosen, selected, positioning=false, request = 0, stopTimer;
  const ranges = new Map();
  function note(value) { status.textContent = value; }
  function stop() {
    request++;
    clearTimeout(stopTimer);
    player.pause();
    if (active === stop) active = undefined;
    if (selected) selected.setAttribute('aria-pressed','false');
    selected = undefined; positioning=false;
  }
  function finish() {
    stop();
    note('片段已播完，可再次试听。');
  }
  function checkEnd() {
    clearTimeout(stopTimer);
    if (!selected || positioning || player.paused) return;
    if (!box.isConnected) { stop(); return; }
    const remaining = chosen[1] - player.currentTime;
    if (remaining <= .07) { finish(); return; }
    stopTimer = setTimeout(checkEnd, Math.min(1000, Math.max(60, remaining * 1000)));
  }
  player.addEventListener('timeupdate', checkEnd);
  player.addEventListener('playing', checkEnd);
  player.addEventListener('waiting',()=>{if(selected&&!positioning)note('片段正在缓冲，再次点击可暂停。');});
  player.addEventListener('ended', () => { if (selected) finish(); });
  player.addEventListener('error', () => {
    if (selected) { stop(); note('录音暂时无法播放，请再试一次。'); }
  });
  function play(button, range = ranges.get(button.dataset.cueId)) {
    if (!range) return;
    if (selected === button) { stop(); note('已暂停，可从片段开头重听。'); return; }
    if (active) active();
    const token = ++request;
    chosen = [...range]; selected = button; active = stop; positioning=true;
    button.setAttribute('aria-pressed','true');
    note(button === manualButton ? '正在定位到自选起点…' : '正在定位第 '+button.dataset.number+' 题…');
    // Keep a single media resource across selections so already buffered ranges remain playable.
    player.muted = true;
    function positioned() {
      if (request !== token || !selected || player.seeking || player.readyState<2) return;
      if (player.currentTime < chosen[0]-.25 || player.currentTime >= chosen[1]) return;
      positioning=false; player.muted = false;
      note('正在播放 '+clock(range[0])+'–'+clock(chosen[1])+'，再次点击可暂停。');
      checkEnd();
    }
    function seek() {
      if (request !== token) return;
      if (Number.isFinite(player.duration) && player.duration <= range[0]) {
        stop(); note(button === manualButton ? '起点超出了录音时长。请填写早于 '+clock(player.duration)+' 的位置。' : '录音版本与定位不符，请重新打开本题。'); return;
      }
      if (Number.isFinite(player.duration)) chosen[1]=Math.min(range[1],player.duration);
      player.currentTime=chosen[0];
      positioned();
    };
    player.onloadedmetadata=seek;
    player.onseeked = positioned;
    player.oncanplay = positioned;
    player.onpause = () => {
      if (request === token && selected && player.currentTime >= range[1]-.20) finish();
    };
    if(player.getAttribute('src')!==src)player.src=src;
    else if(player.error)player.load();
    if(player.readyState>=1)seek();
    if(request!==token)return;
    player.play().catch(() => {
      if (request === token) { stop(); note('播放未开始，请再点一次题号。'); }
    });
  }
  manualTime.addEventListener('keydown', e => {
    if (e.key === 'Enter') {e.preventDefault();manualButton.click();}
  });
  box.addEventListener('click', e => {
    if (e.target.closest?.('[data-custom-play]')) {
      if (selected===manualButton) {stop();note('已暂停，可调整起点。');return;}
      const value=manualTime.value.trim().replace('：',':');
      const match=/^(?:(\d{1,3}):([0-5]\d)|(\d{1,4}))$/.exec(value);
      if (!match) {note('请输入起始分秒（如 2:15），也可直接填秒数。');manualTime.focus();return;}
      const start=match[3] ? Number(match[3]) : Number(match[1])*60+Number(match[2]);
      play(manualButton,[start,start+20]);return;
    }
    const button = e.target.closest?.('[data-cue-id]');
    if (button && !button.disabled) play(button);
  });
  loadIndex().then(index => {
    const paper = index[box.dataset.unit];
    const items = paper && src && resolveAudioSource(paper[0], location.origin)===src ? paper[1] : {};
    for (const button of buttons) {
      const range = items[button.dataset.cueId];
      if (!Array.isArray(range) || !(range[1]>range[0] && range[0]>=0)) {
        button.textContent += ' · 暂无定位'; continue;
      }
      ranges.set(button.dataset.cueId,range);
      button.textContent += (range[2] === 'group' ? ' · 题组 ' : ' · ') + clock(range[0])+'–'+clock(range[1]);
      button.disabled=false;button.setAttribute('aria-pressed','false');
    }
    manualBox.hidden = ranges.size === buttons.length || !src;
    note(ranges.size === buttons.length ? '点击题号播放对应片段。' : '暂无定位的题可自选起点试听。');
  }).catch(() => {manualBox.hidden=!src;note('录音位置加载失败，可自选起点试听。');});
  return {playById(id) {
    const button=buttons.find(b=>b.dataset.cueId===String(id));
    if (!button || button.disabled) return false;
    play(button);return true;
  }};
}

const connected = new WeakSet();
export function attachReviewAudio(container) {
  for (const box of container.querySelectorAll('[data-review-audio]')) {
    if (!players.has(box)) players.set(box,mount(box));
  }
  if (connected.has(container)) return;
  connected.add(container);
  container.addEventListener('review-audio-question',event => {
    for (const box of container.querySelectorAll('[data-review-audio]')) {
      if (players.get(box)?.playById(event.detail?.id)) {event.stopPropagation();break;}
    }
  });
}

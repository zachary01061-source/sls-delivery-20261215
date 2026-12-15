const protectedControls = 'input,textarea,select,button,a,audio,summary,[draggable="true"],[contenteditable]:not([contenteditable="false"])';
const questionZones = '.question-pane :is(.group-instruction,.group-title,.group-context,.options-bank,.question-prompt,.answer-option)';
const word = /[\p{L}\p{M}\p{N}]+(?:['’‑-][\p{L}\p{M}\p{N}]+)*/gu;

function textNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}

function rangeOffsets(area, range) {
  const prefix = document.createRange();
  prefix.selectNodeContents(area);
  prefix.setEnd(range.startContainer, range.startOffset);
  const start = prefix.toString().length;
  return {start, end: start + range.toString().length};
}

function storedMarks(area) {
  return [...area.querySelectorAll('mark')].map(mark => {
    const range = document.createRange();
    range.selectNodeContents(mark);
    return {...rangeOffsets(area, range), quote: mark.textContent};
  }).filter(item => item.quote.trim());
}

function paint(area, ranges) {
  for (const mark of area.querySelectorAll('mark')) mark.replaceWith(...mark.childNodes);
  area.normalize();
  let offset = 0;
  for (const node of textNodes(area)) {
    const end = offset + node.length;
    const matches = ranges.filter(item => item.start < end && offset < item.end);
    // Split backwards so offsets into the original text node stay valid.
    for (const item of matches.reverse()) {
      const from = Math.max(0, item.start - offset);
      const to = Math.min(node.length, item.end - offset);
      if (to <= from) continue;
      if (to < node.length) node.splitText(to);
      const selected = from ? node.splitText(from) : node;
      const mark = document.createElement('mark');
      mark.dataset.highlightStart = item.start;
      selected.replaceWith(mark);
      mark.append(selected);
    }
    offset = end;
  }
}

function atPoint(x, y, area) {
  const caret = document.caretPositionFromPoint?.(x, y);
  const fallback = caret ? null : document.caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode || fallback?.startContainer;
  const offset = caret?.offset ?? fallback?.startOffset;
  if (node?.nodeType !== Node.TEXT_NODE || !area.contains(node)) return null;
  for (const match of node.data.matchAll(word)) {
    const end = match.index + match[0].length;
    if (offset < match.index || offset > end) continue;
    const range = document.createRange();
    range.setStart(node, match.index);
    range.setEnd(node, end);
    if (containsPoint(range, x, y)) return range;
  }
  return null;
}

function containsPoint(range, x, y) {
  return [...range.getClientRects()].some(rect => x >= rect.left - 1 && x <= rect.right + 1 && y >= rect.top && y <= rect.bottom);
}

export function submissionAnnotations(session, passageId) {
  const saved = session.highlightRanges?.[passageId] || {};
  const result = [];
  if (!Object.hasOwn(saved, 'article') && session.highlightHtml?.[passageId]) {
    const doc = new DOMParser().parseFromString(session.highlightHtml[passageId], 'text/html');
    for (const mark of storedMarks(doc.body)) result.push({...mark, scope: 'article'});
  }
  for (const [scope, ranges] of Object.entries(saved)) {
    for (const range of ranges) result.push({...range, scope});
  }
  return result.slice(0, 100).map(item => ({...item, passageId, color: 'yellow'}));
}

function handleHighlightShortcut(event) {
  if (!event.altKey || event.code !== 'KeyH' || event.target.closest?.(protectedControls)) return;
  const button = document.querySelector('.exam-shell [data-action="highlight"]');
  if (button) {
    event.preventDefault();
    button.click();
  }
}

export function attachExamHighlights(root, session, passageId, persist, message, customZones) {
  const zones = customZones ?? new Map();
  if (!customZones) {
    const article = root.querySelector('#article-body');
    if (article) zones.set('article', article);
    root.querySelectorAll(questionZones).forEach((area, i) => zones.set('question-' + i, area));
    root.querySelectorAll('.match-matrix th[scope="row"]').forEach((area, i) => zones.set('question-statement-' + i, area));
  }
  const article = zones.get('article');
  const records = (session.highlightRanges ??= {})[passageId] ??= {};
  for (const [key, area] of zones) {
    area.dataset.highlightZone = key;
    if (key === 'article' && !Object.hasOwn(records, key) && session.highlightHtml?.[passageId]) {
      records[key] = storedMarks(area);
    }
    if (records[key]?.length) paint(area, records[key]);
  }
  let savedSelection = null;
  const selection = () => {
    const selected = window.getSelection();
    if (!selected?.rangeCount || selected.isCollapsed) return null;
    const range = selected.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const area = (node.nodeType === 1 ? node : node.parentElement)?.closest('[data-highlight-zone]');
    return area && root.contains(area) ? {area, range: range.cloneRange()} : null;
  };

  function update(area, ranges) {
    records[area.dataset.highlightZone] = ranges;
    if (area === article && session.highlightHtml) delete session.highlightHtml[passageId];
    paint(area, ranges);
  }

  function toggle(area, range) {
    const text = area.textContent;
    let {start, end} = rangeOffsets(area, range);
    while (start < end && /\s/u.test(text[start])) start++;
    while (end > start && /\s/u.test(text[end - 1])) end--;
    if (start === end) return;
    const existing = records[area.dataset.highlightZone] || [];
    const covering = existing.find(item => item.start <= start && end <= item.end);
    if (covering) {
      update(area, existing.filter(item => item !== covering));
    } else {
      const overlaps = existing.filter(item => item.start < end && start < item.end);
      for (const item of overlaps) {
        start = Math.min(start, item.start);
        end = Math.max(end, item.end);
      }
      if (end - start > 2000) return message('每条标注最多可选 2000 个字符。');
      const retained = existing.filter(item => !overlaps.includes(item));
      const total = Object.values(records).reduce((n, list) => n + list.length, 0);
      if (total - overlaps.length >= 100) return message('本篇已保存 100 条标注，可先移除用过的标注。');
      retained.push({start, end, quote: text.slice(start, end)});
      update(area, retained.sort((a, b) => a.start - b.start));
    }
    savedSelection = null;
    window.getSelection()?.removeAllRanges();
    persist();
  }

  root.addEventListener('pointerdown', event => {
    if (event.button === 2 || (event.button === 0 && event.ctrlKey) || event.target.closest('[data-action="highlight"]')) {
      savedSelection = selection();
    } else {
      savedSelection = null;
    }
  }, true);
  root.addEventListener('mousedown', event => {
    if (event.target.closest('[data-action="highlight"]')) event.preventDefault();
  });
  function highlightAt(target, x, y, previous) {
    if (target.closest(protectedControls)) return false;
    const area = target.closest('[data-highlight-zone]');
    if (!area) return false;
    const selected = [previous, selection()].find(item => item?.area === area &&
      (containsPoint(item.range, x, y) || x === 0 && y === 0));
    if (selected) {
      toggle(area, selected.range);
      return true;
    }
    const mark = target.closest('mark[data-highlight-start]');
    if (mark) {
      update(area, (records[area.dataset.highlightZone] || []).filter(item => item.start !== Number(mark.dataset.highlightStart)));
      window.getSelection()?.removeAllRanges();
      persist();
      return true;
    }
    const range = atPoint(x, y, area);
    if (!range) return false;
    toggle(area, range);
    return true;
  }

  // A finger can still scroll, pinch or adjust a selection until it rests on text.
  let hold = null, lastTouchMark = null;
  function cancelHold() {
    if (hold) clearTimeout(hold.timer);
    hold = null;
  }
  root.addEventListener('touchstart', event => {
    cancelHold();
    lastTouchMark = null;
    const target = event.target;
    if (event.touches.length !== 1 || target.closest(protectedControls) || !target.closest('[data-highlight-zone]')) return;
    const {identifier, clientX:x, clientY:y} = event.touches[0];
    const previous = selection();
    hold = {identifier, x, y, marked:false, timer:setTimeout(() => {
      if (!root.isConnected || document.hidden) return cancelHold();
      hold.marked = highlightAt(target, x, y, previous);
      if (hold.marked) lastTouchMark = {x, y, time:performance.now()};
    }, 450)};
  }, {passive:true});
  root.addEventListener('touchmove', event => {
    if (!hold) return;
    const point = event.touches[0];
    if (event.touches.length !== 1 || point.identifier !== hold.identifier ||
        Math.hypot(point.clientX-hold.x, point.clientY-hold.y) > 10) cancelHold();
  }, {passive:true});
  root.addEventListener('scroll', cancelHold, true);
  root.addEventListener('touchcancel', cancelHold, {passive:true});
  root.addEventListener('touchend', event => {
    if (hold?.marked) {
      // A long press on the words of a radio label must not also choose the answer.
      if (event.cancelable) event.preventDefault();
      window.getSelection()?.removeAllRanges();
    }
    cancelHold();
  }, {passive:false});
  root.addEventListener('contextmenu', event => {
    if (event.target.closest(protectedControls) || !event.target.closest('[data-highlight-zone]')) return;
    const nearTouch = point => point && Math.hypot(event.clientX-point.x, event.clientY-point.y) < 18;
    if (event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents ||
        nearTouch(hold) || (event.pointerType !== 'mouse' && nearTouch(lastTouchMark) && performance.now()-lastTouchMark.time < 900)) {
      event.preventDefault();
      return;
    }
    if (highlightAt(event.target, event.clientX, event.clientY, savedSelection)) event.preventDefault();
    savedSelection = null;
  });

  function highlight() {
    const selected = selection() || savedSelection;
    if (selected) toggle(selected.area, selected.range);
    else message('选中原文或题目里的文字，再按高亮。也可以用鼠标右键或手指长按标出一个词。');
  }
  document.addEventListener('keydown', handleHighlightShortcut);
  return {
    highlight,
    clear() {
      for (const [key, area] of zones) if (records[key]?.length) update(area, []);
      persist();
    }
  };
}

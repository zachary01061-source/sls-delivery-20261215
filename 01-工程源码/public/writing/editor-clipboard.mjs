// Only answer fields opt in. Reading tools, feedback and teacher forms keep their usual clipboard behavior.
const writingFields = [
  '#essay #response',
  '#g-work[data-skill="writing"] textarea[name="response"]',
  '#g-lesson[data-lesson-key^="writing:"] textarea',
].join(', ');
const transferEdits = new Set([
  'insertFromPaste', 'insertFromPasteAsQuotation', 'insertFromDrop', 'insertFromYank',
  'deleteByCut', 'deleteByDrag',
]);

function restrictTransfer(event) {
  const field = event.target;
  if (!(field instanceof HTMLTextAreaElement) || !field.matches(writingFields) || field.readOnly || field.disabled) return;
  if (event.type === 'keydown') {
    if (event.isComposing || event.keyCode === 229 || event.altKey) return;
    const key = event.key.toLowerCase();
    const accelerator = event.metaKey || event.ctrlKey;
    if (!(accelerator && ['c', 'v', 'x', 'insert'].includes(key)) &&
        !(event.shiftKey && ['insert', 'delete'].includes(key))) return;
  }
  if (event.type === 'beforeinput' && !transferEdits.has(event.inputType)) return;
  event.preventDefault();
  if (event.type === 'dragover') {
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    return;
  }
  let note = field.form?.querySelector('[data-writing-input-notice]');
  if (!note && field.form) {
    note = document.createElement('small');
    note.dataset.writingInputNotice = '';
    note.setAttribute('role', 'status');
    field.insertAdjacentElement('afterend', note);
  }
  if (note) note.textContent = '写作区请直接打字，复制、剪切、粘贴和拖入文字已关闭。';
}

for (const type of ['keydown', 'beforeinput', 'paste', 'copy', 'cut', 'drop', 'dragstart', 'dragover']) {
  document.addEventListener(type, restrictTransfer, true);
}

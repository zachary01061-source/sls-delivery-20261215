import {bankTitle} from '../portal/bank-brand.mjs';
import {requireAccount} from './classroom.mjs';
import {mountTeacherPrint} from './teacher-print.mjs';

const root = document.querySelector('#app');

async function openPaper() {
  const account = await requireAccount();
  if (account.role !== 'admin') throw Error('请使用管理员账号打开试题打印页。');

  const ids = [...new Set(new URLSearchParams(location.search).getAll('paper'))];
  if (!ids.length || ids.length > 10 || ids.some(id => !id || id.length > 180)) {
    throw Error('题目链接不完整，请从题库重新选择。');
  }
  let local = {};
  try { local = JSON.parse(localStorage.getItem('sls-classroom-v2:' + account.name) || '{}') || {}; } catch {}
  const response = await fetch('/reading/catalog.json');
  if (!response.ok) throw Error('题库暂时无法读取，请刷新重试。');
  const catalog = await response.json();
  const passages = await Promise.all(ids.map(async id => {
    const own = local.custom?.find(p => p.id === id);
    if (own) return own;
    const file = catalog.find(row => row.id === id)?.file;
    if (file?.startsWith('/reading/data/')) {
      const res = await fetch(file);
      if (!res.ok) throw Error('题目暂时无法读取，请刷新重试。');
      const passage = await res.json();
      if (passage.id === id && Array.isArray(passage.groups)) return passage;
    }
    const active = local.session?.passages?.find(p => p.id === id);
    if (active && Array.isArray(active.groups)) return active;
    throw Error('未找到所选题目，请返回题库重新打开。');
  }));
  const first = passages[0];
  const section = first.subject === 'listening' ? 'listening' : 'library';
  const title = passages.length === 1 ? first.title : (section === 'listening' ? 'IELTS Listening' : 'IELTS Reading');
  const book = first.id.match(/^cambridge-(\d+)-test-(\d+)-/);
  const backHref = '/reading/index.html#' + (book ? 'cambridge/' + book[1] + '/' + book[2] : section);
  document.title=bankTitle(title + ' · 试题打印');
  await mountTeacherPrint(root, {passages, title, backHref});
  async function verifyAccess() {
    try {
      const current = await requireAccount();
      if (current.role !== 'admin' || current.name !== account.name) location.replace('/portal/');
    } catch {
      location.replace('/portal/');
    }
  }
  window.addEventListener('pageshow', event => { if (event.persisted) void verifyAccess(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void verifyAccess(); });
}

try {
  await openPaper();
} catch (error) {
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = error.message || '题目加载失败，请刷新重试。';
  const back = document.createElement('a');
  back.href = '/portal/';
  back.textContent = '返回成长平台';
  root.replaceChildren(message, back);
} finally {
  root.removeAttribute('aria-busy');
}

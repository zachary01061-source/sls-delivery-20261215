import {quotes} from './quotes.mjs';

const subjects = ['login', 'teacher', 'student', 'reading', 'listening', 'writing', 'speaking', 'ideas', 'weekly', 'vocabulary', 'advanced', 'complete'];

function quoteFor(subject, passage) {
  if (subject === 'teacher') return quotes.find(quote => quote.id === 'alcott-sail') || quotes[0];
  let offset = Math.max(0, subjects.indexOf(subject));
  for (const ch of passage) offset = (offset * 31 + ch.codePointAt(0)) >>> 0;
  return quotes[offset % quotes.length];
}

class SchoolEncouragement extends HTMLElement {
  connectedCallback() {
    const {en, zh, author, work, source} = quoteFor(this.getAttribute('subject'), this.getAttribute('passage') || '');
    const figure = document.createElement('figure');
    figure.className = 'sls-quotation';
    const text = document.createElement('blockquote');
    text.className = 'sls-training-line';
    text.cite = source;
    for (const [lang, className, content] of [['en', 'sls-line-en', en], ['zh-CN', 'sls-line-zh', zh]]) {
      const part = document.createElement('span');
      part.lang = lang;
      part.className = className;
      part.textContent = content;
      text.append(part);
    }
    const credit = document.createElement('figcaption');
    const link = document.createElement('a');
    link.className = 'sls-attribution';
    link.href = source;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const title = document.createElement('cite');
    title.textContent = work;
    link.append(author + ' · ', title);
    credit.append(link);
    figure.append(text, credit);
    this.replaceChildren(figure);
    if (!this.hasAttribute('inline')) {
      const motto = document.createElement('span');
      motto.className = 'sls-training-motto';
      motto.textContent = '育木成林　爱国荣校';
      this.append(motto);
    }
  }
}

customElements.define('sls-encouragement', SchoolEncouragement);

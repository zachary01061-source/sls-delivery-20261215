import {listeningFieldForm, matchesDate} from './answer-forms.mjs';

const numberWords = new Set('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth thirtieth fortieth fiftieth sixtieth seventieth eightieth ninetieth hundredth thousandth'.split(' '));
const numericToken = word => /^[$£€]?[+-]?\d[\d,.:/–-]*(?:st|nd|rd|th|%|[ap]\.?m\.?|[a-z])?$/i.test(word) || numberWords.has(word);
const normalized = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g,' ');

function listedNumber(value, answers) {
  if (!answers || !answers.some(a => normalized(a) === value)) return false;
  // A postcode, card or phone number may be printed with spaces in the key.
  const joined = value.replace(/ /g,'');
  if (/^[a-z\d]+$/.test(joined) && /\d/.test(joined) && answers.some(a => normalized(a) === joined)) return true;
  if (/^(?:one|a|two|three|four|five|six|seven|eight|nine)[ -](?:half|halves|quarters?|thirds?|fourths?|fifths?|sixths?|sevenths?|eighths?|ninths?|tenths?)$/.test(value)) return true;
  if (!answers.some(a => /\d/.test(a))) return false;
  if (/^between \d[\d.:]* and \d[\d.:]*$/.test(value)) return true;
  return value.split(/[ -]+/).every(w => numericToken(w) || ['a','and','half','past','quarter','to'].includes(w));
}

export function exceedsWordLimit(value, q) {
  if (!q.maxWords) return false;
  const text = normalized(value);
  if (q.wordLimitExceptions?.some(a => normalized(a) === text) && q.answers?.some(a => normalized(a) === text)) return false;
  if (q.answerFormat === 'telephone' || q.answerFormat === 'postcode') {
    const identifier = listeningFieldForm(text, q.answerFormat);
    if (identifier && q.answers?.some(a => listeningFieldForm(a, q.answerFormat) === identifier)) return false;
  }
  const tokens = text.split(' ').filter(Boolean);
  if (!q.allowNumber) return tokens.length > q.maxWords;
  if (listedNumber(text, q.answers)) return false;
  let numbers = 0, words = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (numericToken(tokens[i])) {
      numbers++;
      if (/^(to|[-–—])$/.test(tokens[i+1] || '') && numericToken(tokens[i+2] || '')) i += 2;
    } else words++;
  }
  // A day and its year express one calendar date. Keep the word limit for the month and any other words.
  if (numbers > 1 && q.answers?.some(key => matchesDate(text, normalized(key)))) numbers = 1;
  return words > q.maxWords || numbers > 1;
}

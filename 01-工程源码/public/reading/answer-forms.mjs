export function normalizeAnswer(value) {
  return String(value ?? '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase();
}

// Only listed spelling equivalents are interchangeable. Word order, number,
// modifiers and all other words still have to match the complete key.
const spellingPairs = [
  ['acknowledgement','acknowledgment'], ['aeroplane','airplane'], ['ageing','aging'],
  ['archaeologist','archeologist'], ['archaeologists','archeologists'],
  ['behaviour','behavior'], ['behaviours','behaviors'], ['catalogues','catalogs'],
  ['centre','center'], ['centres','centers'], ['centimetres','centimeters'],
  ['civilisations','civilizations'], ['colonisation','colonization'],
  ['colour','color'], ['colours','colors'], ['coloured','colored'],
  ['computerised','computerized'], ['defences','defenses'],
  ['fertiliser','fertilizer'], ['fertilisers','fertilizers'], ['fertilisation','fertilization'],
  ['fibre','fiber'], ['fibres','fibers'], ['flavour','flavor'],
  ['harbour','harbor'], ['humour','humor'], ['industrialisation','industrialization'],
  ['jewellery','jewelry'], ['labour','labor'], ['mould','mold'], ['neighbours','neighbors'],
  ['organised','organized'], ['organisational','organizational'], ['polarised','polarized'],
  ['rumour','rumor'], ['salinisation','salinization'], ['socialise','socialize'],
  ['stabilise','stabilize'], ['standardisation','standardization'], ['theatre','theater'],
  ['travellers','travelers'], ['travelling','traveling'],
  ['urbanisation','urbanization'], ['visualisation','visualization']
];
const spellings = new Map(spellingPairs);
const monthNames = 'january february march april may june july august september october november december'.split(' ');
const months = new Map(monthNames.flatMap((month, i) => [[month, i + 1], [month.slice(0, 3), i + 1]]));
months.set('sept', 9);

function dayNumber(word) {
  const match = /^(\d{1,2})(st|nd|rd|th)?$/.exec(word);
  if (!match) return 0;
  const day = Number(match[1]);
  const suffix = day >= 11 && day <= 13 ? 'th' : ({1:'st', 2:'nd', 3:'rd'})[day % 10] || 'th';
  return day >= 1 && day <= 31 && (!match[2] || match[2] === suffix) ? day : 0;
}

function namedDate(text) {
  const tokens = text.replace(/,/g, ' ').trim().split(/\s+/);
  const year = /^\d{4}$/.test(tokens.at(-1)) ? tokens.pop() : '';
  const parts = tokens.join(' ');
  const match = /^(?:the )?(\d{1,2}(?:st|nd|rd|th)?) (?:of )?([a-z]+)\.?$/.exec(parts);
  const reversed = !match && /^([a-z]+)\.? (?:the )?(\d{1,2}(?:st|nd|rd|th)?)$/.exec(parts);
  if (!match && !reversed) return '';
  const day = dayNumber(match ? match[1] : reversed[2]);
  const month = months.get(match ? match[2] : reversed[1]);
  return day && month ? [year, month, day].join('/') : '';
}

export function matchesDate(answer, key) {
  const expected = namedDate(key);
  if (!expected) return false;
  if (namedDate(answer) === expected) return true;
  // Only non-ambiguous complete numeric dates with an explicit year.
  const numeric = /^(\d{1,2})([/.\-])(\d{1,2})\2(\d{4})$/.exec(answer);
  if (!numeric) return false;
  const first = Number(numeric[1]), second = Number(numeric[3]), year = numeric[4];
  if (first > 12) return [year, second, first].join('/') === expected;
  if (second > 12) return [year, first, second].join('/') === expected;
  return false;
}

function textForm(text) {
  return text
    .replace(/[‐‑]/g, '-')
    .replace(/(?<=\d)[–−](?=\d)/g, '-')
    .replace(/(?<=[a-z])\s*,\s*(?=[a-z])/gi, ',')
    .replace(/[a-z]+/g, word => spellings.get(word) || word);
}

// A thousands separator or a clock separator does not change a spoken
// amount or time. Keep units, decimals, and the stated meridian significant.
function listeningForm(text) {
  if (/^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(text)) return text.replaceAll(',', '');
  const clock = /^(\d{1,2})[:.](\d{2})\s*([ap])\.?m\.?$/.exec(text);
  if (clock && Number(clock[1]) >= 1 && Number(clock[1]) <= 12 && Number(clock[2]) < 60) {
    return Number(clock[1]) + ':' + clock[2] + clock[3] + 'm';
  }
  return text;
}

// These formats apply only where the question asks for this kind of answer.
// Keep leading zeroes, every letter and digit, and an explicitly supplied meridian.
export function listeningFieldForm(value, format) {
  const text = normalizeAnswer(value);
  if (format === 'telephone' && /^(?:\(\d+\)[ -]?)?\d+(?:[ -]\d+)*$/.test(text)) {
    return text.replace(/[ ()-]/g, '');
  }
  if (format === 'postcode' && /^[a-z]{1,2}\d[\da-z]? ?\d[a-z]{2}$/.test(text)) {
    return text.replace(' ', '');
  }
  if (format === 'clock') {
    const clock = /^(\d{1,2})[:.](\d{2})(?:\s*([ap])\.?m\.?)?$/.exec(text);
    if (clock && +clock[1] < (clock[3] ? 13 : 24) && (!clock[3] || +clock[1] >= 1) && +clock[2] < 60) {
      return +clock[1] + ':' + clock[2] + (clock[3] ? clock[3] + 'm' : '');
    }
  }
  return '';
}

// Return the identity of the matching answer so that two spellings of the
// same response cannot earn two marks in an either-order question.
export function matchAnswer(value, question, type, subject) {
  const answer = normalizeAnswer(value);
  if (!answer) return null;
  const text = type === 'text' && (subject === 'reading' || subject === 'listening');
  const listening = text && subject === 'listening';
  const listeningValue = value => listeningFieldForm(value, question.answerFormat) || listeningForm(textForm(value));
  const candidate = listening ? listeningValue(answer) : text ? textForm(answer) : answer;
  const wordList = question.unorderedWords === true && text;
  const sorted = value => value.split(/[\s,]+/).filter(Boolean).sort().join(' ');
  const date = text && subject === 'listening' && /\d/.test(answer);
  for (const expected of question.answers || []) {
    const key = normalizeAnswer(expected);
    const form = listening ? listeningValue(key) : text ? textForm(key) : key;
    if (candidate === form || (wordList && sorted(candidate) === sorted(form)) || (date && matchesDate(answer, key))) {
      return Object.hasOwn(question.answerIdentities || {}, expected) ? question.answerIdentities[expected] : form;
    }
  }
  return null;
}

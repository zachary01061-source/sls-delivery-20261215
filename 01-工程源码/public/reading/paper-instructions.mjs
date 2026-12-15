// Strip only a standalone imported range. A following word limit or figure stays in the paper.
export function instructionLines(instruction) {
  const lines = String(instruction || '').trim().split(/\n+/).map(line => line.trim()).filter(Boolean);
  const header = /^(?:part\s*\d+\s*[,.:–-]?\s*)?questions?\s*\d+[a-z]?(?:\s*(?:[-–—,]|and|&)\s*\d+[a-z]?)*\s*[.:]?$/i;
  while (lines.length && header.test(lines[0].replace(/\*\*/g, '').trim())) lines.shift();
  return lines;
}

export function groupRange(numbers) {
  const [first] = numbers, last = numbers.at(-1);
  if (numbers.length === 1) return 'Question ' + first;
  if (numbers.length === 2) return 'Questions ' + first + ' and ' + last;
  const consecutive = numbers.every((n, i) => Number(n) === Number(first) + i);
  return 'Questions ' + (consecutive ? first + '–' + last : numbers.join(', '));
}

export function emphasiseInstruction(line) {
  // Protect source Markdown emphasis and images before formatting plain instructions.
  const keywords = /\b(?:(?:NO MORE THAN |UP TO )?(?:ONE|TWO|THREE|FOUR|FIVE) WORDS?(?: (?:AND\/OR|OR|AND) (?:A |ONE )?NUMBERS?)?(?: ONLY)?|(?:TWO|THREE|FOUR|FIVE)(?= letters?\b)|NB|TRUE|FALSE|YES|NO|NOT GIVEN|[A-Z]\s*[-–—]\s*[A-Z]|[A-Z](?:, [A-Z])*(?:,? or [A-Z]))\b/g;
  return line.split(/(\*\*[^*]+\*\*|!\[[^\]]*\]\([^)]+\))/g)
    .map((part,i) => i % 2 ? part : part.replace(keywords,'**$&**')).join('');
}

// Renumber references to answer boxes only. Counts, years, diagram labels and
// numbers in image URLs are part of the source and must remain unchanged.
export function displayedDirections(instruction,rows){
  const visible=rows.map(row=>[Number(row.question.sourceSlot??row.question.sourceNumber),row.displayNumber??row.number]);
  const reference=/\b(questions?|box(?:es)?|blanks?)(\s+)(\*{0,2})(\d{1,2})(\*{0,2})(?:(\s*(?:[-–—&]|and|to)\s*)(\*{0,2})(\d{1,2})(\*{0,2}))?(?!\d)/gi;
  return String(instruction||'').split(/(!\[[^\]]*\]\([^)]+\))/g).map((part,i)=>i%2?part:part.replace(reference,
    (whole,label,space,bold1,start,bold2,join,bold3,end,bold4)=>{
      const numbers=visible.filter(([slot])=>slot>=Number(start)&&slot<=Number(end??start)).map(([,number])=>number);
      if(!numbers.length)return whole;
      const range=numbers.length===1?String(numbers[0]):numbers.every((n,j)=>n===numbers[0]+j)?
        numbers[0]+(/and|&/i.test(join)?' and ':'–')+numbers.at(-1):numbers.join(', ');
      return label+space+bold1+range+(bold4||bold2);
    })).join('');
}

const judgementTypes = new Set(['ynng','tfng']);
const printedRange = /^\s*\**\s*questions?\s*(\d+)\s*[-–—]\s*(\d+)\s*\**/i;
function answerFamily(questions) {
  const answers = new Set(questions.flatMap(q => q.answers || []));
  const views = answers.has('YES') || answers.has('NO');
  const facts = answers.has('TRUE') || answers.has('FALSE');
  return views === facts ? '' : views ? 'ynng' : 'tfng';
}
function judgementInstruction(source, type) {
  const plain = source.replace(/\*/g,'').replace(/\s+/g,' ');
  const views = type === 'ynng';
  const labels = views ? ['YES','NO','NOT GIVEN'] : ['TRUE','FALSE','NOT GIVEN'];
  const definitions = labels.every(label => new RegExp('\\b'+label+'\\s+if\\b','i').test(plain));
  const mentionsViews = /\b(?:claims|views|opinions) of the writ(?:er|ter)|what the writer thinks/i.test(plain);
  const mentionsFacts = /agree[, ]+with the information|contradicts the information|no information on this/i.test(plain);
  if (definitions && (views ? mentionsViews && !mentionsFacts : mentionsFacts && !mentionsViews)) return source;
  const header = source.match(printedRange)?.[0].trim();
  const passage = source.match(/\bReading Passage\s+[1-3]\b/i)?.[0] || 'the passage';
  const lines = views
    ? [`Do the following statements agree with the views of the writer in ${passage}?`,
       'YES if the statement agrees with the views of the writer.',
       'NO if the statement contradicts the views of the writer.',
       'NOT GIVEN if it is impossible to say what the writer thinks about this.']
    : [`Do the following statements agree with the information given in ${passage}?`,
       'TRUE if the statement agrees with the information.',
       'FALSE if the statement contradicts the information.',
       'NOT GIVEN if the passage does not say whether the statement is true or false.'];
  return [...(header ? [header] : []), ...lines].join('\n');
}

// Some imports separated NOT GIVEN from the rest of its printed question range.
// Its neighbouring answers distinguish a YES/NO set from a TRUE/FALSE set.
export function judgementGroups(groups) {
  let range = null;
  return groups.map((group,index) => {
    if (!judgementTypes.has(group.type)) {range = null; return group;}
    const source = group.instruction || '';
    const header = source.match(printedRange);
    const within = (g,start,end) => judgementTypes.has(g.type) && g.questions?.length &&
      g.questions.every(q => Number(q.sourceSlot ?? q.sourceNumber) >= start && Number(q.sourceSlot ?? q.sourceNumber) <= end);
    if (header && (!range || Number(header[1]) !== range.start || Number(header[2]) !== range.end)) {
      const start = Number(header[1]), end = Number(header[2]), questions = [];
      for (let i=index; i<groups.length && within(groups[i],start,end); i++) questions.push(...groups[i].questions);
      range = {start,end,source,type:answerFamily(questions)};
    }
    if (range && !within(group,range.start,range.end)) range = null;
    const instruction = range?.source || source;
    const explicit = /\bYES\**\s+if\b/i.test(instruction) ? 'ynng' :
      /\bTRUE\**\s+if\b/i.test(instruction) ? 'tfng' : '';
    const type = answerFamily(group.questions) || range?.type || explicit || group.type;
    const direction = judgementInstruction(instruction,type);
    return type === group.type && direction === source ? group : {...group,type,sourceType:type,instruction:direction};
  });
}

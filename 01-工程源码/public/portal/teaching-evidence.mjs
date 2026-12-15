import {progressSubjects} from './school-progress.mjs';

// This view reads the existing growth model. It does not change marks, exclusions,
// retake detection, or the comparisons selected by buildProgress.
const subjectOrder=['vocabulary','listening','reading','writing','speaking'];
const finite=Number.isFinite;
const normalize=value=>String(value??'').trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const median=values=>{
  const ordered=values.filter(finite).slice().sort((a,b)=>a-b);
  if(!ordered.length)return null;
  const middle=Math.floor(ordered.length/2);
  return ordered.length%2?ordered[middle]:(ordered[middle-1]+ordered[middle])/2;
};
const scored=record=>record?.state==='scored'&&finite(record.value)&&['percent','band'].includes(record.metric);
const included=record=>record?.state!=='absent'&&record?.state!=='excluded';
const statusFor=comparisons=>{
  const up=comparisons.some(c=>c.delta>0),down=comparisons.some(c=>c.delta<0);
  return up&&down?'mixed':down?'support':up?'improved':comparisons.length?'stable':'unpaired';
};
const validComparisons=rows=>(rows||[]).filter(c=>c&&finite(c.delta)&&finite(c.first?.value)&&finite(c.last?.value)&&typeof c.group==='string');

function criterionCode(value,subject){
  const name=normalize(value).toUpperCase();
  if(['TA','TR','CC','LR','GRA','FC','P','PR'].includes(name))return name==='PR'?'P':name;
  const matched=[
    [/任务完成|TASK ACHIEVEMENT/,'TA'],[/任务回应|任务响应|TASK RESPONSE/,'TR'],
    [/词汇|LEXICAL/,'LR'],[/语法|GRAMMAR|GRAMMATICAL/,'GRA'],
    [/发音|PRONUNCIATION/,'P'],[/流利|FLUENCY/,'FC'],
    [/连贯|衔接|COHERENCE/,subject==='speaking'?'FC':'CC']
  ].find(([pattern])=>pattern.test(name));
  return matched?.[1]||'';
}

/** A record with scores for the four applicable criteria, not proof of written feedback. */
export function hasFourCriteria(record){
  if(!scored(record)||!['writing','speaking'].includes(record.subject))return false;
  const available=new Set(Object.entries(record.criteria||{})
    .filter(([,score])=>finite(score)&&score>=0&&score<=9)
    .map(([name])=>criterionCode(name,record.subject)).filter(Boolean));
  if(record.subject==='speaking')return ['FC','LR','GRA','P'].every(key=>available.has(key));
  const scope=normalize(record.scope);
  const task=/^task[ -]?1$/.test(scope)?'TA':/^task[ -]?2$/.test(scope)?'TR':null;
  return ['CC','LR','GRA'].every(key=>available.has(key))&&(task?available.has(task):available.has('TA')||available.has('TR'));
}

function scopeLabel(scope,subject){
  const normalized=normalize(scope);
  if(/^task[ -]?1$/.test(normalized))return '小作文（Task 1）';
  if(/^task[ -]?2$/.test(normalized))return '大作文（Task 2）';
  if(normalized==='全科试卷')return '整套试题';
  const part=/^(?:part|passage)\s*([1-4])$/.exec(normalized);
  if(part)return (subject==='reading'?'Passage ':'Part ')+part[1];
  return String(scope||'未登记规格');
}

function summarizeGroup(key,rows,subject){
  const c=rows[0].comparison,n=rows.length,eligible=n>=5;
  const firstDates=rows.map(r=>r.comparison.first.date).filter(Boolean).sort();
  const lastDates=rows.map(r=>r.comparison.last.date).filter(Boolean).sort();
  const direction={ce:'中译英',ec:'英译中'}[c.direction]||'';
  return {
    key,
    label:[scopeLabel(c.scope,subject),direction,c.metric==='percent'&&finite(c.denominator)?c.denominator+' 题':c.basis||'评分记录'].filter(Boolean).join(' · '),
    scope:c.scope,metric:c.metric,denominator:c.denominator??null,basis:c.basis||'',source:c.source||'',direction:c.direction||'',
    n,eligible,
    // Below five comparable learners, keep the evidence and its sample size but
    // do not promote it to a class-level result.
    deltaMedian:eligible?median(rows.map(r=>r.comparison.delta)):null,
    firstMedian:eligible?median(rows.map(r=>r.comparison.first.value)):null,
    lastMedian:eligible?median(rows.map(r=>r.comparison.last.value)):null,
    firstDate:firstDates[0]||null,lastDate:lastDates.at(-1)||null,
    firstDateRange:firstDates.length?[firstDates[0],firstDates.at(-1)]:null,
    lastDateRange:lastDates.length?[lastDates[0],lastDates.at(-1)]:null,
    rising:rows.filter(r=>r.comparison.delta>0).length,
    falling:rows.filter(r=>r.comparison.delta<0).length,
    stable:rows.filter(r=>r.comparison.delta===0).length,
    studentIds:rows.map(r=>r.studentId)
  };
}

/**
 * All counts follow the model's current class/date scope; `subject` can narrow it.
 * `active` means at least one effective score. `records.total` excludes absent /
 * excluded records, while including pending and unscored submissions.
 * `statuses` is mutually exclusive. A learner with both up and down comparisons
 * is always mixed, never also counted as support or improved.
 * Group deltaMedian is median(individual last - first), not lastMedian-firstMedian.
 */
export function buildTeachingEvidence(model,{subject=model?.subject||'all'}={}){
  const students=Array.isArray(model?.students)?model.students:[];
  const selected=subjectOrder.includes(subject)?[subject]:subjectOrder;
  const statuses={improved:0,mixed:0,support:0,stable:0,unpaired:0};
  const records={total:0,scored:0,pending:0,fourCriteria:0};
  let active=0,paired=0;
  for(const person of students){
    const rows=selected.flatMap(key=>person.subjects?.[key]?.records||[]);
    const comparisons=selected.flatMap(key=>validComparisons(person.subjects?.[key]?.comparisons));
    if(rows.some(scored))active++;
    if(comparisons.length)paired++;
    statuses[statusFor(comparisons)]++;
    for(const record of rows){
      if(included(record))records.total++;
      if(scored(record))records.scored++;
      if(record.state==='pending')records.pending++;
      if(hasFourCriteria(record))records.fourCriteria++;
    }
  }
  const subjects=selected.map(key=>{
    const summary={key,label:progressSubjects[key],total:students.length,active:0,paired:0,rising:0,mixed:0,falling:0,stable:0,unpaired:0};
    const groups=new Map();
    for(const person of students){
      const data=person.subjects?.[key],comparisons=validComparisons(data?.comparisons);
      if(data?.records?.some(scored))summary.active++;
      if(comparisons.length)summary.paired++;
      const status=statusFor(comparisons);
      summary[status==='improved'?'rising':status==='support'?'falling':status]++;
      for(const comparison of comparisons){
        // One student contributes one paired change to each existing model group.
        if(!groups.has(comparison.group))groups.set(comparison.group,new Map());
        groups.get(comparison.group).set(person.id,{studentId:person.id,comparison});
      }
    }
    const ordered=[...groups.entries()].map(([group,rows])=>summarizeGroup(group,[...rows.values()],key))
      .sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key));
    return {...summary,groups:ordered,representative:ordered[0]||null};
  });
  return {
    coverage:{total:students.length,active,paired,coveragePercent:students.length?100*active/students.length:null},
    records,statuses,subjects
  };
}

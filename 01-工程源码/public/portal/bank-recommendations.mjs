import {practiceBySkill} from './training-content.mjs';
import {observedSection} from './reading-report.mjs';

const aliases = {
  '句子匹配题':'句尾配对', '人名匹配题':'人物观点匹配', '段落信息包含题':'段落信息匹配',
  'Summary填空题':'摘要填空', 'Summary选词填空题':'摘要填空'
};
export const bankSkill = (type, skill) => type === 'reading' ? aliases[skill] || skill : skill;
export const newestFirst = (a,b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || Number(b.seq || 0) - Number(a.seq || 0);

export function tieBreak(seed,id) {
  let hash=2166136261;
  for (const ch of seed+'/'+id) { hash^=ch.charCodeAt(0); hash=Math.imul(hash,16777619); }
  return hash>>>0;
}

const subjects = {reading:'阅读', listening:'听力'};
const partyUnit = '62bd535f-19fc-4422-b81d-fe325a936b03';
// The legacy reading report identifies wrong questions individually. These are its original
// passages and question IDs. Some students have ambiguous markings or missing pages.
const classReadingGroups = [
  ['a48a3f04-fc87-4b43-bc11-56c0d0beaa98', [['判断题',1,4],['笔记填空',5,13]]],
  ['57b86718-a2e3-4a12-bd00-4201f0899c62', [['段落信息匹配',1,4],['摘要填空',5,8],['人物观点匹配',9,13]]],
  ['5a2f942a-d57d-4a93-8946-5f9c784582cc', [['段落信息匹配',1,6],['摘要填空',7,10],['句尾配对',11,14]]]
];
const validCounts = (correct,total) => Number.isInteger(total) && total > 0 && Number.isInteger(correct) && correct >= 0 && correct <= total;
const itemKey = (type,unit,id) => JSON.stringify([type,unit,String(id)]);
const legacyReadingKeys = new Map();
for (const [unit, groups] of classReadingGroups) {
  for (const [skill, start, end] of groups) {
    const keys = legacyReadingKeys.get(skill) || [];
    for (let i=start; i<=end; i++) keys.push(itemKey('reading',unit,i));
    legacyReadingKeys.set(skill,keys);
  }
}

function diagnostics(sorted,catalog) {
  const groups=new Map(), seen=new Set(), reported=new Set(), attempted=new Set(), titles=new Set();
  function add(type,skill,correct,total,topic,part) {
    if (!skill || !validCounts(correct,total)) return;
    const key=JSON.stringify([type,skill,part]);
    const group=groups.get(key)||{type,skill,part,correct:0,total:0,topics:new Map()};
    group.correct+=correct;
    group.total+=total;
    if (topic && total>correct) group.topics.set(topic,(group.topics.get(topic)||0)+total-correct);
    groups.set(key,group);
  }

  sorted.forEach((record,index)=>{
    const {type,unitId}=record;
    if (!Object.hasOwn(subjects,type)) return;
    const unit=unitId==='party-arrangements'?partyUnit:unitId;
    const source=JSON.stringify([type,unit || record.id || index]);
    const summaryUsed=reported.has(source);
    if (unit) attempted.add(unit);
    if (unitId==='class-reading-20261119') for (const [passage] of classReadingGroups) attempted.add(passage);
    for (const title of record.passages||[]) if (typeof title==='string') titles.add(title);
    const questions=record.items?.length?record.items:(record.questions||[]);
    const summaries=(record.skills||[]).filter(s=>validCounts(s.correct,s.total));
    const described=new Map();
    const identified=new Set();
    let gradedItems=0;
    for (const [i,q] of questions.entries()) {
      if (q.passageId) attempted.add(q.passageId);
      if (q.pending || typeof q.correct!=='boolean') continue;
      const skill=bankSkill(type,q.skill), unitKey=q.passageId || unit || record.id || index;
      const key=itemKey(type,unitKey,q.questionId ?? q.number ?? ('record-'+index+'-item-'+i));
      if (identified.has(key)) continue;
      identified.add(key);
      gradedItems++;
      const counts=described.get(skill)||{correct:0,total:0};
      counts.correct+=Number(q.correct);
      counts.total++;
      described.set(skill,counts);
      if (!seen.has(key)) add(type,skill,Number(q.correct),1,q.topic);
      seen.add(key);
    }

    for (const summary of summaries) {
      if (summaryUsed) continue;
      const skill=bankSkill(type,summary.skill), known=described.get(skill)||{correct:0,total:0};
      let correct=summary.correct-known.correct;
      const wrong=summary.total-summary.correct-(known.total-known.correct);
      // All confirmed errors in the imported class paper have known IDs. Its report keeps
      // the remaining confirmed correct answers as a count. A retry supersedes those slots.
      if (unitId==='class-reading-20261119' && wrong===0) {
        const others=(legacyReadingKeys.get(skill)||[]).filter(key=>!identified.has(key));
        correct=Math.min(correct,others.filter(key=>!seen.has(key)).length);
        if (correct===others.length) for (const key of others) seen.add(key);
      }
      if (correct>=0 && wrong>=0) add(type,skill,correct,correct+wrong);
    }
    if (!summaryUsed && !gradedItems && !summaries.length) {
      const section=observedSection(record,type,catalog);
      if (section && section.part>=1 && section.part<=(type==='reading'?3:4))
        add(type,(type==='reading'?'Passage ':'Part ')+section.part,section.correct,section.total,null,section.part);
    }
    if (gradedItems || summaries.length || validCounts(record.correct,record.total)) reported.add(source);
  });
  const ranked=[...groups.values()].map(g=>({...g,wrong:g.total-g.correct})).filter(g=>g.wrong>0)
    .sort((a,b)=>Number(Boolean(a.part))-Number(Boolean(b.part)) || b.wrong-a.wrong || b.wrong/b.total-a.wrong/a.total || a.skill.localeCompare(b.skill));
  return {ranked,attempted,titles};
}

const eligible = c => c.bankEligible===true && Object.hasOwn(subjects,c.type) && !c.classExam && !c.id.startsWith('cambridge-') && c.url==='/reading/index.html#unit/'+c.id;

function pick(group,bank,used,attempted,titles,seed) {
  const {type,skill,part}=group;
  const matches=new Map();
  const topics=[...group.topics].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
  for (const [label,frequency] of [...topics,[skill,0]]) {
    for (const [id,nums] of practiceBySkill[label]||[]) {
      if (!matches.has(id)) matches.set(id,{label,frequency,nums});
    }
  }
  const candidates=[];
  for (const c of bank) {
    if (c.type!==type || used.has(c.id)) continue;
    const curated=matches.get(c.id);
    const exact=(c.bankSkills||c.skills||[]).filter(s=>bankSkill(type,s)===skill);
    if (part ? c.part!==part : !curated && !exact.length) continue;
    // Curated Part 1 topics and note-completion sets use original numbers which coincide
    // with standalone numbering. Other reading sections can be renumbered when opened.
    const topical=curated && curated.label!==skill;
    const nums=topical || (curated && skill==='笔记填空') ? curated.nums :
      [...new Set(exact.flatMap(s=>c.bankQuestions?.[s]||[]))];
    candidates.push({c,curated,nums,seen:attempted.has(c.id)||titles.has(c.title)});
  }
  candidates.sort((a,b)=>Number(a.seen)-Number(b.seen) ||
    (b.curated?.frequency||0)-(a.curated?.frequency||0) || Number(Boolean(b.curated))-Number(Boolean(a.curated)) ||
    b.nums.length-a.nums.length || tieBreak(seed,a.c.id)-tieBreak(seed,b.c.id));
  const best=candidates[0];
  if (!best) return;
  const {c,curated,nums}=best;
  const focus=curated && curated.label!==skill ? curated.label : skill;
  const counts='已判 '+group.total+' 题，错 '+group.wrong+' 题';
  const questionNums=nums.slice(0,4);
  const instruction=questionNums.length?'本篇重点看第 '+questionNums.join('、')+' 题。':'完成本篇练习。';
  const reason=part ? subjects[type]+' '+skill+' '+counts+'。这组记录只有分节成绩，先练同一部分。' :
    skill+counts+'。'+(focus!==skill?'其中「'+focus+'」错 '+curated.frequency+' 道。':'')+instruction;
  const drillLabel=!part&&(c.skills||[]).find(label=>bankSkill(type,label)===skill);
  const drillUrl=drillLabel?'/reading/index.html#drill/'+c.id+'/'+encodeURIComponent(drillLabel):null;
  return {...c,drillUrl,skill,wrong:group.wrong,correct:group.correct,total:group.total,focus,questionNumbers:questionNums,reason};
}

export function bankRecommendations(records,catalog,candidates=catalog) {
  const sorted=[...records].sort(newestFirst), seed=sorted[0]?.name||'class';
  const {ranked,attempted,titles}=diagnostics(sorted,catalog);
  const bank=candidates.filter(eligible), used=new Set(),out=[];
  // Give each subject with evidence one practice, then use the largest remaining error count.
  const remaining=[];
  for (const group of ranked) {
    if (out.some(c=>c.type===group.type)) {remaining.push(group);continue;}
    const target=pick(group,bank,used,attempted,titles,seed);
    if (target) {used.add(target.id);out.push(target);}
  }
  for (const group of remaining) {
    if (out.length>=3) break;
    if (group.part && out.some(c=>c.type===group.type)) continue;
    const target=pick(group,bank,used,attempted,titles,seed);
    if (target) {used.add(target.id);out.push(target);}
  }
  return out;
}

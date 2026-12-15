import {weeklySpelling} from './spelling.mjs';
import {chapterClip} from './clip-player.mjs';
import contexts from './weekly-contexts.mjs';
import {canTestMeaning,standardSpelling} from './grade.mjs';
import advancedWords from './weekly-advanced.mjs';
import {firstAdvancedWeek,activeWeeklyVersion,weeklyTitle} from './weekly-version.mjs';
export {activeWeeklyVersion,firstAdvancedWeek} from './weekly-version.mjs';

const labels={dictation:'听写',cloze:'语境填空',meaning:'词义选择'};
const pad=n=>String(n).padStart(2,'0');
const invalid=text=>{throw Object.assign(new Error(text),{status:422});};

function seedNumber(seedText){
  let state=2166136261;
  for(const ch of seedText){state=Math.imul(state^ch.charCodeAt(0),16777619)>>>0;}
  return state;
}

function makeShuffle(seedText){
  let state=seedNumber(seedText);
  return function shuffle(source){
    const list=[...source];
    for(let i=list.length-1;i>0;i--){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      const j=Math.floor((state/4294967296)*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  };
}

function meaningOptions(word,bank,shuffle){
  const tokens=s=>s.split(/[；;／/、，,（）()：:]/u).map(x=>x.trim()).filter(Boolean);
  const seen=new Set(tokens(word.meaning));
  const options=[word.meaning];
  const candidates=shuffle(bank.filter(canTestMeaning));
  for(const row of [...candidates.filter(r=>r.pos===word.pos),...candidates]){
    if(tokens(row.meaning).some(t=>seen.has(t)))continue;
    options.push(row.meaning);tokens(row.meaning).forEach(t=>seen.add(t));
    if(options.length===4)break;
  }
  return shuffle(options);
}

function legacyQuestions(chapters,info){
  const chapter=chapters.find(c=>c.id===info.chapter);
  if(!chapter||!contexts[chapter.id])invalid('找不到本周词表');
  const shuffle=makeShuffle('weekly-v1|'+info.weekKey+'|'+chapter.id);
  const pool=chapter.words.map((r,i)=>({...r,num:i+1})), used=new Set();
  const makeQuestion=(kind,word,prompt,extra={})=>{
    used.add(word.num);
    const expected=kind==='meaning'?word.meaning:word.word;
    const skill=kind==='dictation'?(word.word.includes(' ')?'短语听写':chapter.subject+'词汇拼写'):kind==='cloze'?'语境填空':chapter.subject+'词汇词义辨认';
    return {kind,questionId:'wk-'+kind+'-w'+chapter.id+'-'+pad(word.num),prompt,expected,skill,...extra};
  };
  const cloze=shuffle(contexts[chapter.id]).map(([num,line])=>makeQuestion('cloze',pool[num-1],line));
  const dictation=shuffle(pool.filter(w=>!used.has(w.num)&&w.pos!=='prop.n.'&&w.ipa!=='读音待核')).slice(0,3).map((w,i)=>makeQuestion('dictation',w,'听写第 '+(i+1)+' 词',{audio:chapterClip('w'+chapter.id+'-'+pad(w.num))}));
  const bank=chapters.flatMap(c=>c.words);
  const meanings=shuffle(pool.filter(w=>!used.has(w.num)&&canTestMeaning(w))).slice(0,3).map(w=>makeQuestion('meaning',w,w.word,{options:meaningOptions(w,bank,shuffle)}));
  if(dictation.length!==3 || cloze.length!==3 || meanings.length!==3)invalid('本周题目不完整');
  return [...dictation,...cloze,...meanings];
}

const weeklyQuotas={B2:3,C1:4,C2:2};
// V2's catalogue and rotation identify past papers as well as this week's paper.
// Distribute recordings throughout each deck so each weekly slice includes dictation.
const decks=Object.fromEntries(Object.keys(weeklyQuotas).map(level=>{
  const rows=makeShuffle('weekly-v2-deck|'+level)(advancedWords.filter(r=>r.level===level));
  const recorded=rows.filter(r=>r.chapter),unrecorded=rows.filter(r=>!r.chapter);
  let a=0,b=0;
  const deck=rows.map((_,i)=>Math.floor((i+1)*recorded.length/rows.length)>a?recorded[a++]:unrecorded[b++]);
  return [level,deck];
}));

function advancedQuestions(chapters,info){
  const index=(Date.parse(info.weekKey+'T00:00:00Z')-Date.parse(firstAdvancedWeek+'T00:00:00Z'))/604800000;
  if(!Number.isInteger(index)||index<0)invalid('周次应从星期一开始');
  const shuffle=makeShuffle('weekly-v2-paper|'+info.weekKey),entries=[];
  for(const [level,count] of Object.entries(weeklyQuotas)){
    const deck=decks[level];
    if(deck.length<count)invalid('本周词表不完整');
    const rotation=shuffle(Array.from({length:count},(_,i)=>deck[(index*count+i)%deck.length]));
    const dict=rotation.find(row=>row.chapter);
    if(!dict)invalid('本周听写缺少录音');
    const others=rotation.filter(row=>row!==dict);
    // B2 supplies one of each format. C1 and C2 alternate the remaining slots.
    const clozeCount={B2:1,C1:2-index%2,C2:index%2}[level];
    entries.push({row:dict,kind:'dictation'},...others.map((row,i)=>({row,kind:i<clozeCount?'cloze':'meaning'})));
  }
  return Object.keys(labels).flatMap(kind=>shuffle(entries.filter(e=>e.kind===kind)).map(({row},i)=>{
    const sourceWordId=row.chapter?'w'+row.chapter+'-'+pad(row.num):'';
    const itemId=sourceWordId||'a'+seedNumber(row.id).toString(36);
    const q={questionId:'wk-v2-'+kind+'-'+itemId,kind,word:row.word,level:row.level,meaning:row.meaning,
      expected:kind==='meaning'?row.meaning:row.word,skill:row.level+' '+labels[kind],...(row.gloss?{gloss:row.gloss}:{})};
    if(sourceWordId)q.sourceWordId=sourceWordId;
    if(row.alternatives?.length)q.alternatives=row.alternatives;
    if(kind==='cloze')return {...q,prompt:row.cloze};
    if(kind==='meaning')return {...q,prompt:row.word+' — '+row.cloze.replace('____',row.word),options:shuffle([row.meaning,...row.distractors])};
    const word=chapters.find(c=>c.id===row.chapter)?.words[row.num-1];
    if(!word||standardSpelling(word.word)!==standardSpelling(row.word)||!Number.isFinite(word.start)||!(word.end>word.start))invalid('听写录音与词条不符');
    return {...q,prompt:'听写第 '+(i+1)+' 词',audio:chapterClip(sourceWordId)};
  }));
}

export function weeklyQuestions(chapters,info,version=activeWeeklyVersion(info?.weekKey),format='recall'){
  if(!info||!/^\d{4}-\d{2}-\d{2}$/.test(info.weekKey))invalid('本周练习尚未开放');
  let questions;
  if(version==='v1'&&info.weekKey<=firstAdvancedWeek)questions=legacyQuestions(chapters,info);
  else if(version==='v2'&&info.weekKey>=firstAdvancedWeek)questions=advancedQuestions(chapters,info);
  else invalid('该周次没有这份词汇卷');
  if(format!=='recall')return questions;
  return questions.map(q=>{
    const id=q.questionId.replace(/^wk-/,'wk-en-');
    const m=/w(\d{2})-(\d+)$/.exec(q.questionId);
    const origin=m&&chapters.find(c=>c.id===m[1])?.words[Number(m[2])-1];
    const word=q.word||origin?.word,meaning=q.meaning||origin?.meaning;
    if(q.kind==='meaning')return {...q,questionId:id,kind:'recall',prompt:meaning,word,meaning,expected:word,options:undefined,skill:(q.level||'词汇')+' 中译英'};
    return {...q,questionId:id,word,meaning};
  });
}

export function gradeWeekly(chapters,info,body){
  if(body.type!=='weekly'||body.unitId!=='weekly-'+info.weekKey)invalid('周次已更新，请返回打开本周打卡');
  if(!Array.isArray(body.items)||body.items.length!==9)invalid('请先完成全部九题');
  const first=String(body.items[0]?.questionId),written=first.startsWith('wk-en-');
  const version=/^wk-(?:en-)?v2-/.test(first)?'v2':'v1';
  const questions=weeklyQuestions(chapters,info,version,written?'recall':'choice');
  const responses=new Map(body.items.map(row=>[row?.questionId,row?.answer]));
  if(![...responses.values()].some(v=>typeof v==='string'&&v.trim()))invalid('请先作答至少一题，再交卷');
  const items=questions.map(q=>{
    const raw=responses.get(q.questionId);
    if(typeof raw!=='string'||(!raw.trim()&&body.submitUnanswered!==true)||raw.length>300)invalid('请填写每道题的答案');
    const answer=raw.trim();
    if(answer&&q.kind==='meaning'&&!q.options.includes(answer))invalid('词义题须从本题选项中作答');
    const correct=q.kind==='meaning'?answer===q.expected:weeklySpelling(answer,q.expected,q.alternatives||[],q.kind!=='dictation');
    return {questionId:q.questionId,prompt:(q.kind==='recall'?'中译英':labels[q.kind])+' · '+q.prompt,kind:q.kind,answer,expected:q.expected,correct,skill:q.skill,
      ...(q.level?{level:q.level,word:q.word,meaning:q.meaning}:{}),...(q.gloss?{gloss:q.gloss}:{}),...(q.sourceWordId?{sourceWordId:q.sourceWordId}:{})};
  });
  return {type:'weekly',unitId:body.unitId,title:weeklyTitle(info,version),items,weekKey:info.weekKey,weeklyVersion:version,...(version==='v1'?{chapter:info.chapter}:{})};
}

import {listeningChapters} from './training-content.mjs';
import {bankRecommendations,bankSkill as canonical,newestFirst,tieBreak} from './bank-recommendations.mjs';
export {bankRecommendations};

export const labels={reading:'阅读',readingset:'整套阅读',listeningset:'听力套题',listening:'听力',dictation:'听写',vocabulary:'词汇',synonym:'同义替换',writing:'写作',speaking:'口语',material:'课程资料',weekly:'每周单词打卡',ideas:'观点库复习'};
export const number=value=>value!==null && value!==undefined && value!=='' && Number.isFinite(Number(value));

export function evidence(records){
  const groups=new Map();
  for(const record of records){
    const counts=new Map();
    const add=(skill,correct,total)=>{
      const key=canonical(record.type,skill||labels[record.type]);
      if(!key || !number(correct) || !(total>0))return;
      const row=counts.get(key)||{correct:0,total:0};
      row.correct+=Number(correct);row.total+=Number(total);counts.set(key,row);
    };
    // Imported diagnostics have confirmed-item denominators and separate lists of wrong questions.
    if(record.skills?.length){
      for(const s of record.skills)add(s.skill,s.correct,s.total);
    }else{
      for(const q of record.items||[])if(typeof q.correct==='boolean')add(q.skill,Number(q.correct),1);
    }
    for(const [skill,s] of counts){
      const id=record.type+'|'+skill;
      const row=groups.get(id)||{skill,type:record.type,total:0,correct:0,count:0};
      row.total+=s.total;row.correct+=s.correct;row.count++;groups.set(id,row);
    }
  }
  return [...groups.values()].map(r=>({...r,rate:Math.round(100*r.correct/r.total)}))
    .sort((a,b)=>a.correct/a.total-b.correct/b.total || b.total-a.total);
}

function vocabTargets(records,byId){
  const lastWords=new Set(),chapters=new Map();
  for(const r of records){
    if(!['dictation','vocabulary','weekly'].includes(r.type))continue;
    for(const q of r.items||[]){
      const token=q.sourceWordId||String(q.questionId||'').replace(/^wk-(?:en-)?(?:v2-)?(?:dictation|meaning|recall|cloze)-/,'').replace(/^en-/,'');
      const practiceType=r.type==='weekly'?(['recall','meaning','cloze'].includes(q.kind)?'vocabulary':'dictation'):r.type;
      const match=/^w(\d{2})-(\d{2})$/.exec(token);
      const key=practiceType+'/'+token;
      if(!match || lastWords.has(key) || typeof q.correct!=='boolean')continue;
      lastWords.add(key);
      if(q.correct)continue;
      const id=(practiceType==='dictation'?'dict-':'test-')+match[1];
      const c=byId.get(id);
      if(!c)continue;
      const group=chapters.get(id)||{c,words:[],date:r.createdAt||'',tokens:[],skill:practiceType==='dictation'?'拼写与用词':'词汇中译英'};
      group.tokens.push(token);group.words.push(q.word||((practiceType==='dictation'||q.questionId.startsWith('en-')||q.kind==='recall')?q.expected:q.prompt.replace(/^词义选择 · /,'')));
      chapters.set(id,group);
    }
  }
  return [...chapters.values()].sort((a,b)=>b.words.length-a.words.length || String(b.date).localeCompare(String(a.date)))
    .map(({c,words,tokens,skill})=>({...c,url:c.url+(c.url.includes('?')?'&':'?')+'words='+tokens.slice(0,12).join(','),skill,reason:'本章有 '+words.length+' 个词最近一次作答出错。回章复习 '+words.slice(0,3).join('、')+'。'}));
}

function advancedVocabTargets(records){
  const seen=new Set(),batches=new Map();
  for(const record of records){
    const batch=/^extra-vocab-([a-z0-9]+)-b([1-9]\d{0,2})(-dictation)?$/.exec(record.unitId);
    if(!batch)continue;
    const dictation=Boolean(batch[3]);
    if(record.type!==(dictation?'dictation':'vocabulary'))continue;
    const base='/extra-vocab/index.html?group='+batch[1]+'&batch='+batch[2];
    const links=dictation?[base+'&mode=dictation']:[base,base+'&mode=test'];
    for(const q of record.items||[]){
      if(!q.questionId||typeof q.correct!=='boolean'||!links.includes(q.practiceUrl))continue;
      const key=record.unitId+'/'+q.questionId.replace(/^en-/,'');
      if(seen.has(key))continue;
      seen.add(key);
      if(q.correct)continue;
      const group=batches.get(record.unitId)||{id:record.unitId,type:record.type,title:record.title||'高阶听力词汇 · 第'+batch[2]+'组',skill:q.skill||(dictation?'高阶词汇听写':'高阶听力词义'),url:q.practiceUrl,date:record.createdAt||'',words:[]};
      group.words.push(q.word||(dictation||q.questionId.startsWith('en-')?q.expected:q.prompt));
      batches.set(record.unitId,group);
    }
  }
  return [...batches.values()].sort((a,b)=>b.words.length-a.words.length||String(b.date).localeCompare(String(a.date)))
    .map(({words,date,...target})=>({...target,reason:'本组有 '+words.length+' 个词最近一次答错，复习 '+words.slice(0,3).join('、')+' 后重测本组。'}));
}

const writingDrills={
  TA:['任务完成情况','先写概述，再选两组数据比较主要变化。'],
  TR:['任务回应','逐一回应题干要求，用一个具体例子支持中心观点。'],
  CC:['连贯与衔接','检查每段主题句和下一句之间的逻辑关系。'],
  LR:['词汇资源','挑出两处反复使用的词，按语境改成更准确的表达。'],
  GRA:['语法多样性与准确性','修改初稿时逐句核对主谓和时态，再检查一个从句。']
};
const speakingDrills={
  FC:['流利度与连贯性','每题先作答，再用一个原因或细节接着说。'],
  LR:['词汇资源','先换一种说法表达题干里的关键词，再展开回答。'],
  GRA:['语法多样性与准确性','回听录音，核对动词时态和主谓是否一致。'],
  P:['发音','录完回听关键词的重音和词尾，再重录同一题。']
};
function teacherTargets(records){
  const latest=new Map();
  for(const record of records){
    const mark=record.marking;
    if(!['writing','speaking'].includes(record.type)||mark?.source!=='teacher'||mark.status!=='completed'||!mark.publishedAt)continue;
    const previous=latest.get(record.type);
    if(!previous||String(mark.publishedAt)>String(previous.marking.publishedAt))latest.set(record.type,record);
  }
  const output=[];
  for(const record of latest.values()){
    const mark=record.marking,criteria=mark.criteria;
    const speaking=record.type==='speaking',drills=speaking?speakingDrills:writingDrills;
    if(!Array.isArray(criteria)||criteria.length!==4||criteria.some(c=>!Object.hasOwn(drills,c.name)||!Number.isFinite(c.score)||c.score<0||c.score>9))continue;
    const codes=new Set(criteria.map(c=>c.name));
    const task=speaking?'speaking':codes.has('TA')?'task1':'task2';
    const required=speaking?['FC','LR','GRA','P']:[task==='task1'?'TA':'TR','CC','LR','GRA'];
    if(required.some(code=>!codes.has(code)))continue;
    const minimum=Math.min(...criteria.map(c=>c.score)),low=criteria.filter(c=>c.score===minimum);
    const focus=low.find(c=>c.suggestion?.trim())||low.find(c=>c.evidence?.trim())||low[0];
    if(low.length===4&&!focus.suggestion?.trim())continue;
    const [skill,exercise]=drills[focus.name];
    const feedback=focus.suggestion?.trim()||focus.evidence?.trim()||mark.summary?.trim();
    const source=focus.suggestion?.trim()?'教师建议':focus.evidence?.trim()?'教师评语':'教师总评';
    const excerpt=feedback?Array.from(feedback).slice(0,150).join('')+(Array.from(feedback).length>150?'…':''):'';
    const note=excerpt?' '+source+'「'+excerpt+'」'+(/[。！？.!?…]$/.test(excerpt)?'':'。'):'';
    const standing=low.length===4?'四项同分':low.length>1?'并列最低':'四项中最低';
    output.push({type:record.type,id:'weekly-rubric-'+task,skill,title:speaking?'本周口语 · Part 1':task==='task1'?'本周写作 · Task 1 图表作文':'本周写作 · Task 2 议论文',
      url:speaking?'/speaking/week.html':'/writing/week.html?task='+task,
      reason:'教师最近发布的《'+(record.title||labels[record.type])+'》中，'+skill+'为 '+focus.score+' 分，'+standing+'。'+note+' 本周练习时，'+exercise});
  }
  return output;
}

export function vocabularyRecommendations(records,catalog){
 const sorted=[...records].sort(newestFirst),byId=new Map(catalog.map(r=>[r.id,r]));
 const out=[...advancedVocabTargets(sorted),...vocabTargets(sorted,byId)];
 const seen=new Set(),missed=[];
 for(const r of sorted.filter(a=>a.unitId==='vocab-10000-v1'))for(const q of r.items||[]){
  if(!q.word||typeof q.correct!=='boolean'||seen.has(q.word))continue;
  seen.add(q.word);if(!q.correct)missed.push(q.word);
 }
 if(missed.length)out.push({id:'ten-thousand-missed',type:'vocabulary',title:'一万词计划 · 只练错词',url:'/vocab/index.html?mode=test&scope=mistakes',skill:'词汇中译英',reason:'复习最近答错的 '+missed.slice(0,3).join('、')+' 等词。'});
 return out;
}

export function recommendations(records,catalog,bank=bankRecommendations(records,catalog)){
  const sorted=[...records].sort(newestFirst);
  const byId=new Map(catalog.map(c=>[c.id,c]));
  const done=new Set(sorted.filter(r=>number(r.score)).map(r=>r.unitId));
  const used=new Set(),out=[];
  function append(candidate){
    if(!candidate?.url || used.has(candidate.url) || out.length===4)return false;
    used.add(candidate.url);out.push({...candidate,titleCn:candidate.titleCn||''});return true;
  }
  const vocab=vocabTargets(sorted,byId);
  const advanced=advancedVocabTargets(sorted);
  append(bank[0]);
  append(advanced[0]);
  append(vocab[0]);
  append(vocabularyRecommendations(sorted,[]).find(t=>t.id==='ten-thousand-missed'));
  for(const target of teacherTargets(sorted))append(target);
  for(const target of bank.slice(1))append(target);

  const seed=sorted[0]?.name||'class';
  const weak=evidence(sorted).filter(g=>g.correct/g.total<0.8 && !['reading','listening'].includes(g.type));
  for(const group of weak){
    if(out.length===4)break;
    if(group.skill.startsWith('高阶听力词义 · ')||group.skill.startsWith('高阶词汇听写 · ')||group.skill.startsWith('高阶词汇中译英 · '))continue;
    if(['vocabulary','dictation'].includes(group.type) && sorted.some(r=>r.type===group.type && r.items?.some(q=>/^(?:en-)?w\d{2}-\d{2}$/.test(q.questionId))))continue;
    const missed=new Set(sorted.filter(r=>r.type===group.type&&r.items?.some(q=>q.correct===false&&canonical(r.type,q.skill||labels[r.type])===group.skill)).map(r=>r.unitId));
    const priority=c=>group.type==='synonym'&&missed.has(c.id)?2:done.has(c.id)?0:1;
    const candidates=catalog.filter(c=>c.url && !used.has(c.url) && c.type===group.type && (c.skills||[]).some(s=>canonical(c.type,s)===group.skill));
    const target=candidates.sort((a,b)=>priority(b)-priority(a)||tieBreak(seed,a.id)-tieBreak(seed,b.id))[0];
    if(target)append({...target,skill:group.skill,reason:group.skill+'已确认 '+group.correct+'/'+group.total+' 题答对。本组收录了同类练习。'});
  }
  const listening=bank.find(c=>c.type==='listening' && listeningChapters[c.focus]);
  const words=(listeningChapters[listening?.focus]||[]).map(([id,words])=>({c:byId.get('dict-'+id),words})).filter(ch=>ch.c)
    .sort((a,b)=>b.words.length-a.words.length||tieBreak(seed,a.c.id)-tieBreak(seed,b.c.id))[0];
  const wordPractice=words && {...words.c,skill:listening.skill,reason:'「'+listening.focus+'」有错题。可用本章的 '+words.words.slice(0,3).join('、')+' 练习原声听写。'};
  for(let i=1;i<Math.max(advanced.length,vocab.length)&&out.length<4;i++){
    append(advanced[i]);
    append(vocab[i]);
  }
  append(wordPractice);
  if(!out.length){
    const diagnostic=byId.get('test-all')||{title:'SLS 词汇量测试',url:'/vocab/index.html?mode=test'};
    append({...diagnostic,skill:'词汇诊断',reason:'看中文写英文，提交后可以单独练最近答错的词。'});
  }
  return out;
}

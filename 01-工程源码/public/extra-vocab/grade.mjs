import {advancedForWeek} from '../vocab/weekly-plan.mjs';
import {acceptsEnglish,matchesSpelling,spokenForms,meaningKey,weeklySpelling} from '../vocab/spelling.mjs';
export {spokenForms} from '../vocab/spelling.mjs';
const size=10;
const indexForBook=new WeakMap();
const invalid=message=>{throw Object.assign(new Error(message),{status:422})};
const clean=s=>String(s).normalize('NFKC').toLowerCase().trim();
const senses=s=>clean(s).split(/[，,、；;（）()／/]+/u).map(v=>v.trim()).filter(Boolean);
function hash(text){
  let value=2166136261;
  for(const char of text)value=Math.imul(value^char.codePointAt(0),16777619);
  return value>>>0;
}
function index(book){
  let value=indexForBook.get(book);
  if(!value){
    const all=book.groups.flatMap(g=>g.words),meanings=new Map(),byMeaning=new Map();
    for(const row of all){
      const key=clean(row.word),known=meanings.get(key)||new Set();
      for(const sense of senses(row.meaning))known.add(sense);
      meanings.set(key,known);
      const sense=meaningKey(row.recallMeaning||row.meaning);const forms=byMeaning.get(sense)||[];forms.push(row.word,...(row.alternatives||[]));byMeaning.set(sense,forms);
    }
    value={all,meanings,byMeaning};indexForBook.set(book,value);
  }
  return value;
}
function choices(book,row){
  const {all,meanings}=index(book),expected=meanings.get(clean(row.word)),options=[];
  const used=new Set(expected),seed=hash(row.id);
  for(let i=0;i<all.length&&options.length<3;i++){
    const alt=all[(seed+Math.imul(i,433))%all.length],meaning=alt.meaning;
    if(clean(row.word)===clean(alt.word))continue;
    const parts=senses(meaning);
    if(parts.some(p=>[...used].some(u=>p===u||(Math.min(p.length,u.length)>=2&&(p.includes(u)||u.includes(p))))))continue;
    options.push(meaning);parts.forEach(p=>used.add(p));
  }
  if(options.length!==3)invalid('题库缺少不同释义。');
  options.splice(hash(row.id+'-position')%4,0,row.meaning);
  return options;
}
export function extraUnitId(group,batch,mode='test'){
  return 'extra-vocab-'+group+'-b'+batch+(mode==='dictation'?'-dictation':'');
}
export function extraReview(book,unitId,format='recall'){
  const match=/^extra-vocab-([a-z0-9]+)-b([1-9]\d{0,2})(-dictation)?$/.exec(unitId);
  if(!match)invalid('这组词汇练习不存在。');
  const group=book.groups.find(g=>g.id===match[1]),batch=Number(match[2]);
  if(!group||batch>Math.ceil(group.words.length/size))invalid('这组词汇练习不存在。');
  const dictation=Boolean(match[3]),mode=dictation?'dictation':'test';
  const url='/extra-vocab/index.html?group='+group.id+'&batch='+batch+'&mode='+mode;
  const skill=(dictation?'高阶词汇听写 · ':format==='recall'?'高阶词汇中译英 · ':'高阶听力词义 · ')+group.title;
  const rows=group.words.slice((batch-1)*size,batch*size);
  return {group,batch,mode,url,title:book.title+' · '+group.title+' · 第'+batch+'组'+(dictation?'听写':''),
    questions:rows.map((row,i)=>dictation
      ?{questionId:row.id,word:row.word,prompt:'第 '+(i+1)+' 词 · 听写',skill,spoken:spokenForms(row.word)[0],expected:spokenForms(row.word).join(' / '),meaning:row.meaning}
      :format==='recall'?{questionId:'en-'+row.id,word:row.word,prompt:row.recallMeaning||row.meaning,meaning:row.recallMeaning||row.meaning,skill,expected:(row.alternatives?.length?row.alternatives:spokenForms(row.word)).join(' / ')}
      :{questionId:row.id,word:row.word,prompt:row.word,skill,options:choices(book,row),expected:row.meaning})};
}
export function gradeExtraVocab(book,body){
  const recall=body.items?.[0]?.questionId?.startsWith('en-');
  const {mode,title,questions,url}=extraReview(book,body.unitId,recall?'recall':'choice');
  const dictation=mode==='dictation',type=dictation?'dictation':'vocabulary';
  if(body.type!==type||!Array.isArray(body.items))invalid('词汇练习类型与单元不符。');
  if(body.items.length!==questions.length)invalid('请完成这组词汇的全部题目。');
  const requestedWeek=String(body.weeklyAssignmentWeek||'');
  const weekly=/^\d{4}-\d{2}-\d{2}$/.test(requestedWeek)&&mode==='test'&&
    advancedForWeek(book.groups.map(g=>({id:'extra-vocab-'+g.id,count:g.words.length,title:g.title})),requestedWeek)?.unitId===body.unitId;
  const answers=new Map(body.items.map(q=>[q?.questionId,q?.answer]));
  const items=questions.map(({questionId,prompt,skill,options,expected,word,meaning})=>{
    const raw=answers.get(questionId);
    if(typeof raw!=='string'||!raw.trim()||raw.length>300)invalid('请填写本组每道题的答案。');
    const answer=raw.trim();
    if(!dictation&&!recall&&!options.includes(answer))invalid('题号或释义选择无效，请重新载入。');
    const forms=index(book).byMeaning.get(meaningKey(meaning))||[];
    const correct=dictation?matchesSpelling(answer,word):!recall?answer===expected:
      weekly?weeklySpelling(answer,word,forms,true):acceptsEnglish(answer,word,forms);
    return {questionId,prompt,skill,word,expected,answer,correct,
      explanation:dictation||recall?word+' · '+meaning:prompt+' · '+expected,practiceUrl:url};
  });
  return {type,unitId:body.unitId,title,items};
}

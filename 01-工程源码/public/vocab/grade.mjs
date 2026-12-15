import {acceptsEnglish,meaningKey,matchesSpelling} from './spelling.mjs';
export function standardSpelling(value) {
  return value.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/gu, "'").replace(/[‐‑‒–—]/gu,'-').replace(/\s+/gu,' ');
}

export function canTestMeaning(row) {
  return row.pos !== 'prop.n.' && !row.meaning.toLowerCase().includes(row.word.toLowerCase());
}

export function gradeVocabAttempt(chapters, attempt) {
  const mixed = attempt.unitId === 'test-all';
  const match = /^(dict|test)-(\d{2})$/.exec(attempt.unitId);
  const chapter = match && chapters.find(c => c.id === match[2]);
  if (!mixed && !chapter) throw new Error('章节不存在');
  const type = mixed || match[1] === 'test' ? 'vocabulary' : 'dictation';
  if (attempt.type !== type || !Array.isArray(attempt.items) || !attempt.items.length || attempt.items.length > 50) throw new Error('作答记录无效');
  if (mixed && attempt.items.length !== 32) throw new Error('跨章抽测须提交全部32题');
  let title = mixed ? 'SLS 词汇量测试' : chapter.subject+'词表 · 第'+chapter.id+'章'+(type==='dictation'?'听写':attempt.items[0]?.questionId?.startsWith('en-')?'中译英':'词义训练');
  const seen = new Set();
  const recall = type==='vocabulary' && attempt.items[0]?.questionId?.startsWith('en-');
  const byMeaning = new Map();
  if(recall) for(const c of chapters)for(const row of c.words){
    const id=row.pos+'|'+meaningKey(row.meaning);const words=byMeaning.get(id)||[];words.push(row.word);byMeaning.set(id,words);
  }
  const items = attempt.items.map(item => {
    const parsed = /^w(\d{2})-(\d{2})$/.exec(recall&&item.questionId?.startsWith('en-')?item.questionId.slice(3):recall?'':item.questionId);
    if (!parsed || seen.has(item.questionId) || (chapter && parsed[1] !== chapter.id) || typeof item.answer !== 'string' || item.answer.length > 400) throw new Error('题号或答案无效');
    const source = chapters.find(c => c.id === parsed[1]);
    const row = source?.words[Number(parsed[2])-1];
    if (!row || (type === 'vocabulary' && !canTestMeaning(row))) throw new Error('题库中没有该题');
    seen.add(item.questionId);
    const dict = type === 'dictation';
    const expected = dict || recall ? row.word : row.meaning;
    const answer = item.answer.trim();
    const skill = dict && row.word.includes(' ') ? '短语听写' : source.subject+'词汇'+(dict?'拼写':'词义辨认');
    const prompt = recall ? row.pos+' '+row.meaning : dict ? '第'+source.id+'章 · 第'+parsed[2]+'词听写（'+row.meaning+'）' : row.word;
    return {questionId:item.questionId,word:row.word,sourceWordId:'w'+parsed[1]+'-'+parsed[2],practiceUrl:'/vocab/index.html?chapter='+parsed[1]+(dict?'':'&mode=test')+'&words=w'+parsed[1]+'-'+parsed[2],prompt,answer,expected,correct:dict?matchesSpelling(answer,expected):recall?acceptsEnglish(answer,expected,byMeaning.get(row.pos+'|'+meaningKey(row.meaning))):answer===expected,skill:recall?source.subject+'词汇中译英':skill};
  });
  if (!mixed && type==='dictation' && items.length < chapter.words.length) {
    title += '（'+items.length+'词）';
  }
  return {type,unitId:attempt.unitId,title,items};
}

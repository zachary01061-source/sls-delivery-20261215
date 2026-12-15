import {chapterClip} from './clip-player.mjs';
import {wordAudioUrl} from '../extra-vocab/word-audio.mjs';
import advancedWords from './weekly-advanced.mjs';

const advancedByWord = new Map(advancedWords.map(row => [row.word, row]));

export function weeklyStudyCards(questions, chapters) {
  return questions.map(q => {
    const advanced = q.level ? advancedByWord.get(q.word) : null;
    const location = /(?:^|-)w(\d{2})-(\d+)$/.exec(q.sourceWordId || q.questionId);
    const chapter = location && chapters.find(item => item.id === location[1]);
    const source = chapter?.words[Number(location?.[2]) - 1];
    const word = advanced?.word || source?.word || q.word;
    const sentence = advanced?.cloze || (q.kind === 'cloze' ? q.prompt : '');
    const audio=source?chapterClip('w'+chapter.id+'-'+location[2].padStart(2,'0')):wordAudioUrl(word);
    return {
      word, meaning: advanced?.meaning || source?.meaning || q.meaning,
      level: q.level || '', ipa: source?.ipa === '读音待核' ? '' : source?.ipa,
      pos: advanced?.pos || source?.pos, gloss: advanced?.gloss,
      questionId:q.questionId,example:sentence.replace('____',word),audio
    };
  }).sort((a, b) => a.word.localeCompare(b.word, 'en'));
}

import {hintsEnabled,hintLevel} from '../public/reading/reading-hints.mjs';
import {exceedsWordLimit} from '../public/reading/word-limit.mjs';
import {markGroups, paperMarkCount} from '../public/reading/question-marks.mjs';
import {matchAnswer} from '../public/reading/answer-forms.mjs';
import {drillGroups} from '../public/reading/skill-practice.mjs';
import {groupProfile} from '../public/reading/practice-levels.mjs';
import {isListeningPartOne,trialGapGroups} from '../public/portal/trial-scope.mjs';
interface Answer { questionId?: unknown; answer?: unknown; hintLevel?: unknown }
interface Submission { type: string; unitId: string; items: Answer[]; mode?: string; readingAssignment?: string }
interface BankQuestion {
  id: string | number; sourceSlotNumber?: string; sourceSlot?: number; sourceNumber?: string; prompt?: string; promptHtml?: string; answers?: string[];
  schoolAuthored?: boolean; unscorable?: boolean; maxWords?: number; allowNumber?: boolean; setId?: string;
  answerIdentities?: Record<string,string>; scoreTogether?:string;
  evidence?: {quote?:string}; explanation?:string;
  keywordPairs?: {question:string;article:string}[];
}
interface BankPassage {
  id: string; subject?: string; title: string; part?:number; practiceOnly?: boolean; schoolAuthored?: boolean;
  groups: { type:string; label?:string; sourceType?:string; questions: BankQuestion[] }[];
}
type FetchAsset = (path: string) => Promise<Response>;

const labels:Record<string,string> = {
  sentence_fill:'句子填空题', table_fill:'图表流程填空题', summary_fill:'Summary填空题',
  short_answer:'简答题', summary_word:'Summary选词填空题', paragraph_main:'段落大意题',
  paragraph_info:'段落信息包含题', info_match:'段落信息包含题', name_match:'人名匹配题',
  sentence_match:'句子匹配题', article_title:'文章标题题', tfng:'判断题',
  part1_fill:'Part1填空题', part4_fill:'Part4填空题', single_choice:'单选题',
  multiple_choice:'多选题', matching:'匹配题', map:'地图题', flow_chart:'流程填图题',
  text:'填空题', ynng:'观点判断', choice:'选择题', multi:'多选题'
};
export function bankFile(type:string,id:string) {
  if (type==='vocabulary'&&/^ext-(words|spell)-[a-z0-9-]{1,130}$/.test(id)) return 'exercises/'+id;
  if (type==='synonym' && /^synonym-(?:0[1-9]|1[0-3])$/.test(id)) return 'reading-additions/passages/'+id;
  if (type!=='reading'&&type!=='listening') return null;
  if (type==='listening' && /^nineband-6-test-[1-6]-listening-[1-4]$/.test(id)) return 'nineband6/passages/'+id;
  if (new RegExp('^cambridge-(?:[5-9]|1[0-9]|20)-test-[1-8]-'+type+'-[1-4]$').test(id)) return 'cambridge/passages/'+id;
  if (!/^(?:[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}|[0-9]{13})$/i.test(id)) return null;
  if (id==='f0d6d731-6c32-42f3-a396-674b90976724'&&type==='reading') return 'reading-additions/passages/'+id;
  return (type==='listening'?'listening/':'')+'passages/'+id;
}

export async function assessPassage(input:Submission,fetchAsset:FetchAsset,limitedPractice=false) {
  const drill=input.unitId.startsWith('drill/')?input.unitId.split('/'):null;
  if(drill&&(drill.length!==3||!['reading','listening'].includes(input.type)))return null;
  const paperId=drill?drill[1]:input.unitId;
  const file=bankFile(input.type,paperId);
  if (!file) return null;
  const response=await fetchAsset('/reading/data/'+file+'.json');
  if (!response.ok) return null;
  let paper: BankPassage;
  try { paper=await response.json() as BankPassage; } catch {return null;}
  if (paper.id!==paperId || !Array.isArray(paper.groups)) return null;
  if(drill){
    paper.groups=limitedPractice&&input.type==='reading'?trialGapGroups(paper,drill[2]):drillGroups(paper,drill[2]);
    if(!paper.groups.length)return null;
  }
  if(limitedPractice){
    if(input.type==='reading'&&!drill||input.type==='listening'&&!isListeningPartOne(paper))return null;
    const allowed=new Set(paper.groups.flatMap(g=>g.questions.map(q=>String(q.id))));
    if(input.items.some(item=>!allowed.has(String(item.questionId))))return null;
  }
  const answers=new Map(input.items.map(row=>[String(row.questionId),String(row.answer??'').slice(0,500)]));
  const hasHints=hintsEnabled(input.mode,input.type,input.readingAssignment);
  const hints=hasHints?new Map(input.items.map(row=>[String(row.questionId),hintLevel(row.hintLevel)])):null;
  const pendingMarks=new Set(paper.groups.flatMap(g=>g.questions
    .filter(q=>q.scoreTogether&&(q.unscorable||!q.answers?.length)).map(q=>q.scoreTogether)));
  const sets=new Map<string,Set<string>>();
  const slots=paper.groups.flatMap(group=>{
    const skill=(limitedPractice&&input.type==='reading'&&drill?.[2])||(input.type==='reading'&&groupProfile(group,paper).label)||group.label || (group.type==='ynng'||group.type==='multi'?labels[group.type]:
      group.type==='choice'&&group.sourceType==='choice_single_multi'?'单选题':
      labels[group.sourceType||'']||labels[group.type]||'综合题');
    return group.questions.filter(q=>!q.unscorable&&q.answers?.length&&!(q.scoreTogether&&pendingMarks.has(q.scoreTogether))).map(q=>{
      const questionId = String(q.id), answer = (answers.get(questionId) || '').trim();
      const submitted = input.unitId.startsWith('ext-') ? answer.normalize('NFKC') : answer;
      const identity = matchAnswer(submitted, q, group.type, input.type);
      const used = q.setId ? sets.get(q.setId) || new Set<string>() : null;
      const correct = identity != null && !exceedsWordLimit(answer,q) && !used?.has(identity);
      if (correct && used && q.setId) {used.add(identity);sets.set(q.setId,used);}
      return {questionId,number:q.sourceSlotNumber??q.sourceSlot??q.sourceNumber??questionId,...(hints?{hintLevel:hints.get(questionId)||0}:{}),...(q.scoreTogether?{scoreTogether:q.scoreTogether}:{}),prompt:(q.prompt||q.promptHtml||('第 '+questionId+' 题')).replace(/<[^>]*>/g,' ').slice(0,2400),
        answer,expected:q.answers!.join(' / '),correct,skill,...(drill?{practiceUrl:'/reading/index.html#drill/'+paperId+'/'+encodeURIComponent(drill[2])}:{}),evidence:q.evidence?.quote||'',
        explanation:q.explanation||'',keywordPairs:q.keywordPairs||[]};
    });
  });
  const items = (markGroups(slots, (row:typeof slots[number]) => row.scoreTogether) as (typeof slots)[]).map(parts => {
    if (parts.length === 1) return parts[0];
    return {...parts[0], parts, ...(hints?{hintLevel:Math.max(...parts.map(part=>part.hintLevel||0))}:{}), correct:parts.every(row => row.correct),
      answer:parts.map(row => row.answer || '—').join(' / '), expected:parts.map(row => row.expected).join(' / ')};
  });
  if(drill)return {title:paper.title+' · '+drill[2]+'专项',practiceSkill:drill[2],sourceUnitId:paperId,items};
  const count=paperMarkCount(paper);
  if(paper.practiceOnly||paper.schoolAuthored||paper.groups.some(g=>g.questions.some(q=>q.schoolAuthored||q.unscorable||!q.answers?.length)))return {title:paper.title,items,practiceOnly:true,verifiedPracticeOnly:true};
  if(input.type==='reading' && [1,2,3].includes(paper.part ?? 0))
    return {title:paper.title,items,readingPart:paper.part!,readingQuestionCount:count};
  if(input.type==='listening' && [1,2,3,4].includes(paper.part ?? 0))
    return {title:paper.title,items,listeningPart:paper.part!,listeningQuestionCount:count};
  return {title:paper.title,items};
}

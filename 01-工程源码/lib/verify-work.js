import {writingAssignment} from '../public/reading/writing-sections.mjs';
import {assessWanglu} from './wanglu';
import {gradeZhenjing} from './zhenjing';
import {trialProductiveUnit} from '../public/portal/trial-productive.mjs';
import {trialStudents} from './preview-student';
import {verifyWordGoal} from './word-goal';
import {wordUnit} from '../public/vocab/ten-thousand-grade.mjs';
import reviewIds from '../public/paraphrases/weekly-ids.json';
import {isCompleteReview,reviewGroups,reviewList} from '../public/paraphrases/schedule.mjs';
import {gradeExtraVocab} from '../public/extra-vocab/grade.mjs';
import advancedWords from '../public/extra-vocab/words.json';
import {speakingWeek} from '../public/speaking/tasks.mjs';
import {weeklyWriting} from '../public/writing/tasks.mjs';
import {gradeIdeas} from '../public/ideas/grade.mjs';
import ideas from '../public/ideas/topics.json';
import ideaReasoning from '../public/ideas/reasoning.json';
import {gradeWeekly} from '../public/vocab/weekly-grade.mjs';
import {assignedWeek} from './academic-week';
import {gradeVocabAttempt} from '../public/vocab/grade.mjs';
import words from '../public/vocab/words.json';
import {assessPassage} from './assess-passages';
import {assessReadingSet} from './reading-set';
function invalid(message){throw Object.assign(new Error(message),{status:422})}
export async function verifyWork(body,env,req,name){
 const type=String(body.type),unitId=String(body.unitId).slice(0,200);
 const limited=trialStudents.includes(name);
 const receptive=type==='listening'||type==='reading';
 if(limited&&(type==='readingset'||(type==='synonym'&&!unitId.startsWith('paraphrases-'))||(receptive&&(
      !body.items.length||body.mode==='mock'||body.readingAssignment||body.readingMockId||body.listeningMockId))))
   invalid('此账号可提交听力 Part 1 和阅读填空题专项。');
 if(body.trialDay!==undefined&&['writing','speaking'].includes(type)&&!unitId.startsWith('trial-'+type+'-'))invalid('每日作业编号无效。');
 if(/^trial-(writing|speaking)-/.test(unitId)){
   const task=trialProductiveUnit(type,unitId);
   if(!task||!trialStudents.includes(name)||(body.trialDay!==undefined&&body.trialDay!==task.trialDay)||body.status!=='submitted'||body.items.length)invalid('这项每日作业无效。');
   const payload={type,unitId,title:task.title,trialDay:task.trialDay,items:[],status:'submitted'};
   if(type==='speaking')return {...payload,topicId:task.topicId};
   if(typeof body.submissionText!=='string'||!/[A-Za-z]/.test(body.submissionText)||body.submissionText.length>30000)invalid('请填写英文作文正文。');
   return {...payload,submissionText:body.submissionText.trim()};
 }
 if(unitId.startsWith('material-wanglu-')){
   if(limited)invalid('此账号可提交听力 Part 1 和阅读填空题专项。');
   return assessWanglu(body);
 }
 if(type==='vocabulary'&&unitId.startsWith('zj-L'))return gradeZhenjing(body);
 if(type==='vocabulary'&&unitId===wordUnit)return verifyWordGoal(body,env,req);
 if(['vocabulary','dictation'].includes(type)&&unitId.startsWith('extra-vocab-'))return gradeExtraVocab(advancedWords,body);
 if(type==='synonym'&&unitId.startsWith('paraphrases-')){
   const week=assignedWeek(unitId.replace('paraphrases-','weekly-'));if(!week)invalid('复习周次无效。');
   const expected=reviewList(reviewIds,week.weekKey);
   if(!isCompleteReview(reviewIds,expected,body.reviewIds))invalid('请先逐项复习本周表达。');
   const reviewGroupIds=reviewGroups(reviewIds,expected);
   return {type,unitId,title:'本周同义替换复习 · '+reviewGroupIds.length+' 组',status:'submitted',weekKey:week.weekKey,items:[],reviewIds:expected,reviewGroupIds};
 }
 if(type==='ideas')return gradeIdeas(ideas.map(t=>({...t,reasoning:ideaReasoning[t.id]})),body);
 if(type==='weekly'){
   const week=assignedWeek(unitId);if(!week)invalid('这份打卡的周次无效。');
   try{return gradeWeekly(words,week,body)}catch(e){invalid(e.message)}
 }
 if(type==='dictation'||type==='vocabulary'&&!unitId.startsWith('ext-')){
   try{return gradeVocabAttempt(words,body)}catch(e){invalid(e.message)}
 }
 if(type==='speaking'&&unitId.startsWith('speaking-week-')){
   const week=assignedWeek(unitId.replace('speaking-week-','weekly-'));
   if(!week||body.status!=='submitted'||body.items.length)invalid('这次口语周练提交无效。');
   const task=speakingWeek(week.weekKey);
   return {type,unitId,title:task.title,items:[],status:'submitted',weekKey:task.weekKey,weekNumber:task.weekNumber,topicId:task.topicId};
 }
 if(type==='writing'&&unitId.startsWith('weekly-writing-')){
   const match=/^weekly-writing-(\d{4}-\d{2}-\d{2})-(task[12])$/.exec(unitId);
   const week=match&&assignedWeek('weekly-'+match[1]);
   if(!week||body.status!=='submitted'||body.items.length)invalid('这份写作周练的周次或题目无效。');
   if(typeof body.submissionText!=='string'||!body.submissionText.trim())invalid('请先填写作文正文。');
   const task=weeklyWriting(week.weekKey)[match[2]];
   return {type,unitId,title:task.title,weekKey:week.weekKey,items:[],submissionText:body.submissionText.slice(0,60000),status:'submitted'};
 }
 if(!body.items.length&&body.status==='submitted'&&['listening','writing','speaking','material','corpus'].includes(type)){
   if(type==='writing'&&!String(body.submissionText||'').trim())invalid('请先填写作文正文。');
   if(type==='writing'){
     const spec=writingAssignment(unitId);
     if(spec){
       if(typeof body.submissionText!=='string'||!/[a-z]/i.test(body.submissionText)||body.submissionText.length>60000)invalid('请填写英文作文正文。');
       return {type,unitId,title:spec.title,taskKind:'task'+spec.part,taskPrompt:spec.prompt+'\n'+spec.instruction,writingSection:spec.section,...(spec.chart?{chartFacts:spec.chart.facts}:{}),items:[],submissionText:body.submissionText.trim(),status:'submitted'};
     }
     if(unitId.startsWith('section/')||(!body.classAssignmentId&&!body.homework&&/^(?:w[1-8]$|textbook:writing-topic-)/.test(unitId)))invalid('请从当前写作题库重新选题。');
   }
   return {type,unitId,title:String(body.title).slice(0,300),items:[],submissionText:String(body.submissionText||'').slice(0,60000),status:'submitted'};
 }
 const retrieve=async path=>{
   const url=new URL(path,req.url);
   const binding=env.ASSETS||env.STATIC_ASSETS;
   if(binding)return binding.fetch(new Request(url));
   return fetch(url);
 };
 if(type==='readingset')return assessReadingSet(env.DB,name,body,retrieve);
 if(['synonym','reading','listening','vocabulary'].includes(type)){
   const data=await assessPassage(body,retrieve,limited&&receptive);
   if(!data)invalid(limited&&receptive?'请选择听力 Part 1 或阅读填空题专项。':'没有找到这套题的评分依据。');
   const passageId=data.sourceUnitId||unitId;
   const annotations=Array.isArray(body.annotations)?body.annotations.filter(a=>a?.passageId===passageId && typeof a.quote==='string').slice(0,100).map(a=>({passageId,scope:typeof a.scope==='string'&&/^question-(?:statement-)?\d{1,4}$/.test(a.scope)?a.scope:'article',quote:a.quote.slice(0,2000),start:Number.isSafeInteger(a.start)?a.start:null,end:Number.isSafeInteger(a.end)?a.end:null,color:'yellow'})):[];
   const mockKey=type==='reading'?'readingMockId':'listeningMockId';
   const mockId=body[mockKey];
   const mock=!data.practiceOnly&&!data.practiceSkill&&(type==='reading'||(type==='listening'&&data.listeningPart&&data.listeningQuestionCount===10&&data.items.length===10))&&body.mode==='mock'&&typeof mockId==='string'&&/^[a-zA-Z0-9_-]{12,100}$/.test(mockId) ? {[mockKey]:mockId} : {};
   return {type,unitId,...data,...mock,annotations};
 }
 invalid('无法核对这项练习的作答。');
}

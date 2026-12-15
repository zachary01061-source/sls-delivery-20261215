import {questionsOf} from './core.mjs';
import {paperMarkCount} from './question-marks.mjs';
import {groupProfile,originalGroupLabel,printedGapSource} from './practice-levels.mjs';
export function readingMinutes(time=Date.now()){
  const firstMonday=Date.parse('2026-11-23T00:00:00+08:00');
  const elapsed=Math.max(0,Math.floor((time-firstMonday)/604800000));
  return Math.max(18,25-elapsed);
}
export function drillGroups(passage,skill){
  return passage.groups.filter(group=>{
   if(groupProfile(group,passage).label===skill)return true;
   const original=originalGroupLabel(group);
   if(printedGapSource(group,passage)||group.type==='matching'&&['判断题','观点判断','单选题','多选题'].includes(original))return false;
   return original===skill;
 });
}
export function drillQuestionNumber(row){
 const q=row.question;
 if(q.sourceSubSlot&&/^\d+[a-z]$/.test(q.sourceSlotNumber||''))return q.sourceSlotNumber;
 const printed=Number(q.sourceSlot??q.sourceNumber);
 return Number.isInteger(printed)&&printed>0&&printed<=200?printed:row.displayNumber;
}
export function drillPaper(paper,groups,skill){
 const numbers=new Map(questionsOf([paper]).map(row=>[row.question.id,drillQuestionNumber(row)]));
 return {...paper,drillSkill:skill,questionCount:paperMarkCount({groups}),
   groups:groups.map(group=>({...group,questions:group.questions.map(q=>({...q,drillNumber:numbers.get(q.id)}))}))};
}
export function drillUnit(id,skill){return 'drill/'+id+'/'+skill;}
const tips={
 paragraph_info:'先分清题目找的是原因、例子还是对比，再标两个定位词。读到相近内容时，找出能证明整条信息的句子。相同名词可能出现在好几段。',
 info_match:'把题干压缩成“谁做了什么、结果如何”。逐段查证这层关系，再看题目是否允许重复使用同一字母。',
 name_match:'先圈出每个人的姓，在原文旁写下他主张什么。遇到引号或 however，回读一句，看后半句究竟是谁的观点。最后核对姓名对应的字母。',
 paragraph_main:'先用几个字记下整段中心，再比较标题。能概括全文的标题通常能同时解释段首和段尾，单举一个例子的选项要慎选。',
 sentence_match:'先读句首的主语和谓语，再接上候选结尾。语法通顺后还要回原文确认因果、时间及立场。',
 summary_word:'先看空格前后的词性和搭配，再缩小选词范围。把选项放回整句通读一次，注意单复数。',
 map:'先标起点和朝向，跟着移动顺序走。听到转弯或经过某处时，在图上重新确认当前位置。',
 tfng:'把题干拆成对象、范围和结论。原文明确相反才选 FALSE；缺少能证实或推翻结论的信息时选 NOT GIVEN。',
 ynng:'找到作者本人表态的句子，核对态度的强弱。别把他引用的别人的看法当成他的立场。',
 multi:'先读需要选几项，再分别为每个候选找证据。一个选项算一分，两个字母不能填入同一格。',
 text:'先预测空格需要名词、数字还是动作，再回到相关句。填入后核对字数、拼写和单复数。',
 choice:'先用自己的话回答，再看选项。逐个核查是谁、何时、在什么条件下成立，留意只说对了一半的选项。',
 matching:'先把各选项之间的区别写成关键词，再核对原文中两个事物之间的关系。'
};
export function groupTip(g,p){
 if(p.subject==='listening'&&g.type!=='matching'&&g.sourceType!=='map')return g.type==='text'?'播放前读空格左右的词，预判要听名字、数量还是日期。遇到更正时，以说话人最后确认的信息为准。':'先圈出选项间不同的词。听到被提及的选项时继续听，转折后的理由和最后的决定往往更重要。';
 return tips[printedGapSource(g,p)||g.sourceType]||tips[g.type]||'先读题目要求，找到可以支持答案的一句话，再检查字数或选项限制。';
}

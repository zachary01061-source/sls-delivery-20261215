// Full original tasks are assigned only under an independent practice condition.
// “independent” here does not certify a band or rank the bank by difficulty.
// Existing answers and options remain in the original bank; these entries only
// audit the question targets and launch the real paper.
const originalRows = [
  ['reading','a83ead2d-5ef0-4db2-924d-9f59ef98d5d1','铅笔的历史：原文填空与判断',[
    ['detail',[1,2,3,4,5,6,7,8,9,10,11,12,13]],
  ],'完成第 1—7 题原文填空，再核对第 8—13 题的证据与范围。'],
  ['reading','1773485843662','植物交流：段落标题与研究者观点',[
    ['main_idea',[1,2,3,4,5,6]],['detail',[7,8,9,10,11,12,13]],
  ],'先概括第 1—6 题的段落主旨，再完成摘要与人物观点对应。'],
  ['reading','7cdb3231-9f38-4b69-90a5-36543cb99e3e','鸟类迁徙：标题、证据与句子填空',[
    ['main_idea',[1,2,3,4,5,6,7]],['detail',[8,9,10,11,12,13]],
  ],'完成七个段落的标题匹配，再核对多选与句子填空的原文证据。'],
  ['listening','00b32727-93ea-4a1c-a5fe-aa8a84ab8af6','光喷嚏反射：完整讲座笔记',[
    ['detail',[1,2,3,4,5,6,7,8,9,10]],
  ],'独立听完整讲座，按研究背景、机制、发现和应用填写十个空。'],
  ['listening','019d2ed8-270e-4329-ab13-9ad709b49c8a','鲸鱼调查：表格填写与种类匹配',[
    ['detail',[1,2,3,4,5,6,7]],['paraphrase',[8,9,10]],
  ],'先完成七项调查记录，再核对三种鲸鱼的特征匹配。'],
];
export const reviewedOriginals = originalRows.map(([skill,id,title,targetGroups,selectionReason])=>({
  id,originalId:id,materialFamilyId:id,skill,title,stage:'independent',
  stageBasis:'full_material_without_support',difficultyCalibration:'not_established',
  route:`practice/${skill}/${id}`,minutes:skill==='reading'?25:15,prerequisites:[],
  prerequisitePolicy:'由当前独立作答证据选择；不按年级或目标分数直接分配。',
  skillTargets:targetGroups.map(([dimension])=>dimension),
  questionTargets:targetGroups.flatMap(([dimension,ids])=>ids.map(id=>({id,dimension}))),
  questionIds:targetGroups.flatMap(([,ids])=>ids),questionCount:targetGroups.reduce((n,[,ids])=>n+ids.length,0),
  sourceKind:'original_reviewed',contentReview:'question_targets_and_availability',selectionEligible:true,
  scoringMode:'answer_key',supportAllowed:[],selectionReason,
  ...(skill==='listening'?{audioAvailable:true,audioStatus:'ready'}:{}),
  completionCriterion:'独立完成所列全部题目，再核对答案与证据；记录用时和答对题数。',
  retestCriterion:'下一次换未见材料；练过改编版的同源原文属于熟悉材料，不能证明新材料上的表现。',
}));


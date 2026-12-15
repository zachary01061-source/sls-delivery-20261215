import {fullPaperBand,readingBandSource,listeningBandSource} from './reading-band.mjs';

export const classroomReferenceBasis='课堂参考估分';

// These three teacher-identified classroom papers have recorded totals but no
// per-section scores. Keep their original attempts intact and derive the same
// reference in the teacher view, personal archive and server benchmarks.
const papers=[
  {id:'2026-12-09-reading-a',type:'reading',total:40,sourceDetail:'课堂阅读测评',
    title:'A卷 · 冥王星、睡眠与语言起源',trainingLabel:'A卷整卷',fullPaper:true,
    method:'本次 A 卷共 40 题，按原始答对题数查现有学术类阅读参考换算表。此为课堂参考估分，实际雅思考试的分数线可能随试卷略有不同。'},
  {id:'2026-12-09-reading-b',type:'reading',total:39,sourceDetail:'课堂阅读测评',
    title:'B卷 · 悉尼歌剧院、骆驼与名片',trainingLabel:'B卷课堂卷',fullPaper:false,
    method:'本次 B 卷题册实际共 39 题。答对题数 × 40 ÷ 39 后，按未取整的等值题数查现有学术类阅读参考表；显示的小数位不参与换档。原始成绩和正确率仍以 39 题为分母。这是按比例换算的课堂参考估分。'},
  {id:'2026-12-09-listening-p1-p4',type:'listening',total:20,sourceDetail:'课堂听力训练',
    title:'P1 Accommodation on Po Shan island + P4 Public monument assignment',trainingLabel:'Part 1 + Part 4 合计',fullPaper:false,
    method:'本次为 P1 与 P4 合计 20 题，P4 难度较高。合计答对题数 × 2 等值为 40 题，再查系统现有听力参考换算表。仅有两篇合计得分，未登记分篇及 P2、P3 成绩。这是按比例换算的课堂参考估分，需用完整听力卷核对。'}
];
const normalized=value=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/g,' '):'';

export function classroomReferenceSpec(row){
  if(!row||row.offline!==true||row.trainingDate!=='2026-12-09'||row.absent===true||row.status==='absent'||
    row.status==='submitted'||row.practiceOnly||row.practiceSkill)return null;
  return papers.find(p=>row.type===p.type&&row.total===p.total&&
    normalized(row.title)===normalized(p.title)&&normalized(row.sourceDetail)===p.sourceDetail)??null;
}

export function classroomReferenceGrade(row,correct=row?.correct,{classStatistic=false}={}){
  const paper=classroomReferenceSpec(row);
  const validCorrect=classStatistic?Number.isFinite:Number.isInteger;
  if(!paper||!validCorrect(correct)||correct<0||correct>paper.total)return null;
  // Do not round fractional 39-question equivalents up across a band threshold.
  const raw40=correct*40/paper.total;
  return {...fullPaperBand(paper.type,raw40),subject:paper.type,basis:classroomReferenceBasis,
    raw40,method:paper.method,source:paper.type==='reading'?readingBandSource:listeningBandSource,
    fullPaper:paper.fullPaper,trainingLabel:paper.trainingLabel,referenceId:paper.id};
}

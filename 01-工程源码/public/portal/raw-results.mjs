import {classroomListeningBasis,isClassroomListening,classroomListeningGrade} from './classroom-listening.mjs';
export {classroomListeningBasis};
import {fullPaperBand,projectSections,listeningBandSource} from './reading-band.mjs';
import {isPublishedRubric} from './rubric-feedback.mjs';
import {observedSection,readingReportGrade,isWeek13Reading,week13ReadingGrade,isCompleteCastlePassage} from './reading-report.mjs';
import {classroomReferenceBasis,classroomReferenceSpec,classroomReferenceGrade} from './classroom-reference.mjs';
export {classroomReferenceBasis};

const subjectOf=type=>({readingset:'reading',listeningset:'listening'})[type]||type;
const subjects={reading:'阅读',listening:'听力',writing:'写作',speaking:'口语'};
const isRubric=type=>type==='writing'||type==='speaking';
export const formatCount=n=>Number.isFinite(n)?String(Number(n.toFixed(2))):'—';

// This registered paper contains Parts 1, 2 and 4 with only a combined mark.
const decemberListeningUnit='offline-2026-12-03-c5d42c94864f4f0c11318016c78c42a9';
export const aggregateListeningBasis='雅思听力估分（校内折算）';
function isDecemberListening(row){
  return row.type==='listening'&&row.unitId===decemberListeningUnit&&row.total===30;
}
function aggregateListeningGrade(correct){
  const raw40=Math.round(correct*40/30);
  return {...fullPaperBand('listening',raw40),subject:'listening',basis:aggregateListeningBasis,raw40,
    method:'校内估算仅依据 Part 1、2、4 合计 30 题的正确率。合计答对题数 × 40 ÷ 30，四舍五入到整数题后查听力换算表。各段答对数和 Part 3 成绩均未登记。',
    source:listeningBandSource};
}

export function rawResult(row){
  if(!row||isRubric(row.type)||row.absent===true||row.status==='absent')return null;
  const {correct,total}=row;
  return Number.isInteger(total)&&total>0&&Number.isInteger(correct)&&correct>=0&&correct<=total?{correct,total}:null;
}

function sectionsOf(row,subject,catalog){
  const parts=row.parts?.length?row.parts:[row];
  const sections=parts.map(p=>observedSection(p,subject,catalog));
  if(sections.some(s=>!s)||sections.reduce((n,s)=>n+s.total,0)!==row.total||
      sections.reduce((n,s)=>n+s.correct,0)!==row.correct)return null;
  return sections.sort((a,b)=>a.part-b.part);
}

function isFullPaper(row,subject,catalog){
  if(row.total!==40)return false;
  if(subject==='reading')return Boolean(readingReportGrade(row));
  if(subject!=='listening')return false;
  if(!row.parts?.length)return row.listeningFullSet===true;
  if(row.parts.length!==4)return false;
  const sections=sectionsOf(row,subject,catalog);
  return sections?.every((s,i)=>s.part===i+1&&s.total===10)===true;
}

function paperGrade(subject,correct){
  return {...fullPaperBand(subject,correct),subject,basis:'参考换算'};
}
function sectionGrade(subject,sections,classStatistic=false){
  const projection=sections&&projectSections(subject,sections,{classStatistic});
  return projection?{...projection,subject,basis:'分段预估'}:null;
}

export function gradeForResult(row,catalog=[]){
  if(row?.practiceSkill||row?.practiceOnly&&!isCompleteCastlePassage(row))return null;
  if(!row||row.absent===true||row.status==='absent')return null;
  const subject=subjectOf(row.type);
  if(isRubric(subject)){
    const mark=row.marking,band=mark?.overall;
    return isPublishedRubric(mark)&&Number.isFinite(band)&&band>=0&&band<=9?
      {subject,basis:'教师评分',band,label:band.toFixed(1)}:null;
  }
  if(subject!=='reading'&&subject!=='listening')return null;
  if(!rawResult(row)){
    const original=readingReportGrade(row);
    return original?.basis==='原报告'?{...original,subject}:null;
  }
  if(isClassroomListening(row))return classroomListeningGrade(row.correct);
  if(isWeek13Reading(row))return week13ReadingGrade(row.correct);
  if(isDecemberListening(row))return aggregateListeningGrade(row.correct);
  const classroomReference=classroomReferenceGrade(row);
  if(classroomReference)return classroomReference;
  if(isFullPaper(row,subject,catalog))return paperGrade(subject,row.correct);
  if(row.total>=40)return null;
  return sectionGrade(subject,sectionsOf(row,subject,catalog));
}

export function gradeSummaryText(grade){
  if(!grade)return '';
  if(grade.basis===classroomListeningBasis)return '听力课堂情景估分 '+(grade.lowLabel===grade.highLabel?grade.label:grade.lowLabel+'–'+grade.highLabel);
  if(grade.basis===aggregateListeningBasis)return '雅思听力估分 '+grade.label;
  if(grade.basis===classroomReferenceBasis)return (subjects[grade.subject]||'雅思')+'课堂参考估分 '+grade.label;
  const basis={'参考换算':'参考','分段预估':'预估','原报告':'原报告','教师评分':'评分','校内难度估分':'校内估分'}[grade.basis]||'';
  return (subjects[grade.subject]||'雅思')+basis+' '+grade.label;
}
export function resultText(row,catalog=[]){
  if(!row)return '—';
  const raw=rawResult(row),grade=gradeSummaryText(gradeForResult(row,catalog));
  if(raw)return raw.correct+' / '+raw.total+' 题'+(grade?' · '+grade:'');
  return grade||(row.absent||row.status==='absent'?'缺考':isRubric(row.type)&&row.marking?.status!=='completed'?'待评分':'—');
}

// These two phrases were generated in the legacy class reading report. Its structured
// counts are the source for the on-screen wording; the original report remains intact.
export function reportFeedbackText(row,text){
  if(typeof text!=='string')return text;
  // This import wrote exact multiples of 5 or 10 from the original 20- and 10-item papers.
  if(row.offline&&row.sourceDetail==='25-17班听力 Part 1 三日成绩登记'&&row.trainingDate==='2026-11-25'&&row.total===20){
    return text.replace(/两篇合计 (\d+) \/ 20 题，正确率 \d+%。/, '两篇合计答对 $1 / 20 题。')
      .replace(/11月(24|23)日正确率为 (\d+)%，今日(?:持平|(?:高出|低了) \d+ 个百分点)。/g,(phrase,day,percent)=>{
        const total=day==='24'?20:10,correct=Number(percent)*total/100;
        return Number.isInteger(correct)&&correct<=total?'11月'+day+'日答对 '+correct+' / '+total+' 题。':phrase;
      });
  }
  if(row.unitId!=='class-reading-20261119'||!Array.isArray(row.skills))return text;
  const skills=new Map(row.skills.filter(rawResult).map(s=>[s.skill,s]));
  return text.replace(/错误率最高：([^（。]+)（[\d.]+%）。/g,(phrase,names)=>{
    const groups=names.split('、').map(name=>skills.get(name));
    return groups.every(Boolean)?groups.map(s=>s.skill+' '+s.total+' 题中错 '+(s.total-s.correct)+' 题').join('，')+'。':phrase;
  }).replace(/判断题正确率[\d.]+%/g,phrase=>{
    const skill=skills.get('判断题');
    return skill?'判断题答对 '+skill.correct+' / '+skill.total+' 题':phrase;
  });
}

const average=(rows,value)=>rows.reduce((sum,r)=>sum+value(r),0)/rows.length;

// The caller supplies at most one scored record per pupil on the same paper.
// For a tied middle score, each pupil at that score contributes equally to its section mix.
export function classRawSummary(records,catalog=[]){
  const empty={total:null,mean:null,median:null,meanGrade:null,medianGrade:null,n:0};
  const rows=records.filter(rawResult).sort((a,b)=>a.correct-b.correct);
  if(!rows.length)return empty;
  const first=rows[0],subject=subjectOf(first.type);
  if(rows.some(row=>row.total!==first.total||subjectOf(row.type)!==subject))return empty;
  const left=rows[Math.floor((rows.length-1)/2)].correct,right=rows[Math.floor(rows.length/2)].correct;
  const result={...empty,n:rows.length,total:first.total,mean:average(rows,r=>r.correct),median:(left+right)/2};
  if(rows.some(row=>row.practiceSkill||row.practiceOnly&&!isCompleteCastlePassage(row))||subject!=='reading'&&subject!=='listening')return result;
  if(rows.every(isClassroomListening)){
    result.meanGrade=classroomListeningGrade(result.mean);
    result.medianGrade=classroomListeningGrade(result.median);
    return result;
  }
  if(rows.every(isDecemberListening)){
    result.meanGrade=aggregateListeningGrade(result.mean);
    result.medianGrade=aggregateListeningGrade(result.median);
    return result;
  }
  const classroomPaper=classroomReferenceSpec(first);
  if(classroomPaper&&rows.every(row=>classroomReferenceSpec(row)?.id===classroomPaper.id)){
    // Preserve the site's existing meaning: band at the mean/median raw score,
    // not the mean/median of pupils' already rounded half-band references.
    result.meanGrade=classroomReferenceGrade(first,result.mean,{classStatistic:true});
    result.medianGrade=classroomReferenceGrade(first,result.median,{classStatistic:true});
    return result;
  }
  if(first.total===40){
    if(rows.every(isWeek13Reading)){
      result.meanGrade=week13ReadingGrade(result.mean);
      result.medianGrade=week13ReadingGrade(result.median);
    }else if(!rows.some(isWeek13Reading)&&rows.every(row=>isFullPaper(row,subject,catalog))){
      result.meanGrade=paperGrade(subject,result.mean);
      result.medianGrade=paperGrade(subject,result.median);
    }
    return result;
  }
  if(first.total>40)return result;
  const profiles=rows.map(row=>({score:row.correct,sections:sectionsOf(row,subject,catalog)}));
  const template=profiles[0].sections;
  if(!template||profiles.some(({sections})=>!sections||sections.length!==template.length||sections.some((s,i)=>
      s.part!==template[i].part||s.total!==template[i].total||s.repeatPart1Count!==template[i].repeatPart1Count)))return result;
  function sectionMeans(subset){
    return template.map((s,i)=>({...s,correct:average(subset,p=>p.sections[i].correct)}));
  }
  result.meanGrade=sectionGrade(subject,sectionMeans(profiles),true);
  const lower=sectionMeans(profiles.filter(p=>p.score===left));
  const upper=right===left?lower:sectionMeans(profiles.filter(p=>p.score===right));
  result.medianGrade=sectionGrade(subject,lower.map((s,i)=>({...s,correct:(s.correct+upper[i].correct)/2})),true);
  return result;
}

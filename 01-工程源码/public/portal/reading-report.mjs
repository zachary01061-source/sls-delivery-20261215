import {classroomListeningBasis,isClassroomListening,classroomListeningGrade} from './classroom-listening.mjs';
import {readingBand,readingBandLabel,fullPaperBand,projectSections} from './reading-band.mjs';

export const week13ReadingScale='week13-hard-v1';
export function isWeek13Reading(row){
  return row?.readingScale===week13ReadingScale&&row.type==='reading'&&row.offline===true&&row.readingFullSet===true&&row.total===40;
}

// Apply the same school estimate to individual scores and to fractional class statistics.
export function week13ReadingGrade(correct){
  const reference=fullPaperBand('reading',correct);
  if(!reference)return null;
  const band=reference.band===null?null:Math.min(9,reference.band+0.5);
  return {subject:'reading',band,label:band===null?'低于 3.0':band.toFixed(1),basis:'校内难度估分',
    referenceLabel:reference.label,method:'本卷难度较高，按常规阅读参考分上调 0.5 分，最高 9.0 分。'};
}

export function readingReportGrade(row) {
  if (!row || row.total !== 40) return null;
  const historical = row.type === 'reading' && (row.source === '历史报告' || Boolean(row.sourceFile));
  const offline = row.type === 'reading' && row.offline && row.readingFullSet === true;
  if (row.type !== 'readingset' && !historical && !offline) return null;

  if (historical && Number.isInteger(row.band * 2) && typeof row.band === 'number' && row.band >= 0 && row.band <= 9)
    return {band:row.band, label:row.band.toFixed(1), basis:'原报告'};
  if (!Number.isInteger(row.correct) || row.correct < 0 || row.correct > 40)
    return {band:null, label:'待登记', basis:'待登记'};
  if(isWeek13Reading(row))return week13ReadingGrade(row.correct);
  return {band:readingBand(row.correct,40), label:readingBandLabel(row.correct,40), basis:'参考换算'};
}

export function gradeText(grade) {
  if (!grade) return '';
  if (grade.basis === '待登记') return grade.label;
  return grade.label+'（'+grade.basis+'）';
}

// These imports have an identified exercise and section even though they predate examPart.
function historicalListeningPart(row) {
  if(row.type!=='listening')return null;
  const imported=row.source==='历史报告'||Boolean(row.sourceFile);
  if(imported&&row.unitId==='party-arrangements'&&row.total===10)return {part:1};
  if(imported&&row.unitId==='wedding-and-car'&&row.total===20)return {part:1,repeatPart1Count:2};
  if(row.offline&&row.trainingDate==='2026-11-25'&&row.sourceDetail==='25-17班听力 Part 1 三日成绩登记'&&
     row.title==='Length of trips: two days + Insurance Claim'&&row.total===20)return {part:1,repeatPart1Count:2};
  return null;
}

// The complete Guédelon passage was submitted as practiceOnly by some bank clients.
// Its original question numbers are 1–13, across three question groups.
const castlePassageId='0caf3db4-0dce-4860-bbf5-6cd11f42a8d9';
export function isCompleteCastlePassage(row){
  if(row?.type!=='reading'||row.unitId!==castlePassageId||row.practiceSkill||row.verifiedPracticeOnly||row.total!==13||
      !Array.isArray(row.items)||row.items.length!==13)return false;
  const ids=new Set(row.items.map(item=>item?.questionId).map(String));
  return Array.from({length:13},(_,i)=>String(i+1)).every(id=>ids.has(id));
}

export function observedSection(row, type, catalog) {
  if(!Number.isInteger(row.correct)||!Number.isInteger(row.total)||row.total<=0||row.correct<0||row.correct>row.total)return null;
  const raw={correct:row.correct,total:row.total};
  if(type==='reading'&&row.unitId===castlePassageId){
    return isCompleteCastlePassage(row)?{part:1,...raw,verifiedSection:true}:null;
  }
  if(row.practiceOnly||row.practiceSkill)return null;
  const historical=historicalListeningPart(row);
  if(historical)return {...historical,...raw};
  if(row.offline){
    if(!Number.isInteger(row.examPart))return null;
    return {part:row.examPart,...raw,...(row.repeatPart1Count===2?{repeatPart1Count:2}:{})};
  }
  const entry=catalog.find(item=>item.id===row.unitId&&item.type===type);
  const part=(type==='reading'?row.readingPart:row.listeningPart)??entry?.part;
  const expected=row.subjectQuestionCount??(type==='reading'?row.readingQuestionCount:row.listeningQuestionCount)??entry?.questionCount;
  if(!Number.isInteger(part)||expected!==row.total)return null;
  return {part,...raw,verifiedSection:true};
}

export function trainingProjection(row, catalog=[]) {
  if(isClassroomListening(row))return row.absent||row.status==='absent'?null:classroomListeningGrade(row.correct);
  const type=({readingset:'reading',listeningset:'listening'})[row.type] || row.type;
  if(!['listening','reading'].includes(type)||!Number.isInteger(row.total)||row.total<=0||row.total>=40)return null;
  const sections=(row.parts?.length?row.parts:[row]).map(part=>observedSection(part,type,catalog));
  if(sections.some(section=>!section))return null;
  const result=projectSections(type,sections);
  return result?{...result,subject:type}:null;
}

export function projectionText(result) {
  if(!result)return '';
  if(result.basis===classroomListeningBasis)return '听力课堂情景估分 '+(result.lowLabel===result.highLabel?result.label:result.lowLabel+'–'+result.highLabel);
  const subject=result.subject==='reading'?'阅读':'听力';
  return subject+'单科预估 '+result.label+'（约 '+result.raw40+' / 40 题，模型范围 '+result.lowLabel+'–'+result.highLabel+'）';
}

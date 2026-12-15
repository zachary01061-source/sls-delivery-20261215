import {fullPaperBand,listeningBandSource} from './reading-band.mjs';

export const classroomListeningBasis='课堂情景估分';

export function isClassroomListening(row){
  return row?.unitId==='offline-2026-12-07-91efad7ba08e1d574d2f8b68e3196300' &&
    row.type==='listening' && row.offline===true && row.examPart===4 && row.total===10;
}

// Only Part 4 was marked. The teacher supplied both assumptions for this paper.
export function classroomListeningGrade(correct){
  if(!Number.isFinite(correct)||correct<0||correct>10)return null;
  const lowRaw=18+correct,raw40=19+correct,highRaw=20+correct;
  const grade=fullPaperBand('listening',raw40);
  const lowLabel=fullPaperBand('listening',lowRaw).label,highLabel=fullPaperBand('listening',highRaw).label;
  const count=n=>String(Number(n.toFixed(2)));
  const minNeeded=Math.ceil(26-correct-10),maxNeeded=Math.ceil(26-correct-8);
  return {...grade,subject:'listening',basis:classroomListeningBasis,raw40,lowRaw,highRaw,lowLabel,highLabel,
    method:`Part 4 实得 ${count(correct)}/10。假设 Part 1 答对 8–10 题、Part 2 和 3 合计答对 10/20，整卷预计 ${count(lowRaw)}–${count(highRaw)}/40。按 Part 1 对 9 题，中间估值为 ${grade.label}。以 26/40 为听力 6.5 参考线，Part 2 和 3 合计需答对 ${minNeeded}–${maxNeeded}/20。`,
    source:listeningBandSource};
}

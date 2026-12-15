import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {isExcludedResult} from '../portal/result-policy.mjs';
import {grade} from './core.js';
import {drillUnit} from './skill-practice.mjs';
import {gradeWorkbook,gradeWorkbookMime} from '../portal/export.mjs';

export async function practiceWorkbook({account,records,fullPaperResult,partProjection,bankSection,detailSheet}){
  const events=[];
  for(const r of records){
    const full=fullPaperResult(r),type=r.subject||r.passages?.[0]?.subject||'reading';
    if(r.excludedReason||isExcludedResult({...r,type,total:r.scoredTotal??r.total,durationSec:r.elapsed,durationMeasured:Number.isFinite(r.elapsed),resultGrade:full||partProjection?.(r)}))continue;
    const createdAt=new Date(r.finishedAt).toISOString(),parts=[];
    for(const p of r.passages||[]){
      const result=grade([p],r.answers||{}),subject=p.subject||r.subject||'reading';
      const type=p.id.startsWith('synonym-')?'synonym':subject;
      const isBank=bankSection(p,subject),partKey=subject==='reading'?'readingPart':'listeningPart';
      const storedTotal=r.scoredTotal??r.total;
      const storedSingle=r.passages.length===1&&Number.isInteger(storedTotal)&&storedTotal>0&&Number.isInteger(r.correct)&&r.correct>=0&&r.correct<=storedTotal;
      const unitId=p.drillSkill?drillUnit(p.id,p.drillSkill):p.id;
      const submission={name:account.name,kind:'attempt',id:r.id+'-'+unitId,unitId,type,title:p.title,createdAt,
        total:storedSingle?storedTotal:result.scoredTotal,correct:storedSingle?r.correct:result.correct,practiceOnly:!isBank||!!p.drillSkill,verifiedPracticeOnly:!isBank&&r.verifiedPracticeOnly,items:result.details.filter(d=>!d.pending).map(d=>({questionId:String(d.question.id)}))};
      if(isBank){submission[partKey]=p.part;submission.subjectQuestionCount=p.questionCount??result.total;}
      parts.push({unitId,title:p.title,correct:submission.correct,total:submission.total,[partKey]:p.part,subjectQuestionCount:result.total});
      events.push(submission);
    }
    if(full){
      const subject=r.subject||r.passages[0]?.subject||'reading';
      events.push({kind:'attempt',name:account.name,type:subject+'set',id:r.id,
        unitId:subject==='reading'?'reading-mock':'listening-mock-'+parts.map(p=>p.unitId).join('/'),parts,title:r.title,createdAt,
        correct:r.correct,total:40,listeningFullSet:subject==='listening'});
    }
  }
  let benchmarks=[];
  if(account.role!=='admin'){
    const response=await fetch('/api/grade-benchmarks',{cache:'no-store'});
    if(!response.ok)throw Error('暂时无法取得班级同卷成绩，请稍后重新导出。');
    benchmarks=(await response.json()).benchmarks||[];
  }
  const workbook=gradeWorkbook({student:account.name,classComparisons:false,data:{names:[account.name],events,benchmarks},detailSheet});
  return new Blob([workbook],{type:gradeWorkbookMime});
}

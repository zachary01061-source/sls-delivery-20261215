import {bankFetch as fetch} from './bank-session.mjs';
import {readingReportGrade,projectionText,isWeek13Reading} from './reading-report.mjs';
import {rawResult,gradeForResult,gradeSummaryText,reportFeedbackText,aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis,formatCount} from './raw-results.mjs';
import {pathwayCsv,progressLabel} from './pathway-export.mjs';
import {zipSync,strToU8} from './zip.mjs';
import {gradeTrendSheets} from './grade-trends.mjs';
import {writeTrendWorkbook} from './trend-xlsx.mjs';
export const gradeWorkbookMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function gradeWorkbook(options){
  return writeTrendWorkbook(gradeTrendSheets(options));
}
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pathwayHtml(record){
 if(!record)return '';
 const stages=record.stages.map(stage=>'<li>'+h(stage.title)+' · '+h(progressLabel(stage.status))+'</li>').join('');
 const entries=record.history.map(row=>'<tr><td>'+h(row.localTime)+'</td><td>'+h(row.routeTitle)+'</td><td>'+h(row.action==='select'?'选择项目':row.stageTitle+' · '+progressLabel(row.status))+'</td><td style="white-space:pre-wrap">'+h(row.note||'')+'</td></tr>').join('');
 return '<h2>升学项目与目标达成情况</h2><p>'+h(record.title||'尚未选择')+'</p>'+(stages?'<ul>'+stages+'</ul>':'')+(entries?'<table><tr><th>记录时间（北京时间）</th><th>项目</th><th>目标与状态</th><th>备注</th></tr>'+entries+'</table>':'');
}
export async function archiveClass(data,csv,workbook){
 const files={'完整数据.json':strToU8(JSON.stringify(data,null,2)),'全班或个人成绩.csv':strToU8(csv)};
 async function includeDocument(path,url){
  if(files[path])return;
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw Error('无法下载'+path+'，请重新导出。');
  files[path]=new Uint8Array(await response.arrayBuffer());
 }
 if(workbook)files['成绩趋势分析.xlsx']=workbook;
 if(data.students.every(student=>student.pathway))files['升学项目与目标达成情况.csv']=strToU8('\uFEFF'+pathwayCsv(data.students));
 if(data.statisticsCsv)files['学期统计.csv']=strToU8('\uFEFF'+data.statisticsCsv);
 for(const student of data.students){
  const {name,records,checkins,skills,recommended}=student,parts=[];
  let readingReference=false;
  const recordIds=new Set(records.filter(r=>['reading','listening'].includes(r.type)&&r.id).map(r=>r.id));
  let num=0;
  for(const r of records){
   num++;let attachments='';
   if(r.recording?.url){
    const resp=await fetch(r.recording.url,{cache:'no-store'});if(!resp.ok)throw Error(name+'的录音下载失败，请重新导出。');
    const path='录音/'+num+'.'+r.recording.ext;
    files[name+'/'+path]=new Uint8Array(await resp.arrayBuffer());attachments='<p><a href="'+path+'">打开录音</a></p>';
   }
   const lines=(r.items||r.questions||[]).map((x,i)=>'<tr><td>'+h(x.number||i+1)+'</td><td>'+h(x.prompt||x.topic||x.skill)+'</td><td>'+h(x.answer??'未记录')+'</td><td>'+h(x.expected??'未记录')+'</td><td>'+h(x.correct===true?'正确':x.correct===false?'错误':'未判分')+'</td></tr>').join('');
   const raw=rawResult(r);
   const original=readingReportGrade(r);
   if(isWeek13Reading(r)){
    const paper='试卷/第13周阅读考试.pdf',card='第13周阅读批改答题卡.jpg';
    await includeDocument(paper,'/api/media/exams/week13-reading-20261126.pdf');
    await includeDocument(name+'/'+card,'/api/media/exams/week13-responses/'+encodeURIComponent(r.id)+'.jpg');
    attachments+='<p><a href="../'+paper+'">查看本次试卷</a>　<a href="'+card+'">查看批改答题卡</a></p>';
   }
   const grade=r.resultGrade||(r.projectedGrade?{basis:'分段预估',...r.projectedGrade}:gradeForResult(r));
   if(grade?.subject==='reading'&&grade.basis==='参考换算')readingReference=true;
   const gradeLine=grade?.basis===classroomReferenceBasis?'<p><strong>'+h(gradeSummaryText(grade))+'</strong> · '+(grade.fullPaper?'本卷':'按比例折合')+' '+h(formatCount(grade.raw40))+' / 40 题</p><p>'+h(grade.method)+(grade.source?' <a href="'+h(grade.source)+'">查看换算参考</a>':'')+'</p>':
     grade?.basis==='分段预估'?'<p>'+h(projectionText(grade))+'</p><p>'+h(grade.method)+' <a href="'+h(grade.source)+'">查看估算依据</a></p>':
     grade&&grade.basis!=='教师评分'?'<p><strong>'+h(gradeSummaryText(grade))+'</strong></p>'+([aggregateListeningBasis,classroomListeningBasis].includes(grade.basis)?'<p>'+h(grade.method)+'</p>':''):'';
   const originalLine=grade?.referenceLabel?'<p>常规阅读参考分为 '+h(grade.referenceLabel)+'。'+h(grade.method)+'</p>':
     original?.basis==='原报告'&&grade?.basis!=='原报告'?'<p>原报告登记雅思阅读 '+h(original.label)+' 分</p>':'';
   const partScores=(r.parts||[]).map((part,i)=>{
     const title='Part '+(i+1)+' · '+h(part.title);
     const label=recordIds.has(part.attemptId)?'<a href="#'+encodeURIComponent('attempt-'+part.attemptId)+'">'+title+'</a>':title;
     return '<li>'+label+'　答对 '+h(part.correct)+' / '+h(part.total)+' 题</li>';
   }).join('');
   const anchor=r.id?' id="'+h('attempt-'+r.id)+'"':'';
   parts.push('<section'+anchor+'><h3>'+h(r.title)+'</h3><p>'+h(r.trainingDate||r.createdAt)+(r.offline?'　线下训练 · '+h(r.sourceDetail):'')+'　'+(raw?'答对 '+h(raw.correct)+' / '+h(raw.total)+' 题':r.marking?.status==='completed'?'教师已发布成绩':r.offline?'已完成':'未记分')+'</p>'+gradeLine+originalLine+(partScores?'<h4>分篇作答</h4><ul>'+partScores+'</ul>':'')+[r.notes,r.submissionText,...(r.weaknesses||[]),...(r.recommendations||[])].filter(Boolean).map(v=>'<p>'+h(reportFeedbackText(r,v))+'</p>').join('')+(r.marking?.status==='completed'?'<p>教师发布 · '+h(r.marking.overall)+' 分</p>'+(r.marking.summary?'<p>'+h(r.marking.summary)+'</p>':'')+(r.marking.criteria||[]).map(c=>'<p>'+h(c.name)+' '+h(c.score)+' · '+h(c.evidence)+' · '+h(c.suggestion)+'</p>').join(''):'')+attachments+(r.annotations||[]).map(a=>'<blockquote>'+((a.scope||'').startsWith('question-')?'题目标注':'原文标注')+' · '+h(a.quote)+'</blockquote>').join('')+(lines?'<table><tr><th>题号</th><th>题目</th><th>作答</th><th>参考答案</th><th>结果</th></tr>'+lines+'</table>':'')+'</section>');
  }
  files[name+'/学习档案.html']=strToU8('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(name)+'的学习档案</title><style>body{max-width:900px;margin:35px auto;padding:12px;color:#19352b;font:15px/1.7 system-ui}section{border-top:1px solid #ccd7cd;margin-top:24px}table{border-collapse:collapse;width:100%}th,td{padding:6px;border:1px solid #ddd;text-align:left}h2{margin-top:30px}p{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>'+h(name)+'的学习档案</h1><p>'+h(data.classId||'SLS')+' 班 · 导出于 '+h(data.exportedAt)+'</p>'+pathwayHtml(student.pathway)+'<h2>雅思目标</h2><p>'+h(student.ielts?.target||'尚未设置')+'</p>'+(student.ielts?.exams||[]).map(e=>'<p>'+h(e.date)+' '+h(e.source)+'　听 '+h(e.listening)+' / 说 '+h(e.speaking)+' / 读 '+h(e.reading)+' / 写 '+h(e.writing)+'　总分 '+h(e.overall)+'</p>').join('')+'<h2>每周词汇打卡</h2><p>'+h(checkins.map(c=>c.day).join('、')||'暂无打卡')+'</p><h2>各题型答对题数</h2>'+skills.map(s=>'<p>'+h(s.skill)+'　'+'答对 '+h(s.correct)+' / '+h(s.total)+' 题</p>').join('')+'<h2>推荐练习</h2>'+recommended.map(c=>'<p><a href="'+h(new URL(c.url,location.origin))+'">'+h(c.titleCn||c.title)+'</a>　'+h(c.reason)+'</p>').join('')+'<h2>历次作答</h2>'+(readingReference?'<p>学术类阅读按完整 40 题试卷换算参考分，实际考试分数线可能因试卷略有不同。</p>':'')+parts.join('')+'</html>');
 }
 return zipSync(files,{level:1});
}

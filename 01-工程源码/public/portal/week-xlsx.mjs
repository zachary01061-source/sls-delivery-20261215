import {gradeTrendSheets} from './grade-trends.mjs';
import {writeTrendWorkbook} from './trend-xlsx.mjs';
import {completedSets,weeklyClassSummaries} from './assignments.mjs';
import {rawResult,gradeForResult} from './raw-results.mjs';

const subjects={reading:'阅读',listening:'听力',weekly:'常规词汇',vocabulary:'高阶词汇',writing:'写作',speaking:'口语',ideas:'观点库',synonym:'同义替换'};
const objective=new Set(['reading','listening','weekly','vocabulary']);
const cols=(labels,widths)=>labels.map((label,i)=>({label,width:widths[i]}));
export function weeklyWorkbook(matrix,catalog,week){
  const taskRows=[],unitRows=[],events=[];
  for(const {name,tasks} of matrix){
    for(const t of tasks){
      taskRows.push([week,name,t.label,t.title,t.count,t.total,t.done?'已交齐':t.count?'部分完成':'未交',
        t.correct,t.gradedTotal,t.readingBandLabel??t.band,t.partProjection?.raw40,t.partProjection?.band,t.partProjection?.lowLabel,t.partProjection?.highLabel]);
      t.units.forEach((id,i)=>{
        const row=t.matches[i],raw=rawResult(row),match=t.links?.[i];
        const attempt=row&&match?{...row,subjectQuestionCount:match.questionCount,[t.type==='reading'?'readingPart':'listeningPart']:match.part}:row;
        if(attempt)events.push(attempt);
        const grade=gradeForResult(attempt,catalog),isRubric=['writing','speaking'].includes(t.type);
        const errors=(row?.items||[]).filter(q=>q.correct===false).map(q=>(q.prompt||q.skill||'')+'（作答 '+(q.answer||'未填写')+'；参考 '+(q.expected||'见讲解')+'）').join('\n');
        unitRows.push([week,name,t.label,t.components?.[i]?.label||match?.title||t.title,
          !row?(t.received?.[i]?'已交未计分':'未交'):isRubric?grade?'已发布':'待批改':'已交',raw?.correct,raw?.total,
          raw&&objective.has(row.type)?raw.correct/raw.total:null,grade?.band,grade?.basis,errors,t.components?t.attemptsUsed[i]:null]);
      });
    }
  }
  const sets=completedSets(events,catalog);
  const groups=weeklyClassSummaries(matrix,catalog);
  const summaryRows=groups.map(g=>[week,subjects[g.type]||g.type,g.title,g.n,g.total,g.mean,g.meanGrade?.band,g.median,g.medianGrade?.band,g.meanGrade?.basis||g.medianGrade?.basis]);
  const sheets=gradeTrendSheets({data:{names:matrix.map(r=>r.name),events:[...events,...sets],catalog}});
  sheets[0].title=week+' 当周 · 作业成绩分析';
  sheets[0].subtitle+=' 词汇每组取最高分，其余作业每份计一次。';
  const allDone=matrix.filter(r=>r.tasks.length&&r.tasks.every(t=>t.done)).length;
  const started=matrix.filter(r=>r.tasks.some(t=>t.count>0)).length;
  sheets[0].summary=['本周 '+matrix.length+' 人　交齐 '+allDone+' 人　部分提交 '+(started-allDone)+' 人　未提交 '+(matrix.length-started)+' 人',sheets[0].summary].filter(Boolean).join('\n');
  const unitColumns=cols(['周一日期','姓名','作业','练习','状态','答对题数','计分题数','客观题正确率','对应雅思分','分数依据','错题与作答','词汇已用次数'],[16,16,16,42,16,15,15,19,17,17,85,18]);
  unitColumns[7].format='0%';
  sheets.push(
    {name:'班级同卷统计',title:'本周 · 班级同卷统计',columns:cols(['周一日期','项目','练习','已计分人数','总题数','平均答对题数','均值对应雅思分','中位答对题数','中位数对应雅思分','分数依据'],[16,18,48,16,13,18,20,19,22,20]),rows:summaryRows},
    {name:'交卷状态',title:'本周 · 每项任务交卷情况',columns:cols(['周一日期','姓名','项目','任务','已交单元','应交单元','状态','答对题数','已计分题数','整卷或发布分','分段模型预计答对数（共40题）','模型预估单科分','预估下限','预估上限'],[16,15,16,44,15,15,16,14,17,18,29,20,15,15]),rows:taskRows},
    {name:'逐项作答与错题',title:'本周 · 提交与作答明细',subtitle:'客观题正确率仅按已提交的题目计算。缺交和待批分别记录。',columns:unitColumns,rows:unitRows});
  return writeTrendWorkbook(sheets);
}

// All calculations keep the school report's student IDs; names are display text.
export const progressSubjects={listening:'听力',reading:'阅读',speaking:'口语',writing:'写作',vocabulary:'词汇'};
const keys=Object.keys(progressSubjects);
const stateNames={scored:'已评分',absent:'缺测',pending:'待评分',unscored:'还没有分数',excluded:'未计入成绩'};
const statusNames={improved:'有进步',support:'有成绩下滑',mixed:'有升有降',stable:'成绩持平',unpaired:'暂时还不能比较'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>Number.isFinite(v);
const fmt=v=>Number.isFinite(v)?String(Math.round(v*10)/10):'—';
const rounded=v=>Math.round(v*1e8)/1e8;
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const normalize=s=>String(s??'').trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d+'T12:00:00Z').toJSON()?.slice(0,10)===d;
const validBand=v=>number(v)&&v>=0&&v<=9;
const validRaw=r=>Array.isArray(r)&&r.length===2&&r.every(number)&&r[1]>0&&r[0]>=0&&r[0]<=r[1];
const displayed=(value,metric)=>metric==='band'?fmt(value)+' 分':fmt(value)+'%';
const deltaText=(d,unit)=>d===0?'持平':(d>0?'提高 ':'下降 ')+fmt(Math.abs(d))+(unit==='band'?' 分':' 个百分点');
const sameTitle=new Set(['成绩登记','课堂测验','全科试卷','专项练习','登记考试','模考','模拟考试','训练记录','exam','test']);

function pointFields(p,order){
  const raw=validRaw(p.raw)?p.raw:null,band=p.subject!=='vocabulary'&&validBand(p.band)?p.band:null;
  const state=p.state==='scored'&&!raw&&band===null?'unscored':Object.hasOwn(stateNames,p.state)?p.state:'unscored';
  const scope=String(p.scope||'').trim(),basis=String(p.basis||'').trim(),source=String(p.source||'').trim();
  const metric=state!=='scored'?null:band!==null&&(!raw||['speaking','writing'].includes(p.subject))?'band':'percent';
  const value=metric==='band'?band:metric==='percent'?100*raw[0]/raw[1]:null;
  const paper=normalize(p.paper||p.title);
  const seriesScope=normalize(scope),denominator=metric==='percent'?raw[1]:null;
  // Two vocabulary directions assess different skills, even within the same list.
  const direction=/^zj-l\d+-\d+-(ce|ec)$/.exec(paper)?.[1]||'';
  const group=JSON.stringify([p.subject,seriesScope,metric,denominator,normalize(basis),normalize(source),direction]);
  const criteria=Object.fromEntries(Object.entries(p.criteria||{}).filter(([,v])=>validBand(v)));
  return {...p,scope,basis,source,raw,band,metric,value,state,criteria,group,order,
    paperKey:paper&&!sameTitle.has(paper)?paper:'',direction,repeat:false};
}
function ordered(a,b){
  if(a.date!==b.date)return a.date.localeCompare(b.date);
  if(a.submittedAt&&b.submittedAt)return String(a.submittedAt).localeCompare(String(b.submittedAt))||a.order-b.order;
  return number(a.seq)&&number(b.seq)?a.seq-b.seq||a.order-b.order:a.order-b.order;
}
function sameDaySample(rows){
  const raw=rows[0].metric==='percent'?[rows.reduce((sum,p)=>sum+p.raw[0],0),rows.reduce((sum,p)=>sum+p.raw[1],0)]:null;
  const value=raw?100*raw[0]/raw[1]:mean(rows.map(p=>p.band));
  const criteria={};
  for(const p of rows)for(const [name,score] of Object.entries(p.criteria))(criteria[name]??=[]).push(score);
  return {date:rows[0].date,value,raw,count:rows.length,criteria:Object.fromEntries(Object.entries(criteria).map(([name,scores])=>[name,mean(scores)])),criterionCounts:Object.fromEntries(Object.entries(criteria).map(([name,scores])=>[name,scores.length])),records:rows};
}
function seriesFor(points){
  const groups=new Map();
  for(const p of points){
    if(!p.metric)continue;
    if(!groups.has(p.group))groups.set(p.group,{key:p.group,scope:p.scope,metric:p.metric,basis:p.basis,source:p.source,denominator:p.raw&&p.metric==='percent'?p.raw[1]:null,direction:p.direction,points:[]});
    groups.get(p.group).points.push(p);
  }
  for(const g of groups.values()){
    const days=new Map();
    for(const p of g.points){
      if(p.repeat||!p.scope||!p.paperKey)continue;
      if(!days.has(p.date))days.set(p.date,[]);
      days.get(p.date).push(p);
    }
    const sampled=[...days.values()].map(sameDaySample);
    g.freshDates=sampled.length;
    if(sampled.length>=2){
      const first=sampled[0],last=sampled.at(-1),delta=rounded(last.value-first.value);
      g.comparison={group:g.key,scope:g.scope,metric:g.metric,source:g.source,basis:g.basis,denominator:g.denominator,direction:g.direction,first,last,delta,dayCount:sampled.length,sampleCount:sampled.reduce((s,p)=>s+p.count,0)};
    }
  }
  return [...groups.values()].sort((a,b)=>ordered(b.points.at(-1),a.points.at(-1)));
}
function subjectFor(records){
  const series=seriesFor(records),scored=records.filter(r=>r.metric),counts={scored:0,pending:0,absent:0,unscored:0,excluded:0};
  for(const r of records)counts[r.state]++;
  return {records,recordCount:records.length,scoredCount:scored.length,counts,series,comparisons:series.flatMap(g=>g.comparison?[g.comparison]:[]),latest:scored.at(-1)||null,repeatCount:records.filter(r=>r.repeat).length};
}
export function buildProgress(students=[],points=[],options={}){
  const subject=Object.hasOwn(progressSubjects,options.subject)?options.subject:'all';
  const from=dateOK(options.from)?options.from:null,to=dateOK(options.to)?options.to:null;
  const classIds=options.classIds,allowed=classIds?new Set(classIds):options.classId&&options.classId!=='all'?new Set([options.classId]):null;
  const rows=students.filter(s=>s?.id!=null&&(!allowed||allowed.has(s.classId)));
  const input=new Map(rows.map(s=>[s.id,{student:s,points:new Map()}]));
  for(const [order,p] of points.entries()){
    const match=input.get(p?.student);
    if(!match||!Object.hasOwn(progressSubjects,p.subject)||!dateOK(p.date)||(p.classId!=null&&p.classId!==match.student.classId)||(to&&p.date>to))continue;
    const row=pointFields(p,order),id=JSON.stringify([p.subject,p.id??['row',order]]);
    const prior=match.points.get(id);
    if(!prior||row.state==='excluded'||prior.state!=='excluded'&&(row.state==='scored'||prior.state!=='scored'))match.points.set(id,row);
  }
  const byStudent=new Map(),classes=new Map();
  for(const {student,points:unique} of input.values()){
    const subjectRows=Object.fromEntries(keys.map(k=>[k,[]])),seen=new Set();
    for(const p of [...unique.values()].sort(ordered)){
      const key=JSON.stringify([p.subject,p.paperKey]);
      // Missing or excluded attempts do not turn a later first score into a retake.
      if(p.metric&&p.paperKey){p.repeat=seen.has(key);seen.add(key);}
      if(!from||p.date>=from)subjectRows[p.subject].push(p);
    }
    const subjects=Object.fromEntries(keys.map(k=>[k,subjectFor(subjectRows[k])]));
    const visible=subject==='all'?Object.values(subjects):[subjects[subject]];
    const comparisons=visible.flatMap(s=>s.comparisons),active=visible.flatMap(s=>s.records).sort(ordered),allRecords=Object.values(subjectRows).flat().sort(ordered);
    const improvedCount=comparisons.filter(c=>c.delta>0).length,declinedCount=comparisons.filter(c=>c.delta<0).length;
    const status=improvedCount&&declinedCount?'mixed':declinedCount?'support':improvedCount?'improved':comparisons.length?'stable':'unpaired';
    const person={...student,recordCount:active.length,scoredCount:active.filter(r=>r.metric).length,pairedCount:comparisons.length,improvedCount,declinedCount,status,subjects,records:active,allRecords,latest:active.filter(r=>r.metric).at(-1)||null};
    byStudent.set(person.id,person);
    if(!classes.has(person.classId))classes.set(person.classId,{id:person.classId,totalStudents:0,activeStudents:0,scoredStudents:0,pairedStudents:0,improvedStudents:0,supportStudents:0,stableStudents:0,mixedStudents:0,unpairedStudents:0,pairCount:0});
    const cls=classes.get(person.classId);
    cls.totalStudents++;if(active.length)cls.activeStudents++;if(person.scoredCount)cls.scoredStudents++;
    cls.pairCount+=person.pairedCount;
    if(person.pairedCount)cls.pairedStudents++;
    if(status==='mixed'){cls.mixedStudents++;cls.supportStudents++;}
    else cls[({improved:'improvedStudents',support:'supportStudents',stable:'stableStudents',unpaired:'unpairedStudents'})[status]]++;
  }
  return {from,to,subject,students:[...byStudent.values()],byStudent,classes:[...classes.values()],statusNames};
}
const directionNames={ce:'中译英',ec:'英译中'};
const skillNames={paragraph_info:'段落信息匹配',info_match:'信息匹配',name_match:'人名匹配',paragraph_main:'段落标题匹配',sentence_match:'句子配对',summary_word:'摘要选词填空',map:'地图题',tfng:'判断题',ynng:'观点判断题',multi:'多选题',single:'单选题',speaking:'口语练习',writing:'写作练习',vocabulary:'词汇练习',listening:'听力练习',reading:'阅读练习','全科试卷':'整套试题'};
function exerciseLabel(scope,subject){
  const key=normalize(scope);
  if(!key)return '未填写题型';
  if(/^task[ -]?1$/.test(key))return '小作文（Task 1）';
  if(/^task[ -]?2$/.test(key))return '大作文（Task 2）';
  const part=/^(?:part|passage)\s*([1-4])$/.exec(key);
  return part?(subject==='reading'?'Passage ':'Part ')+part[1]:skillNames[key]||scope;
}
const basisNames={'登记分数':'登记成绩','参考换算':'按整卷换算','分段预估':'按分项练习估分','课堂情景估分':'按课堂练习估分','原报告':'原报告成绩','雅思听力估分（校内折算）':'校内听力估分'};
const basisLabel=b=>basisNames[b]||b;
const dayLabel=(d,year=false)=>(year?d.slice(0,4)+'年':'')+Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日';
const criterionLabels={TA:'任务完成情况（TA）',TR:'任务回应（TR）',CC:'连贯与衔接（CC）',LR:'词汇运用（LR）',GRA:'语法多样性与准确性（GRA）',FC:'流利度与连贯性（FC）',P:'发音（P）',PR:'发音（PR）'};
const criterionLabel=k=>criterionLabels[k]||k;
function dayResult(sample,metric){
  if(metric==='percent')return (sample.count>1?sample.count+' 份练习共 ':'')+sample.raw[1]+' 题答对 '+sample.raw[0]+' 题（'+fmt(sample.value)+'%）';
  return (sample.count>1?sample.count+' 份练习平均 ':'')+fmt(sample.value)+' 分';
}
function comparisonText(c){
  const year=c.first.date.slice(0,4)!==c.last.date.slice(0,4);
  return dayLabel(c.first.date,year)+'，'+dayResult(c.first,c.metric)+'。'+dayLabel(c.last.date,year)+'，'+dayResult(c.last,c.metric)+'。';
}
function rowScore(r){
  if(!r.metric)return stateNames[r.state];
  const values=[];
  if(r.raw)values.push(fmt(r.raw[0])+' / '+fmt(r.raw[1])+'（'+fmt(100*r.raw[0]/r.raw[1])+'%）');
  if(r.band!==null)values.push((basisLabel(r.basis)||'单科成绩')+' '+fmt(r.band)+' 分');
  return values.join(' · ');
}
function groupLabel(g){
  const subject=g.points[0].subject,basis=basisLabel(g.basis);
  return [exerciseLabel(g.scope,subject),directionNames[g.direction],g.metric==='percent'?g.denominator+' 题的正确率':basis||'单科成绩',g.metric==='percent'&&basis&&g.points.some(p=>p.band!==null)?'另有'+basis:'',g.source].filter(Boolean).join(' · ');
}
function plot(series,subject){
  const pts=series.points,max=series.metric==='band'?9:100;
  const x=i=>pts.length===1?220:38+i*(385/(pts.length-1)),y=v=>85-66*v/max;
  const alt=progressSubjects[subject]+'，'+groupLabel(series)+'，'+pts.length+' 次成绩';
  const mark=(p,i)=>{
    const title=esc([p.date,p.title,rowScore(p),p.repeat?'这道题做过':''].filter(Boolean).join(' · '));
    return '<circle cx="'+x(i).toFixed(1)+'" cy="'+y(p.value).toFixed(1)+'" r="'+(p.repeat?'3.8':'3.2')+'" fill="'+(p.repeat?'white':'#175d49')+'" stroke="#175d49" stroke-width="1.4"><title>'+title+'</title></circle>';
  };
  return '<svg class="school-person-chart" role="img" aria-label="'+esc(alt)+'" viewBox="0 0 460 108" width="100%" style="display:block;max-width:700px"><title>'+esc(alt)+'</title>'+
    [0,max/2,max].map(v=>'<line x1="38" x2="423" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#d9e4df"/><text x="31" y="'+(y(v)+4)+'" text-anchor="end" fill="#52665e" font-size="11">'+fmt(v)+(series.metric==='percent'?'%':'')+'</text>').join('')+
    (pts.length>1?'<polyline fill="none" stroke="#175d49" stroke-width="2" stroke-linejoin="round" points="'+pts.map((p,i)=>x(i).toFixed(1)+','+y(p.value).toFixed(1)).join(' ')+'"/>':'')+
    pts.map(mark).join('')+'<text x="'+x(0)+'" y="104" text-anchor="'+(pts.length===1?'middle':'start')+'" font-size="11" fill="#52665e">'+pts[0].date+'</text>'+
    (pts.at(-1).date!==pts[0].date?'<text x="423" y="104" text-anchor="end" font-size="11" fill="#52665e">'+pts.at(-1).date+'</text>':'')+'</svg>';
}
const notes={
 writing:{TA:'再看一眼图表，挑出最明显的变化或差别，把它写进概述段。',TR:'先用一句话回答题干的问题，再挑一个分论点，补上理由或例子。',CC:'读一遍每段的第一句。挑两句接得不顺的，改到读者能看出前后是什么关系。',LR:'圈出作文里反复用到的一个词，查一个合适的搭配，再用它改写原句。',GRA:'挑一句你写得没把握的长句，检查主谓、时态和从句，再写一句类似的。'},
 speaking:{FC:'重听一段回答，记下卡住的地方。只看三个关键词，再把这段话说一遍。',LR:'挑一个你说得比较笼统的地方，换成更具体的词，再把整句说一遍。',GRA:'从录音里挑两句长句，听听时态和主谓是否一致，把改好的句子再说一遍。',P:'找一句自己回听时也听不清的话，标出重读词，按意思分组再录一遍。'}
};
function criterionCode(name,subject){
  const v=normalize(name).toUpperCase();
  if(['TA','TR','CC','LR','GRA','FC','P','PR'].includes(v))return v==='PR'?'P':v;
  const match=[[/任务完成|TASK ACHIEVEMENT/,'TA'],[/回应|响应|TASK RESPONSE/,'TR'],[/词汇|LEXICAL/,'LR'],[/语法|GRAMMAR|GRAMMATICAL/,'GRA'],[/发音|PRONUNCIATION/,'P'],[/流利|FLUENCY/,'FC'],[/连贯|衔接|COHERENCE/,(subject==='speaking'?'FC':'CC')]].find(([re])=>re.test(v));
  return match?.[1]||'';
}
function comparisonAdvice(subject,c){
  if(c.delta>0)return '下次换一份同类新题，看看这次的进步能不能保持。';
  if(c.delta===0&&((c.metric==='percent'&&c.last.value===100)||(c.metric==='band'&&c.last.value>=8)))return '前后两次成绩都不错。换一道没练过的同类题再试试。';
  const scope=exerciseLabel(c.scope,subject);
  if(subject==='listening')return /part\s*4|第四/i.test(scope)?'挑一道没听出来的题，重听答案前后两句。先记下提示词，再对照原文找出漏听的词。':'选一道失分题，把答案出现的那句话听写下来，再对照原文检查听音和拼写。';
  if(subject==='reading')return /匹配|matching/i.test(scope)?'重做一道匹配题，先在原文划出定位句，再说说你为什么选这个人或这一段。':'从错题里选一道，把题干和原文里意思相同的词划出来，再解释为什么选这个答案。';
  if(subject==='vocabulary')return '从这次写错的词里挑几个，明天遮住答案，按原来的翻译方向再写一遍。';
  return subject==='writing'?'选一段作文，对照老师的评语改一遍，再写同类题时试试这个改法。':'回听一段回答，选一句没说清楚的重录。下次换个话题，再试着说清同一个意思。';
}
function recommendation(subject,summary,{comparison,record}={}){
  if(comparison){
    const c=comparison;
    const years=c.first.date.slice(0,4)!==c.last.date.slice(0,4);
    const measure=c.metric==='percent'?'正确率':(c.first.count>1||c.last.count>1?'平均分':'成绩');
    const evidence=dayLabel(c.first.date,years)+'到'+dayLabel(c.last.date,years)+'，'+exerciseLabel(c.scope,subject)+'的'+measure+'从 '+displayed(c.first.value,c.metric)+' 到 '+displayed(c.last.value,c.metric)+'。';
    return {kind:'comparison',subject,evidence,action:comparisonAdvice(subject,c)};
  }
  if(record){
    const values=Object.entries(record.criteria).sort((a,b)=>a[1]-b[1])[0];
    if(values){
      const [weak,value]=values,action=notes[subject]?.[criterionCode(weak,subject)]||'下次再做一题，请老师看看这一项有没有变化。';
      return {kind:'rubric',subject,evidence:dayLabel(record.date,true)+'《'+(record.title||record.paper||'练习')+'》的'+criterionLabel(weak)+'得了 '+fmt(value)+' 分。',action};
    }
    return {kind:'score',subject,evidence:dayLabel(record.date,true)+'《'+(record.title||record.paper||'练习')+'》的成绩是 '+rowScore(record)+'。'+(record.repeat?'这道题之前做过。':''),action:record.repeat?'下次选一道没做过的同类题，看看能不能独立做对。':'改天再做一份同类新题，看看和这次相比有什么变化。'};
  }
  const evidence=summary?.counts.pending?'还有 '+summary.counts.pending+' 份作业等老师批改。':summary?.counts.absent?'这段时间有缺测记录。':'这段时间还没有可比较的成绩。';
  const action=summary?.counts.pending?'等这次的分数和评语出来，再决定练哪一项。':summary?.counts.absent?'先找个时间补测一次。':'先做一份练习，记下第一次的成绩。';
  return {kind:'baseline',subject,evidence,action};
}
function chooseFocus(person,subject){
  const candidates=Object.hasOwn(progressSubjects,subject)?[subject]:keys;
  const comparisons=candidates.flatMap(k=>person.subjects[k].comparisons.filter(c=>c.delta<0).map(c=>({subject:k,c})));
  // Recency breaks ties across subjects. Delta sizes on unrelated scales do not rank learners' needs.
  comparisons.sort((a,b)=>ordered(b.c.last.records.at(-1),a.c.last.records.at(-1)));
  if(comparisons.length){
    const top=comparisons[0];return recommendation(top.subject,person.subjects[top.subject],{comparison:top.c});
  }
  const recent=candidates.map(k=>({subject:k,record:person.subjects[k].latest})).filter(x=>x.record).sort((a,b)=>ordered(b.record,a.record));
  if(recent.length){
    const {subject:k,record}=recent[0];
    const c=person.subjects[k].comparisons.find(c=>c.group===record.group&&c.last.records.includes(record));
    return recommendation(k,person.subjects[k],Object.keys(record.criteria).length||!c?{record}:{comparison:c});
  }
  const selected=candidates.length===1?candidates[0]:null;
  const summary=selected?person.subjects[selected]:{counts:{pending:candidates.reduce((n,k)=>n+person.subjects[k].counts.pending,0),absent:candidates.reduce((n,k)=>n+person.subjects[k].counts.absent,0)}};
  return recommendation(selected,summary);
}
export function studentPriority(model,id){
  const p=model.byStudent.get(id);
  return p?chooseFocus(p,model.subject):null;
}
function chartPanel(g,subject){
  const c=g.comparison;
  let detail;
  if(c){
    detail='一共在 '+c.dayCount+' 天里做了 '+c.sampleCount+' 份新题。'+comparisonText(c);
  }else{
    const fresh=g.points.filter(p=>!p.repeat&&p.scope&&p.paperKey);
    if(fresh.length){
      detail=fresh.length===1?'目前只有 '+dayLabel(fresh[0].date)+' 这一次新题成绩。':'这 '+fresh.length+' 份新题都在 '+dayLabel(fresh[0].date)+' 完成。';
      detail+='改天再做同类新题，就能和这一天比较。';
    }else if(g.points.every(p=>p.repeat))detail='图里的题以前都做过。分两天各做一份同类新题，就能比较前后的成绩。';
    else detail='这些成绩缺少题名或题型，暂时没法确认哪两次适合比较。';
  }
  const shared=c?Object.keys(c.first.criteria).filter(k=>Object.hasOwn(c.last.criteria,k)):[];
  const scaled=shared.map(k=>{
    const first=c.first.criterionCounts[k],last=c.last.criterionCounts[k];
    return criterionLabel(k)+'从 '+fmt(c.first.criteria[k])+' 分到 '+fmt(c.last.criteria[k])+' 分'+(first>1||last>1?'（前一天 '+first+' 份、后一天 '+last+' 份，各取当天均分）':'');
  });
  return '<p>'+esc(groupLabel(g))+'</p>'+plot(g,subject)+(g.points.some(p=>p.repeat)?'<small>空心点是重做以前练过的题。</small>':'')+
    '<p>'+esc(detail)+'</p>'+(scaled.length?'<p><strong>分项成绩</strong> '+esc(scaled.join('，'))+'。</p>':'');
}
function subjectPanel(key,s,advice){
  if(!s.recordCount)return '<section class="school-person-subject" data-progress-subject="'+key+'"><h3>'+progressSubjects[key]+'</h3><p>这段时间还没有'+progressSubjects[key]+'记录。</p></section>';
  const counts=s.counts,scored=s.scoredCount,repeat=s.repeatCount;
  const badges=['已有 '+scored+' 次成绩',...(repeat?['其中 '+repeat+' 次是重做']:[]),...['absent','pending','unscored','excluded'].filter(k=>counts[k]).map(k=>stateNames[k]+' '+counts[k]+' 次')];
  return '<section class="school-person-subject" data-progress-subject="'+key+'"><h3>'+progressSubjects[key]+'</h3><p>'+esc(badges.join(' · '))+'</p>'+
    (s.series[0]?chartPanel(s.series[0],key):'')+
    s.series.slice(1).map(g=>'<details><summary>'+esc(groupLabel(g))+' · '+g.points.length+' 条</summary>'+chartPanel(g,key)+'</details>').join('')+
    (advice?'<p><strong>下一步</strong> '+esc(advice.action)+'</p>':'')+'</section>';
}
function recordTable(rows){
  if(!rows.length)return '<p>这段时间还没有学习记录。</p>';
  return '<div class="table-wrap"><table><thead><tr><th>日期</th><th>科目与练习</th><th>成绩</th><th>来源与状态</th></tr></thead><tbody>'+[...rows].reverse().map(r=>{
    const details=Object.entries(r.criteria).map(([name,v])=>criterionLabel(name)+' '+fmt(v)).join(' · ');
    return '<tr><td>'+r.date+'</td><td>'+progressSubjects[r.subject]+' · '+esc(r.title||r.paper||'练习')+'<br><small>'+esc(exerciseLabel(r.scope,r.subject))+'</small></td><td>'+esc(rowScore(r))+(details&&r.state!=='excluded'&&r.state!=='absent'?'<br><small>分项记录 · '+esc(details)+'</small>':'')+'</td><td>'+esc([r.source||'来源未登记',stateNames[r.state],r.repeat?'重做':''].filter(Boolean).join(' · '))+'</td></tr>';
  }).join('')+'</tbody></table></div>';
}
export function renderStudentProgress(model,id,priority=studentPriority(model,id)){
  const p=model.byStudent.get(id);if(!p)return '';
  const selected=model.subject==='all'?keys:[model.subject],rest=keys.filter(k=>!selected.includes(k));
  const target=typeof p.target==='string'&&/^\d(?:\.\d)?$/.test(p.target)?Number(p.target):p.target;
  const targetLabel=validBand(target)&&target>0?'雅思目标 '+fmt(target)+' 分':'';
  const panel=k=>{
    const advice=k!==priority.subject&&p.subjects[k].recordCount?chooseFocus(p,k):null;
    return subjectPanel(k,p.subjects[k],advice?.action===priority.action?null:advice);
  };
  return '<section class="school-person-progress" aria-label="个人成长分析"><h2>'+esc(p.name)+'的成长记录</h2><p>'+esc([p.classId,model.from&&model.to?model.from+' 至 '+model.to:model.from?'自 '+model.from:model.to?'截至 '+model.to:'全部日期',statusNames[p.status],targetLabel].filter(Boolean).join(' · '))+'</p>'+
    '<p data-growth-priority><strong>'+(priority.kind==='baseline'?'接下来':'下次可以这样练')+(priority.subject?' · '+progressSubjects[priority.subject]:'')+'</strong><br>'+esc(priority.action)+'<br><small>'+esc(priority.evidence)+'</small></p>'+
    selected.map(panel).join('')+
    (rest.length?'<details><summary>看其他四科</summary>'+rest.map(panel).join('')+'</details>':'')+
    '<details class="school-person-records"><summary>查看全部学习记录 · '+p.allRecords.length+' 条</summary>'+recordTable(p.allRecords)+'</details></section>';
}

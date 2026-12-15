import {isAnsweredWrong} from './review-state.mjs';
import {isPublishedRubric} from './rubric-feedback.mjs';
import {vocabularyRecommendations} from './analysis.mjs';
import {bankRecommendations} from './bank-recommendations.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const counted=new Set(['reading','listening','weekly','vocabulary']);
function rate(right,total){return total?right+' / '+total+' 题 · '+Math.round(right*100/total)+'%':'尚无客观题成绩';}
function summary(row){
 const records=row.tasks.flatMap(t=>t.matches.filter(Boolean));
 const scored=records.filter(r=>counted.has(r.type)&&Number.isInteger(r.correct)&&r.total>0);
 const complete=row.tasks.filter(t=>t.done).length;
 const pending=records.filter(r=>['writing','speaking'].includes(r.type)&&!(isPublishedRubric(r.marking)&&Number.isFinite(r.marking.overall))).length;
 return {records,complete,pending,total:row.tasks.length,state:complete===row.tasks.length?'done':records.length?'partial':'none',correct:scored.reduce((n,r)=>n+r.correct,0),questions:scored.reduce((n,r)=>n+r.total,0)};
}
function stateName(state){return {done:'全部完成',partial:'部分完成',none:'未开始'}[state];}
export function weeklyOverview(rows,week){
 const counts={done:0,partial:0,none:0};
 let pending=0;for(const r of rows){const stats=summary(r);counts[stats.state]++;pending+=stats.pending;}
 return '<section class="homework-overview"><div class="section-head"><div><small>'+esc(week)+' 起</small><h2>本周作业</h2></div><button class="soft" data-page="assign">查看交卷和错题 →</button></div><div class="homework-counts">'+Object.entries(counts).map(([k,v])=>'<div><strong>'+v+'</strong><span>'+stateName(k)+'</span></div>').join('')+'</div><p class="subtle">已交待批　'+pending+' 份口语或写作</p></section>';
}
function details(row,stats,{admin,events,catalog,current}){
 const review=new Set(events.filter(e=>e.kind==='review'&&e.name===row.name).map(e=>e.attemptId+'/'+e.index));
 const missed=stats.records.flatMap(r=>(r.items||[]).map((q,i)=>({q,i,r})).filter(x=>isAnsweredWrong(x.q)));
 const weaknesses=new Map();
 for(const {q,r} of missed){const skill=q.skill||r.title;weaknesses.set(skill,(weaknesses.get(skill)||0)+1);}
 const picks=bankRecommendations(stats.records,catalog);
 const work=row.tasks.map(t=>{
  const pieces=t.components?.map(x=>x.label)||t.links?.map(x=>x.title)||[t.title];
  return '<li><b>'+esc(t.label)+'</b><div>'+pieces.map((title,i)=>{
   const r=t.matches[i];
   const status=!r?(t.received?.[i]?'已交 · 未计分':'未交'):counted.has(r.type)&&r.total>0?rate(r.correct,r.total):r.type==='ideas'&&r.total>0?'已交 · '+r.correct+'/'+r.total+' 项通过':['writing','speaking'].includes(r.type)?(isPublishedRubric(r.marking)&&Number.isFinite(r.marking.overall)?'已发布 '+Number(r.marking.overall).toFixed(1)+' 分':'已交 · 待批改'):'已交';
   return '<p>'+esc(title)+' <em>'+esc(status)+(t.components?' · 已交 '+t.attemptsUsed[i]+'/3 次'+(r?' · 取最高分':''):'')+'</em></p>';
  }).join('')+'</div></li>';
 }).join('');
 const examples=missed.map(({q,r,i})=>'<li><span>'+esc(r.title)+' · '+esc(q.skill||'错题')+(review.has(r.id+'/'+i)?' · 已复习':' · 待复习')+'</span><p>'+esc(q.prompt)+'</p><p>作答　'+esc(q.answer||'未填写')+'<br>参考　'+esc(q.expected||'见题目讲解')+'</p>'+(q.explanation?'<p>'+esc(q.explanation)+'</p>':'')+'</li>').join('');
 const training=picks.map(p=>'<a href="'+esc(p.drillUrl||p.url)+'">'+esc(p.skill)+' · '+esc(p.titleCn||p.title)+' →</a>');
 const vocab=vocabularyRecommendations(stats.records,catalog).slice(0,2);
 for(const pick of vocab)training.push('<a href="'+esc(pick.url)+'">'+esc(pick.skill)+' · '+esc(pick.title)+' →</a>');
 if(!vocab.length&&current&&missed.some(x=>x.r.type==='weekly'))training.push('<a href="/vocab/weekly.html#cards">重温本周词卡 →</a>');
 const topics=new Set(missed.filter(x=>x.r.type==='ideas').map(x=>/^idea-(\d+)-/.exec(x.q.questionId)?.[1]).filter(Boolean));
 for(const topic of topics)training.push('<a href="/ideas/week.html?topic='+encodeURIComponent(topic)+'">重读这道题的观点与逻辑链 →</a>');
 if(current&&topics.size)training.push('<a href="/ideas/week.html">回看本周论证与作答 →</a>');
 return '<div class="hw-detail"><ul class="hw-subjects">'+work+'</ul><div><h4>本周错题与复习</h4>'+
 (missed.length?'<p>'+Array.from(weaknesses).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([s,n])=>esc(s)+' '+n+' 题').join(' · ')+'</p><details><summary>查看 '+missed.length+' 题的作答</summary><ol class="hw-errors">'+examples+'</ol></details>':'<p>'+(!stats.records.length?'交卷后可查看作答。':'这周已交的作业中没有记录到错题。')+'</p>')+
 (training.length?'<h4>接下来练什么</h4><div class="hw-actions">'+training.join('')+'</div>':'')+
 (admin?'<button class="linkbtn" data-student="'+esc(row.name)+'">打开个人档案与错题本 →</button>':'<button class="linkbtn" data-page="wrong">打开我的错题本 →</button>')+'</div></div>';
}
export function weeklyHomework(rows,context){
 const entries=rows.map(row=>({row,s:summary(row)}));
 const filters=context.admin?'<label class="hw-filter">交卷状态 <select data-homework-filter><option value="all">全班</option><option value="partial">部分完成</option><option value="none">未开始</option><option value="done">全部完成</option><option value="unfinished">所有未完成</option></select></label>':'';
 return '<section class="panel weekly-homework"><div class="section-head"><h2>'+(context.admin?'学生交卷情况':'我的作业情况')+'</h2>'+filters+'</div><p class="subtle">正确率按已交客观题统计。口语和写作显示批改状态。</p>'+entries.map(({row,s})=>'<details class="hw-student" data-hw-status="'+s.state+'"'+(context.admin?'':' open')+'><summary><strong>'+esc(row.name)+'</strong><span>'+stateName(s.state)+' · '+s.complete+' / '+s.total+' 项</span><small>'+rate(s.correct,s.questions)+(s.pending?' · '+s.pending+' 份待批':'')+'</small></summary>'+details(row,s,context)+'</details>').join('')+'<p class="hw-no-students" hidden>本周没有符合这一状态的学生。</p></section>';
}

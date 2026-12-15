import {aggregateListeningBasis,gradeSummaryText,classroomListeningBasis,classroomReferenceBasis} from './raw-results.mjs';
import {buildClassStats} from './class-stats.mjs';
import {dailyTrends,pairedChange,subjects} from './daily-trends.mjs';
import {MIN_COHORT_SIZE} from './minimum-cohort.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Number.isFinite(v)?Number(v.toFixed(2)).toString():'—';
const score=(v,unit)=>Number.isFinite(v)?num(v)+(unit==='%'?'%':' 分'):'—';
const change=(value,unit)=>Math.abs(value)<.005?'持平':(value>0?'上升 ':'下降 ')+num(Math.abs(value))+(unit==='%'?' 个百分点':' 分');
const options=(pairs,value)=>pairs.map(([key,label])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(label)+'</option>').join('');
const dayMs=86400000;

function archiveBand(band,basis){
  if(Number.isFinite(band)&&basis===classroomReferenceBasis)return basis+' '+band.toFixed(1);
  if(Number.isFinite(band)&&basis===classroomListeningBasis)return basis+' '+band.toFixed(1);
  return Number.isFinite(band)&&basis===aggregateListeningBasis?'雅思听力估分 '+band.toFixed(1):score(band,'分');
}
function archiveTable(report){
  const rows=report.groups.map(g=>{
    const value=v=>g.unit==='题'?num(v)+' / '+g.total+' 题':score(v,'分');
    const text=[subjects[g.subject]||g.subject,g.date,g.title,g.n+' / '+report.classSize,value(g.mean),value(g.median),archiveBand(g.meanBand,g.bandBasis),archiveBand(g.medianBand,g.bandBasis)];
    return '<tr>'+text.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
  }).join('');
  const notes=report.groups.filter(g=>g.bandBasis===classroomReferenceBasis&&g.bandMethod).map(g=>'<p><strong>'+esc(g.title)+'</strong> · '+esc(g.bandMethod)+(g.bandSource?' <a href="'+esc(g.bandSource)+'" target="_blank" rel="noopener noreferrer">换算参考</a>':'')+'</p>').join('');
  return rows?'<div class="table-wrap"><table><thead><tr>'+['科目','最近作答日期','同卷题目','有效人数','同卷均值','同卷中位数','均值对应参考分','中位数对应参考分'].map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>'+notes:'<p>这份日报没有达到 '+MIN_COHORT_SIZE+' 人门槛的卷次。</p>';
}

function chart(points,unit,selected){
  const first=Date.parse(points[0].date),span=Date.parse(points.at(-1).date)-first;
  const days=points.map(p=>(Date.parse(p.date)-first)/dayMs);
  const width=Math.max(510,Math.min(1400,points.length*90)),height=220,left=48,right=46,top=17,bottom=35;
  const max=unit==='%'?100:9;
  const x=i=>span?left+(width-left-right)*days[i]*dayMs/span:width/2;
  const y=v=>top+(height-top-bottom)*(1-v/max);
  const grid=(max===100?[0,25,50,75,100]:[0,3,6,9]).map(t=>'<line class="daily-gridline" x1="'+left+'" x2="'+(width-right)+'" y1="'+y(t)+'" y2="'+y(t)+'"/><text x="'+(left-8)+'" y="'+(y(t)+4)+'" text-anchor="end">'+t+(unit==='%'?'%':'')+'</text>').join('');
  const series=['mean','median'].map(key=>{
    const coords=points.map((p,i)=>x(i)+','+y(p[key])).join(' ');
    return '<g class="daily-line-'+key+'"><polyline points="'+coords+'"/>'+points.map((p,i)=>key==='mean'?'<circle cx="'+x(i)+'" cy="'+y(p[key])+'" r="5"/>':'<path d="M'+x(i)+' '+(y(p[key])-4)+'l4 4 -4 4 -4 -4z"/>').join('')+'</g>';
  }).join('');
  let last=-Infinity;
  const marks=points.map((p,i)=>{
    const at=x(i),showDate=i===points.length-1||at-last>=65&&x(points.length-1)-at>=65;
    if(showDate)last=at;
    const label=p.date+'，均值 '+score(p.mean,unit)+'，中位数 '+score(p.median,unit)+'，'+p.n+' 人';
    const prev=i?(at+x(i-1))/2:at-18,next=i<points.length-1?(at+x(i+1))/2:at+18;
    return '<g role="button" tabindex="0" class="daily-mark" data-daily-point="'+p.date+'" aria-pressed="'+(i===selected)+'" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title><rect x="'+prev+'" width="'+(next-prev)+'" y="'+top+'" height="'+(height-top)+'"/>'+(showDate?'<text x="'+at+'" y="'+(height-9)+'" text-anchor="middle">'+p.date.slice(5)+'</text>':'')+'</g>';
  }).join('');
  return '<div class="daily-legend"><span>● 班级均值</span><span>◇ 班级中位数</span></div><div class="daily-plot"><svg viewBox="0 0 '+width+' '+height+'" style="min-width:'+Math.max(350,width*.72)+'px" role="group" aria-label="按实际训练日期绘制的班级成绩折线图"><line class="daily-cursor" x1="'+x(selected)+'" x2="'+x(selected)+'" y1="'+top+'" y2="'+(height-bottom)+'"/>'+grid+series+marks+'</svg></div>';
}
function detail(points,index,unit,size){
  const current=points[index],previous=points[index-1],paired=pairedChange(previous,current);
  const cards=[['班级均值',score(current.mean,unit)],['班级中位数',score(current.median,unit)],['有效学生',current.n+' / '+size+' 人']];
  const comparison=previous?'距上次有记录的 '+previous.date+'，均值'+change(current.mean-previous.mean,unit)+'，中位数'+change(current.median-previous.median,unit)+'。两次分别有 '+previous.n+' 人和 '+current.n+' 人。':'这是所选期间的首个有效日期。';
  const overlap=previous?(paired?'两次都参加的 '+paired.n+' 人，平均成绩'+change(paired.change,unit)+'。':'两次都参加的学生不足 '+MIN_COHORT_SIZE+' 人，暂不能比较同一批学生的变化。'):'';
  const papers=[...current.papers].sort((a,b)=>a.mean-b.mean||a.title.localeCompare(b.title));
  const estimated=papers.find(p=>[aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis].includes(p.meanGrade?.basis));
  if(estimated&&papers.length===1){
    if([classroomListeningBasis,classroomReferenceBasis].includes(estimated.meanGrade.basis))cards.push(['均值对应估分',gradeSummaryText(estimated.meanGrade)],['中位数对应估分',gradeSummaryText(estimated.medianGrade)]);
    else cards.push(['均值对应雅思听力估分',estimated.meanGrade.label],['中位数对应雅思听力估分',estimated.medianGrade.label]);
  }
  const next=papers.length>1&&papers[0].mean<papers.at(-1).mean?'下次可先讲评《'+esc(papers[0].title)+'》。这是当天同类训练中均分最低的一份，'+papers[0].n+' 人有成绩。':'';
  const focus=current.skills[0],comparable=current.skills.length>1&&focus.value!==current.skills.at(-1).value;
  const skillType=unit==='%'?'题型':'评分项';
  const evidence=focus?'<h4>'+(comparable?'建议先讲评的':'有作答记录的')+skillType+'</h4><p>'+esc(focus.label)+' · '+(unit==='%'?'共答对 '+num(focus.earned)+' / '+num(focus.possible)+' 题，正确率 ':'平均 ')+score(focus.value,unit)+'，'+focus.n+' 名学生有记录。'+(comparable?'在当天纳入统计的'+skillType+'中，这一项得分最低。':'')+'</p>':'';
  const source=estimated?.meanGrade.basis===classroomReferenceBasis&&estimated.meanGrade.source?' <a href="'+esc(estimated.meanGrade.source)+'" target="_blank" rel="noopener noreferrer">查看换算参考</a>':'';
  return '<div class="daily-point-detail"><h3>'+current.date+' · '+papers.length+' 份训练</h3><dl>'+cards.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+(estimated?'<p>'+(papers.length>1?esc(estimated.title)+' · ':'')+esc(estimated.meanGrade.method)+source+'</p>':'')+'<p>'+comparison+' '+overlap+'</p>'+evidence+'<p>'+next+' <button type="button" class="linkbtn" data-daily-evidence>查看当天各卷</button></p></div><details class="daily-evidence"><summary>查看当天的同卷数据（'+papers.length+' 份）</summary><div class="table-wrap"><table><thead><tr><th>试卷或练习</th><th>有效人数</th><th>均值</th><th>中位数</th></tr></thead><tbody>'+papers.map(p=>'<tr><td>'+esc(p.title)+'</td><td>'+p.n+'</td><td>' +score(p.mean,unit)+(p.meanGrade?' · '+esc(gradeSummaryText(p.meanGrade)):'')+'</td><td>'+score(p.median,unit)+(p.medianGrade?' · '+esc(gradeSummaryText(p.medianGrade)):'')+'</td></tr>').join('')+'</tbody></table></div></details>';
}
const filters={subject:'reading',range:'30',key:'',date:''};
function mountTrend(root,lanes,classSize,today){
  function render(focus){
    const cutoff=filters.range==='all'?'':new Date(Date.parse(today)-(Number(filters.range)-1)*dayMs).toISOString().slice(0,10);
    const visible=lanes.filter(l=>l.subject===filters.subject).map(l=>({...l,points:l.points.filter(p=>p.date>=cutoff&&p.date<=today)})).filter(l=>l.points.length);
    visible.sort((a,b)=>b.points.length-a.points.length||b.points.at(-1).date.localeCompare(a.points.at(-1).date)||a.label.localeCompare(b.label));
    const lane=visible.find(l=>l.key===filters.key)||visible[0];
    const subjectsList=options(Object.entries(subjects),filters.subject),ranges=options([['7','最近 7 天'],['30','最近 30 天'],['all','全部记录']],filters.range);
    const controls='<div class="daily-filters"><label>科目<select data-daily="subject">'+subjectsList+'</select></label><label>期间<select data-daily="range">'+ranges+'</select></label>'+(lane?'<label>训练类型<select data-daily="key">'+options(visible.map(l=>[l.key,l.label+'（最近 '+l.points.at(-1).date.slice(5)+'）']),lane.key)+'</select></label>':'')+'</div>';
    if(!lane){root.innerHTML=controls+'<p class="empty">这个期间没有同一天、同一试卷达到 '+MIN_COHORT_SIZE+' 人的'+subjects[filters.subject]+'成绩。可以切换期间查看。</p>';if(focus)root.querySelector(focus)?.focus();return;}
    const points=lane.points;
    let index=points.findIndex(p=>p.date===filters.date);
    if(index<0)index=points.length-1;
    root.innerHTML=controls+'<h3>'+subjects[lane.subject]+' · '+esc(lane.label)+' · '+(lane.unit==='%'?'正确率':'分数')+'</h3>'+
      chart(points,lane.unit,index)+'<div class="daily-date"><label>查看日期<select data-daily="date">'+options(points.slice().reverse().map(p=>[p.date,p.date]),points[index].date)+'</select></label></div>'+
      detail(points,index,lane.unit,classSize)+'<p class="subtle">按实际训练日期统计。同日同卷至少 '+MIN_COHORT_SIZE+' 人有成绩才纳入。同周同卷练习取个人首个有效成绩。同日做多份同类练习时先取个人平均。跨日期的试卷难度和参与学生可能不同。</p>';
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
  }
  root.onchange=e=>{
    const key=e.target.dataset.daily;if(!key)return;
    filters[key]=e.target.value;if(key!=='date')filters.date='';if(key==='subject')filters.key='';
    render('[data-daily="'+key+'"]');
  };
  const select=(el)=>{filters.date=el.dataset.dailyPoint;render('[data-daily-point="'+filters.date+'"]');};
  root.onclick=e=>{
    if(e.target.closest('[data-daily-evidence]')){
      const details=root.querySelector('.daily-evidence');details.open=true;details.querySelector('summary').focus();return;
    }
    const el=e.target.closest('[data-daily-point]');if(el)select(el);
  };
  root.onkeydown=e=>{const el=e.target.closest('[data-daily-point]');if(el&&['Enter',' '].includes(e.key)){e.preventDefault();select(el);}};
  render();
}
export async function showDailyReports(container,api,data,today,nextTask){
  container.innerHTML='<h2>班级每日分析表</h2><div data-daily-trend></div>'+(nextTask||'')+'<details class="daily-archive"><summary>查看近 7 天的日报存档</summary><div data-daily-archive>正在读取…</div></details>';
  const lanes=dailyTrends(buildClassStats(data),data.catalog);
  const todays=lanes.flatMap(l=>l.points.filter(p=>p.date===today));
  const pupils=new Set(todays.flatMap(p=>[...p.students.keys()]));
  const status=document.createElement('p');
  status.className='subtle';
  status.textContent=today+' · '+(todays.length?'今天有 '+pupils.size+' 名学生的成绩计入同日同卷统计。':'今天还没有同一份试卷满 '+MIN_COHORT_SIZE+' 人的有效成绩，可查看此前记录。');
  const root=container.querySelector('[data-daily-trend]');
  root.before(status);mountTrend(root,lanes,data.names.length,today);
  const archive=container.querySelector('[data-daily-archive]');
  try{
    const {reports}=await api('dot-report');
    if(!archive.isConnected)return;
    archive.innerHTML=reports.length?'<p class="subtle">存档保留生成日报时各科最近一次有成绩的卷次，同一卷可能在多天日报中出现。</p>'+reports.map(r=>'<details><summary>'+esc(r.date)+' · '+esc(r.groups.length)+' 组同卷成绩</summary>'+archiveTable(r)+'</details>').join(''):'<p>近 7 天还没有存档。</p>';
  }catch{if(archive.isConnected)archive.innerHTML='<p>暂时无法读取存档。</p><button class="soft" data-retry-daily>重新读取</button>';}
}

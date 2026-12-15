import {personalGoal} from './growth-goal.mjs';
import {evidence} from './analysis.mjs';
import {formatCount,aggregateListeningBasis,gradeSummaryText,classroomListeningBasis,classroomReferenceBasis} from './raw-results.mjs';
import {comparableFormat} from './student-seven.mjs';
import {hasAnalysisCohort,MIN_COHORT_SIZE} from './minimum-cohort.mjs';

const finite = Number.isFinite;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bandText = grade => finite(grade?.band) ? grade.band.toFixed(1) + ' 分' : grade?.label || '暂无估分';
const title = group => group.title + (group.variant ? ' · ' + group.variant : '');
const receptive = g => /^(listening|reading)(set)?-count$/.test(g.series);
const raw = g => g.unit === '题';
const score = (value,g) => raw(g) ? count(value,g.total) : finite(value) ? formatCount(value)+' 分' : '暂无同卷成绩';
const count = (v, total) => finite(v) ? formatCount(v) + ' / ' + total + ' 题' : '暂无同卷数据';

function difference(a, b, unit, up, down) {
  if (!finite(a) || !finite(b)) return '暂无对照';
  if (Math.abs(a - b) < 0.005) return '持平';
  return (a > b ? up : down) + ' ' + formatCount(Math.abs(a - b)) + ' ' + unit;
}

export function paperObservations(groups, name, catalog) {
  const observations = groups.flatMap(group => {
    const own = group.rows.get(name);
    if (name ? !finite(own?.value) : !finite(group.mean)) return [];
    const sample = name ? own : [...group.rows.values()].find(r => finite(r.value));
    const date = name ? own.date : group.sort;
    const stamp = name ? own.stamp : [...group.rows.values()].filter(r => finite(r.value) && r.date === date).map(r => r.stamp).sort()[0];
    return [{group, own, date:date || '', stamp:stamp || '', format:sample ? comparableFormat(group, sample, catalog) : ''}];
  }).sort((a,b) => a.date.localeCompare(b.date) || a.stamp.localeCompare(b.stamp) || title(a.group).localeCompare(title(b.group),'zh-CN'));
  const previousByFormat = new Map();
  for (const item of observations) {
    item.previous = previousByFormat.get(item.format);
    if (item.format) previousByFormat.set(item.format, item);
  }
  return observations;
}

function movement(point,name) {
  const last=point.previous;
  if(!last)return '暂无同规格前次成绩';
  const val=p=>name?p.own.value:p.group.mean;
  return raw(point.group)?difference(val(point),val(last),'题','多答对','少答对'):
    difference(val(point),val(last),'分','提高','降低');
}
function changeNote(point){
  const last=point.previous;
  if(!last)return '当前日期范围内缺少更早的同规格成绩';
  return last.date+' · '+title(last.group);
}
function scoreCard(label, value, note) {
  return '<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd><small>'+esc(note)+'</small></div>';
}
function classTrendFocus(point){
  if(!point||!hasAnalysisCohort(point.group.n))return '';
  const g=point.group;
  const records=[...g.rows.values()].filter(r=>finite(r.value)&&r.result).map(r=>r.result);
  const weakest=evidence(records).filter(e=>hasAnalysisCohort(e.count)&&e.correct<e.total)
    .sort((a,b)=>(b.total-b.correct)-(a.total-a.correct)||a.rate-b.rate)[0];
  if(!weakest)return '';
  return '<p class="trend-focus"><strong>下次讲评</strong> '+esc('先复盘「'+weakest.skill+'」。本卷有 '+weakest.count+' 人留下该题型的逐题或分项记录，合计 '+weakest.total+' 题次中错 '+(weakest.total-weakest.correct)+' 题次。')+'</p>';
}
function pointDetail(point,name,classSize,personalTarget) {
  const g = point.group, own = point.own;
  const grade = name ? own.grade : g.meanGrade;
  const basis = g => g?.basis === aggregateListeningBasis ? '雅思听力估分' : g?.basis === classroomReferenceBasis ? classroomReferenceBasis : g?.basis === '分段预估' ? '整科预估' : g?.basis === '校内难度估分' ? '本卷校内估分' : '雅思参考';
  const hasScale = receptive(g) || !raw(g);
  const value = raw(g) ? grade?.band : name ? own.value : g.mean;
  const target=personalTarget??6.5;
  const label=personalTarget!==null?'个人总分目标 '+target:'6.5 分参考线';
  const goal=grade?.basis===classroomListeningBasis?'课堂估分中点 '+bandText(grade):finite(value)?(value>=target?'已达到'+label:'距'+label+'还差 '+formatCount(target-value)+' 分'):'本次无法换算与'+label+'的分差';
  const note = (grade,other) => grade?.basis===classroomListeningBasis ? gradeSummaryText(grade) : receptive(g) ? (grade ? basis(grade)+' '+bandText(grade) : '本次无雅思估分') : other;
  const compare=hasAnalysisCohort(g.n);
  const cards = (name ? scoreCard(name+(raw(g)?'答对':'得分'),score(own.value,g),note(own.grade,'个人成绩')) : '') +
    (compare?scoreCard('同卷平均',score(g.mean,g),note(g.meanGrade,'同卷有效成绩的平均值')) +
    scoreCard('同卷中位数',score(g.median,g),note(g.medianGrade,'同卷成绩排序后的中间值')):'') +
    scoreCard(name?'与上次同规格相比':'均值与上次同规格相比',movement(point,name),changeNote(point));
  const comparisons = name && compare ? '<span>比同卷平均 <b>'+esc(difference(own.value,g.mean,g.unit,'高','低'))+'</b></span><span>比中位数 <b>'+esc(difference(own.value,g.median,g.unit,'高','低'))+'</b></span>' : '';
  const sample=finite(g.n)?'同卷有成绩 '+g.n+(classSize?' / '+classSize:'')+' 人':'同卷班级数据暂未提供';
  const dates=!name && g.through && g.through>point.date ? '同卷作答 '+point.date+' 至 '+g.through : point.date;
  const method=[aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis].includes(grade?.basis)?'<p>'+esc(grade.method)+'</p>':'';
  return '<div class="paper-fact"><p>'+esc(dates+' · '+sample)+(compare?'':' · 仅计入个人分析')+'</p><h3>'+esc(title(g))+'</h3><dl>'+cards+'</dl><div class="paper-deltas">'+comparisons+'<span>'+esc(hasScale?(name?'个人':'班均')+' · '+goal:'')+'</span></div>'+method+'</div>';
}
function plotSeries(name,bandAxis) {
  const series=[
    ['同卷平均','#196c56','',p=>bandAxis?p.group.meanGrade?.band:p.group.mean],
    ['同卷中位数','#9a631d','7 4',p=>bandAxis?p.group.medianGrade?.band:p.group.median]
  ];
  if(name)series.push([name,'#315ea2','',p=>bandAxis?p.own.grade?.band:p.own.value]);
  return series;
}
function plot(segment,series,ordinals,bandAxis,activeId,personalTarget) {
  if(!segment.length)return '<p class="subtle">当前指标暂无可绘制的成绩。可在下方查看逐次成绩。</p>';
  const grades=bandAxis||!raw(segment[0].group);
  const max = grades ? 9 : Math.max(1,...segment.map(p=>p.group.total||0));
  const width=Math.max(360,segment.length*78+68), height=265, left=43, right=30, top=27, bottom=57;
  const x=i=>segment.length===1?width/2:left+i*(width-left-right)/(segment.length-1);
  const y=v=>top+(height-top-bottom)*(1-v/max);
  const ticks=grades?[0,3,6,9]:[...new Set([0,1,2,3,4].map(n=>Math.round(max*n/4)))];
  const grid=ticks.map(t=>'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(t)+'" y2="'+y(t)+'" stroke="#d9e2de"/><text x="'+(left-9)+'" y="'+(y(t)+4)+'" text-anchor="end">'+t+'</text>').join('');
  const goalLine=personalTarget===null?'':'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(personalTarget)+'" y2="'+y(personalTarget)+'" stroke="#75539d" stroke-width="2" stroke-dasharray="5 4"/>';
  const goalLegend=personalTarget===null?'':'<span><i style="border-color:#75539d;border-top-style:dashed"></i>个人总分目标 '+personalTarget+'</span>';
  const paths=series.map(([,color,dash,get],s)=>{
    let previous=null, lines='';
    const dots=segment.map((p,i)=>{
      const v=get(p); if(!finite(v))return '';
      // Connect successive recorded values without inventing a score for a missing result.
      if(previous)lines+='<line class="paper-connection" x1="'+x(previous.index)+'" y1="'+y(previous.value)+'" x2="'+x(i)+'" y2="'+y(v)+'" stroke="'+color+'" stroke-width="2.6" stroke-dasharray="'+dash+'"/>';
      previous={index:i,value:v};
      if(s===1)return '<path d="M '+x(i)+' '+(y(v)-5)+' l 5 5 -5 5 -5 -5 z" fill="white" stroke="'+color+'" stroke-width="2"/>';
      return '<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(s===0?5:3.5)+'" fill="'+color+'"/>';
    }).join('');
    return lines+dots;
  }).join('');
  const marks=segment.map((p,i)=>{
    const selected=p.group.id===activeId;
    const readings=series.filter(s=>finite(s[3](p)));
    const value=(series[2]&&finite(series[2][3](p))?series[2]:readings[0])[3](p);
    const text=finite(value)?formatCount(value)+(!grades?' / '+p.group.total:''):'';
    const date=p.date.slice(5)||'—';
    // Keep the endpoint values clear of the y-axis labels and the right margin.
    const anchor=segment.length===1?'middle':i===0?'start':i===segment.length-1?'end':'middle';
    const label=[p.date,title(p.group),...readings.map(([label,,,get])=>label+' '+(grades?formatCount(get(p))+' 分':count(get(p),p.group.total)))].join(' · ');
    return '<g tabindex="0" role="button" data-paper-point="'+esc(p.group.id)+'" aria-label="'+esc(label)+'" aria-pressed="'+selected+'"><title>'+esc(label)+'</title><rect x="'+(x(i)-21)+'" y="5" width="42" height="'+(height-6)+'" fill="transparent"/>'+(text?'<text class="plot-value" text-anchor="'+anchor+'" x="'+x(i)+'" y="'+(y(value)-10)+'">'+esc(text)+'</text>':'')+'<text x="'+x(i)+'" y="'+(height-30)+'" text-anchor="middle">'+esc(date)+'</text><text x="'+x(i)+'" y="'+(height-10)+'" text-anchor="middle">第 '+ordinals.get(p)+' 次</text></g>';
  }).join('');
  const locus=segment.findIndex(p=>p.group.id===activeId);
  const overlap=bandAxis && segment.length>1 && segment.every(p=>finite(p.group.meanGrade?.band) && p.group.meanGrade.band===p.group.medianGrade?.band);
  return '<div class="paper-legend"><strong>'+ (grades?'雅思分':'答对题数')+'</strong>'+series.map(([label,color,dash])=>'<span><i style="border-color:'+color+';border-top-style:'+(dash?'dashed':'solid')+'"></i>'+esc(label)+'</span>').join('')+goalLegend+(overlap?'<small>这几次的班均和中位数换算后同分，两条线重合。</small>':'')+'</div><div class="paper-plot-scroll"><svg role="group" aria-label="'+(grades?'雅思分':'答对题数')+'，点选卷次查看成绩" style="min-width:'+width+'px" viewBox="0 0 '+width+' '+height+'">'+(locus<0?'':'<rect x="'+(x(locus)-17)+'" y="6" width="34" height="'+(height-8)+'" rx="6" fill="#eaf1ee"/>')+grid+goalLine+paths+marks+'</svg></div>';
}
function gradeBasis(point,name){
  return (name?point.own?.grade:point.group.meanGrade)?.basis||'';
}
function spanAnalysis(points,point,name,bandAxis) {
  const comparable=points.slice(0,points.indexOf(point)+1).filter(p=>p.format && p.format===point.format &&
    (!bandAxis||gradeBasis(p,name)===gradeBasis(point,name)));
  if(comparable.length<2)return '';
  const first=comparable[0],last=point,unit=bandAxis?'分':first.group.unit;
  const own=p=>bandAxis?p.own?.grade?.band:p.own?.value;
  const avg=p=>bandAxis?p.group.meanGrade?.band:p.group.mean;
  const mid=p=>bandAxis?p.group.medianGrade?.band:p.group.median;
  const pair=(label,a,b)=>finite(a)&&finite(b)?'<span>'+esc(label)+' <b>'+esc(formatCount(a)+' → '+formatCount(b)+' '+unit)+'</b>（'+esc(difference(b,a,unit,'增加','减少'))+'）</span>':'';
  const changes=(name?pair(name,own(first),own(last)):'')+pair('同卷平均',avg(first),avg(last))+pair('同卷中位数',mid(first),mid(last));
  if(!changes)return '';
  const sample=!name?' · 首次 '+first.group.n+' 人，本次 '+last.group.n+' 人有成绩':'';
  return '<section class="paper-span"><h3>截至所选卷次的变化</h3><p>'+esc(first.date+' 至 '+last.date+' · '+comparable.length+' 次同规格训练'+sample)+'</p><div>'+changes+'</div></section>';
}

export function renderPaperTrend(all,name,paper,axis,active,classSize,subject,format='',registeredTarget=null){
  const eligible=paper?all.filter(p=>p.group.id===paper):all;
  const formats=new Map();
  for(const p of eligible){
    if(!p.format||formats.has(p.format))continue;
    const g=p.group,r=(p.own||[...g.rows.values()].find(row=>finite(row.value)))?.result;
    const part=r?.readingPart||r?.listeningPart||r?.examPart;
    const label=raw(g)?(part?('第 '+part+' 部分 · '):'')+(g.total===40?'整卷 40 题':g.total+' 题')+(p.format.includes(r?.unitId||'——')?' · '+g.title:''):subject;
    formats.set(p.format,label);
  }
  const selectedFormat=formats.has(format)?format:'';
  const points=selectedFormat?eligible.filter(p=>p.format===selectedFormat):eligible;
  if(!points.length)return '<section class="panel"><h2>'+esc(subject)+'成绩</h2><p>'+(name?'所选范围内还没有这名学生的有效成绩。':'所选范围内暂时没有同卷满 '+MIN_COHORT_SIZE+' 人的有效成绩。')+'</p></section>';
  const g0=points[0].group, showsBand=receptive(g0);
  const personalTarget=name&&g0.series==='mock-overall'&&finite(registeredTarget)&&registeredTarget===personalGoal(registeredTarget)?registeredTarget:null;
  const bandAxis=showsBand&&axis==='band';
  const series=plotSeries(name,bandAxis);
  const plotted=points.filter(p=>series.some(s=>finite(s[3](p))));
  const ordinals=new Map(points.map((p,i)=>[p,i+1]));
  const item=points.find(p=>p.group.id===active)||plotted.at(-1)||points.at(-1);
  const options=points.map((p,i)=>'<option value="'+esc(p.group.id)+'"'+(p===item?' selected':'')+'>第 '+(i+1)+' 次 · '+esc(p.date+' · '+title(p.group))+'</option>').reverse().join('');
  const headings=['日期与试卷',...(name?[name+(raw(g0)?'答对':'得分'),'比上次同规格']:[]),'同卷平均','同卷中位数',...(name?['比平均','比中位数']:[]),...(personalTarget===null?[]:['距个人总分目标 '+personalTarget]),'有效人数'];
  const cells=(value,grade,g)=>esc(score(value,g))+(showsBand?'<small>'+esc([aggregateListeningBasis,classroomListeningBasis,classroomReferenceBasis].includes(grade?.basis)?gradeSummaryText(grade):grade?'雅思 '+bandText(grade):'无雅思估分')+'</small>':'');
  const rows=points.slice().reverse().map(p=>{
    const g=p.group,own=p.own;
    const cellList=['<button class="paper-row-link" type="button" data-paper-point="'+esc(g.id)+'">'+esc(p.date)+'<small>'+esc(title(g))+'</small></button>',
      ...(name?[cells(own.value,own.grade,g),esc(movement(p,name))]:[]),cells(g.mean,g.meanGrade,g),cells(g.median,g.medianGrade,g),
      ...(name?[esc(difference(own.value,g.mean,g.unit,'高','低')),esc(difference(own.value,g.median,g.unit,'高','低'))]:[]),...(personalTarget===null?[]:[finite(own.value)?esc(formatCount(Math.max(0,personalTarget-own.value)))+' 分':'—']),finite(g.n)?esc(g.n)+' 人':'—'];
    return '<tr>'+cellList.map(s=>'<td>'+s+'</td>').join('')+'</tr>';
  }).join('');
  const direction=name?name+'的'+subject:'班级'+subject;
  const formatControl=formats.size>1?'<label>训练规格<select data-class-stat="format"><option value="">全部</option>'+[...formats].map(([id,label])=>'<option value="'+esc(id)+'"'+(id===selectedFormat?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>':'';
  return '<section class="panel paper-trend"><div class="paper-heading"><h2>'+esc(direction)+'成绩变化</h2>'+formatControl+'<label>查看卷次<select data-paper-choice>'+options+'</select></label></div>'+pointDetail(item,name,classSize,personalTarget)+(name?'':classTrendFocus(item))+
    plot(plotted,series,ordinals,bandAxis,item.group.id,personalTarget)+'<p class="subtle">'+(name?'按这名学生的作答时间排列。':'按训练日期排列。每次班均和中位数只取同卷有成绩的学生。')+(showsBand&&axis==='band'?'参考估分的换算依据见所选训练说明。各次已有估分按时间依次连线，缺失估分不补零；比较进退时请选同规格、同换算依据的训练。':raw(g0)?'点上标出答对数和总题数，按时间依次连接所有有效成绩，缺失成绩不补零。不同题数的高低变化需结合总题数判断。':'')+'</p>'+(plotted.includes(item)?spanAnalysis(plotted,item,name,bandAxis):'')+
    '<h3>逐次成绩</h3><div class="table-wrap"><table><thead><tr>'+headings.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div></section>';
}

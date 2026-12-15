import {rubricCodes, rubricReference, rubricKinds, rubricNames, scoreGap, rubricItems} from './rubric-feedback.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite = Number.isFinite;
const format = value => finite(value) ? value.toLocaleString('zh-CN', {minimumFractionDigits:1, maximumFractionDigits:2}) : '—';
const metrics = {overall:'作业总分', ...rubricNames};
const series = [
  {key:'own', label:'个人', color:'#285b9a', radius:3.4},
  {key:'mean', label:'同题班均', color:'#20735b', radius:6},
  {key:'median', label:'同题中位数', color:'#965e21', radius:4.7, dash:'6 4'}
];

export function renderRubricOverview(groups, kind, name, roster, target) {
  const assignments = new Map();
  for (const g of groups) {
    if (!assignments.has(g.comparisonKey)) assignments.set(g.comparisonKey, {
      week:g.weekLabel, title:g.title + (g.variant ? ' · '+g.variant : ''), date:g.sort, scores:{}
    });
    const own=name?g.rows.get(name):null;
    const item=own&&rubricItems(own.result?.marking).find(c=>(c.name||c.key)===g.code);
    assignments.get(g.comparisonKey).scores[g.code] = {
      own:own?.value??null,mean:g.mean,median:g.median,n:g.n,suggestion:item?.suggestion||''
    };
  }
  const model={kind, name, roster, target, tasks:[...assignments.values()]};
  return '<sls-rubric-overview data-model="'+escape(JSON.stringify(model))+'"></sls-rubric-overview>';
}

function previousChange(tasks, ix, key, field) {
  const value = tasks[ix].scores[key]?.[field];
  if (!finite(value)) return '本次未评分';
  for (let i=ix-1;i>=0;i--) {
    const previous = tasks[i].scores[key]?.[field];
    if (!finite(previous)) continue;
    const delta = value-previous;
    if (Math.abs(delta)<0.005) return '与上次持平';
    return (delta>0?'提高 ':'下降 ')+format(Math.abs(delta))+' 分';
  }
  return '首次有分';
}

function spanSummary({tasks,name}, key, ix) {
  const field=name?'own':'mean';
  const valid=tasks.slice(0,ix+1).filter(t=>finite(t.scores[key]?.[field]));
  if (!valid.length) return (name||'全班')+'在这些作业中还没有可比较的评分。';
  const first=valid[0], last=valid.at(-1);
  const start=first.scores[key][field], end=last.scores[key][field], change=end-start;
  if (valid.length===1) return first.date+' 这一周的作业是首份记录，'+(name?'个人':'班均')+' '+format(start)+' 分。';
  return '截至所选作业，共 '+valid.length+' 次有分。'+first.date+' 至 '+last.date+'，'+
    (name?'个人':'同题班均')+'从 '+format(start)+' 分到 '+format(end)+' 分，'+
    (Math.abs(change)<0.005?'首末持平':(change>0?'提高 ':'下降 ')+format(Math.abs(change))+' 分')+
    (name?'。':'。两次分别有 '+first.scores[key].n+' 和 '+last.scores[key].n+' 人获评。');
}

function criterionAdvice(task,kind,key,personal,target) {
  const field=personal?'own':'mean';
  const measured=rubricCodes[kind].filter(code=>finite(task.scores[code]?.[field]));
  if(!measured.length)return '';
  const lowest=Math.min(...measured.map(code=>task.scores[code][field]));
  const focus=key==='overall'?measured.filter(code=>task.scores[code][field]===lowest):measured.filter(code=>code===key);
  if(!focus.length)return '';
  const value=task.scores[focus[0]][field];
  const names=focus.map(code=>rubricNames[code]).join('、');
  const evidence=key==='overall'?'本次有分的 '+measured.length+' 项中，'+names+' 为 '+format(value)+' 分':'本次'+names+'为 '+format(value)+' 分';
  const advice=personal&&focus.map(code=>task.scores[code].suggestion).find(note=>typeof note==='string'&&note.trim());
  const reference=rubricReference(target);
  const next=advice?'教师建议：'+advice:value<reference.value?'下次同类作业先复查'+names+'，距'+reference.label+' 还差 '+format(reference.value-value)+' 分。':'下次同类作业复核'+names+'能否保持在'+reference.label+' 分或以上。';
  return '<p>'+escape(evidence)+'。'+escape(next)+'</p>';
}

function details(model, ix, key) {
  const {tasks,name,roster}=model, task=tasks[ix], score=task.scores[key] || {};
  const stats = [...(name ? [['个人',score.own]] : []),['同题班均',score.mean],['同题中位数',score.median]];
  const own = name ? score.own : score.mean;
  return '<div class="rubric-inspect" aria-live="polite"><header><small>'+escape(task.week)+' · 已评分 '+(score.n||0)+' / '+roster+' 人</small><h3>'+escape(task.title)+'</h3></header><dl>'+
    stats.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+format(value)+'</dd></div>').join('')+
    '<div><dt>'+(name?'个人':'班均')+'比上次</dt><dd class="rubric-change">'+previousChange(tasks,ix,key,name?'own':'mean')+'</dd></div></dl><p>'+escape(name||'班均')+' · '+(finite(own)?scoreGap(own,model.target):name?'本次暂无个人评分':'本次暂无可用班均')+'</p>'+criterionAdvice(task,model.kind,key,Boolean(name),model.target)+'</div>';
}

function graph(model, ix, key, width) {
  const {tasks,name} = model;
  const lineSeries = series.filter(s=>name||s.key!=='own');
  const graphWidth=Math.max(width, Math.max(300,tasks.length*84+60)), height=276;
  const left=36,right=30,top=23,bottom=height-43;
  const x=i=>tasks.length===1 ? (graphWidth+left-right)/2 : left+i*(graphWidth-left-right)/(tasks.length-1);
  const y=v=>bottom-v/9*(bottom-top);
  const guide=[0,3,6,9].map(t=>'<line class="rubric-grid" x1="'+left+'" x2="'+(graphWidth-right)+'" y1="'+y(t)+'" y2="'+y(t)+'"/><text class="rubric-axis" x="'+(left-8)+'" y="'+(y(t)+4)+'" text-anchor="end">'+t+'</text>').join('');
  const reference=rubricReference(model.target);
  const goal='<line class="rubric-goal" x1="'+left+'" x2="'+(graphWidth-right)+'" y1="'+y(reference.value)+'" y2="'+y(reference.value)+'"><title>'+escape(reference.label)+'</title></line>';
  const paths=[...lineSeries].sort((a,b)=>b.radius-a.radius).map(s=>{
    let last=null, path='',dots='';
    for(let i=0;i<tasks.length;i++){
      const score=tasks[i].scores[key]?.[s.key];
      if(!finite(score)){last=null;continue;}
      const at=x(i)+' '+y(score);
      if(last!==null) path+='M '+last+' L '+at+' ';
      last=at;
      dots+='<circle cx="'+x(i)+'" cy="'+y(score)+'" r="'+s.radius+'" fill="'+s.color+'"/>';
    }
    return (path?'<path d="'+path+'" stroke="'+s.color+'" stroke-width="2.8" stroke-dasharray="'+(s.dash||'')+'" fill="none"/>':'')+dots;
  }).join('');
  const buttons=tasks.map((task,i)=>{
    const scores=task.scores[key]||{}, primary=name?scores.own:scores.mean;
    const description=task.week+' '+task.title+' '+lineSeries.map(s=>s.label+' '+format(scores[s.key])).join('，');
    const value=finite(primary)?'<text class="rubric-point-value" x="'+x(i)+'" y="'+(y(primary)-12)+'" text-anchor="middle">'+format(primary)+'</text>':'';
    return '<g class="rubric-point" role="button" tabindex="0" data-index="'+i+'" aria-pressed="'+(i===ix)+'" aria-label="'+escape(description)+'"><title>'+escape(description)+'</title>'+
      '<rect class="rubric-hit" x="'+(x(i)-22)+'" y="3" width="44" height="'+(height-3)+'" rx="4" fill="transparent"/>'+value+
      '<text class="rubric-axis" x="'+x(i)+'" y="'+(bottom+19)+'" text-anchor="middle">'+escape(task.date?.slice(5)||'')+'</text>'+
      '<text class="rubric-axis" x="'+x(i)+'" y="'+(bottom+37)+'" text-anchor="middle">第 '+(i+1)+' 次</text></g>';
  }).join('');
  return '<svg role="group" aria-label="'+escape(metrics[key])+'成绩变化，可点选作业" viewBox="0 0 '+graphWidth+' '+height+'" width="'+graphWidth+'" height="'+height+'"><rect x="'+(x(ix)-21)+'" y="4" rx="5" width="42" height="'+(height-5)+'" fill="#f0f5f1"/>'+guide+goal+paths+buttons+'</svg>';
}

function scoreTable(model, ix, key) {
  const {name,tasks}=model,field=name?'own':'mean';
  const labels=['作业',...(name?['个人']:[]),'同题班均','同题中位数',name?'个人比上次':'班均比上次','与'+rubricReference(model.target).label+'的差距'];
  const rows=tasks.map((task,i)=>{
    const g=task.scores[key]||{};
    return '<tr'+(i===ix?' aria-current="true"':'')+'><th scope="row"><button type="button" data-index="'+i+'">'+escape(task.week)+'<small>'+escape(task.title)+'</small></button></th>'+
      [...(name?[format(g.own)]:[]),format(g.mean),format(g.median),previousChange(tasks,i,key,field),scoreGap(g[field],model.target)].map(value=>'<td>'+escape(value)+'</td>').join('')+'</tr>';
  }).reverse().join('');
  return '<div class="table-wrap"><table><thead><tr>'+labels.map(l=>'<th scope="col">'+escape(l)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}

if (globalThis.customElements && !customElements.get('sls-rubric-overview')) {
  customElements.define('sls-rubric-overview',class extends HTMLElement {
    connectedCallback() {
      if(this.observer){this.observer.observe(this);return;}
      this.model=JSON.parse(this.dataset.model);
      const {kind,name,tasks}=this.model;
      if(!tasks.length)return;
      this.key='overall';
      const latest=tasks.findLastIndex(t=>finite(t.scores.overall?.[name?'own':'mean']));
      this.index=latest<0?tasks.length-1:latest;
      this.innerHTML='<section class="panel rubric-overview"><div class="rubric-overview-head"><h2>'+escape(name||'全班')+' · '+escape(rubricKinds[kind])+'成绩变化</h2><label>评分项目<select data-metric>'+
        ['overall',...rubricCodes[kind]].map(code=>'<option value="'+code+'">'+escape(metrics[code])+'</option>').join('')+'</select></label></div>'+
        '<p class="rubric-span" data-span></p><div class="rubric-legend">'+series.filter(s=>name||s.key!=='own').map(s=>'<span><i style="border-color:'+s.color+';border-top-style:'+(s.dash?'dashed':'solid')+'"></i>'+s.label+'</span>').join('')+
        '<span><i class="goal"></i>'+escape(rubricReference(this.model.target).label)+'</span></div><div class="rubric-plot"></div><div class="rubric-assignment"><label>查看作业<select data-assignment>'+
        tasks.map((task,i)=>'<option value="'+i+'"'+(i===this.index?' selected':'')+'>第 '+(i+1)+' 次 · '+escape(task.date+' · '+task.title)+'</option>').reverse().join('')+
        '</select></label></div><div data-detail-point></div><details class="rubric-all-scores"><summary>逐次成绩</summary><div data-table></div></details></section>';
      this.addEventListener('change',e=>{
        if(e.target.matches('[data-metric]'))this.key=e.target.value;
        else if(e.target.matches('[data-assignment]'))this.index=Number(e.target.value);
        else return;
        this.update(true);
      });
      const choose=(target,keyboard)=>{
        const button=target.closest('[data-index]');
        if(!button)return;
        this.index=Number(button.dataset.index);
        this.update(true);
        if(keyboard)this.querySelector('.rubric-point[data-index="'+this.index+'"]')?.focus({preventScroll:true});
      };
      this.addEventListener('click',e=>choose(e.target,e.detail===0));
      this.addEventListener('keydown',e=>{
        if(e.target.matches('.rubric-point')&&['Enter',' '].includes(e.key)){e.preventDefault();choose(e.target,true);}
      });
      this.update(true);
      this.observer=new ResizeObserver(()=>{
        const width=this.querySelector('.rubric-plot').clientWidth;
        if(width && width!==this.width)this.draw();
      });
      this.observer.observe(this);
    }
    disconnectedCallback(){this.observer?.disconnect();}
    draw(){
      const area=this.querySelector('.rubric-plot');
      this.width=area.clientWidth || 720;
      area.innerHTML=graph(this.model,this.index,this.key,this.width);
    }
    update(scroll){
      this.querySelector('[data-assignment]').value=this.index;
      this.querySelector('[data-span]').textContent=spanSummary(this.model,this.key,this.index);
      this.querySelector('[data-detail-point]').innerHTML=details(this.model,this.index,this.key);
      this.querySelector('[data-table]').innerHTML=scoreTable(this.model,this.index,this.key);
      this.draw();
      if(scroll){
        const area=this.querySelector('.rubric-plot'), marker=area.querySelector('[aria-pressed="true"] rect');
        if(marker&&area.scrollWidth>area.clientWidth)area.scrollLeft=Number(marker.getAttribute('x'))-area.clientWidth/2+22;
      }
    }
  });
}

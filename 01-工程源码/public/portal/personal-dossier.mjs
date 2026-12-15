import {buildTrainingPath} from './training-path.mjs';
import {evidence} from './analysis.mjs';
import {pathwayRecord} from './pathway-export.mjs';
import {isPublishedRubric,rubricItems,rubricCodes,rubricKind,rubricNames} from './rubric-feedback.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=Number.isFinite;
const format=value=>number(value)?String(Number(value.toFixed(2))):'—';
const skillNames={reading:'阅读',readingset:'阅读',listening:'听力',listeningset:'听力',writing:'写作',speaking:'口语',vocabulary:'词汇',weekly:'词汇',dictation:'听写',synonym:'同义替换'};
const subject=record=>({readingset:'reading',listeningset:'listening'}[record.type]||record.type);
const sameSkill=(left,right)=>String(left||'').replace(/题$/,'')===String(right||'').replace(/题$/,'');
const bandLabel=grade=>{
  if(!grade)return '';
  const basis={'教师评分':'本次练习评分','分段预估':'分段估分','课堂情景估分':'课堂估分','原报告':'原报告成绩','参考换算':'整卷换算'}[grade.basis]||grade.basis||'单科评分';
  const value=grade.label??(number(grade.band)?format(grade.band):null);
  return value===null?'':basis+' '+value+' 分';
};

function latestRecord(path){
  const row=path.rows[0],mock=path.mock;
  if(mock&&(!row||String(mock.date)>row.date)){
    return {date:mock.date,title:mock.batch||mock.source||'四科模考',type:'四科模考',
      result:number(path.overall)?'模考总分 '+format(path.overall)+' 分':'四科成绩已登记',source:mock.source||'教师登记'};
  }
  if(!row)return null;
  const result=[row.raw?format(row.raw.correct)+' / '+format(row.raw.total)+' 题':'',bandLabel(row.grade)].filter(Boolean).join(' · ');
  return {date:row.date,title:row.record.title||skillNames[row.record.type]||'学习记录',
    type:skillNames[row.record.type]||'学习记录',result:result||'已提交，尚未评分',
    source:row.record.source|| (row.record.offline?'线下登记':'线上作答')};
}

function diagnosticFocus(path){
  const records=path.rows.map(row=>row.record);
  const recommendation=path.recs?.find(row=>number(row.correct)&&number(row.total)&&row.total>0&&row.correct<row.total);
  const fallback=evidence(records).filter(row=>number(row.correct)&&number(row.total)&&row.total>0&&row.correct<row.total)
    .sort((a,b)=>(b.total-b.correct)-(a.total-a.correct)||b.total-a.total||String(a.skill).localeCompare(String(b.skill)))[0];
  const focus=recommendation||fallback;
  if(!focus)return null;
  const latest=path.rows.find(row=>subject(row.record)===focus.type&&
    (row.record.skills?.some(item=>sameSkill(item.skill,focus.skill))||row.record.items?.some(item=>sameSkill(item.skill,focus.skill))))
    ||path.rows.find(row=>subject(row.record)===focus.type);
  const label=[skillNames[focus.type],focus.skill].filter(Boolean).join(' · ');
  return {kind:'questions',label,date:latest?.date||'',
    detail:'已判 '+format(focus.total)+' 题，答对 '+format(focus.correct)+' 题。',
    note:'根据已记录题型表现整理',url:focus.drillUrl||focus.url||''};
}

function rubricFocus(path){
  // Take the most recent published rubric that actually has all applicable scores.
  for(const row of path.rows){
    const record=row.record;
    if(!['writing','speaking'].includes(record.type)||!isPublishedRubric(record.marking))continue;
    const kind=rubricKind(record),required=rubricCodes[kind];
    if(!required)continue;
    const criteria=rubricItems(record.marking).map(item=>({name:item.name||item.key,score:item.score??item.band}))
      .filter(item=>required.includes(item.name)&&number(item.score)&&item.score>=0&&item.score<=9);
    if(required.some(code=>criteria.filter(item=>item.name===code).length!==1))continue;
    const minimum=Math.min(...criteria.map(item=>item.score)),low=criteria.filter(item=>item.score===minimum);
    if(low.length===required.length){
      return {kind:'rubric',label:skillNames[record.type]+' · 查看本次批改',date:row.date,
        detail:'《'+(record.title||skillNames[record.type]+'练习')+'》四项均为 '+format(minimum)+' 分。',
        note:'四项同分，结合原批改选择练习内容',url:''};
    }
    const labels=low.map(item=>rubricNames[item.name]||item.name).join('、');
    return {kind:'rubric',label:skillNames[record.type]+' · '+labels,date:row.date,
      detail:'最近一次四项评分中，'+(low.length>1?'这几项均为 ':'这一项为 ')+format(minimum)+' 分。',
      note:'根据本次较低评分项整理',url:''};
  }
  return null;
}

/** Read-only view model. No defaults are presented as a registered personal target. */
export function buildDossierModel(data,name,{pathwayData}={}){
  const input={...(data||{}),names:data?.names||[],history:data?.history||[],events:data?.events||[],catalog:data?.catalog||[]};
  const path=buildTrainingPath(input,name);
  const registered=input.targetsData?.profiles?.[name]?.target;
  const target=[6,6.5,7,7.5].includes(registered)?registered:null;
  const index=input.names.indexOf(name),record=latestRecord(path);
  const candidates=[diagnosticFocus(path),rubricFocus(path)].filter(Boolean)
    .sort((a,b)=>b.date.localeCompare(a.date));
  const project=pathwayRecord(pathwayData?.profiles?.[name]);
  return {
    name:String(name??''),classId:input.classId||'25-17',number:index>=0?String(index+1).padStart(2,'0'):null,
    target,latest:record,focus:candidates[0]||null,
    pathway:{id:project.routeId,title:project.title||'',done:project.stages.filter(stage=>stage.status==='done').length,
      total:project.stages.length,loaded:!!pathwayData?.profiles?.[name]}
  };
}

const studentNumber=model=>model.number?'档案 '+model.number:'个人档案';
const targetText=model=>model.target!==null?format(model.target)+' 分':'待设定';
const projectTitle=model=>model.pathway.title|| (model.pathway.loaded?'尚未选择':'尚无已载入记录');
const projectStatus=model=>model.pathway.id&&model.pathway.total?
  '本人已标记 '+model.pathway.done+' / '+model.pathway.total+' 项完成':model.pathway.id?'项目选择已记录':'';
const latestHtml=(model,compact=false)=>model.latest?
  '<p class="dossier-record-title">'+esc(model.latest.title)+'</p><p class="dossier-record-result">'+esc(model.latest.result)+'</p><p class="dossier-meta">'+esc(model.latest.date)+(compact?'':' · '+esc(model.latest.source))+'</p>':
  '<p class="dossier-missing">尚无学习记录。</p>';

export function renderDossierCard(data,name,{pathwayData,compact=false}={}){
  const model=buildDossierModel(data,name,{pathwayData});
  return '<article class="dossier-card'+(compact?' dossier-card-compact':'')+'">'+
    '<header class="dossier-card-head"><div><p class="dossier-card-index">'+esc(model.classId)+' · '+esc(studentNumber(model))+'</p><h3>'+esc(model.name)+'</h3></div>'+
    '<div class="dossier-target"><span>个人目标</span><strong'+(model.target===null?' class="dossier-target-unset"':'')+'>'+esc(targetText(model))+'</strong></div></header>'+
    '<div class="dossier-card-content"><section class="dossier-card-section"><h4>最近记录</h4>'+latestHtml(model,compact)+'</section>'+
    '<section class="dossier-card-section dossier-card-focus"><h4>练习建议</h4>'+(model.focus?'<p class="dossier-focus-title">'+esc(model.focus.label)+'</p><p class="dossier-focus-detail">'+esc(model.focus.detail)+'</p><p class="dossier-meta">'+esc(model.focus.note)+'</p>':'<p class="dossier-missing">尚无可核对的题型表现或分项评分。</p>')+'</section>'+
    '<section class="dossier-card-section dossier-card-pathway"><h4>升学方向</h4><p>'+esc(projectTitle(model))+'</p>'+(projectStatus(model)?'<p class="dossier-meta">'+esc(projectStatus(model))+'</p>':'')+'</section></div>'+
    '<footer class="dossier-card-foot"><button type="button" class="dossier-open" data-student="'+esc(model.name)+'" aria-label="查看'+esc(model.name)+'的个人档案">查看个人档案</button></footer></article>';
}

export function renderDossierDirectory(data,names,{pathwayData}={}){
  const visible=Array.isArray(names)?names:[];
  return '<div class="dossier-grid">'+(visible.length?visible.map(name=>renderDossierCard(data,name,{pathwayData})).join(''):
    '<div class="dossier-empty"><h3>没有找到这名学生</h3><p>请核对姓名，或清空搜索查看全班档案。</p></div>')+'</div>';
}

export function renderDossierCover(data,name,{pathwayData,teacher=false,weeklyNotes=false}={}){
  const model=buildDossierModel(data,name,{pathwayData});
  const nav=[['dossier-goal',teacher?'目标与模考':'个人目标'],['dossier-training','练习与建议'],['dossier-feedback','教师批改'],['dossier-results','成绩变化'],['dossier-pathway','升学方向'],['dossier-records','历次记录'],...(weeklyNotes?[['dossier-notes','每周错题笔记']]:[])];
  return '<section class="dossier-cover" aria-label="'+esc(model.name)+'的个人档案概况">'+
    '<header class="dossier-cover-brand"><div class="dossier-school"><img class="dossier-school-mark" src="/portal/sls-mark.svg" alt="林国荣 SLS"><div><strong>林国荣学校</strong><span>Shanghai Legloro School</span></div></div><p class="dossier-cover-kind">一人一档</p></header>'+
    '<div class="dossier-cover-heading"><div><p class="dossier-cover-index">'+esc(model.classId)+' · '+esc(studentNumber(model))+'</p><h1>'+esc(model.name)+'<span>的成长档案</span></h1></div><p class="dossier-cover-note">个人目标、学习记录与升学方向</p></div>'+
    '<div class="dossier-cover-facts"><section class="dossier-cover-fact dossier-cover-goal"><h2>个人目标</h2><p class="dossier-cover-value">'+esc(targetText(model))+'</p><p class="dossier-meta">'+(model.target!==null?'已登记的雅思总分目标':'由教师登记后显示')+'</p></section>'+
    '<section class="dossier-cover-fact"><h2>最近记录</h2>'+latestHtml(model)+'</section>'+
    '<section class="dossier-cover-fact"><h2>升学方向</h2><p class="dossier-cover-project">'+esc(projectTitle(model))+'</p>'+(projectStatus(model)?'<p class="dossier-meta">'+esc(projectStatus(model))+'</p>':'')+'</section></div>'+
    '<nav class="dossier-nav" aria-label="个人档案内容">'+nav.map(([id,label])=>'<button type="button" data-dossier-jump="'+id+'">'+label+'</button>').join('')+'</nav></section>';
}

import {writingAssignment} from './writing-sections.mjs';
import {loadIdeas} from '../ideas/hints.mjs';
import {textbookWorkRoute,writingGuidanceText} from './textbook-task-unit.mjs';

const h = text => String(text ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paragraphs = text => String(text || '').split(/\n+/).map(line=>line.trim()).filter(Boolean).map(line=>'<p>'+h(writingGuidanceText(line))+'</p>').join('');
const kindNames={opinion:'同意与否',discussion:'双边讨论',advantages:'优劣比较',problems:'问题与对策','two-part':'双问题',development:'积极或消极发展'};
const route=(id,point)=>id.startsWith('ideas-')?'#writing/ideas/'+encodeURIComponent(id):'#writing/topic/'+encodeURIComponent(id)+(point?'/point-'+point:'');
const topicName=section=>section.title?.replace(/^[^：:]+[：:]\s*/, '')||section.title;
let shared;
async function read(name){
  const response=await fetch(new URL('./data/books/'+name+'.json',import.meta.url));
  if(!response.ok)throw Error('写作材料暂未载入，请刷新重试。');
  return response.json();
}
export function loadWritingLibrary(){
  if(!shared)shared=Promise.all([read('writing-models'),read('writing-ideas-map'),read('writing-arguments'),loadIdeas(),fetch(new URL('../writing/simon/related.json',import.meta.url)).then(r=>r.ok?r.json():{}).catch(()=>({}))]).then(([models,relations,argumentsById,topics,simonByQuestion])=>{
    const ideaById=new Map(topics.map(row=>['ideas-topic-'+String(row.id).padStart(3,'0'),row]));
    const byIdea=new Map();
    for(const [question,links] of Object.entries(relations)){
      for(const {id,hint} of links){
        if(!byIdea.has(id))byIdea.set(id,[]);
        byIdea.get(id).push({id:question,hint});
      }
    }
    return {models,relations,argumentsById,ideaById,byIdea,simonByQuestion};
  }).catch(error=>{shared=undefined;throw error});
  return shared;
}
export function writingNavigation(view){
  return '<nav class="wb-tabs" aria-label="写作资料"><a href="#writing" '+(view==='writing'?'aria-current="page"':'')+'>写作题库</a><a href="#writing/ideas" '+(view==='ideas'?'aria-current="page"':'')+'>观点库</a></nav>';
}
function directoryLinks(view,independent){
  const homework=independent?'':view==='ideas'?'<a href="/ideas/week.html">本周观点复习</a>':'<a href="/writing/week.html">本周写作</a>';
  return '<div class="wb-shortcuts">'+homework+'<a href="/writing/simon.html">Simon 范文</a><a href="/writing/guide.html">题型与写法</a><a href="#writing/practice">图表与其他写作题</a></div>';
}
export function writingHeader(view,count,categories,independent=false){
  const ideas=view==='ideas';
  return '<header class="tb-heading wb-header"><div><h1 tabindex="-1">'+(ideas?'观点库':'写作题库')+'</h1><p>'+(ideas?count+' 个话题':count+' 道大作文题')+' · '+categories+' 个主题</p></div>'+directoryLinks(view,independent)+'</header>'+writingNavigation(view);
}
export function writingFilters(rows,{search,category,kind},view){
  const ideas=view==='ideas';
  const options=Array.from(new Set(rows.map(row=>row.category))).filter(Boolean);
  return '<form class="wb-filters" data-tb-form="writing-search"><label>搜索<input type="search" name="query" autocomplete="off" placeholder="'+(ideas?'搜索观点、英文表达或关联题目':'搜索题目、英文关键词或观点')+'" value="'+h(search)+'" maxlength="160"></label><label>主题<select name="category"><option value="">全部主题</option>'+options.map(k=>'<option '+(category===k?'selected':'')+' value="'+h(k)+'">'+h(k)+'</option>').join('')+'</select></label>'+(!ideas?'<label>题型<select name="kind"><option value="">全部题型</option>'+Object.entries(kindNames).map(([id,v])=>'<option value="'+id+'" '+(id===kind?'selected':'')+'>'+h(v)+'</option>').join('')+'</select></label>':'')+'</form>';
}
function includesText(parts,query){
  return parts.filter(Boolean).join(' ').normalize('NFKC').toLowerCase().includes(query);
}
export function writingResults(view,filters,collections,content){
  const rows=collections[view],ideas=view==='ideas',needle=filters.search.trim().normalize('NFKC').toLowerCase();
  const writing=new Map(collections.writing.map(row=>[row.id,row]));
  const groups=new Map();
  let count=0;
  for(const s of rows){
    const model=content.models[s.id],topic=content.ideaById.get(s.id),related=content.byIdea.get(s.id)||[],ownPoints=content.argumentsById[s.id]||[];
    if(filters.category && s.category!==filters.category || !ideas&&filters.kind&&model?.type!==filters.kind)continue;
    const words=[s.title,s.category,model?.promptEn,kindNames[model?.type],...ownPoints.flatMap(p=>[p.title,p.en])];
    if(ideas)words.push(topic?.chain,...(topic?.keywords||[]),...(topic?.points||[]),...(topic?.expressions||[]),...related.flatMap(r=>[writing.get(r.id)?.title,r.hint,...(content.argumentsById[r.id]||[]).flatMap(p=>[p.title,p.en])]));
    else words.push(...(content.relations[s.id]||[]).flatMap(r=>[content.ideaById.get(r.id)?.topic,r.hint]));
    if(needle&&!includesText(words,needle))continue;
    if(!groups.has(s.category))groups.set(s.category,[]);
    count++;
    const title=ideas?topic?.topic||topicName(s):s.title;
    const detail=ideas?(related.length?related.length+' 道关联题':'话题讲解'):kindNames[model?.type]||'大作文';
    groups.get(s.category).push('<a class="wb-entry" href="'+route(s.id)+'"><strong>'+h(title)+'</strong><span>'+h(detail)+'</span><i aria-hidden="true">→</i></a>');
  }
  const suffix=ideas?' 个话题':' 道题';
  return '<p class="wb-count" role="status">'+(count===rows.length?'共 '+count+suffix:'找到 '+count+' / '+rows.length+suffix)+'</p>'+[...groups].map(([cat,links])=>'<section class="wb-theme"><h2>'+h(cat)+'<small>'+links.length+suffix+'</small></h2><div class="wb-entries">'+links.join('')+'</div></section>').join('')+(!count?'<p class="wb-empty">换一个关键词，或清除筛选条件。</p>':'');
}
function chainSteps(str){
  return String(str||'').trim().replace(/^A(?:\s+|[.、]\s*)/,'').split(/\s*[-–—→]\s*[A-F](?:\s+|[.、]\s*)|\s*→\s*/).map(s=>s.trim()).filter(Boolean);
}
function argumentParts(parts){
  return '<dl class="wb-argument">'+parts.filter(([,zh,en])=>zh||en).map(([label,zh,en])=>'<div><dt>'+label+'</dt><dd>'+paragraphs(zh)+(en?'<p lang="en">'+h(en)+'</p>':'')+'</dd></div>').join('')+'</dl>';
}
function pointAnalysis(point){
  const cn=chainSteps(point.chainCn),en=chainSteps(point.chainEn);
  return argumentParts([
    ['论点',point.statementEn?'':point.title,point.statementEn],
    ['How',cn.slice(0,-2).join(' → '),en.slice(0,-2).join(' → ')],
    ['What',cn.at(-2),en.at(-2)],
    ['Why',[cn.at(-1),point.explanationCn].filter(Boolean).join('。').replace(/。。/g,'。'),en.at(-1)]
  ]);
}
export function writingGuidance(section={},selected=1){
  const points=Array.isArray(section.points)?section.points:[];
  const stance=section.analysis||section.stanceCn||section.stanceEn?'<section class="tb-card"><h2>审题与立场</h2>'+paragraphs(section.analysis)+(section.stanceCn?'<h3>参考立场</h3>'+paragraphs(section.stanceCn):'')+(section.stanceEn?'<div lang="en">'+paragraphs(section.stanceEn)+'</div>':'')+'</section>':'';
  const part=points.length?'<section class="tb-card"><h2>观点与逻辑链</h2>'+points.map((p,i)=>'<details class="wb-point" id="wb-point-'+(i+1)+'" name="wb-point" '+(i+1===selected?'open':'')+'><summary>'+h(p.title)+'</summary>'+pointAnalysis(p)+'</details>').join('')+'</section>':(section.logicChains||[]).length?'<section class="tb-card"><h2>逻辑链</h2>'+[...new Set(section.logicChains)].map(c=>'<div class="tb-chain">'+paragraphs(c)+'</div>').join('')+'</section>':'';
  const blocks=(section.collocations||[]).map(item=>typeof item==='string'?item:[item.phrase||item.en||item.expression,item.meaning||item.zh||item.description].filter(Boolean).join(' — ')).filter(Boolean);
  return stance+part+(section.paragraphGuide||blocks.length?'<section class="tb-card"><details><summary>段落提示与词块</summary>'+paragraphs(section.paragraphGuide)+(blocks.length?'<ul>'+blocks.map(b=>'<li>'+h(b)+'</li>').join('')+'</ul>':'')+'</details></section>':'');
}
function practiceLinks(tasks,active){
  const ordered=tasks.filter(task=>task.skill!=='writing'||writingAssignment(task.id)).sort((a,b)=>Number(b.id===active)-Number(a.id===active));
  const links=ordered.map(task=>{const url=textbookWorkRoute(task);return url?'<a class="btn '+(task.progression==='fulltask'?'primary':'secondary')+'" href="#'+url+'">'+h(task.progression==='fulltask'?'开始写作':'开始练习')+'</a>':''}).join('');
  return links?'<section class="tb-card"><h2>动笔练习</h2><div class="tb-actions">'+links+'</div></section>':'';
}
function articleHeading(title,category,back,backTitle){
  return '<a class="wb-back" href="'+back+'">← '+h(backTitle)+'</a><header class="tb-heading wb-article-title"><div><p class="wb-label">'+h(category)+'</p><h1 tabindex="-1">'+h(title)+'</h1></div></header>';
}
function topicNotes(raw){
  const groups=[];
  let group={title:'',items:[]};
  for(const text of raw){
    let line=String(text).trim().replace(/\s+/g,' ').replace(/([，。？！、：（）]) /g,'$1').replace(/ ([，。？！、：（）])/g,'$1').replace(/(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g,'');
    if(/[：:]$/.test(line)){
      if(group.items.length)groups.push(group);
      group={title:line.replace(/[：:]+$/,''),items:[]};continue;
    }
    if(/[AＡ][.．、 ]/.test(line)&&/[BCbcＢＣ][.．、 ]/.test(line)){
      line=line.replace(/^[AＡ][.．、]?\s*/,'').replace(/\s+[AＡ][.．、]?\s*/,'：').replace(/[：:]\s*[AＡ][.．、]?\s*/,'：').replace(/[,，]?\s*[BCbcＢＣ][.．、]\s*(?=[\u3400-\u9fff])|[,，]?\s+[BCbcＢＣ]\s+(?=[\u3400-\u9fff])/g,' → ');
    }
    if(line)group.items.push(line);
  }
  if(group.items.length)groups.push(group);
  return groups.length?'<section class="tb-card"><details><summary>教材里的其他角度</summary>'+groups.map(g=>(g.title?'<h3>'+h(g.title)+'</h3>':'')+'<ul>'+g.items.map(line=>'<li>'+h(line)+'</li>').join('')+'</ul>').join('')+'</details></section>':'';
}
export function writingDetail(payload,active,content,collections){
  const s=payload.section||{},id=s.id,ideas=payload.book?.id==='ideas',tasks=payload.tasks?.length?payload.tasks:[payload.task].filter(Boolean);
  if(ideas){
    const t=content?.ideaById.get(id),related=content?.byIdea.get(id)||[],writing=new Map((collections?.writing||[]).map(r=>[r.id,r]));
    const examples=t?.reasoning||[];
    const steps=t?.steps||[];
    const topics=t?'<section class="tb-card"><h2>观点与论证</h2>'+argumentParts([
      ['论点',t.argument?.claim||t.chain],
      ['How',examples[0]?.zh||steps[1],examples[0]?.en],
      ['What',examples[1]?.zh,examples[1]?.en],
      ['Why',t.argument?.why||steps[2],t.argument?.whyEn]
    ])+(t.expressions?.length?'<p class="wb-vocab"><b>'+h(t.expressions[0])+'</b>　'+h(t.gloss)+'</p>':'')+'</section>':writingGuidance(s);
    const relation=related.length?'<section class="tb-card"><h2>可以用在哪些题里</h2>'+related.map(r=>'<article class="wb-related"><h3><a href="'+route(r.id)+'">'+h(writing.get(r.id)?.title||r.id)+' →</a></h3><p>'+h(r.hint)+'</p><ul>'+(content.argumentsById[r.id]||[]).map((point,i)=>'<li><a href="'+route(r.id,i+1)+'">'+h(point.title)+'</a></li>').join('')+'</ul></article>').join('')+'</section>':'';
    const notes=topicNotes(t?.points||s.keyPoints||[]);
    return articleHeading(t?.topic||topicName(s),s.category,'#writing/ideas','观点库')+topics+relation+notes+practiceLinks(tasks,active);
  }
  const model=content?.models[id],refs=content?.relations[id]||[],encoding=/^point-(\d+)$/.exec(active||'');
  const modelSection=model?.paragraphs?.length?'<section class="tb-card wb-model"><h2>参考范文</h2><div lang="en">'+model.paragraphs.map(par=>'<p>'+h(par)+'</p>').join('')+'</div></section>':s.modelParagraph?'<section class="tb-card"><h2>参考段落</h2>'+paragraphs(s.modelParagraph)+paragraphs(s.modelTranslation)+'</section>':'';
  const simon=content?.simonByQuestion?.[id]||[];
  const compare=simon.length?'<section class="tb-card"><h2>同话题的 Simon 范文</h2><ul>'+simon.map(q=>'<li><a href="/writing/simon.html#'+h(q.id)+'">'+h(q.title)+'</a></li>').join('')+'</ul></section>':'';
  const guide=Object.hasOwn(kindNames,model?.type)?'/writing/guide.html#task2-'+model.type:'/writing/guide.html';
  return articleHeading(s.title,s.category,'#writing','写作题库')+'<section class="tb-card"><h2>作文题目</h2>'+(model?.promptEn?'<p class="wb-prompt" lang="en">'+h(model.promptEn)+'</p>':'')+paragraphs(writingAssignment('textbook:'+id+'-fulltask')?.cn||s.prompt)+'<a class="wb-guide" href="'+guide+'">'+h(kindNames[model?.type]||'Task 2')+'写法 →</a></section>'+writingGuidance(s,encoding?Number(encoding[1]):1)+(refs.length?'<section class="tb-card"><h2>相关观点</h2>'+refs.map(ref=>'<article class="wb-related"><h3><a href="'+route(ref.id)+'">'+h(content.ideaById.get(ref.id)?.topic||ref.id)+' →</a></h3><p>'+h(ref.hint)+'</p></article>').join('')+'</section>':'')+modelSection+compare+practiceLinks(tasks,active);
}

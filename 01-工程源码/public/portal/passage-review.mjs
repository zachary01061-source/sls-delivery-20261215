import {paperLines,plainPaperText} from '../reading/paper-text.mjs';
import {gapPlan,fillGapTokens,sourceNumber} from '../reading/gap-layout.mjs';
import {reviewAudioMarkup,attachReviewAudio} from './review-audio.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Preserve the printed paragraph, list and table structure. Source markup is untrusted.
function sourceHtml(value){
  const doc=new DOMParser().parseFromString(String(value||''),'text/html');
  for(const el of doc.body.querySelectorAll('script,style,form,iframe,svg,math,object,embed'))el.remove();
  const tags=new Set('P DIV SPAN B STRONG I EM SUP SUB BR UL OL LI H1 H2 H3 H4 TABLE CAPTION THEAD TBODY TR TD TH IMG BLOCKQUOTE'.split(' '));
  for(const el of [...doc.body.querySelectorAll('*')]){
    if(!tags.has(el.tagName)){el.replaceWith(...el.childNodes);continue}
    for(const a of [...el.attributes]){
      if(el.tagName==='IMG'&&a.name==='src'){
        if(/^\.?\/?assets\//.test(a.value)){el.setAttribute('src','/reading/'+a.value.replace(/^\.?\//,''));continue}
        if(/^\/(?:api\/guest\/cambridge\/media\/images|reading\/assets)\/[\w./%-]+$/.test(a.value))continue;
      }
      if(el.tagName==='IMG'&&a.name==='alt'||['TD','TH'].includes(el.tagName)&&['rowspan','colspan'].includes(a.name)&&/^\d{1,2}$/.test(a.value))continue;
      el.removeAttribute(a.name);
    }
  }
  return doc.body.innerHTML;
}
const text=s=>esc(paperLines(s)).replace(/\*\*([^*]+?)\*\*/g,'<strong>$1</strong>').replace(/\n/g,'<br>');
function control(q,d){
  if(q.status!=='retry')return '<span class="passage-old">'+(q.status==='unknown'?'无作答记录':q.status==='blank'?'未作答':esc(q.answer))+'</span>';
  const attrs=' required data-reanswer="'+esc(q.id)+'" aria-label="第 '+esc(q.number)+' 题"';
  const value=d.answers[q.id]||'';
  if(!q.options.length)return '<input'+attrs+' autocomplete="off" maxlength="500" value="'+esc(value)+'">';
  return '<select'+attrs+'><option value="">请选择</option>'+q.options.map(o=>'<option value="'+esc(o.value)+'" '+(o.value===value?'selected':'')+'>'+esc(o.value)+(o.text!==o.value?' · '+esc(plainPaperText(o.text)):'')+'</option>').join('')+'</select>';
}
function groupHtml(g,d){
  const images=g.images.map(src=>'<img class="review-figure" src="'+esc(src)+'" alt="原题配图">').join('');
  const label='<p>'+text(g.instruction)+'</p>';
  const context=sourceHtml(g.contextHtml);
  const qs=g.questions;
  if(g.map==='map'&&qs[0].options.length){
    const opts=qs[0].options;
    return label+context+images+'<div class="review-matrix"><table><thead><tr><th>地点</th>'+opts.map(o=>'<th>'+esc(o.value)+'</th>').join('')+'</tr></thead><tbody>'+qs.map(q=>'<tr><th scope="row">'+esc(q.number)+'　'+text(q.prompt)+(q.status==='unknown'?'（无作答记录）':q.status==='blank'?'（未作答）':'')+'</th>'+opts.map(o=>'<td>'+(q.status==='retry'?'<input required type="radio" data-reanswer="'+esc(q.id)+'" name="review-map-'+esc(q.id)+'" value="'+esc(o.value)+'" aria-label="'+esc(q.number+' · '+o.value)+'" '+(d.answers[q.id]===o.value?'checked':'')+'>':q.answer===o.value?'✓':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  const plan=gapPlan(g);
  if(plan?.length){
    const byNumber=new Map(qs.map(q=>[sourceNumber(q),q]));
    return (plan.some(p=>p.instruction)?'':label)+(plan.some(p=>p.context)?'':context)+images+plan.map(p=>'<div class="passage-gap">'+fillGapTokens(p.html?sourceHtml(p.template):text(p.template),n=>{
      const q=byNumber.get(String(n));return q?'<span class="passage-slot"><b>'+esc(q.number)+'</b> '+control(q,d)+'</span>':'';
    })+'</div>').join('');
  }
  return label+context+images+qs.map(q=>'<div class="retry-slot"><span><b>'+esc(q.number)+'</b>　'+(q.promptHtml?sourceHtml(q.promptHtml):text(q.prompt))+'</span>'+control(q,d)+'</div>').join('');
}
export async function mountPassage(host,{entry,draft:d,api,name,save,hasSeen}){
  host.innerHTML='<p role="status">正在打开原篇…</p>';
  try{
    const {task}=await api('review-question?'+new URLSearchParams({attemptId:entry.id,index:entry.i,passage:'1'}));
    if(!host.isConnected)return;
    if(!task){host.innerHTML='<p role="status">这份记录没有可重做的原篇，请展开题目查看原作答。</p>';return}
    const slots=task.groups.flatMap(g=>g.questions),wrong=slots.filter(q=>q.status==='retry');
    if(!wrong.length){host.innerHTML='<p>这篇没有需要重做的题。</p>';return}
    const article=task.articleHtml?sourceHtml(task.articleHtml):task.paragraphs.map(p=>'<p><b>'+esc(p.label)+'</b>　'+text(p.text)+'</p>').join('');
    host.innerHTML=(article?'<div class="review-article" lang="en">'+article+'</div>':'')+
      reviewAudioMarkup({...task,slots:wrong})+'<form data-passage-retry><fieldset><legend>原篇重做 · 只填写原先答错的题</legend>'+
      task.groups.map(g=>'<section class="passage-group">'+groupHtml(g,d)+'</section>').join('')+
      '<button type="submit">提交本篇错题</button></fieldset><p role="status" data-progress></p></form>';
    attachReviewAudio(host);
    const form=host.querySelector('form'),msg=form.querySelector('[data-progress]'),fieldset=form.querySelector('fieldset');
    const byId=new Map(slots.map(q=>[q.id,q])),byIndex=new Map(wrong.map(q=>[q.index,q]));
    for(const el of form.querySelectorAll('[data-reanswer]'))if(d.results[byId.get(el.dataset.reanswer).index])el.disabled=true;
    function resultText(){
      const done=Object.values(d.results),right=done.filter(x=>x.correct).length;
      return '本次重做 '+done.length+' 题，答对 '+right+' 题。'+(right<done.length?' 再看第 '+done.filter(x=>!x.correct).map(x=>x.number).join('、')+' 题。':'');
    }
    if(Object.keys(d.results).length===byIndex.size){fieldset.disabled=true;msg.textContent=resultText()}
    form.oninput=e=>{
      const id=e.target.dataset.reanswer;if(!id)return;
      d.answers[id]=e.target.value;
    };
    form.onsubmit=async e=>{
      e.preventDefault();e.stopPropagation();if(fieldset.disabled)return;
      fieldset.disabled=true;msg.textContent='正在保存复习记录…';
      try{
        for(const [index,q] of byIndex){
          if(d.results[index])continue;
          const answers=q.siblings.map(id=>({questionId:id,answer:d.answers[id]||''}));
          const signature=JSON.stringify(answers);
          if(d.requests[index]?.signature!==signature)d.requests[index]={id:'review-'+crypto.randomUUID(),signature};
          const {attempt}=await api('review',{accountName:name,attemptId:entry.id,index,id:d.requests[index].id,action:'retry',passageRetry:true,answers,sawSolution:hasSeen(index)});
          d.results[index]={correct:attempt.correct,number:q.number};save(attempt);
          for(const el of form.querySelectorAll('[data-reanswer]'))if(byId.get(el.dataset.reanswer).index===index)el.disabled=true;
        }
        d.finished=true;msg.textContent=resultText();msg.scrollIntoView?.({block:'nearest'});
      }catch(err){fieldset.disabled=false;msg.textContent='已保存 '+Object.keys(d.results).length+' 题。'+err.message}
    };
  }catch(err){host.textContent=err.message}
}

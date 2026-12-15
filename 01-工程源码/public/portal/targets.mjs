import {bankFetch as fetch} from './bank-session.mjs';
import {personalGoal} from './growth-goal.mjs';
import {mockScores} from './mock-scores.mjs';
const components=[['listening','听力'],['reading','阅读'],['writing','写作'],['speaking','口语']];
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const formatBand=value=>Number.isFinite(value)?value.toFixed(1):'—';
const localToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const gap=(value,target)=>Number.isFinite(value)?String(Math.max(0,target-value)):'—';
const sourceUrl='https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail';

function teacherForms(target){
  const targetOptions=[6,6.5,7,7.5].map(n=>'<option value="'+n+'"'+(target===n?' selected':'')+'>'+formatBand(n)+'</option>');
  const fields=components.map(([key,title])=>'<label>'+title+'<input class="field" type="number" min="0" max="9" step="0.5" name="'+key+'" required inputmode="decimal"></label>');
  return '<div class="actions"><details><summary class="linkbtn">'+(target===null?'设置毕业目标':'调整毕业目标')+'</summary>'+
    '<form data-goal-action="target"><label>雅思总分目标<select name="target" required>'+
    '<option value="">请选择</option>'+targetOptions.join('')+'</select></label><button type="submit">保存目标</button>'+
    '<span role="status" aria-live="polite" class="subtle"></span></form></details>'+
    '<details><summary class="linkbtn">登记四科模考</summary><form data-goal-action="exam">'+
    '<label>考试日期<input type="date" class="field" name="date" required max="'+localToday()+'"></label>'+
    '<label>成绩来源<input class="field" name="source" maxlength="160" required placeholder="例如：第 13 周校内模考成绩单"></label>'+
    '<label>统一模考批次（选填）<input class="field" name="batch" maxlength="100" placeholder="例如：2026秋季期中A卷"><small>同卷补考请填相同批次。留空时按同一日期和成绩来源比较。</small></label>'+
    '<div class="filters">'+fields.join('')+'</div><button type="submit">保存模考成绩</button>'+
    '<span role="status" aria-live="polite" class="subtle"></span></form></details></div>';
}
function examTable(exams,target){
  if(!exams.length)return '<p class="subtle">尚无四科模考记录。登记后可查看模考总分和目标差距。</p>';
  const rows=exams.map(exam=>'<tr><td>'+escapeHtml(exam.date)+'</td><td>'+escapeHtml(exam.source)+(exam.batch?'<br><small>'+escapeHtml(exam.batch)+'</small>':'')+'</td>'+
    components.map(([key])=>'<td>'+formatBand(exam[key])+(exam.validSections[key]===null?' · 不计入':'')+'</td>').join('')+'<td>'+escapeHtml(exam.average??'—')+'</td><td>'+gap(exam.average,target)+'</td><td>'+formatBand(exam.overall)+'</td><td>'+gap(exam.overall,target)+'</td></tr>');
  return '<div class="table-wrap"><table><thead><tr><th>考试日期</th><th>成绩来源</th>'+
    components.map(([,name])=>'<th>'+name+'</th>').join('')+'<th>四科原始均分</th><th>均分距 '+formatBand(target)+'</th><th>取整总分</th><th>总分距 '+formatBand(target)+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}
export function renderTargets(name,admin,data){
  const profile=data?.profiles?.[name];
  if(!profile)return '<section class="panel"><h2>毕业目标与模考</h2><p class="subtle">尚未载入该生的目标档案。</p></section>';
  const target=profile.target,exams=(profile.exams||[]).map(exam=>({...exam,...mockScores(exam)})),latest=exams.find(exam=>exam.overall!==null);
  const reference=personalGoal(target);
  let statement=target==null?'毕业目标待设定，当前参考 '+formatBand(reference)+' 分。':'雅思毕业目标 '+formatBand(reference)+' 分。';
  if(latest)statement+=' 最近一次完整模考（'+latest.date+'）总分 '+formatBand(latest.overall)+'，'+(latest.overall>=reference?'已达到本次参考目标。':'距目标 '+gap(latest.overall,reference)+' 分。');
  return '<section class="panel"><h2>毕业目标与模考</h2><p>'+escapeHtml(statement)+'</p>'+
    (admin?teacherForms(target):'')+examTable(exams,reference)+
    '<p class="subtle">按听、读、写、说四科平均值计算总分，取最接近的半分；平均值尾数为 .25 或 .75 时向上取。'+
    '<a class="linkbtn" href="'+sourceUrl+'" target="_blank" rel="noopener noreferrer">雅思官方计分说明 ↗</a></p></section>';
}
export function mountTargets(container,name,admin,onUpdate){
  if(!admin || !container)return;
  for(const form of container.querySelectorAll('form[data-goal-action]')){
    form.onsubmit=async event=>{
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]'),message=form.querySelector('[role="status"]');
      if(button.disabled || !form.reportValidity())return;
      const fields=new FormData(form);
      const data={name,action:form.dataset.goalAction};
      if(data.action==='target'){
        data.target=Number(fields.get('target'));
      }else{
        form.dataset.submissionId ||= crypto.randomUUID();
        Object.assign(data,{id:form.dataset.submissionId,date:fields.get('date'),source:String(fields.get('source')).trim(),batch:String(fields.get('batch')||'').trim()});
        for(const [key] of components)data[key]=Number(fields.get(key));
      }
      button.disabled=true;message.textContent='正在保存…';
      try{
        const response=await fetch('/api/targets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});
        const result=await response.json();
        if(!response.ok)throw Error(result.error||'保存失败，请重试。');
        message.textContent='已保存';delete form.dataset.submissionId;
        await onUpdate(result);
      }catch(error){message.textContent=error.message||'保存失败，请重试。'}
      finally{button.disabled=false;}
    };
  }
}

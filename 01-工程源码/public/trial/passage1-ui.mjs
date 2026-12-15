import {planEnd} from '../portal/passage1-plan.mjs?v=20261213-p1-bank';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function passage1Panel(days,day,receipts,teacher=false){
  const byUnit=new Map(receipts.map(r=>[r.unitId,r]));
  const receipt=drill=>{
    const row=byUnit.get(drill.unitId);
    return row?.total===drill.questionCount?row:null;
  };
  const complete=paper=>paper.drills.every(d=>receipt(d));
  const papers=days.flatMap(d=>d.papers),submitted=papers.filter(complete).length;
  const current=days.find(d=>d.day===day),before=days.filter(d=>d.day<day);
  const overdue=before.flatMap(d=>d.papers).filter(p=>!complete(p));
  const dailyCount=current?.papers.filter(complete).length||0;
  const due=current?.papers.length||0;
  const teacherView=teacher;
  function list(entries){
    return '<ol class="p1-list">'+entries.map(p=>'<li><div>'+esc(p.title)+'</div><div class="p1-drills">'+p.drills.map(d=>{
      const row=receipt(d),label=esc(d.skill)+' · '+d.questionCount+' 题';
      if(teacherView)return '<span>'+label+(row?' · 已交':' · 未交')+'</span>';
      const href=row?'/reading/index.html?p1day='+day+'#'+(row.trialDay?'weekly-receipt/':'bank-receipt/')+encodeURIComponent(row.id):d.url;
      return '<a href="'+esc(href)+'">'+label+(row?' · 已交 ✓':' →')+'</a>';
    }).join('')+'</div></li>').join('')+'</ol>';
  }
  const target=current?current.papers.flatMap(p=>p.drills).reduce((s,d)=>s+d.questionCount,0):0;
  const first=current?.papers.flatMap(p=>p.drills).find(d=>!receipt(d))||overdue.flatMap(p=>p.drills).find(d=>!receipt(d));
  const badge=current?'本日 '+dailyCount+' / '+due+' 篇':'补练';
  const panel='<section class="p1-panel"><div class="p1-head"><div><span>12 月 6 日至 20 日</span><h3>Passage 1 填空</h3></div><strong>'+badge+'</strong></div>'+
    '<p>累计完成 '+submitted+' / '+papers.length+' 篇'+(current?' · 本日 '+target+' 题':'')+'</p>'+
    '<progress max="'+papers.length+'" value="'+submitted+'" aria-label="专项已完成篇数"></progress>'+
    (current?list(current.papers):'')+
    (overdue.length?'<details class="p1-backlog"'+(!current?' open':'')+'><summary>前期补练 · '+overdue.length+' 篇</summary>'+list(overdue)+'</details>':'')+'</section>';
  const bank='<div><h2>Passage 1 填空 · 15 天专项</h2><p>'+badge+'　累计 '+submitted+' / '+papers.length+' 篇'+(overdue.length?'　待补 '+overdue.length+' 篇':'')+'</p></div><div class="p1-actions">'+
    (first?'<a class="p1-go" href="'+esc(first.url)+'">'+(day>planEnd?'继续补练':'继续练习')+'</a>':'')+'<a href="?day='+day+'#daily">查看任务</a></div>';
  return {panel,bank,dailyDone:Boolean(current&&dailyCount===due)};
}

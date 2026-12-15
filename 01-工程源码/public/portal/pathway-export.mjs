import {pathways,archivedPathwayTitles} from './pathway-catalog.mjs';

const byId=new Map(pathways.map(route=>[route.id,route]));
const archivedGoals={explore:'了解项目',practise:'准备练习',develop:'阶段成果',review:'复核计划'};
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
export function pathwayRecord(profile){
  const route=byId.get(profile?.routeId);
  // History is newest first. Going back to a route restores its own latest stage entries.
  const history=(profile?.history||[]).map(entry=>{
    const selected=byId.get(entry.routeId);
    const stage=selected?.stages.find(s=>s.id===entry.stageId);
    return {...entry,routeTitle:selected?.title||archivedPathwayTitles[entry.routeId]||entry.routeId,stageTitle:stage?.title||archivedGoals[entry.stageId]||entry.stageId||'',localTime:clock.format(new Date(entry.createdAt))};
  });
  const stages=(route?.stages||[]).map(stage=>{
    const latest=history.find(entry=>entry.action==='progress'&&entry.routeId===route.id&&entry.stageId===stage.id);
    return {id:stage.id,title:stage.title,status:latest?.status||'todo',updatedAt:latest?.localTime||'',note:latest?.note||''};
  });
  return {routeId:profile?.routeId||null,title:route?.title||archivedPathwayTitles[profile?.routeId]||'',group:route?.group||'',stages,history};
}
export const progressLabel=status=>({todo:'待达成',working:'待达成',done:'已达成'}[status]||'');
export function pathwayCsv(students){
  const rows=[['姓名','当前项目','已达成目标数','目标总数','项目目标','目标状态','最近更新时间（北京时间）']];
  for(const {name,pathway} of students){
    const prefix=[name,pathway.title||'尚未选择',pathway.stages.filter(s=>s.status==='done').length,pathway.stages.length];
    if(!pathway.stages.length)rows.push([...prefix,'','','']);
    for(const goal of pathway.stages)rows.push([...prefix,goal.title,progressLabel(goal.status),goal.updatedAt]);
  }
  return rows.map(row=>row.map(value=>{
    const text=String(value??'');
    return '"'+(/^[=+@\-\t\r]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}

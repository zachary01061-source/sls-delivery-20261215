const subjects={all:'综合',listening:'听力',reading:'阅读',vocabulary:'词汇',writing:'写作',speaking:'口语'};
const statuses={unsubmitted:'未提交',draft:'草稿',submitted:'已提交',reviewed:'已查看',returned:'需修改'};
const fields={source:'题目来源',question:'题号或题目',myAnswer:'我的原作答',correctAnswer:'正确答案与依据',reason:'我的错因分析',reflection:'下次怎样改正'};
const requiredFields=['source','question','correctAnswer','reason'];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const emptyEntry=()=>Object.fromEntries(Object.keys(fields).map(key=>[key,'']));
const contentOf=value=>({entries:Array.isArray(value?.entries)?value.entries.map(entry=>Object.fromEntries(Object.keys(fields).map(key=>[key,String(entry?.[key]??'')]))):[],summary:String(value?.summary??'')});
const canonical=value=>({entries:value.entries.map(entry=>Object.fromEntries(Object.keys(fields).map(key=>[key,entry[key].trim()]))),summary:value.summary.trim()});
const signature=value=>JSON.stringify(canonical(value));
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
function stamp(value){
  if(!value)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return String(value);
  const date=new Date(value);
  return Number.isFinite(+date)?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(date):'';
}
const button=(label,action,extra='',soft=true)=>'<button type="button" class="wn-button'+(soft?' wn-secondary':'')+'" data-wn-action="'+action+'" '+extra+'>'+esc(label)+'</button>';
const badge=(status,late=false)=>'<span class="wn-status wn-status-'+(Object.hasOwn(statuses,status)?status:'unsubmitted')+'">'+esc(statuses[status]||'未提交')+'</span>'+(late?'<span class="wn-late">逾期提交</span>':'');
const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(String(value)===String(selected)?' selected':'')+'>'+esc(label)+'</option>';
const pagePath=(id,studentId='',extra={})=>{
  const query=new URLSearchParams();
  if(studentId)query.set('studentId',studentId);
  for(const [key,value] of Object.entries(extra))if(value!==null&&value!==undefined&&value!=='')query.set(key,String(value));
  return 'weekly-notes'+(id?'/'+encodeURIComponent(id):'')+(query.size?'?'+query:'');
};
function contentHtml(content){
  const value=contentOf(content);
  return '<div class="wn-read-content">'+value.entries.map((entry,index)=>'<article class="wn-read-entry"><h4>错题 '+(index+1)+'</h4><dl>'+Object.entries(fields).filter(([key])=>entry[key]).map(([key,label])=>'<div><dt>'+label+'</dt><dd>'+esc(entry[key])+'</dd></div>').join('')+'</dl></article>').join('')+(value.summary?'<section class="wn-summary"><h4>本周总结</h4><p>'+esc(value.summary)+'</p></section>':'')+'</div>';
}

// The host guards its own SPA navigation with canLeave(), and calls destroy()
// before replacing the container. No drafts or submitted work go to localStorage.
export function mountWeeklyNotes(root,{api,user,studentId='',compact=false,onOpen}){
  if(!root||typeof api!=='function')throw Error('每周笔记暂时无法打开。');
  const student=user?.role==='student';
  const state={alive:true,view:'list',list:null,weeks:[],filter:student?'':studentId,nextCursor:null,
    listBusy:false,detailBusy:false,historyBusy:false,busy:'',message:'',error:false,detail:null,id:'',
    person:student?'':studentId,version:0,content:null,savedSignature:'',editorVisible:false,
    feedback:'',feedbackBase:'',feedbackId:'',selectedSubmission:'',publish:null,publishBase:'',
    settings:null,settingsBase:'',progressSearch:'',progressStatus:'',conflict:false,cloud:null};
  let listRequest=0,detailRequest=0;
  root.classList.add('wn-root');
  const live=()=>state.alive&&root.isConnected;
  const latest=()=>state.detail?.notebook?.submissions?.[0]||null;
  const dirtyContent=()=>Boolean(state.content&&signature(state.content)!==state.savedSignature);
  const dirty=()=>dirtyContent()||Boolean(state.publish&&JSON.stringify(state.publish)!==state.publishBase)||
    Boolean(state.settings&&JSON.stringify(state.settings)!==state.settingsBase)||state.feedback!==state.feedbackBase;
  function canLeave(){
    if(!dirty()&&!state.busy)return true;
    return window.confirm(state.busy?'保存或提交还在处理。确定现在离开这份笔记？':'有尚未保存的内容。确定离开并放弃这些修改？');
  }
  function unload(event){if(dirty()||state.busy){event.preventDefault();event.returnValue='';}}
  if(!compact)window.addEventListener('beforeunload',unload);
  function tell(message,error=false){
    state.message=message;state.error=error;
    const box=root.querySelector('[data-wn-message]');
    if(box){box.textContent=message;box.classList.toggle('wn-error',error);box.setAttribute('role',error?'alert':'status');}
  }
  function errorText(error){
    return (error?.message||'暂时未能连接，请稍后重试。')+(error?.status===401?' 本页输入仍保留；可在另一个页面重新登录后回来重试。':'');
  }
  function setBusy(kind){
    state.busy=kind;
    root.setAttribute('aria-busy',String(Boolean(kind)));
    for(const el of root.querySelectorAll('button'))el.disabled=Boolean(kind);
    for(const el of root.querySelectorAll('input,textarea,select')){
      el.disabled=Boolean(kind&&!(kind==='save'&&el.closest('[data-wn-editor]')));
    }
  }
  function updateSaved(){
    const line=root.querySelector('[data-wn-save-state]');
    if(line)line.textContent=dirtyContent()?'有未保存的修改':state.version?'草稿已保存 · 仅自己可见':'草稿尚未保存 · 仅自己可见';
  }
  function clearWork(){
    state.content=null;state.savedSignature='';state.version=0;state.feedback='';state.feedbackBase='';state.feedbackId='';
    state.publish=null;state.settings=null;state.conflict=false;state.cloud=null;state.selectedSubmission='';
  }
  function shell(content){
    root.innerHTML='<section class="wn-shell">'+content+'<p class="wn-message'+(state.error?' wn-error':'')+'" data-wn-message role="'+(state.error?'alert':'status')+'" aria-live="polite">'+esc(state.message)+'</p></section>';
    if(state.busy)setBusy(state.busy);
  }
  function listCard(assignment,small=false){
    const mine=student||Boolean(state.filter);
    const due=assignment.dueDate?'截止 '+assignment.dueDate+'（北京时间）':'未设置截止日期';
    const status=mine?badge(assignment.myStatus,assignment.late):'<span class="wn-count">'+assignment.submittedCount+' / '+assignment.studentCount+' 人已提交</span>'+(assignment.returnedCount?'<span class="wn-late">'+assignment.returnedCount+' 人需修改</span>':'');
    return '<article class="wn-week-card'+(!assignment.active?' wn-inactive':'')+'"><div class="wn-week-mark">W'+assignment.week+'</div><div class="wn-week-main"><div class="wn-card-top"><h3>'+esc(assignment.title)+'</h3><span class="wn-requirement">'+(assignment.active?'必须完成':'已暂停要求')+'</span></div><p class="wn-meta">'+esc(subjects[assignment.subject]||'综合')+' · 至少 '+assignment.minEntries+' 道错题 · '+esc(due)+'</p>'+(!small?'<p class="wn-instructions wn-clamp">'+esc(assignment.instructions)+'</p>':'')+'<div class="wn-card-bottom"><div class="wn-statuses">'+status+'</div>'+button(student?'打开我的笔记':state.filter?'查看该生笔记':'查看提交进度','open','data-wn-id="'+esc(assignment.id)+'"',false)+'</div></div></article>';
  }
  function renderCompact(){
    if(!state.list){shell('<div class="wn-compact"><h2>每周错题笔记</h2><p>'+esc(state.listBusy?'正在读取本周要求…':'暂时无法读取每周笔记。')+'</p>'+(!state.listBusy?button('重新读取','reload-list'):'')+'</div>');return;}
    const count=state.list.pendingCount;
    const pending=state.weeks.filter(a=>a.active&&!['submitted','reviewed'].includes(a.myStatus));
    const chosen=student||state.filter?(pending.length?pending:state.weeks).slice(0,3):state.weeks.slice(0,2);
    const lead=student?(count?'还有 '+count+' 周笔记待正式提交。':'已布置的周笔记均已提交。'):state.filter?'查看这名学生历周的笔记与教师反馈。':'每周由老师布置，学生本人整理并正式提交。';
    shell('<section class="wn-compact"><div class="wn-heading"><div><h2>每周错题笔记</h2><p class="wn-meta">'+esc(state.weeks.length?lead:'老师尚未布置周笔记。发布后会在这里显示。')+'</p></div>'+button('查看历周笔记','open-full')+'</div>'+chosen.map(a=>listCard(a,true)).join('')+(!student&&state.list.canAssign&&!state.weeks.length?button('布置本周笔记','open-full','',false):'')+'</section>');
  }
  function renderList(){
    if(compact){renderCompact();return;}
    const list=state.list;
    const filters=!student&&list?'<label class="wn-filter">查看学生<select data-wn-filter>'+option('','全班',state.filter)+(list.students||[]).map(s=>option(s.id,s.name,state.filter)).join('')+'</select></label>':'';
    shell('<div class="wn-heading"><div><p class="wn-eyebrow">'+esc(list?.classId||'班级学习档案')+'</p><h2>每周错题笔记</h2><p class="wn-meta">整理错题、写清错因，每次提交和教师反馈都按周保留。</p></div>'+(list?.canAssign?button('布置本周笔记','publish','',false):'')+'</div><div class="wn-toolbar">'+filters+(list?'<span class="wn-meta">'+(student||state.filter?'待正式提交 '+list.pendingCount+' 周':'待提交 '+list.pendingCount+' 人次')+'</span>':'')+button('刷新列表','reload-list')+'</div>'+
      (state.listBusy&&!state.weeks.length?'<p class="wn-empty">正在读取历周笔记…</p>':state.weeks.length?'<div class="wn-weeks">'+state.weeks.map(a=>listCard(a)).join('')+'</div>':'<div class="wn-empty"><h3>还没有布置周笔记</h3><p>'+(student?'老师发布后，可以在这里写笔记、保存草稿并提交。':'点击“布置本周笔记”，选择全班或指定学生。')+'</p></div>')+
      (state.nextCursor?'<div class="wn-pagination">'+button(state.listBusy?'正在读取…':'加载更早周次','more-weeks')+'</div>':''));
  }
  function publishHtml(){
    const form=state.publish,list=state.list;
    return '<div class="wn-heading"><div><p class="wn-eyebrow">'+esc(list.classId)+'</p><h2>布置本周笔记</h2><p class="wn-meta">发布后，所选学生会收到必须完成的周笔记任务。</p></div>'+button('返回历周笔记','list')+'</div><form data-wn-publish class="wn-form"><div class="wn-form-grid"><label>周次<input name="week" type="number" min="1" max="1000000" required value="'+esc(form.week)+'"><small>按 W1、W2…累计，已使用的周次不会重复。</small></label><label>科目<select name="subject">'+Object.entries(subjects).map(([key,label])=>option(key,label,form.subject)).join('')+'</select></label><label class="wn-wide">作业标题<input name="title" maxlength="160" required value="'+esc(form.title)+'"></label><label>截止日期<input name="dueDate" type="date" value="'+esc(form.dueDate)+'"><small>北京时间当日 23:59 截止；留空表示不限日期。</small></label><label>最少整理几道错题<input name="minEntries" type="number" min="1" max="30" required value="'+esc(form.minEntries)+'"></label><label class="wn-wide">作业要求<textarea name="instructions" rows="5" maxlength="8000" required placeholder="说明本周需要整理的训练范围和复盘要求。">'+esc(form.instructions)+'</textarea></label></div><fieldset class="wn-audience"><legend>布置给谁</legend><label class="wn-check"><input name="audience" type="radio" value="all"'+(form.audience==='all'?' checked':'')+'>全班 '+list.students.length+' 人</label><label class="wn-check"><input name="audience" type="radio" value="selected"'+(form.audience==='selected'?' checked':'')+'>选择学生</label>'+(form.audience==='selected'?'<div class="wn-student-options">'+list.students.map(s=>'<label class="wn-check"><input type="checkbox" data-wn-recipient value="'+esc(s.id)+'"'+(form.studentIds.includes(s.id)?' checked':'')+'>'+esc(s.name)+'</label>').join('')+'</div><p class="wn-meta">已选择 '+form.studentIds.length+' 人</p>':'')+'</fieldset><div class="wn-actions"><button type="submit" class="wn-button">发布本周要求</button>'+button('取消','list')+'</div></form>';
  }
  function assignmentHtml(assignment){
    return '<section class="wn-assignment"><div class="wn-heading"><div><p class="wn-eyebrow">W'+assignment.week+' · '+esc(subjects[assignment.subject]||'综合')+'</p><h2>'+esc(assignment.title)+'</h2></div><span class="wn-requirement">'+(assignment.active?'必须完成':'已暂停要求')+'</span></div><p class="wn-meta">至少 '+assignment.minEntries+' 道错题 · '+(assignment.dueDate?'截止 '+esc(assignment.dueDate)+'（北京时间）':'未设置截止日期')+' · '+esc(assignment.authorName||'老师')+' 布置</p><p class="wn-instructions">'+esc(assignment.instructions)+'</p>'+(!assignment.active?'<p class="wn-notice">老师已暂停本周要求，已有笔记和提交记录仍可查看。</p>':assignment.dueDate<today()&&assignment.dueDate?'<p class="wn-notice">已过截止日期，仍可提交；提交记录会注明逾期。</p>':'')+'</section>';
  }
  function editorHtml(){
    const assignment=state.detail.assignment;
    if(!assignment.active)return state.version||dirtyContent()?'<section class="wn-editor"><h3>我的草稿 · 本周要求已暂停</h3><p class="wn-notice">'+(dirtyContent()?'本页尚未保存的文字仍保留在下方，可选择文字复制备份。':'已保存的私密草稿仍可查看。')+'老师重新启用本周要求后，才能继续保存或提交。</p>'+contentHtml(state.content)+'</section>':'';
    const last=latest();
    if(!state.editorVisible)return '<div class="wn-editor-start">'+button('继续修改笔记','edit-draft')+'<p class="wn-meta">修改并保存不会改变已经提交的版本。再次正式提交后，老师才会看到新内容。</p></div>';
    const inputs=state.content.entries.map((entry,index)=>'<fieldset class="wn-entry"><legend>错题 '+(index+1)+'</legend><div class="wn-entry-heading"><span class="wn-meta">先描述错题，再写自己的分析。</span>'+button('删除这道错题','remove-entry','data-wn-index="'+index+'"')+'</div><div class="wn-form-grid">'+Object.entries(fields).map(([key,label])=>'<label class="'+(['source','question','reason','reflection'].includes(key)?'wn-wide':'')+'">'+label+(requiredFields.includes(key)?' <span class="wn-required">提交时必填</span>':' <span class="wn-optional">选填</span>')+'<textarea data-wn-field="'+key+'" data-wn-index="'+index+'" rows="'+({source:2,question:3,myAnswer:3,correctAnswer:3,reason:4,reflection:3}[key])+'" maxlength="4000" placeholder="'+esc({source:'例如：本周听力 Part 4 / 试卷名称',question:'记录题号、题干或需要记住的句子。',myAnswer:'当时写了什么，或为什么没能作答。',correctAnswer:'正确答案是什么？从哪里找到依据？',reason:'用自己的话说明错在哪里、为什么会错。',reflection:'下次遇到类似题目，我会怎样判断或检查？'}[key])+'">'+esc(entry[key])+'</textarea></label>').join('')+'</div></fieldset>').join('');
    return '<section class="wn-editor"><div class="wn-heading"><div><h3>我的笔记</h3><p class="wn-meta">草稿仅自己可见。完成后请点击“正式提交给老师”。</p></div><span class="wn-meta" data-wn-save-state>'+esc(dirtyContent()?'有未保存的修改':state.version?'草稿已保存 · 仅自己可见':'草稿尚未保存 · 仅自己可见')+'</span></div>'+((last?.status==='returned')?'<p class="wn-notice">老师要求修改。请根据反馈实际修改内容，保存后重新提交。</p>':'')+'<form data-wn-editor novalidate>'+inputs+'<div class="wn-actions">'+(state.content.entries.length<30?button('添加一道错题','add-entry'):'<span class="wn-meta">已达到 30 道错题上限</span>')+'<span class="wn-meta">'+state.content.entries.length+' 道 / 至少 '+assignment.minEntries+' 道</span></div><label class="wn-summary-input">本周总结 <span class="wn-optional">选填</span><textarea data-wn-summary rows="5" maxlength="8000" placeholder="本周反复出现的问题是什么？下一周准备怎样练习？">'+esc(state.content.summary)+'</textarea></label><div class="wn-savebar"><div><strong>先保存草稿，再正式提交</strong><small>保存草稿不算完成；老师只会看到正式提交的版本。</small></div><div class="wn-actions">'+button('保存草稿','save')+'<button type="submit" class="wn-button">正式提交给老师</button></div></div></form>'+conflictHtml()+'</section>';
  }
  function conflictHtml(){
    if(!state.conflict)return '';
    return '<section class="wn-conflict"><h4>草稿版本需要核对</h4><p>本页输入仍完整保留。先查看云端草稿，再决定保留哪份内容。</p>'+button('查看云端草稿','cloud')+(state.cloud?'<details open><summary>云端草稿 · '+esc(stamp(state.cloud.updatedAt))+'</summary>'+contentHtml(state.cloud.content)+'</details><div class="wn-actions">'+button('用云端草稿替换本页','use-cloud')+button('保留本页内容并重新保存','keep-local')+'</div><p class="wn-meta">重新保存会替换云端草稿；已正式提交的历史版本不会改变。</p>':'')+'</section>';
  }
  function historyHtml(){
    const notebook=state.detail?.notebook;
    if(!notebook)return '';
    const submissions=notebook.submissions||[];
    if(!submissions.length)return '<section class="wn-history"><h3>正式提交记录</h3><p class="wn-empty">'+(student?'还没有正式提交。保存草稿后，记得正式提交给老师。':'该生尚未正式提交。私密草稿内容不会展示给老师。')+'</p></section>';
    const shown=submissions.find(s=>s.id===state.selectedSubmission)||submissions[0];
    const current=shown.id===submissions[0].id;
    const review=!student&&state.detail.canReview&&current?'<form data-wn-review class="wn-review"><label>教师反馈<textarea data-wn-feedback rows="4" maxlength="8000" placeholder="写下值得保留的思路，或需要学生继续修改的地方。">'+esc(state.feedback)+'</textarea></label><p class="wn-meta">退回修改时请说明原因。已提交内容保持原样。</p><div class="wn-actions"><button type="submit" class="wn-button">标记已查看</button>'+button('退回修改','return')+'</div></form>':'';
    return '<section class="wn-history"><div class="wn-heading"><h3>正式提交记录</h3><label class="wn-filter">查看版本<select data-wn-version>'+submissions.map(s=>option(s.id,'第 '+s.version+' 次提交 · '+stamp(s.submittedAt)+' · '+(statuses[s.status]||'已提交'),shown.id)).join('')+'</select></label></div><div class="wn-submission-meta"><strong>第 '+shown.version+' 次提交</strong>'+badge(shown.status,shown.late)+'<span>'+esc(stamp(shown.submittedAt))+'</span></div>'+(!current?'<p class="wn-meta">这是历史版本。请切回最新提交后反馈。</p>':'')+contentHtml(shown.content)+(shown.feedback?'<section class="wn-feedback"><h4>教师反馈</h4><p>'+esc(shown.feedback)+'</p><small>'+esc([shown.reviewedByName,stamp(shown.reviewedAt)].filter(Boolean).join(' · '))+'</small></section>':'')+review+(notebook.nextHistoryCursor?'<div class="wn-pagination">'+button(state.historyBusy?'正在读取…':'更早提交记录','more-history')+'</div>':'')+'</section>';
  }
  function progressRows(){
    const rows=(state.detail?.progress||[]).filter(row=>(!state.progressSearch||row.name.includes(state.progressSearch))&&(!state.progressStatus||(state.progressStatus==='pending'?['unsubmitted','draft'].includes(row.status):row.status===state.progressStatus)));
    return rows.length?'<div class="wn-table-wrap"><table><thead><tr><th>学生</th><th>状态</th><th>最近记录</th><th>笔记</th></tr></thead><tbody>'+rows.map(row=>'<tr><th scope="row">'+esc(row.name)+'</th><td><div class="wn-statuses">'+badge(row.status,row.late)+'</div></td><td>'+esc(row.submittedAt?'提交于 '+stamp(row.submittedAt):row.draftUpdatedAt?'草稿保存于 '+stamp(row.draftUpdatedAt):'尚未开始')+'</td><td>'+button('查看','student','data-wn-student="'+esc(row.studentId)+'"')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="wn-empty">没有符合条件的学生。</p>';
  }
  function progressHtml(){
    const a=state.detail.assignment;
    return '<section class="wn-progress"><div class="wn-heading"><h3>全班提交进度</h3><span class="wn-meta">'+a.submittedCount+' / '+a.studentCount+' 人已提交 · '+a.reviewedCount+' 人已查看 · '+a.returnedCount+' 人需修改</span></div><div class="wn-toolbar"><label class="wn-filter">查找学生<input type="search" data-wn-progress-search value="'+esc(state.progressSearch)+'" placeholder="输入姓名"></label><label class="wn-filter">提交状态<select data-wn-progress-status>'+[['','全部'],['pending','未提交或草稿'],['submitted','已提交'],['reviewed','已查看'],['returned','需修改']].map(([key,label])=>option(key,label,state.progressStatus)).join('')+'</select></label></div><div data-wn-progress-rows>'+progressRows()+'</div><p class="wn-meta">草稿不计入已提交人数，老师看不到学生私密草稿的内容。</p></section>';
  }
  function settingsHtml(){
    const form=state.settings;
    return '<section class="wn-settings"><h3>调整本周要求</h3><form data-wn-settings class="wn-form"><label>作业标题<input name="title" maxlength="160" required value="'+esc(form.title)+'"></label><label>作业要求<textarea name="instructions" rows="5" maxlength="8000" required>'+esc(form.instructions)+'</textarea></label><label>截止日期<input name="dueDate" type="date" value="'+esc(form.dueDate)+'"></label><label class="wn-check"><input name="active" type="checkbox"'+(form.active?' checked':'')+'>仍要求学生完成本周笔记</label><p class="wn-meta">取消要求会暂停保存与提交，已有内容及历史提交仍保留。周次、科目、学生名单和最少题数保持发布时设置。</p><div class="wn-actions"><button type="submit" class="wn-button">保存要求</button>'+button('取消调整','cancel-settings')+'</div></form></section>';
  }
  function renderDetail(){
    const detail=state.detail;
    const back='<div class="wn-back">'+button('返回历周笔记','list')+'</div>';
    if(!detail){shell(back+'<p class="wn-empty">'+(state.detailBusy?'正在打开笔记…':'暂时无法打开笔记。')+'</p>'+(!state.detailBusy?button('重新读取','reload-detail'):'') );return;}
    const notebook=detail.notebook;
    const controls=!student&&detail.canAssign?'<div class="wn-actions">'+button(state.settings?'收起调整':'调整本周要求',state.settings?'cancel-settings':'settings')+'</div>':'';
    const own=student?'<div class="wn-current-status">'+badge(detail.assignment.myStatus,detail.assignment.late)+'</div>':'';
    shell(back+assignmentHtml(detail.assignment)+controls+(state.settings?settingsHtml():'')+own+(!student?progressHtml():'')+
      (notebook?'<section class="wn-notebook"><h3 class="wn-notebook-title">'+esc(student?'我的周笔记':notebook.name+'的周笔记')+'</h3><div data-wn-history>'+historyHtml()+'</div>'+(student?editorHtml():'')+'</section>':!student?'<p class="wn-empty">选择一名学生，查看正式提交内容及历史版本。</p>':''));
    updateSaved();
  }
  function render(){
    if(!live())return;
    if(state.view==='publish')shell(publishHtml());
    else if(state.view==='detail')renderDetail();
    else renderList();
  }
  async function loadList(append=false){
    const request=++listRequest;state.listBusy=true;
    if(state.view==='list')render();
    try{
      const result=await api(pagePath('',state.filter,append?{cursor:state.nextCursor}:{}));
      if(!live()||request!==listRequest)return;
      state.list=result;state.nextCursor=result.nextCursor;
      state.weeks=append?[...state.weeks,...result.weeks.filter(a=>!state.weeks.some(old=>old.id===a.id))]:result.weeks||[];
      state.message='';state.error=false;
    }catch(error){if(live()&&request===listRequest)tell(errorText(error),true);}
    finally{if(live()&&request===listRequest){state.listBusy=false;if(state.view==='list')render();}}
  }
  function acceptDetail(result,{preserve=false}={}){
    state.detail=result;
    if(result.notebook)result.notebook.submissions.sort((a,b)=>b.version-a.version);
    const last=latest();
    if(!preserve){
      const content=contentOf(result.notebook?.draft?.content||last?.content);
      if(!content.entries.length)content.entries.push(emptyEntry());
      state.content=student?content:null;
      state.savedSignature=student?signature(content):'';
      state.version=result.notebook?.draft?.version||0;
      state.editorVisible=student&&(!last||last.status==='returned'||state.version>last.draftVersion);
      state.feedback=last?.feedback||'';state.feedbackBase=state.feedback;state.feedbackId=last?.id||'';
      state.selectedSubmission=last?.id||'';
      state.conflict=false;state.cloud=null;
    }
  }
  async function open(id,person=state.filter){
    if(!id)return;
    if(!canLeave())return;
    clearWork();state.id=id;state.person=student?'':person||'';state.view='detail';state.detail=null;state.message='';state.error=false;
    const request=++detailRequest;state.detailBusy=true;render();
    try{
      const result=await api(pagePath(id,state.person));
      if(!live()||request!==detailRequest)return;
      acceptDetail(result);
    }catch(error){if(live()&&request===detailRequest)tell(errorText(error),true);}
    finally{if(live()&&request===detailRequest){state.detailBusy=false;render();}}
  }
  async function saveDraft(){
    if(!state.content)throw Error('请先打开自己的笔记。');
    const value=canonical(state.content),body={version:state.version,content:value};
    if(new TextEncoder().encode(JSON.stringify(body)).length>256000)throw Error('笔记内容过长，请精简后保存。本页内容仍保留。');
    const result=await api('weekly-notes/'+encodeURIComponent(state.id)+'/draft','PUT',body);
    if(!live())return result.draft;
    state.version=result.draft.version;state.savedSignature=signature(contentOf(result.draft.content));
    state.detail.notebook.draft=result.draft;state.conflict=false;state.cloud=null;
    if(!latest()){
      state.detail.assignment.myStatus='draft';
      const status=root.querySelector('.wn-current-status');if(status)status.innerHTML=badge('draft');
    }
    updateSaved();
    return result.draft;
  }
  function validateSubmission(){
    const value=canonical(state.content);
    if(value.entries.length<state.detail.assignment.minEntries)throw Error('本周至少需要 '+state.detail.assignment.minEntries+' 道错题笔记，请继续添加。');
    for(let i=0;i<value.entries.length;i++)for(const field of requiredFields)if(!value.entries[i][field]){
      root.querySelector('[data-wn-field="'+field+'"][data-wn-index="'+i+'"]')?.focus();
      throw Error('请补充第 '+(i+1)+' 道错题的“'+fields[field]+'”。');
    }
  }
  async function saveOnly(){
    setBusy('save');tell('正在保存草稿…');
    try{await saveDraft();if(live())tell('草稿已保存。'+(dirtyContent()?'刚输入的新修改还未保存。':'正式提交后老师才会看到。'));}
    catch(error){if(live()){state.conflict=error.status===409;tell(errorText(error),true);if(state.conflict)renderDetail();}}
    finally{if(live()){setBusy('');updateSaved();}}
  }
  async function submit(){
    try{validateSubmission();}catch(error){tell(errorText(error),true);return;}
    setBusy('submit');tell('正在正式提交…');
    try{
      if(dirtyContent()||!state.version)await saveDraft();
      if(!live())return;
      const result=await api('weekly-notes/'+encodeURIComponent(state.id)+'/submit','POST',{version:state.version});
      if(!live())return;
      acceptDetail(result);state.editorVisible=false;tell('已正式提交给老师，草稿和本次提交版本均已保留。');renderDetail();
    }catch(error){if(live()){state.conflict=error.status===409;tell(errorText(error),true);if(state.conflict)renderDetail();}}
    finally{if(live())setBusy('');}
  }
  async function publish(){
    const form=state.publish;
    if(form.audience==='selected'&&!form.studentIds.length){tell('请至少选择一名学生。',true);return;}
    const body={week:Number(form.week),title:form.title,subject:form.subject,instructions:form.instructions,dueDate:form.dueDate,minEntries:Number(form.minEntries),...(form.audience==='selected'?{studentIds:form.studentIds}:{} )};
    setBusy('publish');tell('正在发布本周要求…');
    try{
      const result=await api('weekly-notes','POST',body);
      if(!live())return;
      clearWork();state.view='detail';state.id=result.assignment.id;state.person='';acceptDetail(result);tell('W'+result.assignment.week+' 笔记要求已发布，学生可以开始整理。');renderDetail();
      void loadList();
    }catch(error){if(live())tell(errorText(error),true);}
    finally{if(live())setBusy('');}
  }
  async function review(status){
    const submission=latest();
    if(!submission||!state.detail.canReview)return;
    if(status==='returned'&&!state.feedback.trim()){tell('退回前请写明需要修改的内容。',true);root.querySelector('[data-wn-feedback]')?.focus();return;}
    setBusy('review');tell('正在保存反馈…');
    try{
      const result=await api('weekly-notes/'+encodeURIComponent(state.id)+'/review','POST',{studentId:state.detail.notebook.studentId,submissionId:submission.id,reviewVersion:submission.reviewVersion,status,feedback:state.feedback});
      if(!live())return;
      acceptDetail(result);tell(status==='returned'?'已退回修改，学生会看到你的反馈。':'已标记为已查看，反馈已保存。');renderDetail();
    }catch(error){if(live())tell(errorText(error)+(error.status===409?' 本页反馈仍保留，请复制后重新打开最新提交再反馈。':''),true);}
    finally{if(live())setBusy('');}
  }
  async function saveSettings(){
    setBusy('settings');tell('正在保存作业要求…');
    try{
      const result=await api('weekly-notes/'+encodeURIComponent(state.id)+'/settings','POST',{revision:state.detail.assignment.revision,...state.settings});
      if(!live())return;
      state.settings=null;acceptDetail(result);state.person='';tell('本周要求已更新，已有提交记录继续保留。');renderDetail();void loadList();
    }catch(error){if(live())tell(errorText(error),true);}
    finally{if(live())setBusy('');}
  }
  async function moreHistory(){
    const notebook=state.detail?.notebook;
    if(!notebook?.nextHistoryCursor||state.historyBusy)return;
    state.historyBusy=true;
    const host=root.querySelector('[data-wn-history]');if(host)host.innerHTML=historyHtml();
    try{
      const result=await api(pagePath(state.id,state.person,{beforeVersion:notebook.nextHistoryCursor}));
      if(!live()||state.detail?.notebook!==notebook)return;
      const seen=new Set(notebook.submissions.map(s=>s.id));
      notebook.submissions.push(...(result.notebook?.submissions||[]).filter(s=>!seen.has(s.id)));
      notebook.nextHistoryCursor=result.notebook?.nextHistoryCursor??null;
    }catch(error){if(live())tell(errorText(error),true);}
    finally{if(live()){state.historyBusy=false;const target=root.querySelector('[data-wn-history]');if(target)target.innerHTML=historyHtml();}}
  }
  function readInput(event){
    const el=event.target;
    if(el.matches('[data-wn-field]')){const entry=state.content?.entries[Number(el.dataset.wnIndex)];if(entry)entry[el.dataset.wnField]=el.value;updateSaved();}
    else if(el.matches('[data-wn-summary]')){state.content.summary=el.value;updateSaved();}
    else if(el.matches('[data-wn-feedback]'))state.feedback=el.value;
    else if(el.closest('[data-wn-publish]')&&el.name&&el.name!=='audience')state.publish[el.name]=el.value;
    else if(el.closest('[data-wn-settings]')&&el.name)state.settings[el.name]=el.type==='checkbox'?el.checked:el.value;
    else if(el.matches('[data-wn-progress-search]')){state.progressSearch=el.value.trim();root.querySelector('[data-wn-progress-rows]').innerHTML=progressRows();}
  }
  function change(event){
    const el=event.target;
    if(el.matches('[data-wn-filter]')){state.filter=el.value;state.weeks=[];void loadList();}
    else if(el.matches('[data-wn-version]')){state.selectedSubmission=el.value;root.querySelector('[data-wn-history]').innerHTML=historyHtml();}
    else if(el.matches('[data-wn-progress-status]')){state.progressStatus=el.value;root.querySelector('[data-wn-progress-rows]').innerHTML=progressRows();}
    else if(el.matches('[name=audience]')){state.publish.audience=el.value;render();}
    else if(el.matches('[data-wn-recipient]')){state.publish.studentIds=[...root.querySelectorAll('[data-wn-recipient]:checked')].map(input=>input.value);const note=root.querySelector('.wn-audience>.wn-meta');if(note)note.textContent='已选择 '+state.publish.studentIds.length+' 人';}
    else readInput(event);
  }
  async function click(event){
    const control=event.target.closest('[data-wn-action]');
    if(!control||!root.contains(control)||state.busy)return;
    const action=control.dataset.wnAction;
    try{
      if(action==='open'||action==='open-full'){
        const id=control.dataset.wnId||'';
        if(compact&&onOpen){onOpen(state.filter,id);return;}
        if(id)await open(id);
        else {state.view='list';render();}
      }else if(action==='list'){
        if(!canLeave())return;clearWork();state.view='list';state.message='';state.error=false;render();await loadList();
      }else if(action==='reload-list')await loadList();
      else if(action==='more-weeks'){if(!state.listBusy)await loadList(true);}
      else if(action==='publish'){
        if(!state.list?.canAssign||!canLeave())return;
        clearWork();state.publish={week:state.list.nextWeek,title:'W'+state.list.nextWeek+' 错题笔记',subject:'all',instructions:'',dueDate:'',minEntries:1,audience:'all',studentIds:[]};
        state.publishBase=JSON.stringify(state.publish);state.view='publish';state.message='';state.error=false;render();
      }else if(action==='reload-detail')await open(state.id,state.person);
      else if(action==='student')await open(state.id,control.dataset.wnStudent);
      else if(action==='edit-draft'){state.editorVisible=true;renderDetail();root.querySelector('[data-wn-editor] textarea')?.focus();}
      else if(action==='add-entry'){if(state.content.entries.length<30){state.content.entries.push(emptyEntry());renderDetail();root.querySelector('[data-wn-field][data-wn-index="'+(state.content.entries.length-1)+'"]')?.focus();}}
      else if(action==='remove-entry'){
        const index=Number(control.dataset.wnIndex),entry=state.content.entries[index];
        if(entry&&(Object.values(entry).every(value=>!value.trim())||window.confirm('删除这道错题的本页草稿内容？'))){state.content.entries.splice(index,1);renderDetail();}
      }else if(action==='save')await saveOnly();
      else if(action==='return')await review('returned');
      else if(action==='more-history')await moreHistory();
      else if(action==='settings'){
        if(!canLeave())return;
        const a=state.detail.assignment;state.settings={title:a.title,instructions:a.instructions,dueDate:a.dueDate||'',active:a.active};state.settingsBase=JSON.stringify(state.settings);renderDetail();
      }else if(action==='cancel-settings'){
        if(state.settings&&JSON.stringify(state.settings)!==state.settingsBase&&!window.confirm('放弃尚未保存的作业要求修改？'))return;
        state.settings=null;renderDetail();
      }else if(action==='cloud'){
        const currentId=state.id,currentDetail=state.detail;
        tell('正在读取云端草稿…');
        const result=await api(pagePath(currentId));
        if(live()&&state.id===currentId&&state.detail===currentDetail){state.cloud=result.notebook?.draft;state.detail.assignment=result.assignment;tell('云端草稿已载入，本页内容保持原样。');renderDetail();}
      }else if(action==='use-cloud'&&state.cloud){
        if(!window.confirm('用云端草稿替换本页尚未保存的内容？'))return;
        state.content=contentOf(state.cloud.content);if(!state.content.entries.length)state.content.entries.push(emptyEntry());
        state.version=state.cloud.version;state.savedSignature=signature(state.content);state.conflict=false;state.cloud=null;renderDetail();tell('已载入云端草稿。');
      }else if(action==='keep-local'&&state.cloud){
        state.version=state.cloud.version;await saveOnly();
      }
    }catch(error){if(live())tell(errorText(error),true);}
  }
  function submitForm(event){
    const form=event.target;if(!root.contains(form))return;
    if(form.matches('[data-wn-editor],[data-wn-publish],[data-wn-review],[data-wn-settings]')){
      event.preventDefault();if(state.busy)return;
      if(form.matches('[data-wn-editor]'))void submit();
      else if(form.matches('[data-wn-publish]'))void publish();
      else if(form.matches('[data-wn-review]'))void review('reviewed');
      else void saveSettings();
    }
  }
  root.addEventListener('input',readInput);root.addEventListener('change',change);root.addEventListener('click',click);root.addEventListener('submit',submitForm);
  render();
  const controller={ready:null,open,canLeave,hasUnsavedChanges:dirty,destroy(){
    state.alive=false;listRequest++;detailRequest++;
    window.removeEventListener('beforeunload',unload);
    root.removeEventListener('input',readInput);root.removeEventListener('change',change);root.removeEventListener('click',click);root.removeEventListener('submit',submitForm);
  }};
  controller.ready=loadList();
  return controller;
}

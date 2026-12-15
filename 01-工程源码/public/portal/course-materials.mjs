const subjects=[
 ['听力',/听力|听译|精听|listening/i],['阅读',/阅读|精读|reading/i],
 ['写作',/写作|论点|论证|writing/i],['口语',/口语|speaking/i],
 ['词汇',/词汇|同义替换|vocabulary/i],['翻译',/翻译|听译/],['语法',/语法|grammar/i]
];
const uses=[
 ['作业与试题',/作业|练习|训练|试卷|考试卷|套题|答题[册卷]|题册|question[ _-]*booklet|practice[ _-]*test/i],
 ['答案与解析',/答案|解析|详解|精讲|逐句|逐字|answer[ _-]*key/i],
 ['讲义与笔记',/讲义|笔记|note|book(?:$|[^a-z])/i],
 ['词表与复习',/词汇|同义替换|替换词|复习|清单|词表/i]
];
const unknown='未注明';
const matches=(rules,title)=>rules.filter(([,pattern])=>pattern.test(title)).map(([name])=>name);
const normalized=text=>String(text||'').normalize('NFKC').toLowerCase().replace(/[\s_–—-]+/g,'');
function topics(title){
 const text=normalized(title).replace(/第?\d+周|week\d+|25[—–-]?17|雅思|逐题|精讲册?|解析|答题[册卷]|阅读|写作|练习|听力|作业|答案|雅思|ielts|reading|listening|speaking|writing|音频/gi,'');
 const grams=new Set();
 for(const chunk of text.match(/[\p{L}\p{N}]+/gu)||[]){
  if(chunk.length===1){if(/\d/.test(chunk))grams.add(chunk);continue;}
  for(let i=0;i<chunk.length-1;i++)grams.add(chunk.slice(i,i+2));
 }
 return grams;
}
export function describeMaterial(item){
 const title=item.title||'未命名资料',subject=matches(subjects,title),purpose=matches(uses,title);
 const format=String(item.url||'').split('?')[0].match(/\.([a-z\d]{1,8})$/i)?.[1].toUpperCase()||item.kind||'格式未注明';
 if(item.kind==='音频'||['M4A','MP3','WAV','AAC'].includes(format))purpose.push('配套音频');
 const bytes=item.bytes,size=Number.isFinite(bytes)&&bytes>=0?(bytes<1024?bytes+' B':bytes<1048576?Number((bytes/1024).toFixed(1))+' KiB':Number((bytes/1048576).toFixed(1))+' MiB'):'大小未提供';
 return {...item,title,subject:subject.length?subject:[unknown],purpose:purpose.length?purpose:[unknown],format,size,topics:topics(title)};
}
export function filterMaterials(items,filters){
 return items.filter(row=>(!filters.week||String(row.week)===filters.week)&&(!filters.subject||row.subject.includes(filters.subject))&&(!filters.purpose||row.purpose.includes(filters.purpose))&&normalized(row.title).includes(normalized(filters.term)));
}
function relatedMaterials(row,items){
 const sameWeek=items.filter(x=>x.url!==row.url&&x.week===row.week);
 const rank=x=>[...row.topics].filter(t=>x.topics.has(t)).length*4+(row.subject.some(s=>s!==unknown&&x.subject.includes(s))?2:0)+(row.purpose.some(s=>s!==unknown&&x.purpose.includes(s))?1:0);
 return sameWeek.map(x=>[rank(x),x]).sort((a,b)=>b[0]-a[0]).slice(0,3).map(([,x])=>x);
}
function choice(field,label,values,current,esc){
 return '<label>'+label+'<select aria-label="'+label+'" data-material-filter="'+field+'"><option value="">全部'+label+'</option>'+values.map(([key,text])=>'<option value="'+esc(key)+'" '+(current===key?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
}
export function materialControls(items,filters,esc){
 if(!document.querySelector('link[data-material-style]')){
  const l=document.createElement('link');l.rel='stylesheet';l.href='/portal/course-materials.css';l.dataset.materialStyle='';document.head.append(l);
 }
 const available=key=>[...new Set(items.flatMap(x=>x[key]))].sort((a,b)=>a===unknown?1:b===unknown?-1:a.localeCompare(b,'zh-Hans-CN')).map(v=>[v,v]);
 const weeks=[...new Set(items.map(x=>x.week))].sort((a,b)=>b-a).map(w=>[String(w),'第 '+w+' 周']);
 return '<div class="material-filters">'+choice('subject','学科',available('subject'),filters.subject,esc)+choice('purpose','用途',available('purpose'),filters.purpose,esc)+choice('week','周次',weeks,filters.week,esc)+'<label>资料名称<input type="search" class="field" data-material-filter="term" value="'+esc(filters.term)+'" placeholder="输入资料名称"></label><button type="button" class="soft" data-action="material-clear">清除筛选</button></div>';
}
export function materialResults(items,filters,esc){
 const rows=filterMaterials(items,filters),weeks=[...new Set(rows.map(x=>x.week))].sort((a,b)=>b-a);
 const link=(item,cls)=>'<a class="'+cls+'" target="_blank" rel="noopener noreferrer" href="'+esc(item.url)+'">'+esc(item.title)+'<span aria-hidden="true"> ↗</span></a>';
 return '<p class="material-count" role="status">'+(rows.length?'找到 '+rows.length+' 份资料':'没有符合条件的资料，可清除筛选或更换关键词。')+'</p>'+weeks.map(w=>'<section class="material-week"><h3>第 '+esc(w)+' 周</h3><ul>'+rows.filter(x=>x.week===w).map(x=>{
  const related=relatedMaterials(x,items);
  return '<li class="material-file">'+link(x,'material-title')+'<p class="material-meta"><span>'+esc(x.format)+' · '+esc(x.size)+'</span><span>学科　'+esc(x.subject.join('、'))+'</span><span>用途　'+esc(x.purpose.join('、'))+'</span></p>'+(related.length?'<details class="material-related"><summary>同周相关资料</summary><div>'+related.map(r=>'<p>'+link(r,'material-sibling')+' <small>'+esc(r.format)+' · '+esc(r.size)+'</small></p>').join('')+'</div></details>':'')+'</li>';
 }).join('')+'</ul></section>').join('');
}

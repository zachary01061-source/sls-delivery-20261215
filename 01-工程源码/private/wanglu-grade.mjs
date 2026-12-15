import keys from './wanglu-keys.json' with {type:'json'};

function taskFor(id) {
  const task = Object.hasOwn(keys.tasks,id) && keys.tasks[id];
  if (!task?.words?.length) throw new RangeError('找不到这个页段的听写答案');
  return task;
}
function readingOrder(value='printed') {
  if (['row','horizontal','printed'].includes(value)) return 'printed';
  if (['vertical','column'].includes(value)) return 'vertical';
  throw new RangeError('这个页段没有这种朗读顺序');
}
export function taskOrders(id) {
  const task=taskFor(id);
  return task.vertical ? ['printed','horizontal','vertical'] : ['printed'];
}
export function referenceWords(id,order='printed') {
  const task=taskFor(id);
  if (readingOrder(order)==='printed') return [...task.words];
  if (!task.vertical) throw new RangeError('这个页段没有核实过的纵读顺序');
  return task.vertical.map(i=>task.words[i]);
}
const textForm = value => String(value??'').normalize('NFKC').trim().toLowerCase()
  .replace(/[‘’ʼ]/gu,"'").replace(/[‐‑‒–—]/gu,'-').replace(/\s+/gu,' ').trim();
const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
function calendarForm(text) {
  const date=text.replace(/,/gu,'').replace(/\b(of|the)\s+/gu,'').replace(/(\d)(?:st|nd|rd|th)\b/gu,'$1').split(/\s+/u);
  if (date.length<2 || date.length>3) return null;
  const monthIndex=date.findIndex(part=>months.includes(part));
  const day=monthIndex===0 ? date[1] : date[0];
  if ((monthIndex!==0 && monthIndex!==1) || !/^(?:[1-9]|[12]\d|3[01])$/u.test(day) || (date[2] && !/^\d{4}$/u.test(date[2]))) return null;
  return ['date',date[monthIndex],day,date[2]||''].join('-');
}
function normalized(value) {
  let v=textForm(value);
  const day=calendarForm(v); if (day) return day;
  v=v.replace(/^no\.?\s*(?=\d)/u,'');
  if (/^[a-z\d ]+$/u.test(v) && /[a-z]/u.test(v) && /\d/u.test(v) && /^[a-z]{1,2}\d[a-z\d]?\s?\d[a-z]{2}$/u.test(v)) v=v.replaceAll(' ','');
  const currency=v.match(/^(?:([£$€])\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s+(pounds?|dollars?|euros?))$/u);
  if (currency) {
    const symbol=currency[1] || ({p:'£',d:'$',e:'€'})[currency[4][0]];
    return symbol+Number((currency[2]||currency[3]).replaceAll(',','')).toFixed(2);
  }
  v=v.replace(/^(\d{1,2})[.:]([0-5]\d)\s*([ap])\.?m\.?$/u,'$1:$2$3m');
  // Spaces/delimiters inside real telephone numbers do not change their digits.
  if (/^[\d ()-]+$/u.test(v) && /\d.*\d.*\d.*\d.*\d/u.test(v)) v=v.replace(/[\s()-]/gu,'');
  if (/^[£$€]?\d{1,3}(,\d{3})+(\.\d+)?$/u.test(v)) v=v.replaceAll(',','');
  return v;
}
function aliasesFor(word) {
  const base=textForm(word);
  return new Set([base,...(keys.variants?.[base]||[])].map(normalized));
}
const blank = value => !value || /^([?？_…－-]+|未听出|没听清|跳过)$/u.test(value);
function entries(raw,expected,aliases) {
  let input=String(raw??'').replace(/\r\n?/gu,'\n').trim();
  if (input.length>50000) throw new RangeError('每份听写最多可输入 50000 个字符');
  if (!input) return [];
  const lines=input.split(/\n|[；;]\s*/u);
  if (lines.length>1) {
    // Drop printed numbering only if two or more consecutive numbered lines establish that convention.
    const numbers=lines.map(l=>l.trim().match(/^(\d{1,3})[.)、]\s*(.+)$/u));
    const isNumbered=numbers.filter(Boolean).length>=2 && numbers.every((m,i)=>!m||Number(m[1])===i+1);
    return lines.map((value,i)=>(isNumbered && numbers[i] ? numbers[i][2] : value).trim());
  }
  if (expected.length===1 || aliases.some(a=>a.has(normalized(input)))) return [input];
  // A delimiter before a list entry is distinct from the comma in £2,500 or 250,000.
  if (/[，,]\s+(?!\d{3}\b)|，/u.test(input)) return input.split(/，|,\s+(?!\d{3}\b)/u).map(s=>s.trim());
  const words=input.split(/\s+/u);
  const phrases=new Set(aliases.flatMap(a=>[...a]));
  const limit=Math.min(30,Math.max(1,...[...phrases].map(p=>p.split(' ').length)));
  const result=[];
  for (let pos=0;pos<words.length;) {
    let size=Math.min(limit,words.length-pos);
    while(size>1 && !phrases.has(normalized(words.slice(pos,pos+size).join(' ')))) size--;
    result.push(words.slice(pos,pos+size).join(' '));pos+=size;
  }
  return result;
}
export function gradeWanglu(taskId,text,options={}) {
  const order=readingOrder(options.order),task=taskFor(taskId);
  // Published test recordings often contain several page groups. Only registered exact-group tracks may claim an order.
  if (options.trackId && options.trackId!==taskId && options.trackId!==task.audioId) throw new RangeError('请选择这个页段的听写练习音');
  const expected=referenceWords(taskId,order), aliases=expected.map(aliasesFor), submitted=entries(text,expected,aliases);
  const n=expected.length,m=submitted.length;
  if (m>2000) throw new RangeError('每份听写最多可输入 2000 项');
  const answers=submitted.map(normalized);
  const trace=new Uint8Array((n+1)*(m+1)), width=m+1;
  let prev=Uint16Array.from({length:width},(_,i)=>i),curr=new Uint16Array(width);
  for(let j=1;j<=m;j++) trace[j]=3;
  for(let i=1;i<=n;i++) {
    curr[0]=i; trace[i*width]=2;
    for(let j=1;j<=m;j++) {
      const equal=aliases[i-1].has(answers[j-1]), diag=prev[j-1]+(equal?0:1), skip=prev[j]+1, insert=curr[j-1]+1;
      const best=Math.min(diag,skip,insert);
      curr[j]=best;trace[i*width+j]=(diag===best?1:skip===best?2:3);
    }
    [prev,curr]=[curr,prev];
  }
  const details=[];
  let i=n,j=m,extra=0,correct=0,answered=0;
  while(i||j) {
    const move=trace[i*width+j];
    if(move===3) {
      const value=submitted[--j];
      if (!blank(value)) {
        extra++;
        details.push({number:null,prompt:'多写',expected:'',answer:value,correct:false,state:'extra'});
      }
    } else {
      const word=expected[--i], value=move===1 ? submitted[--j] : '';
      const ok=move===1 && aliases[i].has(normalized(value));
      if (ok) correct++;
      if (!blank(value)) answered++;
      details.push({number:i+1,prompt:'第 '+(i+1)+' 项',expected:word,answer:value,correct:ok,state:ok?'correct':blank(value)?'missing':'incorrect'});
    }
  }
  const missing=n-answered,incorrect=n-correct-missing;
  return {correct,total:n,answered,percent:Math.round(100*correct/(n+extra)),extra,missing,incorrect,order,details:details.reverse()};
}

export const defaultBankDestination='/portal/?practice=bank#library';

// A date is for returning to the same homework view. It never grants access.
export function validHomeworkKey(key){
  if(typeof key!=='string'||!/^20\d\d-\d\d-\d\d(?::weekend)?$/.test(key))return false;
  const date=key.slice(0,10),time=Date.parse(date+'T00:00:00Z');
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===date;
}

export function withHomework(path,key){
  if(!validHomeworkKey(key)||!validBankDestination(path))return path;
  const [base,fragment]=path.split('#');
  return (base==='/portal/?practice=bank'?'/reading/':base.split('?')[0])+'?homework='+encodeURIComponent(key)+(fragment?'#'+fragment:'');
}

export function validBankDestination(path){
  if(path===defaultBankDestination)return true;
  if(typeof path!=='string'||path.length>750)return false;
  if(path.includes('?')){
    const context=/^([^?#]+)\?homework=(20\d\d-\d\d-\d\d(?:(?:%3[Aa]|:)weekend)?)(#.*)?$/.exec(path);
    if(!context||!validHomeworkKey(decodeURIComponent(context[2])))return false;
    path=context[1]+(context[3]||'');
  }
  const match=/^(\/reading\/(?:index\.html)?|\/writing\/simon\.html|\/speaking\/week\.html|\/vocab\/(?:weekly|zhenjing)\.html)(?:#((?:[a-zA-Z0-9._/:-]|%[a-fA-F0-9]{2})+))?$/.exec(path);
  if(!match)return false;
  if(!match[2])return true;
  try{
    const fragment=decodeURIComponent(match[2]);
    if(match[1].startsWith('/reading/')&&/^writing\/section\/(?:intro|body1|body2|conclusion|overview|detail1|detail2)\/(?:textbook:writing-topic-\d{3}-fulltask|w(?:9|10|11|12))$/.test(fragment))return true;
    if(/^[\p{L}\p{N} _./()（）·、-]+$/u.test(fragment))return true;
    return match[1].startsWith('/reading/')&&/^(speaking|writing)\/textbook:(speaking|writing|ideas)-[a-z0-9-]+$/i.test(fragment);
  }catch{return false;}
}

export function bankLoginDestination(search,hash){
  const params=new URLSearchParams(search);
  const practice=params.get('practice');
  let target='/reading/#library';
  if(practice==='bank')target='/reading/'+(hash||'#library');
  if(practice==='zhenjing')target='/vocab/zhenjing.html'+hash;
  if(practice==='speaking')target='/speaking/week.html';
  if(practice==='weekly-vocab')target='/vocab/weekly.html'+hash;
  if(params.get('writing')==='simon'){
    const item=params.get('item');
    target='/writing/simon.html'+(/^task[12](?:-\d{3})?$/.test(item||'')?'#'+item:'');
  }
  return validBankDestination(target)?withHomework(target,params.get('homework')):'/reading/#library';
}

export function classLoginLinks(search,hash,role='student'){
  const target=bankLoginDestination(search,hash);
  const query=new URLSearchParams({open:'bank',dest:target});
  const links=[['25-16','sls2516growth'],['25-S1/2','sls25s12growth']].map(([label,host])=>({
    label:label+(role==='teacher'?' 教师':' 学生'),href:'https://'+host+'.b-cdn.net/portal/?'+query
  }));
  if(role==='student'){
    const portal='https://sls2512growth.b-cdn.net/portal/';
    const knownHash=target.startsWith('/reading/')&&/^#(?:library|listening|speaking|writing|cambridge|mock|unit|drill)(?:\/[a-z0-9%./_-]+)?$/i.test(hash)&&hash.length<=251;
    links.push({label:'25-12 题库',href:portal+'?practice=bank'+(knownHash?hash:'#library')});
  }
  return links;
}

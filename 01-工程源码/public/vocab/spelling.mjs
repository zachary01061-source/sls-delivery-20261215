const clean=s=>String(s).normalize('NFKC').toLowerCase().trim();
// The source sometimes prints a shared headword only once across alternatives.
const expanded={
  'water / gas / electricity / telephone / laundry bill':['water bill','gas bill','electricity bill','telephone bill','laundry bill'],
  'urban/rural area':['urban area','rural area'],
  'hot/cold buffet':['hot buffet','cold buffet'],
  'entrance gate/hall':['entrance gate','entrance hall'],
  'fire gate/exit':['fire gate','fire exit'],
  'air conditioner / conditioning':['air conditioner','air conditioning'],
  'bed sheet/linen':['bed sheet','bed linen'],
  'comfortable clothes/trousers':['comfortable clothes','comfortable trousers'],
  'b&b (bed and breakfast)':['bed and breakfast','B&B'],
  'utility bills (water, electricity, phone, gas)':['utility bills'],
  'wheel (front, rear)':['wheel','front wheel','rear wheel'],
  'check(cheque)':['check','cheque'],
  'withdraw (withdrawal)':['withdraw','withdrawal'],
  'length/word limit':['length limit','word limit'],
  'oral / written test':['oral test','written test'],
  'current / back issue':['current issue','back issue'],
  'newspaper (local, national)':['newspaper','local newspaper','national newspaper'],
  'borrowing/loan period':['borrowing period','loan period'],
  'management team/ layers':['management team','management layers'],
  'hall(s)of residence':['hall of residence','halls of residence'],
  'baby sitter/baby-sitter':['baby sitter','baby-sitter','babysitter']
};
export function spokenForms(word){
  const text=String(word).normalize('NFKC').trim(),key=text.toLowerCase();
  if(Object.hasOwn(expanded,key))return expanded[key];
  if(/\((s|x|al)\)/i.test(text))return [text.replace(/\((s|x|al)\)/i,''),text.replace(/\((s|x|al)\)/i,'$1')];
  return text.split(/[/,=]/).map(s=>s.trim()).filter(Boolean);
}
const spellings=new Map();
for(const pair of [
  'neighbor neighbour','neighbors neighbours','neighborhood neighbourhood','center centre','theater theatre',
  'color colour','colors colours','behavior behaviour','favor favour','favorite favourite','flavor flavour',
  'labor labour','honor honour','liter litre','meter metre','fiber fibre','gray grey','tire tyre',
  'license licence','defense defence','offense offence','program programme','catalog catalogue','counselor counsellor',
  'traveled travelled','traveling travelling','traveler traveller','modeling modelling','labeled labelled',
  'organization organisation','organizations organisations','organize organise','organized organised','analyze analyse',
  'aluminum aluminium','jewelry jewellery','airplane aeroplane','specialize specialise','specialized specialised','pajamas pyjamas'
]){
  const [us,uk]=pair.split(' ');spellings.set(uk,us);
}
function spellingKey(s){
  return clean(s).normalize('NFKD').replace(/\p{M}/gu,'').replace(/&/g,' and ')
    .replace(/['‘’`’]/g,'').replace(/[\p{P}\s]+/gu,' ').trim().split(/\s+/)
    .map(w=>spellings.get(w)||w).join(' ');
}
export function matchesSpelling(answer,word){
  const actual=spellingKey(answer);
  if(!actual || !/[a-z]/i.test(actual))return false;
  return spokenForms(word).some(form=>{
    if(spellingKey(form)===actual)return true;
    return /[-‐‑]/.test(form)&&spellingKey(form.replace(/[-‐‑]/g,''))===actual;
  });
}
// These alternatives denote the same classroom concept in British or American English.
const equivalences=[
 ['flat','apartment'],['lift','elevator'],['car park','parking lot'],['dustbin','trash can','garbage can'],
 ['rubbish','garbage','trash'],['refrigerator','fridge'],['film','movie'],['pavement','sidewalk'],
 ['trainers','sneakers'],['mobile phone','cell phone'],['aeroplane','airplane'],['taxi','cab'],
 ['motorway','freeway'],['underground railway','subway'],['warehouse','storehouse']
];
const equivalents=new Map(equivalences.flatMap(group=>group.map(w=>[w,group])));
export function acceptsEnglish(answer,word,alternatives=[]) {
  if(typeof answer!=='string'||!answer.trim()||typeof word!=='string')return false;
  return [word,...alternatives].some(target=>matchesSpelling(answer,target)||
    (equivalents.get(clean(target))||[]).some(form=>matchesSpelling(answer,form)));
}
// Weekly recall accepts a target anywhere in the response, in any word order.
// Match whole words with multiplicity so "art" does not match "article".
export function weeklySpelling(answer,word,alternatives=[],recall=false){
  if(typeof answer!=='string'||typeof word!=='string'||!answer.trim())return false;
  const tokens=text=>spellingKey(text).match(/[a-z0-9]+/g)||[];
  const actual=new Map();
  for(const token of tokens(answer))actual.set(token,(actual.get(token)||0)+1);
  const covers=form=>{
    const words=tokens(form);
    if(!words.length||!words.some(w=>/[a-z]/.test(w)))return false;
    const remaining=new Map(actual);
    return words.every(w=>{
      const n=remaining.get(w)||0;
      if(n)remaining.set(w,n-1);
      return n>0;
    });
  };
  return [word,...alternatives].filter(v=>typeof v==='string'&&v.trim()).some(target=>
    spokenForms(target).some(form=>[form,...(recall?equivalents.get(clean(form))||[]:[])].some(value=>
      covers(value)||(/[-‐‑]/.test(value)&&covers(value.replace(/[-‐‑]/g,''))))));
}
export function spellingHint(target) {
  const term=spokenForms(target)[0]||target;
  const words=term.match(/[a-zA-Z]+/g)||[];
  return words.length===1 ? '首字母 '+words[0][0].toLowerCase()+'，共 '+words[0].length+' 个字母' :
    words.length?'首字母 '+words[0][0].toLowerCase()+'，共 '+words.length+' 个单词':'';
}
export function meaningKey(value){return clean(value).replace(/[.。；;，,、…\s]/gu,'');}

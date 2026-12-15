"""Generate the read-only catalogue from public question JSON. Python 3.9+, Node 22+."""
import csv, json, re, sys, subprocess
from collections import Counter, defaultdict
from html import escape,unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
here=Path(__file__).resolve().parent
root=here.parents[1]
src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'01-工程源码'
texts=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else here/'九分7补充转写.json'
dest=Path(sys.argv[3]).resolve() if len(sys.argv)>3 else root/'听阅重新导出'
dest.mkdir(exist_ok=True,parents=True)
def read(p):return json.loads(p.read_text(encoding="utf8"))
trans=read(texts)
cat=read(src/'public/reading/catalog.json')
labels=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import fs from 'node:fs'
import {groupProfile} from './practice-levels.mjs'
const out={};
for(const m of JSON.parse(fs.readFileSync("catalog.json"))){
 let p=JSON.parse(fs.readFileSync('..'+m.file))
 out[m.id]=p.groups.map(g=>groupProfile(g,p).label)
}
console.log(JSON.stringify(out))
"""],cwd=src/'public/reading'))
def dump(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def unique(arr):return list(dict.fromkeys(x for x in arr if x))
def join(arr,sep='\n'):return sep.join(unique(arr))
def clean_csv(x):
 if isinstance(x,str):
  assert len(x)<32767
  if x.lstrip().startswith(('=','+','-','@','＝','＋','－','＠')):return "'"+x
 return x
def out_csv(name,header,rows):
 with (dest/name).open('w',encoding='utf-8-sig',newline='') as fp:
  w=csv.writer(fp)
  w.writerow(header)
  for r in rows:
   assert len(r)==len(header)
   w.writerow([clean_csv(x) for x in r])
 with (dest/name).open(encoding='utf-8-sig',newline='') as fp:
  assert sum(1 for row in csv.reader(fp))==1+len(rows)
figures=set()
media=set()
def local(path):
 # The source file is AAC in an M4A container with an MP3 suffix.
 if path=='/media/listening/57a1c0b2-40bb-44d0-a5f1-46bd95ae1737.mp3':path=path[:-4]+'.m4a'
 assert '..' not in path and re.fullmatch(r'[A-Za-z0-9/_.:\-]+',path),path
 for k,v in (("https://sls-reading-zac.b-cdn.net/api/guest/cambridge/media/","03-配套资源/cambridge/"),
    ("/media/listening/","03-配套资源/listening/original/"),("/api/media/","03-配套资源/"),
    ("/reading/assets/restored-listening/","03-配套资源/listening/restored-listening/"),
    ("/reading/","01-工程源码/public/reading/"),("assets/","01-工程源码/public/reading/assets/")):
  if path.startswith(k):return v+path[len(k):]
 raise ValueError(path)
def fig(path):
 s=local(path);figures.add(s);return s
def img(s,alt='题目配图'):
 return '<img alt="'+escape(alt or '原题配图',quote=True)+'" src="../'+escape(s,quote=True)+'">'
class Fragment(HTMLParser):
 tags=set('p span strong br b td li tr em ul table tbody div h4 i th h3 h1 thead sup u hr ol h2'.split())
 def __init__(self,s):
  super().__init__(convert_charrefs=True);self.htm=[];self.parts=[];self.paths=[];self.feed(s);self.close()
 def handle_starttag(self,t,a):
  if t=='img':
   data=dict(a);s=fig(data['src']);self.paths.append(s);self.htm.append(img(s,data.get('alt')))
   return
  if t not in self.tags:return
  attrs=''.join(' '+k+'="'+v+'"' for k,v in a if k in ['rowspan','colspan'] and str(v).isdigit())
  self.htm.append('<'+t+attrs+'>')
  if t in ['p','div','h4','h3','h1','h2','br','tr','hr','li']:self.parts.append('\n')
  if t=='li':self.parts.append('• ')
 def handle_endtag(self,t):
  if t in self.tags and t not in ('br','hr'):self.htm.append('</'+t+'>')
  if t in ['td','th']:self.parts.append('  |  ')
  if t in ['p','tr','li','div','h1','h2','h3','h4']:self.parts.append('\n')
 def handle_data(self,s):self.htm.append(escape(s,quote=False));self.parts.append(s)
 @property
 def text(self):return '\n'.join(s.strip().removesuffix('  |') for s in ''.join(self.parts).splitlines() if s.strip())
 @property
 def html(self):return ''.join(self.htm)
mdimg=re.compile(r'!\[[^\]]*\]\(([^)]+)\)')
def plain(s):return unescape(mdimg.sub('',s).replace('**','').replace('\xa0',' ')).strip()
def with_images(s,imgs):
 return s+''.join(img(f) for f in unique(imgs))
def opts_for(q,g):
 if q.get('options'):return q['options']
 if g.get('options'):return g['options']
 return [{'value':s,'text':s} for s in {'tfng':['TRUE','FALSE','NOT GIVEN'],'ynng':['YES','NO','NOT GIVEN']}.get(g['type'],[])]
def pretty_opt(o):
 v,t=o['value'].strip(),plain(o['text'])
 return v + ('. '+t if t and t!=v else '')
def option_display(opts):
 pics=[];row=[]
 for o in opts:
  fr=Fragment(o.get('contentHtml',''));pics.extend(fr.paths);row.append(with_images(escape(pretty_opt(o)),fr.paths))
 return row,pics
def setlabel(q,d):
 if not q.get('setId'):return ''
 slots=d[q['setId']]
 if len(set(slots))==1:return '同题各空不重复'
 return '第 '+ '、'.join(map(str,slots))+' 题共用答案组，不能重复'
def groupanswers(qs):
 def val(q):return ' 或 '.join(q['answers'])
 if len(qs)==1:return val(qs[0])
 if all(q.get('setId') for q in qs) and len({frozenset(q['answers']) for q in qs})==1 and len(qs)==len(qs[0]['answers']):
  return ' + '.join(qs[0]['answers'])+'（顺序不限）'
 return '；'.join(f'{chr(97+i)}. '+val(q) for i,q in enumerate(qs))
def titlemeta(p,m):
 c=p.get('cambridge') or p.get('jfd6') or p.get('jfd7')
 if c:return ('剑桥雅思' if p.get('cambridge') else '九分达人听力')+str(c['volume'])+' · Test '+str(c['test'])
 if m.get('addedOn'):return str(m['addedOn'])+' 增补'
 return p['source']
def source(p,m):
 if p.get('cambridge'):return '剑桥雅思'
 if p.get('jfd6'):return '九分达人听力 6'
 if p.get('jfd7'):return '九分达人听力 7'
 if m.get('addedOn'):return '12 月 14 日增补'
 if m['type']=='synonym':return '同义替换'
 return '其他阅读与听力'
def only(x):return {k:v for k,v in x.items() if v not in ['',[],None,False]}
types={'reading':'阅读','listening':'听力','synonym':'同义替换'}
codes={'reading':'R','listening':'L','synonym':'S'}
cnt=Counter();part_cnt=Counter()
index=[];fulltext=[];answers=[];web=[];seen=set()
st={k:dict(units=0,questions=0,response_fields=0,grouped_marks=0,added_20261214_units=0,added_20261214_questions=0) for k in types}
rtypes=Counter()
for m in cat:
 pid,kind=m['id'],m['type']
 assert pid not in seen and re.fullmatch(r'[A-Za-z0-9_\-]+',pid)
 seen.add(pid)
 p=read(src/('public'+m['file']));assert p['id']==pid
 cnt[kind]+=1;part_cnt[(kind,m['part'])]+=1
 code=codes[kind]+str(cnt[kind]).zfill(3)
 title=m['title'];zh=m.get('titleCn','');section=types[kind];part=m['part'] if kind!='synonym' else ''
 root='01-工程源码/public'+m['file']
 audio=local(p['audio']['src']) if kind=='listening' else ''
 if audio:media.add(audio)
 note=''
 if p.get('articleHtml'):html=p['articleHtml'];texttype='阅读原文'
 elif p.get('transcriptHtml'):
  html=p['transcriptHtml'];texttype='听力原文（图片）' if p.get('jfd6') else '听力原文'
 elif p.get('jfd7'):
  assert pid in trans
  note='补充转写稿，供听音核对，非站内原文'
  html=''.join('<p>'+escape(s)+'</p>' for s in trans[pid].splitlines() if s.strip());texttype='听力补充转写'
 else:
  assert kind=='synonym';html=''.join('<p>'+escape(z['text'])+'</p>' for z in p['paragraphs']);texttype='练习说明'
 body=Fragment(html)
 assert body.text or body.paths
 rtypes[texttype]+=1
 fulltext.append([code,section,part,title,zh,texttype,body.text,'\n'.join(body.paths),note,audio,pid,root])
 markup=body.html
 if kind=='listening':
  markup=re.sub(r'<p>(\d\d):(\d\d):(\d\d),(\d\d\d)</p>',lambda m:'<button class="stamp" data-time="'+str(int(m[1])*3600+int(m[2])*60+int(m[3])+int(m[4])/1000)+'" title="从这里播放">'+m[2]+':'+m[3]+'</button>',markup)
 setnums=defaultdict(list)
 for g in p['groups']:
  for q in g['questions']:
   if q.get('setId'):setnums[q['setId']].append(q['sourceSlot'])
 groups=[];marks=[];fields=[];unitpics=body.paths.copy()
 for gi,g in enumerate(p['groups']):
  label=labels[pid][gi];inst=plain(g['instruction']);ctx=Fragment(g.get('contextHtml',''))
  giimages=unique([fig(s) for s in g.get('images',[]) + ([g['image']] if g.get('image') else []) +mdimg.findall(g['instruction'])])
  grouping=defaultdict(list)
  for q in g['questions']:
   assert q['answers'] and q['prompt'].strip()
   grouping[q.get('scoreTogether') or str(q['id'])].append(q)
  qq=[]
  all_opts=[opts_for(q,g) for q in g['questions']]
  common=all_opts[0] if all(o==all_opts[0] for o in all_opts) else []
  table,opics=option_display(common)
  for xs in grouping.values():
   a=xs[0];num=a.get('sourceSlot',a['id'])
   assert all(q.get('sourceSlot',q['id'])==num for q in xs)
   fields.extend(q['id'] for q in xs);marks.append(num)
   prompt=join([plain(q['prompt']) for q in xs])
   imgs=unique([f for q in xs for f in Fragment(q.get('promptHtml','')).paths]+[fig(s) for q in xs for s in mdimg.findall(q['prompt'])])
   ops=opts_for(a,g);options,op_imgs=option_display(ops)
   op_text='\n'.join(pretty_opt(o) for o in ops)
   evidence=join([((str(ev['paragraph'])+' · ') if ev.get('paragraph') else '')+ev.get('quote','') for q in xs for ev in [q.get('evidence') or {}]])
   exp=join([q.get('explanation') for q in xs]);hints=join([(q.get('directionHint') or {}).get(k) for q in xs for k in ('first','second')])
   pairs=join([o['question']+' → '+o['article'] for q in xs for o in q.get('keywordPairs',[])],'  |  ')
   ans=groupanswers(xs);rule=setlabel(a,setnums)
   allpics=unique(ctx.paths+giimages+imgs+op_imgs);unitpics.extend(allpics)
   answers.append([code,section,part,title,zh,num,label,prompt,ans,rule,op_text,inst,g.get('heading',''),ctx.text,join(allpics),evidence,exp,hints,pairs,len(xs),'、'.join(str(q['id']) for q in xs),pid,root])
   qq.append(only(dict(n=num,p=prompt,a=ans,r=rule,o=options if not common else [],e=evidence,x=exp,h=hints,k=pairs,i=with_images('',imgs))))
  groups.append(only(dict(l=label,t=inst,b=g.get('heading'),c=with_images(ctx.html,giimages),o=table,q=qq)))
 assert len(marks)==len(set(marks))==m['questionCount']
 assert len(fields)==len(set(fields))
 srcname=titlemeta(p,m);skills=unique(labels[pid])
 index.append([code,section,part,title,zh,srcname,len(marks),len(fields),'、'.join(skills),m.get('addedOn',''),texttype,audio,join(unitpics),root,pid])
 t=st[kind];t['units']+=1;t['questions']+=len(marks);t['response_fields']+=len(fields);t['grouped_marks']+=len(fields)-len(marks)
 if m.get('addedOn')=='2026-12-14':t['added_20261214_units']+=1;t['added_20261214_questions']+=len(marks)
 web.append(only(dict(id=pid,k=code,s=section,p=part,t=title,z=zh,b=srcname,u=source(p,m),n=len(marks),y=skills,f=root,a=audio,w=texttype,m=note,v=markup,g=groups)))
out_csv('听阅分篇目录.csv','编号 科目 Part 标题 中文标题 来源与卷次 题数 作答栏数 题型 增补日期 原文类型 音频路径 插图路径 原题JSON路径 单元ID'.split(),index)
out_csv('听阅逐题与答案.csv','编号 科目 Part 标题 中文标题 原题号 题型 题干 参考答案 作答规则 选项 题组说明 题组标题 题组材料 题组与题目配图 原文依据 解析 提示 同义表达 作答栏数 栏位ID 单元ID 原题JSON路径'.split(),answers)
out_csv('听阅原文.csv','编号 科目 Part 标题 中文标题 原文类型 原文或练习说明 原文插图路径 备注 音频路径 单元ID 原题JSON路径'.split(),fulltext)
stat=dict(subjects=st,total={k:sum(x[k] for x in st.values()) for k in st['reading']},parts={types[k]+' '+str(p):v for (k,p),v in sorted(part_cnt.items()) if k!='synonym'},materials=dict(rtypes),audio_paths=len(media),image_paths=len(figures))
print(stat,flush=True)
(dest/'听阅统计.json').write_text(json.dumps(stat,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
(dest/'paths.json').write_text(dump(sorted(set([r[-2] for r in index])|media|figures)))
template=(here/'reader.html').read_text(encoding='utf8')
inline=dump(web).replace('</script','<\\/script').replace('<!--','\\u003c!--')
assert not re.search(r'</script',inline,re.I)
(dest/'听阅题库.html').write_text(template.replace('/*UNITS*/',inline),encoding='utf8')

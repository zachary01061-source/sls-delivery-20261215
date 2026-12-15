// Question sheets receive prompt fields only. The work area may also contain a student's submission.
const sheetId='teacher-prompt-sheet',preview='teacher-prompt-preview';
function node(tag,text){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  return el;
}
function controls(){
  if(document.querySelector('style[data-prompt-style]'))return;
  const style=node('style');style.dataset.promptStyle='';
  style.textContent=`
    #teacher-prompt-sheet{display:none}
    #teacher-prompt-sheet article{max-width:780px;width:auto;margin:auto;padding:28px 20px;color:#182c25;background:white;font:16px/1.65 system-ui,sans-serif}
    #teacher-prompt-sheet h1{font-size:26px;margin:0 0 1em}
    #teacher-prompt-sheet h2{font-size:18px;margin:1.4em 0 .5em}
    #teacher-prompt-sheet p,#teacher-prompt-sheet li{white-space:pre-line;overflow-wrap:anywhere}
    #teacher-prompt-sheet li+li{margin-top:.45em}
    #teacher-prompt-sheet img{display:block;width:auto;max-width:100%;height:auto;max-height:220mm;object-fit:contain;margin:1em auto}
    #teacher-prompt-sheet .prompt-actions{max-width:780px;margin:0 auto;display:flex;gap:.75rem;padding:14px 20px}
    #teacher-prompt-sheet button,button[data-prompt-print]{font:inherit;cursor:pointer;color:#174e3c;background:white;border:1px solid #a9bcb0;border-radius:6px;padding:6px 12px}
    @media screen {
      html:has(body.teacher-prompt-preview),body.teacher-prompt-preview{display:block!important;height:auto!important;min-height:100%;overflow:visible!important;background:white}
      body.teacher-prompt-preview > :not(#teacher-prompt-sheet){display:none!important}
      body.teacher-prompt-preview > #teacher-prompt-sheet{display:block}
    }
    @media print {
      html:has([data-prompt-print]),body:has([data-prompt-print]){width:auto!important;height:auto!important;min-height:0!important;overflow:visible!important;display:block!important;background:white!important}
      body:has([data-prompt-print]) > :not(#teacher-prompt-sheet){display:none!important}
      body:has([data-prompt-print]) > #teacher-prompt-sheet{display:block!important}
      #teacher-prompt-sheet article{padding:0;max-width:none;font-size:11.5pt}#teacher-prompt-sheet h2{break-after:avoid}#teacher-prompt-sheet img{break-inside:avoid}
      #teacher-prompt-sheet .prompt-actions{display:none!important}
    }`;
  document.head.append(style);
  window.addEventListener('hashchange',()=>document.body.classList.remove(preview));
}
export function attachPromptPrint(target,{title,sections,image}){
  if(!target)return;
  controls();
  document.getElementById(sheetId)?.remove();
  const sheet=node('div'),article=node('article'),open=node('button','完整题面 / 打印');
  sheet.id=sheetId;open.type='button';open.dataset.promptPrint='';target.append(open);
  const bar=node('div'),back=node('button','返回题目'),print=node('button','打印 / 存为 PDF');
  bar.className='prompt-actions';back.type=print.type='button';bar.append(back,print);sheet.append(bar,article);
  article.append(node('h1',title));
  for(const block of sections){
    if(block.title)article.append(node('h2',block.title));
    for(const text of block.paragraphs||[])if(text)article.append(node('p',text));
    if(block.questions?.length){
      const list=node('ol');
      for(const text of block.questions)list.append(node('li',text));
      article.append(list);
    }
  }
  if(image?.src){
    const img=node('img');img.alt=image.title||'题目图表';img.src=image.src;article.append(img);
  }
  document.body.append(sheet);
  let priorScroll=0;
  open.onclick=()=>{priorScroll=window.scrollY;document.body.classList.add(preview);window.scrollTo(0,0);back.focus();};
  back.onclick=()=>{document.body.classList.remove(preview);open.focus({preventScroll:true});window.scrollTo(0,priorScroll);};
  print.onclick=async()=>{
    const img=article.querySelector('img');
    if(img){try{await img.decode();}catch{print.textContent='图表未加载，点击重试';img.src=image.src;return;}}
    window.print();
  };
}

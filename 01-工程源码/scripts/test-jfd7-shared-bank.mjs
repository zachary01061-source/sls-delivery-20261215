import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {jfdCatalog,jfdPartReady,jfdTestReady,jfdSelection,createJfdUI} from '../public/reading/jfd-catalog.mjs';
import {questionsOf} from '../public/reading/core.mjs';
import {paperMarkCount} from '../public/reading/question-marks.mjs';
import {paperGroups} from '../public/reading/paper-groups.mjs';
import {gapPlan,fillGapTokens,sourceNumber} from '../public/reading/gap-layout.mjs';
import {examFeedback} from '../public/reading/exam-feedback.mjs';
import {resolvePracticeRoute} from '../public/reading/entry-flow.mjs';

const readingRoot=new URL('../public/reading/',import.meta.url);
const json=async path=>JSON.parse(await readFile(new URL(path,readingRoot),'utf8'));
const index=await json('data/listening/index.json'),catalog=await json('catalog.json');
const entries=index.passages.filter(row=>row.jfd7?.volume===7);
assert.equal(entries.length,24);
assert.equal(new Set(index.passages.map(row=>row.id)).size,index.passages.length);
const catalogById=new Map(catalog.map(row=>[row.id,row]));
let gaps=0,tables=0,maps=0,parts=0;
const papers=[];
for(const meta of entries){
  assert(jfdPartReady(meta));
  assert.equal(meta.file,`data/listening/passages/${meta.id}.json`);
  const paper=await json(meta.file);papers.push(paper);
  const catalogRow=catalogById.get(meta.id);
  assert.equal(catalogRow?.type,'listening');
  assert.equal(catalogRow.file,'/reading/'+meta.file);
  assert.equal(catalogRow.url,'/reading/index.html#unit/'+meta.id);
  assert.deepEqual(catalogRow.jfd7,meta.jfd7);
  assert.equal(paper.id,meta.id);
  assert.equal(paperMarkCount(paper),10);
  assert.equal(paper.audio.src,`/api/media/listening/jiufendaren7/jfd7-test-${meta.jfd7.test}-part-${meta.part}.mp3`);
  assert.equal(paper.audio.src,meta.audio.src);
  assert.equal(paper.transcriptAvailable,false);
  assert.equal(paper.sourcePdfSha256,'872f64f6c09fae657653853e18acb0783375d11a8d8274d8f143971c28363b59');
  const rows=questionsOf([paper]);
  assert.deepEqual(rows.map(row=>row.question.id),Array.from({length:10},(_,i)=>i+1));
  assert.deepEqual(rows.map(row=>row.displayNumber),Array.from({length:10},(_,i)=>(paper.part-1)*10+i+1));
  const blocks=paperGroups(paper,rows);
  assert.equal(blocks.flatMap(block=>block.pieces).flatMap(piece=>piece.rows).length,10);
  for(const {group,rows:own} of blocks.flatMap(block=>block.pieces)){
    if(group.type==='text'){
      const plan=gapPlan(group);
      assert(plan?.length,`${paper.id}/${group.id} needs a native inline-gap plan`);
      const slots=[];
      for(const part of plan)fillGapTokens(part.template,n=>{slots.push(n);return '[answer]';});
      assert.deepEqual(slots,own.map(row=>sourceNumber(row.question)));
      assert.equal(new Set(slots).size,slots.length);
      gaps+=slots.length;
      if(group.sourceType==='table_fill'){
        assert(plan.some(part=>part.html&&part.template.includes('<table')));
        tables++;
      }
    }
    if(group.sourceType==='map'){
      assert.equal(group.paperMap,'map');
      assert(group.options.length>=7);
      assert(group.options.every(option=>option.value===option.text));
      assert((await readFile(new URL(group.image,readingRoot))).length>10000);
      maps++;
    }
  }
  parts++;
}
assert.equal(gaps,126);assert.equal(tables,4);assert.equal(maps,2);

const books=jfdCatalog(index.passages),book=books.find(row=>row.volume===7);
assert.equal(book.tests.length,6);
assert(book.tests.every(jfdTestReady));
assert.equal(jfdSelection(books,'jfd/7/6').test.test,6);
assert.equal(jfdSelection(books,'jfd/99/1').book,null);
assert.equal(jfdSelection(books,'jfd/7/99').test,null);
assert.equal(jfdSelection(books,'jfd/7/1/unexpected').test,null);
assert.equal(jfdTestReady({parts:book.tests[0].parts.slice(1)}),false);
assert.equal(jfdPartReady({...entries[0],audioStatus:'pending'}),false);
assert.throws(()=>jfdCatalog([...entries,entries[0]]),/编号不一致/);
assert.equal(resolvePracticeRoute('jfd/7/1'),'jfd/7/1');

let html='',click,startCalls=[];
const button={isConnected:true,disabled:false,textContent:'',addEventListener(name,handler){if(name==='click')click=handler;}};
const view={querySelector:selector=>selector==='[data-jfd-start]'?button:null};
const priorDocument=globalThis.document;
globalThis.document={querySelector:selector=>selector==='link[data-jfd-catalog-style]'?{}:selector==='[data-jfd-catalog]'?view:null};
try{
  const ui=createJfdUI({getEntries:()=>index.passages,shell:value=>html=value,icon:()=>'',resumeBar:()=>'',startExam:async(...args)=>startCalls.push(args)});
  ui.render('jfd/7/1');
  assert(html.includes('九分达人 7 · Test 1'));
  for(const meta of book.tests[0].parts)assert(html.includes('#unit/'+meta.id));
  assert(!html.includes('sls-reading-zac'));
  await click({currentTarget:button});
  assert.deepEqual(startCalls,[[book.tests[0].parts.map(row=>row.id),'mock']]);
  const oldClick=click;
  ui.destroy();await oldClick({currentTarget:button});
  assert.equal(startCalls.length,1);
  ui.render('jfd/99/1');
  assert(html.includes('这套题目暂未收录'));
  assert(!html.includes('data-jfd-start'));
  ui.destroy();
}finally{globalThis.document=priorDocument;}

const app=await readFile(new URL('app.js',readingRoot),'utf8');
const helpers=['renderReview','listeningReview'].map(name=>app.split('\n').find(line=>line.startsWith(`function ${name}(`))).join('\n');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const context=vm.createContext({esc,rich:String,plainPaperText:String,icon:()=>'',examFeedback,questionNumber:row=>row.displayNumber,mappedText:value=>value,withoutRepeatedQuestionPrefix:value=>value,optionText:(row,value)=>value,audioSource:paper=>paper.audio?.src||'',article:paper=>paper.transcriptHtml||'<p>Provided transcript</p>',result:{passages:papers}});
vm.runInContext(helpers,context);
for(const paper of papers){
  assert(!/听力原文|原文定位/.test(context.listeningReview(paper)));
  for(const row of questionsOf([paper])){
    const output=context.renderReview({...row,actual:'wrong',correct:false,pending:false,tooLong:false,duplicate:false});
    assert(!/听力原文|原文定位|展开原文/.test(output));
  }
}
const ordinary={...papers[0],transcriptAvailable:true,transcriptHtml:'<p>Actual transcript</p>'};
assert(context.listeningReview(ordinary).includes('查看听力原文'));
assert(context.listeningReview(ordinary).includes('Actual transcript'));
await readFile(new URL('jfd-catalog.css',readingRoot));
console.log(`Shared JFD7 bank: ${parts} native Parts, ${gaps} inline gaps, ${tables} tables, ${maps} native maps; unit links, six full-Test selections, unavailable-book handling and transcript-aware review verified.`);

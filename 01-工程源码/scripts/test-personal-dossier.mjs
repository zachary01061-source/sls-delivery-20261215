import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDossierModel,renderDossierCard,renderDossierDirectory,renderDossierCover} from '../public/portal/personal-dossier.mjs';
import {pathways} from '../public/portal/pathway-catalog.mjs';

const base={names:['学生甲','学生乙'],history:[],events:[],catalog:[],targetsData:{profiles:{学生甲:{target:null,exams:[]},学生乙:{target:7,exams:[]}}}};
const reading={id:'reading-one',name:'学生甲',kind:'attempt',type:'reading',unitId:'reading-one',title:'阅读新题',correct:7,total:13,
  createdAt:'2026-12-01T02:00:00Z',items:[{skill:'段落信息匹配',correct:false,answer:'A',expected:'B'},{skill:'段落信息匹配',correct:true,answer:'C',expected:'C'}]};

test('unregistered targets remain unset and no default 6.5 becomes a personal goal',()=>{
  const model=buildDossierModel(base,'学生甲');
  assert.equal(model.target,null);assert.equal(model.number,'01');assert.equal(model.latest,null);assert.equal(model.focus,null);
  const card=renderDossierCard(base,'学生甲');
  assert.match(card,/待设定/);assert.doesNotMatch(card,/6\.5/);
  assert.equal(buildDossierModel(base,'学生乙').target,7);
});

test('card reuses actual record title, date, raw score and known question performance',()=>{
  const data={...base,events:[reading]};
  const model=buildDossierModel(data,'学生甲');
  assert.equal(model.latest.title,'阅读新题');assert.equal(model.latest.date,'2026-12-01');assert.match(model.latest.result,/7 \/ 13 题/);
  assert.match(model.focus.label,/段落信息匹配/);assert.equal(model.focus.detail,'已判 2 题，答对 1 题。');
  assert.match(renderDossierCard(data,'学生甲'),/data-student="学生甲"/);
  assert.match(renderDossierCard(data,'学生甲'),/练习建议/);
});

test('rubric focus uses a published applicable four-criterion score, not a draft',()=>{
  const rubric={id:'writing-one',name:'学生甲',kind:'attempt',type:'writing',title:'图书馆作文',createdAt:'2026-12-05T02:00:00Z',submissionText:'An essay.',
    marking:{status:'completed',source:'teacher',publishedAt:'2026-12-05T03:00:00Z',overall:6,criteria:[
      {name:'TR',score:6},{name:'CC',score:6},{name:'LR',score:5.5},{name:'GRA',score:6.5}]}};
  const model=buildDossierModel({...base,events:[reading,rubric]},'学生甲');
  assert.equal(model.focus.kind,'rubric');assert.match(model.focus.label,/词汇资源/);assert.match(model.focus.detail,/5\.5/);
  const draft={...rubric,marking:{...rubric.marking,status:'draft'}};
  const draftModel=buildDossierModel({...base,events:[draft]},'学生甲');
  assert.equal(draftModel.focus,null);
});

test('pathway completion is described as the learner marking a stage',()=>{
  const route=pathways.find(p=>p.stages.length);
  const pathwayData={profiles:{学生甲:{routeId:route.id,version:1,history:[{action:'progress',routeId:route.id,stageId:route.stages[0].id,status:'done',createdAt:'2026-12-01T02:00:00Z'}]}}};
  const model=buildDossierModel(base,'学生甲',{pathwayData});
  assert.equal(model.pathway.title,route.title);assert.equal(model.pathway.done,1);
  const html=renderDossierCard(base,'学生甲',{pathwayData});
  assert.match(html,/本人已标记 1 \/ /);assert.doesNotMatch(html,/审核通过|录取/);
});

test('directory and cover support existing navigation without creating hash links',()=>{
  assert.match(renderDossierDirectory(base,[]),/^<div class="dossier-grid">/);
  assert.match(renderDossierDirectory(base,[]),/没有找到这名学生/);
  const cover=renderDossierCover(base,'学生乙',{teacher:true});
  for(const key of ['goal','training','feedback','results','pathway','records'])assert.match(cover,new RegExp('data-dossier-jump="dossier-'+key+'"'));
  assert.doesNotMatch(cover,/href="#/);assert.match(cover,/林国荣学校/);assert.match(cover,/档案 02/);
});

test('rendering escapes text and leaves source records unchanged',()=>{
  const data={...base,events:[{...reading,title:'<img src=x onerror=alert(1)>'}]};
  const original=JSON.stringify(data);
  const html=renderDossierCard(data,'学生甲');
  assert.match(html,/&lt;img src=x/);assert.doesNotMatch(html,/<img src=x/);assert.equal(JSON.stringify(data),original);
});

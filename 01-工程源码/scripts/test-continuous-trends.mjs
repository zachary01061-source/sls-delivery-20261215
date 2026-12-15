import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPaperTrend} from '../public/portal/paper-trend.mjs';
import {gradeTrendSheets} from '../public/portal/grade-trends.mjs';
import {writeTrendWorkbook} from '../public/portal/trend-xlsx.mjs';
import {unzipSync} from '../public/portal/zip.mjs';

const pupil='学生甲';
const grade=(band,basis='分段预估')=>({band,basis,label:band.toFixed(1),subject:'listening',method:'依据本次答对题数作课堂参考估分。'});
function observation(id,total,mean,median,personal,format,basis='分段预估'){
  const date='2026-12-0'+id;
  const own={value:personal,date,stamp:date+'T02:00:00Z',grade:grade(6,basis),result:{unitId:'unit-'+id,total,correct:personal,type:'listening'}};
  return {date,stamp:own.stamp,format,own,group:{id:'paper-'+id,title:'练习 '+id,sort:date,series:'listening-count',unit:'题',total,mean,median,
    meanGrade:grade(5,basis),medianGrade:grade(5.5,basis),n:6,rows:new Map([[pupil,own]])}};
}
function observations(){
  return [observation(1,10,5.5,6,7,'part1-10'),observation(2,20,12.9,13,15,'part1-20'),
    observation(3,10,6.32,7,8,'part4-10','课堂参考估分'),observation(4,39,21.9,21,24,'','参考换算')];
}
function connections(html,color){
  return [...html.matchAll(/<line class="paper-connection"[^>]*\/>/g)].map(m=>m[0]).filter(line=>line.includes('stroke="'+color+'"'));
}
function assertConnected(html,color,count,dash){
  const lines=connections(html,color);
  assert.equal(lines.length,count);
  for(const [i,line] of lines.entries()){
    assert.ok(line.includes('stroke-dasharray="'+dash+'"'));
    if(i)assert.equal(/x1="([^"]+)"/.exec(line)[1],/x2="([^"]+)"/.exec(lines[i-1])[1]);
  }
}

test('class and personal raw curves connect every recorded point across totals and formats',()=>{
  const points=observations();
  for(const name of ['',pupil]){
    const html=renderPaperTrend(points,name,'','raw','paper-3',22,'听力');
    assertConnected(html,'#196c56',3,'');
    assertConnected(html,'#9a631d',3,'7 4');
    if(name)assertConnected(html,'#315ea2',3,'');
    for(const id of [1,2,3,4]){
      assert.match(html,new RegExp('data-paper-point="paper-'+id+'"'));
      assert.match(html,new RegExp('第 '+id+' 次'));
    }
    assert.match(html,/data-paper-point="paper-3"[^>]*aria-pressed="true"/);
    assert.match(html,/5\.5 \/ 10 题/);
    assert.match(html,/12\.9 \/ 20 题/);
    assert.match(html,/21\.9 \/ 39 题/);
    assert.match(html,/不同题数的高低变化需结合总题数判断/);
    assert.doesNotMatch(html,/题数线只连接相邻的同规格训练|NaN/);
  }
});

test('band curves cross missing estimates without zero points and show the selected estimate method',()=>{
  const points=observations();
  points[1].group.meanGrade=null;
  points[1].group.medianGrade=null;
  points[1].own.grade=null;
  const html=renderPaperTrend(points,pupil,'','band','paper-3',22,'听力');
  assertConnected(html,'#196c56',2,'');
  assertConnected(html,'#9a631d',2,'7 4');
  assertConnected(html,'#315ea2',2,'');
  const svg=html.match(/<svg\b[\s\S]*?<\/svg>/)[0];
  assert.equal([...svg.matchAll(/<circle\b/g)].length,6);
  assert.doesNotMatch(svg,/data-paper-point="paper-2"/);
  assert.match(html,/课堂参考估分 6\.0 分/);
  assert.match(html,/依据本次答对题数作课堂参考估分/);
  assert.match(html,/缺失估分不补零/);
});

test('Excel exports retain lines across formats and span missing grades while cells stay blank',()=>{
  const names=[pupil,...Array.from({length:5},(_,i)=>'同学'+i)];
  const history=[1,2,3].flatMap(day=>names.filter(name=>day!==2||name!==pupil).map((name,i)=>({
    id:day+'-'+name,name,type:'reading',unitId:'exercise-'+day,title:'阅读练习 '+day,
    trainingDate:'2026-12-0'+day,createdAt:'2026-12-0'+day+'T02:00:00Z',total:10,correct:5+i%5
  })));
  const sheets=gradeTrendSheets({data:{names,history,events:[],catalog:[]},student:pupil,filter:{series:'reading-count',axis:'raw'}});
  const sheet=sheets.find(s=>s.charts?.length);
  assert.ok(sheet);
  assert.equal(sheet.charts.length,1);
  assert.equal(sheet.charts[0].connectGaps,true);
  assert.notEqual(sheet.charts[0].pointsOnly,true);
  const personal=sheet.columns.findIndex(c=>c.label===pupil+'成绩');
  assert.equal(sheet.rows[1][personal],null);
  const files=unzipSync(writeTrendWorkbook([sheet]));
  const chart=new TextDecoder().decode(files['xl/charts/chart1.xml']);
  assert.match(chart,/<c:dispBlanksAs val="span"\/>/);
  assert.doesNotMatch(chart,/<a:noFill\/>/);
  const personalSeries=chart.match(/<c:ser>[\s\S]*?<\/c:ser>/)[0];
  const values=personalSeries.match(/<c:numCache>[\s\S]*?<\/c:numCache>/)[0];
  assert.match(values,/<c:pt idx="0">/);
  assert.match(values,/<c:pt idx="2">/);
  assert.doesNotMatch(values,/<c:pt idx="1">/);
});

test('classroom reference exports distinguish a complete paper from proportionally scaled practice',()=>{
  const names=[pupil,...Array.from({length:4},(_,i)=>'同学'+i)];
  const papers=[
    {type:'reading',total:40,correct:37,title:'A卷 · 冥王星、睡眠与语言起源',sourceDetail:'课堂阅读测评',full:true,method:/本次 A 卷共 40 题/},
    {type:'reading',total:39,correct:35,title:'B卷 · 悉尼歌剧院、骆驼与名片',sourceDetail:'课堂阅读测评',full:false,method:/原始成绩和正确率仍以 39 题为分母/},
    {type:'listening',total:20,correct:17,title:'P1 Accommodation on Po Shan island + P4 Public monument assignment',sourceDetail:'课堂听力训练',full:false,method:/P4 难度较高/}
  ];
  for(const [i,paper] of papers.entries()){
    const events=names.map(name=>({...paper,id:'reference-'+i+'-'+name,name,kind:'attempt',unitId:'reference-'+i,offline:true,
      trainingDate:'2026-12-09',createdAt:'2026-12-09T02:00:00Z'}));
    for(const student of ['',pupil])for(const axis of ['raw','band']){
      const sheets=gradeTrendSheets({data:{names,history:[],events,catalog:[]},student,filter:{series:paper.type+'-count',axis}});
      const sheet=sheets.find(s=>s.charts?.length);
      assert.ok(sheet,paper.title+' '+student+' '+axis);
      const value=label=>sheet.rows[0][sheet.columns.findIndex(c=>c.label===label)];
      assert.match(value('得分依据'),/课堂参考估分/);
      assert.match(value('得分依据'),paper.method);
      assert.match(sheet.summary,paper.method);
      if(paper.full){
        assert.equal(value('校内整卷参考线（题）'),30);
        assert.ok(Number.isFinite(value('本卷 6.5 参考门槛（题）')));
        assert.equal(value('分段模型预计整卷答对（题）'),null);
        assert.doesNotMatch(sheet.summary,/按比例等值|分段模型预计整卷/);
      }else{
        assert.equal(value('校内整卷参考线（题）'),null);
        assert.equal(value('本卷 6.5 参考门槛（题）'),null);
        assert.equal(value('预估或等值答对（/40题）'),paper.correct*40/paper.total);
        assert.match(sheet.summary,/按比例等值/);
        assert.doesNotMatch(sheet.summary,/分段模型预计整卷/);
      }
    }
  }
});

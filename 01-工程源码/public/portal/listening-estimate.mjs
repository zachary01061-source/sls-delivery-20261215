// Phakiti (2016), IELTS Research Reports Online Series 6, tables 18–19.
// One simulated listening form, 376 adults. Section 1 had 9 scored items after
// one item was excluded. All study percentages below are expressed on a 0–10 scale.
const means=[6.318,4.566,5.819,3.223];
const sd=[2.233,2.277,2.737,2.059];
const differences=[
  [0,2.277,2.536,2.330],
  [2.277,0,2.247,2.127],
  [2.536,2.247,0,2.302],
  [2.330,2.127,2.302,0]
];
const covariance=sd.map((a,i)=>sd.map((b,j)=>(a*a+b*b-differences[i][j]**2)/2));

// Solve the positive-definite observed-section covariance system (at most 3x3).
function regressionWeights(matrix, target){
  const a=matrix.map((row,i)=>[...row,target[i]]);
  const n=a.length;
  for(let col=0;col<n;col++){
    const pivot=a[col][col];
    for(let j=col;j<=n;j++)a[col][j]/=pivot;
    for(let i=0;i<n;i++){
      if(i===col)continue;
      const factor=a[i][col];
      for(let j=col;j<=n;j++)a[i][j]-=factor*a[col][j];
    }
  }
  return a.map(row=>row[n]);
}

export const listeningStudySource='https://ielts.org/cdn/Research/test-takers-performance-appraisals-appraisal-calibration-state-trait-strategy-use-and-state-trait-ielts-listening-difficulty-phakiti-2016.pdf';

// Callers supply completed, identified sections only. Two explicitly identified
// Part 1 practice scores measure the same section and contribute at most 10 marks.
export function estimateListeningSections(sections,classStatistic=false){
  const validCorrect=classStatistic?Number.isFinite:Number.isInteger;
  if(!Array.isArray(sections)||!sections.length)return null;
  const evidence=new Map();
  for(const entry of sections){
    if(!entry||entry.pending||!Number.isInteger(entry.part)||entry.part<1||entry.part>4||
       !validCorrect(entry.correct)||!Number.isInteger(entry.total)||entry.total<1||entry.total>=40||
       entry.correct<0||entry.correct>entry.total)return null;
    const isRepeated=entry.repeatPart1Count===2 && entry.part===1 && entry.total===20;
    if(entry.repeatPart1Count!=null&&!isRepeated)return null;
    if(entry.total!==10 && !isRepeated && entry.verifiedSection!==true)return null;
    const section=entry.part-1,prior=evidence.get(section);
    if(prior && (section!==0 || prior.count>1 || isRepeated))return null;
    evidence.set(section,{correct:(prior?.correct??0)+entry.correct,total:(prior?.total??0)+entry.total,count:(prior?.count??0)+(isRepeated?2:1)});
  }
  const known=[...evidence.keys()].sort(),missing=[0,1,2,3].filter(i=>!evidence.has(i));
  if(!missing.length)return null;
  const observed=known.map(i=>{const row=evidence.get(i);return 10*row.correct/row.total;});
  const observedTotal=observed.reduce((a,b)=>a+b,0);
  const cross=known.map(i=>missing.reduce((sum,j)=>sum+covariance[i][j],0));
  const weights=regressionWeights(known.map(i=>known.map(j=>covariance[i][j])),cross);
  const missingMean=missing.reduce((sum,j)=>sum+means[j],0);
  const predicted=observedTotal+missingMean+weights.reduce((sum,w,i)=>sum+w*(observed[i]-means[known[i]]),0);
  const missingVariance=missing.reduce((sum,i)=>sum+missing.reduce((s,j)=>s+covariance[i][j],0),0);
  const residual=Math.sqrt(Math.max(0,missingVariance-weights.reduce((sum,w,i)=>sum+w*cross[i],0)));
  // This central span describes model residual variation; its individual coverage
  // has not been validated in this class, across forms, or for school-age learners.
  const margin=1.28*residual;
  const possible=raw=>Math.round(Math.max(observedTotal,Math.min(observedTotal+10*missing.length,raw)));
  return {raw40:possible(predicted),lowRaw:possible(predicted-margin),highRaw:possible(predicted+margin)};
}

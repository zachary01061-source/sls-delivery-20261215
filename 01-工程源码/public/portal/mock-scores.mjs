import {isExcludedBand} from './result-policy.mjs';
export const mockSubjects=['listening','reading','writing','speaking'];
export function mockScores(exam){
  const validSections=Object.fromEntries(mockSubjects.map(key=>{
    const value=exam[key];
    return [key,Number.isFinite(value)&&value>=0&&value<=9&&Number.isInteger(value*2)&&!isExcludedBand(value)?value:null];
  }));
  const complete=mockSubjects.every(key=>validSections[key]!==null);
  const average=complete?mockSubjects.reduce((sum,key)=>sum+validSections[key],0)/4:null;
  return {validSections,average,overall:average===null?null:Math.round(average*2)/2};
}

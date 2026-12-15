export function singleRange(raw:string,size:number) {
  const match=/^bytes=(\d*)-(\d*)$/.exec(raw);
  if (!match || (!match[1]&&!match[2])) return null;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size) return null;
  return {offset:start,length:end-start+1};
}

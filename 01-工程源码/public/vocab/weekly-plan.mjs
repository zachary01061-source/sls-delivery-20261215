const firstWeek = Date.UTC(2026,10,23);
export function advancedForWeek(catalog, weekKey) {
  const decks = catalog.filter(row => row.id.startsWith('extra-vocab-') && row.count > 0);
  const batches=[];
  for(let n=1;decks.some(deck=>deck.count>(n-1)*10);n++) {
    for(const deck of decks) if(deck.count>(n-1)*10) batches.push({deck,n});
  }
  if(!batches.length)return null;
  const index=Math.max(0,Math.round((Date.parse(weekKey)-firstWeek)/604800000));
  const {deck,n}=batches[index%batches.length];
  const groupId=deck.id.slice('extra-vocab-'.length);
  return {groupId,unitId:deck.id+'-b'+n,batch:n,count:Math.min(10,deck.count-(n-1)*10),
    title:deck.title.replace('听力场景重点词汇（高阶版） · ','')+' · 第 '+n+' 组',
    url:'/extra-vocab/index.html?group='+encodeURIComponent(groupId)+'&batch='+n+'&mode=test&week='+encodeURIComponent(weekKey)};
}

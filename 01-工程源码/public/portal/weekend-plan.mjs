const week = '2026-11-30';
const papers = [
  {
    id:'27cc8787-4a9a-4541-ad67-1873bb0bb242', type:'listening', day:'2026-12-05',
    label:'周六听力 · Part 4', count:10,
    note:'原速听一遍，独立完成 31–40 题，每空一词。交卷后复听 1:25–1:45，研究者原打算怎样访谈，最后又怎样做？记下改变计划的信号词，听写转折后的 5–8 个词，对照原文检查名词词尾。'
  },
  {
    id:'69b9b199-2fb3-435f-905e-ab008eb07571', type:'reading', day:'2026-12-05',
    label:'周六阅读 · 人物观点与段落信息', count:13,
    note:'先完成 5 道段落信息匹配。随后把 4 条观点分别归到人物或机构，给每条观点找出一句依据。最后完成 4 道单词填空。'
  },
  {
    id:'1aeaa108-d9fa-431b-8211-bad3512a31a3', type:'listening', day:'2026-12-06',
    label:'周日听力 · Part 4', count:10,
    note:'原速听一遍，独立完成 31–40 题，每空一词。交卷后复听 4:12–4:55，以 however 为界，写下两派各自的证据。选一句听写 5–8 个词，对照原文改正拼写或单复数，再盖住原文重写。'
  },
  {
    id:'48a16500-dc67-490c-86d8-ac923e0d8b73', type:'reading', day:'2026-12-06',
    label:'周日阅读 · 段落信息与单选', count:13,
    note:'先定位 5 条段落信息，再为 3 个自然现象匹配成因。做最后 5 道单选时，划出原文支持答案的词，并说明最容易误选的一项错在哪里。'
  }
];

export function weekendAssignments(catalog, weekKey) {
  if (weekKey !== week) return [];
  return papers.flatMap(({id,type,day,label,count,note}) => {
    const item = catalog.find(p => p.id === id && p.type === type && p.questionCount === count);
    if (!item) return [];
    return [{
      taskKey:'weekend-'+day+'-'+type, type, label, title:item.title, note,
      weekend:true, featuredDate:day, links:[item], units:[id],
      ...(type === 'listening' ? {replayUrl:'https://sls-reading-zac.b-cdn.net/media/listening/'+id+'.mp3'} : {})
    }];
  });
}

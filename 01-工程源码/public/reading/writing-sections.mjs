// Only a complete question can be the basis for an assignment. Section IDs
// keep submissions and drafts for the same question independent.
const ranges={
  full:['全文',''],
  intro:['开头段','用自己的话交代题意，并点明你对问题的回答。论据留到主体段展开。'],
  body1:['主体第一段','先说清第一个理由，再用一个具体例子解释它如何支持你的观点。'],
  body2:['主体第二段','换一个角度推进论证。题目有两个问题时，在这里回答第二个。'],
  conclusion:['结尾段','回到题目，用一两句话归纳你的判断。不要在结尾另起一个话题。'],
  overview:['概述段','概括最明显的变化和对比。具体数字留给细节段。'],
  detail1:['细节第一段','选出变化最明显的一组数据，标明年份和数值，说明差距有多大。'],
  detail2:['细节第二段','比较其余数据，说明哪些变化与总体趋势不同。']
};
const figures={
  "figure-01": [
    "马达加斯加与毛里求斯概况",
    "The table gives statistics for Madagascar and Mauritius, two countries in the Indian Ocean, in 1999. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "表中列出了印度洋上两个岛国马达加斯加和毛里求斯在 1999 年的多项统计数据。",
    {
      "src": "/writing/figures/figure-01.webp",
      "title": "马达加斯加与毛里求斯概况",
      "facts": "1999. Madagascar / Mauritius: surface area (km²) 12,823 / 2,189; population (thousands) 2,678 / 456; GDP (US dollars per capita) 120 / 360; population growth 12% / 2%; primary enrolment 97% / 99.52%; secondary enrolment 51% / 73%.",
      "kind": "表格"
    }
  ],
  "figure-02": [
    "六座城市的地铁系统",
    "The table shows the route length, opening year and annual passenger numbers (in thousands) of underground railway systems in six cities. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "表中比较了六座城市地铁系统的开通年份、线路总长和年客运量。客运量以千人次为单位。",
    {
      "src": "/writing/figures/figure-02.webp",
      "title": "六座城市的地铁系统",
      "facts": "Table rows (route km, opening year, annual passengers in thousands): London 1997,1878,1900; Paris 1503,1900,2400; Tokyo 1122,1917,3996; Washington 400,1945,300; Los Angeles 15,1967,400; Miyazaki 11,1978,122.",
      "kind": "表格"
    }
  ],
  "figure-03": [
    "公平贸易咖啡和香蕉的销售额",
    "The tables give information about sales of Fairtrade-labelled coffee and bananas in 1999 and 2004 in five European countries. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "两张表列出了五个欧洲国家在 1999 年和 2004 年销售获公平贸易认证的咖啡和香蕉的金额。",
    {
      "src": "/writing/figures/figure-03.webp",
      "title": "公平贸易咖啡和香蕉的销售额",
      "facts": "Millions of euros, 1999 → 2004. Coffee: UK 1.5→20, Switzerland 3→6, Denmark 1.8→2, Belgium 1→1.7, Sweden 0.8→1. Bananas: UK 15→47, Switzerland 1→5.5, Denmark 0.6→4, Belgium 1.8→1, Sweden 2→0.9.",
      "kind": "表格"
    }
  ],
  "figure-04": [
    "英国民众收听广播和收看电视的时段",
    "The graph shows radio and television audiences throughout the day in the UK during October–December 1992. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "折线图显示了 1992 年 10 月至 12 月英国民众一天中各时段收听广播和收看电视的情况。",
    {
      "src": "/writing/figures/figure-04.webp",
      "title": "英国民众收听广播和收看电视的时段",
      "facts": "United Kingdom, October–December 1992. The horizontal axis runs from 06:00 to 06:00 the next day. The vertical axis shows the percentage of the UK population over four years old. Radio rises from about 6% to about 26% around 08:00, then generally declines. Television overtakes radio around 13:00, peaks around 45% between 19:00 and 20:00, and falls to a few percent overnight. Values are approximate readings from the curves.",
      "kind": "折线图"
    }
  ],
  "figure-05": [
    "三国老年人口占比",
    "The graph shows the proportion of the population aged 65 and over between 1940 and 2040 in Japan, Sweden and the USA. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "图中展示了 1940 至 2040 年日本、瑞典和美国 65 岁及以上人口占比的变化。",
    {
      "src": "/writing/figures/figure-05.webp",
      "title": "三国老年人口占比",
      "facts": "1940–2040, population aged 65 and over (%), approximate curve readings. In 1940 the USA is at 9%, Sweden 7% and Japan 5%. Japan falls to around 3% from the 1960s into the 1980s, climbs to about 10% around 2030 and then rises sharply. The USA levels off at about 14% around the turn of the century. Sweden reaches around 20% in the 2010s, then dips slightly before rising. Approximate 2040 endpoints: Japan 27%, Sweden 25%, USA 23%. Later years include projections.",
      "kind": "折线图"
    }
  ],
  "figure-06": [
    "小麦出口量的变化",
    "The graph shows the differences in wheat exports from Australia, Canada and the European Community between 1985 and 1990. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "图中比较了 1985 至 1990 年澳大利亚、加拿大和欧洲共同体的小麦出口量。",
    {
      "src": "/writing/figures/figure-06.webp",
      "title": "小麦出口量的变化",
      "facts": "Wheat exports in millions of tonnes, read to the nearest million from the plotted points. Years in order: 1985, 1986, 1987, 1988, 1989, 1990. Australia: 15, 16, 14, 12, 11, 11. Canada: 19, 17, 21, 25, 14, 19. European Community: 17, 14, 15, 15, 19, 21.",
      "kind": "折线图"
    }
  ],
  "figure-07": [
    "美国能源结构的变化",
    "The two charts show the main sources of energy in the United States in 1980 and 1990. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "两张图展示了美国在 1980 年和 1990 年的主要能源来源。",
    {
      "src": "/writing/figures/figure-07.webp",
      "title": "美国能源结构的变化",
      "facts": "1980 → 1990: oil 42%→33%, natural gas 26%→25%, coal 22%→27%, hydroelectric power 5%→5%, nuclear power 5%→10%.",
      "kind": "饼图"
    }
  ],
  "figure-08": [
    "住客如何评价酒店服务",
    "The charts show how visitors to the Parkway Hotel rated its customer service. The same questionnaire was given to 100 guests in 2005 and to 100 guests in 2010. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "两张图展示了住客对 Parkway 酒店服务的评价。酒店在 2005 年和 2010 年各向 100 名住客发放了同一份问卷。",
    {
      "src": "/writing/figures/figure-08.webp",
      "title": "住客如何评价酒店服务",
      "facts": "2005 → 2010: excellent 5%→28%; good 14%→39%; satisfactory 45%→17%; poor 21%→12%; very poor 15%→4%.",
      "kind": "饼图"
    }
  ],
  "figure-09": [
    "各地区男女文盲率",
    "The chart shows estimated world illiteracy rates by region and gender in 2000. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "图中按地区和性别列出了 2000 年全球文盲率的估计值。",
    {
      "src": "/writing/figures/figure-09.webp",
      "title": "各地区男女文盲率",
      "facts": "Estimated illiteracy rate in 2000 (%), male / female. Approximate values read from the bars: developed countries 1 / 2; Latin America and the Caribbean 10 / 12; East Asia and Oceania 8 / 20; Sub-Saharan Africa 31 / 48; Arab States 29 / 53; South Asia 34 / 56.",
      "kind": "柱状图"
    }
  ],
  "figure-10": [
    "移动电话和固定电话的普及率",
    "The chart shows the number of mobile phones and landlines per 100 people in selected countries. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "图中比较了部分国家每百人拥有的移动电话和固定电话数量。",
    {
      "src": "/writing/figures/figure-10.webp",
      "title": "移动电话和固定电话的普及率",
      "facts": "Phones per 100 people, mobile / landline. Approximate values read from the bars: Canada 37 / 64; US 48 / 67; Germany 71 / 61; Denmark 83 / 88; UK 84 / 58; Sweden 88 / 67; Italy 90 / 43.",
      "kind": "柱状图"
    }
  ],
  "figure-11": [
    "巧克力的生产过程",
    "The diagram shows how chocolate is produced, from cacao pods to liquid chocolate. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "流程图展示了从收获可可果到制成液态巧克力的过程。",
    {
      "src": "/writing/figures/figure-11.webp",
      "title": "巧克力的生产过程",
      "facts": "Ten stages: (1) cacao trees in South America, Africa and Indonesia bear ripe red pods; (2) the pods are harvested and opened to remove white beans; (3) the beans ferment; (4) they dry in the sun; (5) they are packed in large sacks; (6) the sacks travel by train or lorry; (7) they reach the factory; (8) the beans are roasted at about 350°C, as indicated on the dial; (9) they are crushed and the outer shells removed; (10) the inner parts are pressed to produce liquid chocolate.",
      "kind": "流程图"
    }
  ],
  "figure-12": [
    "旅游设施给海岛带来的变化",
    "The two maps show an island before and after the construction of tourist facilities. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
    "两幅地图展示了同一座海岛在修建旅游设施前后的面貌。",
    {
      "src": "/writing/figures/figure-12.webp",
      "title": "旅游设施给海岛带来的变化",
      "facts": "Before construction the island has a western beach and palm trees, with no buildings. After construction a central reception building and a restaurant to its north stand between two accommodation clusters: six huts to the west, nine to the east. Footpaths serve the huts and western beach, where swimming is indicated. A vehicle track runs from the southern pier around reception and north to the restaurant. Boats are shown at the pier. The far eastern land is largely undeveloped. Both maps have a 100-metre scale.",
      "kind": "地图"
    }
  ]
};
export const writingFigures=Object.keys(figures);
const extras={
  ...figures,
  w9:['各社团的学生人数','The figures below show membership of four school clubs in 2023 and 2025 respectively. Sports: 80 and 95. Music: 60 and 70. Science: 40 and 90. Art: 50 and 45. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.'],
  w10:['中学该侧重实践技能还是学科知识？','Some people think secondary schools should devote more time to practical skills, while others believe academic subjects should remain the main focus. Discuss both views and give your own opinion.'],
  w11:['学习计划该由谁制定？','Some people believe students should be fully responsible for planning their studies, while others think schools should provide a fixed plan. Discuss both views and give your own opinion.'],
  w12:['学校鼓励全员参加社区服务，利大于弊吗？','Some schools encourage all students to take part in community service. Do the advantages of this approach outweigh the disadvantages?']
};
export function sectionInfo(id){
  const found=/^section\/(intro|body1|body2|conclusion|overview|detail1|detail2)\/([^/]+)$/.exec(id);
  return found?{section:found[1],base:found[2]}:{section:'full',base:id};
}
export function writingSections(id,t){
  const book=/^textbook:(writing-topic-\d{3})-fulltask$/.exec(id);
  const question=book?questions[book[1]]:Object.hasOwn(extras,id)?extras[id]:null;
  if(!question||t?.type&&t.type!=='writing')return [];
  const [name,prompt,cn,chart]=question,part=(chart||id==='w9')?1:2;
  return (part===1?['full','intro','overview','detail1','detail2']:['full','intro','body1','body2','conclusion']).map(section=>{
    const [label,guide]=ranges[section];
    let note=part===1&&section==='intro'?'说明数据涉及的对象、年份和比较内容。概括趋势留到概述段。':guide;
    if(chart){
      const tips=chart.kind==='流程图'?['交代图示的产品和生产过程。','指出原料、成品和主要生产阶段。','按顺序写出前几个步骤，交代原料怎样处理。','从中间产物写到成品，说清各步骤之间的联系。']:chart.kind==='地图'?['说明两幅图比较的地点和时间节点。','概括岛上最显著的变化和保留下来的自然景观。','选取岛上的一个区域，按方位对照新旧布局。','说明其余设施的位置及连接方式。']:['说明图表的对象、单位和范围。','概括最突出的差异或趋势，把具体数字留给细节段。','选择一组有可比性的数据，用准确的数值说明主要差异。','比较其余项目，注意容易被忽略的例外。'];
      note=tips[['intro','overview','detail1','detail2'].indexOf(section)]||'';
    }
    const instruction=note?'本次只写'+(part===1&&section==='intro'?'引言':label)+'。'+note:'请用英语完成全文，至少写 '+(part===1?150:250)+' 词。';
    const title=section==='full'?name:name+' · '+(part===1&&section==='intro'?'引言':label);
    return {unitId:section==='full'?id:'section/'+section+'/'+id,title,section,part,detail:(part===1?'小作文':'大作文')+' · '+(cn||prompt),prompt,cn,instruction,chart};
  });
}
export function writingAssignment(id){
  return writingSections(sectionInfo(id).base).find(r=>r.unitId===id);
}
export function writingEditorUnit(q,unit={}){
  const full=q.section==='full';
  return {...unit,id:q.unitId,title:q.title,skill:'writing',stage:unit.stage||'independent',prompt:q.prompt,chart:q.chart,promptCn:q.cn||'',
    minutes:full?(q.part===1?20:40):(q.section.startsWith('body')||q.section.startsWith('detail')?12:6),
    instructions:[q.instruction],wordTarget:full?{min:q.part===1?150:250}:null,
    ...(!full?{lessonSteps:[],scaffold:[],rubric:[],gradingRubric:null,progression:q.section}:{} )};
}
const questions={
  "writing-topic-001": [
    "自学还是跟老师学",
    "Some adults find it easier to learn practical skills, such as using a computer, on their own. Others prefer learning in a classroom. Discuss both approaches and give your opinion.",
    "有些成年人觉得，像使用电脑这样的实用技能，自己学起来更容易。另一些人则更愿意到课堂上跟老师学。请讨论这两种学习方式，并说明你的看法。"
  ],
  "writing-topic-002": [
    "艺术创作需要天赋吗",
    "Only people who are born with special talents are capable of creating art. To what extent do you agree or disagree?",
    "只有天生具备特殊才能的人才能创作艺术作品。你在多大程度上同意这一观点？"
  ],
  "writing-topic-003": [
    "成年人的读写困难",
    "Despite the wide range of learning materials available today, many adults have difficulty reading and writing. Why does this problem persist, and what can be done about it?",
    "如今，学习资料种类繁多，但许多成年人在阅读和写作上仍有困难。这个问题为什么一直存在？怎样才能改善这种状况？"
  ],
  "writing-topic-004": [
    "中学毕业后先工作还是先旅行",
    "Some students choose to work after leaving school, while others spend the time travelling before continuing their education. Discuss both choices and give your opinion.",
    "有些学生中学毕业后选择先工作，另一些人则在继续求学前利用这段时间去旅行。请讨论这两种选择，并说明你的看法。"
  ],
  "writing-topic-005": [
    "是否人人都该读到十八岁",
    "All young people should remain in education until the age of eighteen. To what extent do you agree or disagree?",
    "所有年轻人都应该接受教育，至少读到十八岁。你在多大程度上同意这一观点？"
  ],
  "writing-topic-006": [
    "饮食健康该由谁负责",
    "Some people think governments should improve public health by passing laws about nutritious food. Others believe diet is a matter of personal choice and responsibility. Discuss both views and give your opinion.",
    "有人认为，政府应当就食品营养问题立法，以改善公众健康。也有人认为，吃什么应由个人选择，责任也应由个人承担。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-007": [
    "补贴健康食品还是对不健康食品加税",
    "Should governments subsidise healthy foods or put higher taxes on less healthy products? Discuss both policies and give your own view.",
    "政府应该为健康食品提供补贴，还是对不太健康的食品征收更高的税？请讨论这两种政策，并说明你的看法。"
  ],
  "writing-topic-008": [
    "商店是否应禁售有害健康的食品",
    "Shops should be prohibited from selling any food or drink that has been scientifically shown to harm health. To what extent do you agree or disagree?",
    "凡是经科学研究证实有害健康的食品和饮料，都应禁止商店销售。你在多大程度上同意这一观点？"
  ],
  "writing-topic-009": [
    "当地人为什么少去博物馆和古迹",
    "Many museums and historic sites attract more tourists than local residents. Why is this the case, and how could more local people be encouraged to visit?",
    "许多博物馆和历史遗迹吸引的外地游客多于当地居民。为什么会这样？怎样才能鼓励更多当地人前去参观？"
  ],
  "writing-topic-010": [
    "在跨国公司工作与了解异国文化",
    "Working for a multinational company is the best way to learn about other cultures. To what extent do you agree or disagree?",
    "了解其他国家文化的最佳途径是在跨国公司工作。你在多大程度上同意这一观点？"
  ],
  "writing-topic-011": [
    "通过影像还是文字了解异国生活",
    "Watching films and videos is a better way of learning how people in other parts of the world live than reading written accounts. To what extent do you agree or disagree?",
    "要了解其他国家的人怎样生活，看电影和视频比阅读文字记述更有效。你在多大程度上同意这一观点？"
  ],
  "writing-topic-012": [
    "有了互联网，还需要图书馆吗",
    "Students can easily find information online, so libraries are no longer necessary. To what extent do you agree or disagree?",
    "如今学生上网就能轻松查到资料，因此图书馆已没有存在的必要。你在多大程度上同意这一观点？"
  ],
  "writing-topic-013": [
    "网上看展能取代博物馆吗",
    "People can now view historical objects and works of art on a computer. Public museums and galleries will therefore no longer be needed. To what extent do you agree or disagree?",
    "如今人们通过电脑就能欣赏文物和艺术品，因此将来不再需要公共博物馆和美术馆。你在多大程度上同意这一观点？"
  ],
  "writing-topic-014": [
    "老年人的社交与运动",
    "Older people are often healthier and happier when they see others and exercise regularly. Why do many experience loneliness and inactivity, and how can this situation be improved?",
    "老年人常与人来往、定期锻炼，通常会更健康、更快乐。为什么仍有许多老年人感到孤独，也很少活动？怎样才能改善这种状况？"
  ],
  "writing-topic-015": [
    "举家随迁海外的利弊",
    "Many parents move abroad for work and take their families with them. Do the advantages for the family outweigh the disadvantages?",
    "许多父母到国外工作时，会带着全家一起搬过去。对整个家庭而言，这样做是否利大于弊？"
  ],
  "writing-topic-016": [
    "年轻人与长辈为何少有来往",
    "In many societies, younger and older people have less contact than they used to. Why has this happened, and what could help them spend more time together?",
    "在许多社会，年轻人与老一辈的接触比过去少了。造成这一变化的原因是什么？怎样才能让两代人有更多时间相处？"
  ],
  "writing-topic-017": [
    "现代通信技术与人际关系",
    "Modern communication technology has had negative effects on social relationships. To what extent do you agree or disagree?",
    "现代通信技术对人际交往产生了负面影响。你在多大程度上同意这一观点？"
  ],
  "writing-topic-018": [
    "是否应花公款购置公共艺术品",
    "Governments should buy large works of art, such as sculptures, for public display. To what extent do you agree or disagree?",
    "政府应该购买雕塑等大型艺术品，供公众观赏。你在多大程度上同意这一观点？"
  ],
  "writing-topic-019": [
    "年轻人是否应参加无偿社区服务",
    "All young people should be required to spend some time doing unpaid work to help people in their community. To what extent do you agree or disagree?",
    "应当要求所有年轻人抽出一部分时间，无偿帮助社区里的其他人。你在多大程度上同意这一观点？"
  ],
  "writing-topic-020": [
    "体育经费该投向专业运动员还是大众",
    "Some people think public money should buy equipment for professional athletes. Others would use it to build sports facilities for the general public. Discuss both views and give your opinion.",
    "有人认为，政府应当出资为专业运动员购置器材。也有人希望把这笔钱用来兴建人人都能使用的体育设施。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-021": [
    "举办国际体育赛事值得吗",
    "Some people think hosting a major international sporting event wastes public money, while others believe it brings substantial benefits. Discuss both views and give your opinion.",
    "有人认为，主办大型国际体育赛事是在浪费公共资金。也有人认为，举办这类赛事能带来很大的好处。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-022": [
    "新增公共预算该优先投向医疗吗",
    "Some people think healthcare should receive the greatest share of extra government funding. Others would prioritise other important services. Discuss both views and give your opinion.",
    "有人认为，医疗卫生在政府新增预算中所占的比重应该最大。也有人认为，其他重要公共服务更值得优先投入。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-023": [
    "科研该由政府还是企业主导",
    "Scientific research should be conducted and controlled by governments rather than by private companies. To what extent do you agree or disagree?",
    "科学研究应由政府负责开展和管理，不应交给私营企业。你在多大程度上同意这一观点？"
  ],
  "writing-topic-024": [
    "企业的社会责任",
    "Besides making a profit, businesses have a responsibility to society. To what extent do you agree or disagree?",
    "企业在盈利之余，也应对整个社会承担责任。你在多大程度上同意这一观点？"
  ],
  "writing-topic-025": [
    "城市该向高处还是向外发展",
    "Some people favour cities with tall buildings, while others prefer cities that spread out horizontally. Discuss both forms of development and give your own opinion.",
    "有些人喜欢高楼林立的城市，另一些人则偏爱向四周铺展开来的城市。请讨论这两种城市发展模式，并说明你的看法。"
  ],
  "writing-topic-026": [
    "大城市的生活质量为何下降",
    "The quality of life in many large cities is declining. What are the main reasons, and what measures could improve it?",
    "许多大城市的生活质量正在下降。主要原因有哪些？可以采取什么措施改善这种状况？"
  ],
  "writing-topic-027": [
    "城市人口快速增长的影响",
    "The populations of many cities are growing rapidly. How does this affect residents, and what can be done to maintain their quality of life?",
    "许多城市的人口正在迅速增长。这会给当地居民带来哪些影响？怎样才能保障他们的生活质量？"
  ],
  "writing-topic-028": [
    "城镇是否都该留出大型公共空间",
    "It is important for every town and city to have large outdoor public spaces such as squares and parks. To what extent do you agree or disagree?",
    "对每个城镇而言，留出大片户外公共空间都很重要，例如修建广场和公园。你在多大程度上同意这一观点？"
  ],
  "writing-topic-029": [
    "政府是否应向困难居民免费提供住房",
    "Governments should provide free housing to everyone who cannot afford a home. To what extent do you agree or disagree?",
    "政府应当为所有无力负担住房费用的人免费提供住所。你在多大程度上同意这一观点？"
  ],
  "writing-topic-030": [
    "城镇空地该种树还是建房",
    "Planting trees on open land in towns and cities is more important than building additional housing there. To what extent do you agree or disagree?",
    "城镇里的空地用来种树，比用来建造更多住房更重要。你在多大程度上同意这一观点？"
  ],
  "writing-topic-031": [
    "国际交流与本国文化特色",
    "Some people welcome growing international trade and cultural exchange. Others think these changes cause countries to lose their distinctive identity. Discuss both views and give your opinion.",
    "有人欢迎各国之间日益频繁的贸易和文化交流。也有人担心，这些往来会让各国失去独特的文化特色。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-032": [
    "长辈的生活观念还适用吗",
    "Older people often hold traditional views about how people should live, think and behave. Some argue that these views are of little use to younger generations. To what extent do you agree or disagree?",
    "老一辈对人应该怎样生活、思考和行事，往往持有传统看法。有人认为，这些观念对今天的年轻人已没有多少用处。你在多大程度上同意这一观点？"
  ],
  "writing-topic-033": [
    "西式服装的流行",
    "In many places people wear Western-style clothes, such as suits and jeans, instead of traditional dress. Why is this happening? Do you consider it a positive or negative development?",
    "在许多地方，人们不再穿传统服饰，转而穿西装、牛仔裤等西式服装。为什么会这样？你认为这是一种积极的变化还是消极的变化？"
  ],
  "writing-topic-034": [
    "年轻人该遵循传统还是自主选择",
    "Some believe that young people should follow the traditions of their society. Others think they should be free to make their own choices. Discuss both views and give your opinion.",
    "有人认为，年轻人应该遵循社会传统。也有人认为，他们应该有权选择自己的生活方式。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-035": [
    "个人能为环保做多少",
    "Some say that environmental problems are too large for individuals to solve. Others believe that these problems cannot be solved without action by individuals. Discuss both views and give your opinion.",
    "有人认为，环境问题规模太大，个人无力解决。也有人认为，没有个人的努力，这些问题就无法解决。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-036": [
    "各国应否加强合作",
    "Countries should cooperate more closely with one another to solve shared problems. To what extent do you agree or disagree?",
    "各国在解决共同面临的问题时，应该比现在更紧密地合作。你在多大程度上同意这一观点？"
  ],
  "writing-topic-037": [
    "在偏远地区开发油气资源",
    "As demand for oil and gas rises, some propose exploring remote, undeveloped areas for new supplies. Do the advantages of doing this outweigh the disadvantages?",
    "随着石油和天然气需求上升，有人提议到偏远、尚未开发的地区勘探新的油气资源。这样做是否利大于弊？"
  ],
  "writing-topic-038": [
    "气候变化给企业带来风险还是机会",
    "Some people believe climate change is harmful to businesses. Others think it creates opportunities for them. Discuss both views and give your opinion.",
    "有人认为，气候变化会损害企业的利益。也有人认为，它会带来商机。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-039": [
    "消费品生产与环境破坏",
    "Rising production of consumer goods is damaging the natural environment. Why is this happening, and what measures could reduce the damage?",
    "消费品产量的增长正在破坏环境。这是由哪些原因造成的？可以采取什么措施减少损害？"
  ],
  "writing-topic-040": [
    "为什么人们偏爱进口食品",
    "In many countries people prefer to buy imported food rather than locally produced food. Why do they make this choice, and what could encourage them to buy more local food?",
    "在许多国家，人们买食品时更愿意选进口产品，而非本地产品。他们为什么这样选择？怎样才能鼓励他们多购买本地食品？"
  ],
  "writing-topic-041": [
    "食品长途运输的利弊",
    "Much of the food people buy has travelled thousands of miles from farms to consumers. Do the advantages of this development outweigh the disadvantages?",
    "人们买到的许多食品从农场运到消费者手中，沿途经过了数千英里。这种现象是否利大于弊？"
  ],
  "writing-topic-042": [
    "危险运动该不该禁",
    "Some people think governments should ban dangerous sports. Others believe people should be free to choose any sporting activity. Discuss both views and give your opinion.",
    "有人认为，政府应该禁止危险运动。也有人认为，每个人都应该有权自行决定参加哪些运动。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-043": [
    "提高最低驾驶年龄能否改善道路安全",
    "Raising the minimum legal age for driving a car or riding a motorcycle is the best way to improve road safety. To what extent do you agree or disagree?",
    "提高道路安全水平的最佳办法，是上调驾驶汽车和骑摩托车的法定最低年龄。你在多大程度上同意这一观点？"
  ],
  "writing-topic-044": [
    "企业赞助体育赛事的影响",
    "Large companies use major sporting events to promote their products. Some people think this has an overall negative effect on sport. To what extent do you agree or disagree?",
    "大公司借助大型体育赛事宣传自己的产品。有人认为，总的来说，这种做法对体育运动有害。你在多大程度上同意这一观点？"
  ],
  "writing-topic-045": [
    "团队运动与个人运动",
    "Some people believe that team sports, such as football, are more beneficial. Others favour individual sports, such as swimming or running. Discuss both views and give your opinion.",
    "有人认为，足球等团队运动更有益。也有人更青睐游泳、跑步等个人运动。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-046": [
    "媒体名人与年轻人的榜样",
    "Young people often admire media personalities and sports stars even when these celebrities are poor role models. Why does this happen, and what effects can it have?",
    "年轻人常常崇拜媒体和体育界的名人，即使这些人没有树立好榜样。为什么会出现这种现象？这可能给年轻人带来哪些影响？"
  ],
  "writing-topic-047": [
    "好产品还需要广告吗",
    "If a product is good and meets people's needs, people will buy it. Advertising is therefore unnecessary and serves only as entertainment. To what extent do you agree or disagree?",
    "只要产品质量好，又能满足人们的需求，自然就会有人买。因此，广告并无必要，充其量只能供人消遣。你在多大程度上同意这一观点？"
  ],
  "writing-topic-048": [
    "消费者为何不再那么容易受广告影响",
    "Some consumers today are less influenced by advertising than they were in the past. Why might this be? Is it a positive or negative development?",
    "如今有些消费者不像过去那样容易受广告影响。可能的原因是什么？你认为这是一种积极的变化还是消极的变化？"
  ],
  "writing-topic-049": [
    "年龄是影响购物习惯的首要因素吗",
    "People's shopping habits depend more on their age group than on any other factor. To what extent do you agree or disagree?",
    "与其他任何因素相比，人们所处的年龄段对购物习惯的影响更大。你在多大程度上同意这一观点？"
  ],
  "writing-topic-050": [
    "广告的经济效益与社会代价",
    "Some people believe advertising brings economic benefits. Others think it has harmful social effects. Discuss both views and give your opinion.",
    "有人认为，广告能带来经济效益。也有人认为，广告对社会有害。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-051": [
    "提高燃油价格能否改善环境",
    "Governments should increase the price of fuel for cars and other vehicles to help solve environmental problems. To what extent do you agree or disagree?",
    "政府应该提高汽车及其他车辆所用燃油的价格，以帮助解决环境问题。你在多大程度上同意这一观点？"
  ],
  "writing-topic-052": [
    "设立城市无车日的利弊",
    "Some cities hold car-free days when private cars cannot enter the centre. Do the advantages for traffic and the environment outweigh the disadvantages?",
    "一些城市规定，在无车日当天，私家车不得驶入市中心。就交通和环境而言，这项措施是否利大于弊？"
  ],
  "writing-topic-053": [
    "免费公共交通能否缓解拥堵",
    "Providing free public transport twenty-four hours a day, seven days a week, is the best way to reduce traffic congestion. To what extent do you agree or disagree?",
    "减少交通拥堵的最佳办法，是每周七天、每天二十四小时提供免费公共交通服务。你在多大程度上同意这一观点？"
  ],
  "writing-topic-054": [
    "媒体是否应限制对犯罪细节的报道",
    "Detailed descriptions of crime in newspapers, on television and on social media can have harmful effects and should be strictly controlled. To what extent do you agree or disagree?",
    "报纸、电视和社交媒体对犯罪细节的报道可能造成危害，因此应该受到严格限制。你在多大程度上同意这一观点？"
  ],
  "writing-topic-055": [
    "初犯受罚后为何再犯",
    "Many offenders commit another crime after being punished for the first time. Why does this happen, and what could reduce reoffending?",
    "许多初犯受到处罚后仍会再犯。为什么会这样？怎样才能减少再犯？"
  ],
  "writing-topic-056": [
    "在狱中接受教育能否减少犯罪",
    "Educating prisoners while they serve their sentences is the most effective way to reduce crime. To what extent do you agree or disagree?",
    "让服刑人员在狱中接受教育，是减少犯罪最有效的办法。你在多大程度上同意这一观点？"
  ],
  "writing-topic-057": [
    "技术进步让犯罪减少还是增多",
    "Some people believe that advances in technology reduce crime. Others think that the same developments encourage more crime. Discuss both views and give your opinion.",
    "有人认为，技术进步可以减少犯罪。也有人认为，同样的技术进步反而会助长犯罪。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-058": [
    "犯下重罪的青少年该如何量刑",
    "Young people who commit serious offences, such as robbery or assault, should receive the same punishments as adults. To what extent do you agree or disagree?",
    "青少年犯下抢劫、袭击他人等严重罪行时，应该与犯下同样罪行的成年人受到相同的处罚。你在多大程度上同意这一观点？"
  ],
  "writing-topic-059": [
    "科学课程应否获得更多经费",
    "To promote national development, governments should spend more on teaching science than on teaching other subjects. To what extent do you agree or disagree?",
    "为了推动国家发展，政府在科学教学上的投入应该高于其他学科。你在多大程度上同意这一观点？"
  ],
  "writing-topic-060": [
    "为什么选择理科的学生不够多",
    "In many countries too few students choose to study science. Why is this happening, and what effects can it have on society?",
    "在许多国家，选择学习理科的学生人数不足。为什么会这样？这可能给社会带来哪些影响？"
  ],
  "writing-topic-061": [
    "工作和生活为何难以兼顾",
    "Many people want a better balance between their jobs and their personal lives, but few achieve it. Why is this difficult, and what could help?",
    "许多人希望更好地平衡工作与个人生活，却很少有人能做到。难在哪里？怎样才能帮助人们实现这一目标？"
  ],
  "writing-topic-062": [
    "父亲是否应享有陪产假",
    "All fathers should be entitled to time off work when their child is born. To what extent do you agree or disagree?",
    "孩子出生时，每位父亲都应有权请假。你在多大程度上同意这一观点？"
  ],
  "writing-topic-063": [
    "是否应鼓励低价航空出行",
    "Low-cost air travel should be encouraged. To what extent do you agree or disagree?",
    "应该鼓励人们乘坐廉价航班出行。你在多大程度上同意这一观点？"
  ],
  "writing-topic-064": [
    "是否应该限制航空出行",
    "Air travel should be restricted because it causes pollution and uses a large amount of the world's fuel. To what extent do you agree or disagree?",
    "航空出行会造成污染，还会消耗全球大量的燃料，因此应该受到限制。你在多大程度上同意这一观点？"
  ],
  "writing-topic-065": [
    "人类活动如何危害动植物",
    "Human activities have harmed many plant and animal species. How does this damage occur, and what can be done to reduce it?",
    "人类活动已经给许多动植物物种造成了伤害。这些伤害是怎样发生的？可以采取哪些措施减轻伤害？"
  ],
  "writing-topic-066": [
    "保护野生动物的投入是否过多",
    "Too much effort and money are spent on protecting wild animals and birds. To what extent do you agree or disagree?",
    "如今，人们为保护野生动物和鸟类投入了过多的精力和资金。你在多大程度上同意这一观点？"
  ],
  "writing-topic-067": [
    "是否只需保护对人类有用的动物",
    "Many animals are at risk of extinction. We should protect only those that are useful to human beings. To what extent do you agree or disagree?",
    "许多动物面临灭绝的危险。有人认为，我们只应该保护那些对人类有用的物种。你在多大程度上同意这一观点？"
  ],
  "writing-topic-068": [
    "科技时代，艺术能带给我们什么",
    "In an age of advanced technology, people still value musicians, painters and writers. Why is their work valued, and what can the arts offer that technology alone cannot?",
    "在科技发达的今天，人们依然十分看重音乐家、画家和作家。他们的作品为何受人珍视？艺术能带给我们哪些单靠科技无法获得的体验？"
  ],
  "writing-topic-069": [
    "博物馆是否应该归还文物",
    "Historical objects held in museums around the world should all be returned to their countries of origin. To what extent do you agree or disagree?",
    "博物馆应当把所有历史文物归还给它们的来源国。你在多大程度上同意这一观点？"
  ],
  "writing-topic-070": [
    "父母是否该接受育儿培训",
    "Parents should attend parenting courses to improve family life for their children. To what extent do you agree or disagree?",
    "为了让孩子拥有更好的家庭生活，父母应该参加育儿课程。你在多大程度上同意这一观点？"
  ],
  "writing-topic-071": [
    "父母该严加看管还是多给孩子自由",
    "Some people think parents should supervise their children strictly. Others think children should be given more freedom. Discuss both views and give your opinion.",
    "有人认为，父母应该密切监督孩子的日常行为。也有人认为，孩子需要更多自由。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-072": [
    "孩子的课余时间该由谁安排",
    "Some parents organise activities for their children during their free time. Others believe children should decide how to spend that time. Discuss both views and give your opinion.",
    "有些父母会为孩子安排课余活动。也有人认为，孩子应该自己决定怎样度过空闲时间。请讨论这两种观点，并说明你的看法。"
  ],
  "writing-topic-073": [
    "影响孩子成长的因素",
    "Family has a strong influence on a child's development, but influences outside the home are more important. To what extent do you agree or disagree?",
    "家庭对孩子的成长影响很大，但家庭之外的因素更加重要。你在多大程度上同意这一观点？"
  ],
  "writing-topic-074": [
    "太空旅游的前景",
    "Space travel is already possible, and space tourism may grow into an industry. Do you think this would be a positive or a negative development?",
    "人类已经能够前往太空，太空旅游未来可能发展成一个产业。你认为这会是一种积极的变化还是消极的变化？"
  ],
  "writing-topic-075": [
    "网上提供个人信息的利弊",
    "More people share personal details such as their address, phone number and payment information online for everyday banking and shopping. Is this a positive or a negative development?",
    "越来越多的人在网上办理日常银行业务和购物时，会提供住址、电话号码、支付信息等个人资料。你认为这是一种积极的变化还是消极的变化？"
  ],
  "writing-topic-076": [
    "中学要不要开设国际新闻课",
    "Secondary school students should study international news as a school subject. To what extent do you agree or disagree?",
    "中学应该把国际新闻作为一门课程来教。你在多大程度上同意这一观点？"
  ],
  "writing-topic-077": [
    "关注新闻是在浪费时间吗",
    "News has little connection with people's lives, so reading newspapers and watching television news are a waste of time. To what extent do you agree or disagree?",
    "新闻与普通人的日常生活关系不大，因此读报纸或看电视新闻是在浪费时间。你在多大程度上同意这一观点？"
  ],
  "writing-topic-078": [
    "物质条件更好，为何年轻人反而不快乐",
    "In some countries young people are wealthier, safer and healthier than earlier generations, yet report lower levels of happiness. Why might this be, and what could help?",
    "在一些国家，今天的年轻人比前几代人更富裕、更安全、更健康，却觉得自己没有前几代人快乐。可能的原因是什么？怎样才能改善这种状况？"
  ],
  "writing-topic-079": [
    "花钱让自己显年轻",
    "Increasing numbers of people spend large sums on their appearance in order to look younger. Why do they do this? Is it a positive or negative development?",
    "越来越多的人花大笔钱让自己看起来更年轻。为什么会出现这一趋势？你认为这是一种积极的变化还是消极的变化？"
  ],
  "writing-topic-080": [
    "高管与普通员工的收入差距",
    "It is a good thing for senior managers to earn much more than other employees in the same company. To what extent do you agree or disagree?",
    "同一家公司里，高级管理人员的薪酬远高于其他员工是一件好事。你在多大程度上同意这一观点？"
  ],
  "writing-topic-081": [
    "收入是否应与社会贡献挂钩",
    "People who make a greater contribution to society, such as doctors, nurses and teachers, should be paid more than people working in sport and entertainment. To what extent do you agree or disagree?",
    "医生、护士、教师等对社会贡献更大的人，收入应该高于体育和娱乐行业的从业者。你在多大程度上同意这一观点？"
  ],
  "writing-topic-082": [
    "赚钱是努力工作的唯一理由吗",
    "The only reason people work hard is to earn money. To what extent do you agree or disagree?",
    "人们努力工作只有一个理由，就是赚钱。你在多大程度上同意这一观点？"
  ],
  "writing-topic-083": [
    "早早选定职业就会更满意吗",
    "People who choose a career early and stay in it are more likely to have satisfying working lives than people who change jobs frequently. To what extent do you agree or disagree?",
    "与经常换工作的人相比，早早选定职业并坚持下去的人更有可能对自己的职业生涯感到满意。你在多大程度上同意这一观点？"
  ],
  "writing-topic-084": [
    "努力的原因与限度",
    "Some people work harder than others at school or in their jobs. Why do people differ in the effort they make? Is working hard always a good thing?",
    "有些人在学习或工作上比别人更努力。为什么人与人之间会有这种差别？努力就一定是好事吗？"
  ]
};

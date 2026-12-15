// Each row gives the paragraph’s purpose, a planning prompt, and one sentence to build on.
const chartOutlines = {
  '两岛国统计': [
    ['引言 · 比较对象', '点出两座岛国、1999 年，以及表格涵盖的人口、经济和教育指标。', 'The table compares Madagascar and Mauritius in terms of population, income and school enrolment in 1999, alongside figures for the area of each island.'],
    ['概览 · 两种反差', '面积和人口规模上谁领先？再看人均 GDP 和入学率，领先的是哪个国家？', 'Madagascar was larger and more populous, while Mauritius recorded higher GDP per head and higher enrolment at both levels of schooling.'],
    ['主体一 · 国土和人口', '把人口的“千人”换算清楚。选两国人口作对照，再加上 12% 与 2% 的增长率。', 'Madagascar had about 2.68 million inhabitants, compared with 456,000 in Mauritius, and its population was growing six times as fast.'],
    ['主体二 · 收入和教育', '先比较 120 和 360 美元，再比较两阶段入学率。哪一阶段的两国差距更大？', 'GDP per head in Mauritius was three times the figure for Madagascar, and the gap in enrolment was much wider at secondary level, at 73% versus 51%.']
  ],
  '六城地铁': [
    ['引言 · 三项指标', '说明表格比较六座城市的地铁开通年份、路线长度和年客流量。客流量以千人次计。', 'The table compares the underground systems of six cities by age, route length and the number of passengers they carry each year.'],
    ['概览 · 两个冠军', '伦敦的路线最长、开通最早。客流最高的是东京。再找出三项指标中都很突出的宫崎。', 'London had the oldest and longest network, whereas Tokyo carried the most passengers. Miyazaki had the newest and shortest system and the lowest passenger total.'],
    ['主体一 · 三个大系统', '将伦敦与东京的长度和客流交叉比较，再补入巴黎在两项排名中的位置。', 'London had 1,997 km of track and carried 1.9 million passengers annually, while Tokyo carried almost 4 million on a network of 1,122 km.'],
    ['主体二 · 其余三城', '用华盛顿与洛杉矶说明路线长短和客流并不总是同步，再以宫崎的开通年份、长度或客流收尾。', 'Although Washington had 400 km of track compared with just 15 km in Los Angeles, it handled fewer passengers, at 300,000 a year versus 400,000.']
  ],
  '公平贸易商品销售': [
    ['引言 · 商品和金额', '写清比较的是五国两种公平贸易商品的销售额、两个年份，以及百万欧元这一单位。', 'The tables compare the value of Fairtrade coffee and banana sales in five European countries in 1999 and 2004, in millions of euros.'],
    ['概览 · 商品走势', '一种商品在五国都增长，另一种有两个例外。两类商品的最大增量都出现在哪一国？', 'Coffee sales rose in all five markets, while banana sales fell in two. The UK recorded the largest increases for both products.'],
    ['主体一 · 咖啡市场', '比较英国的大幅增长与瑞士的翻倍，再概括丹麦、比利时、瑞典的小幅上升。', 'UK coffee sales climbed from €1.5 million to €20 million, overtaking Switzerland, where the figure doubled from €3 million to €6 million.'],
    ['主体二 · 香蕉市场', '先给英国的首尾数值，再提瑞士、丹麦也在增长，最后用比利时与瑞典的降幅作对照。', 'UK banana sales rose from €15 million to €47 million, whereas sales in Sweden more than halved, from €2 million to €0.9 million.']
  ],
  '广播与电视受众': [
    ['引言 · 一天的受众', '写清英国、1992 年 10 至 12 月及观众年龄范围。横轴是一天内的不同时刻。', 'The graph shows what proportion of the UK population aged over four listened to the radio or watched television at different times of day in the final quarter of 1992.'],
    ['概览 · 高峰错开', '指出广播与电视分别在早间和晚间达到高峰，比较两种高峰的高度。', 'Radio attracted its largest audience in the morning, while television reached a considerably higher peak in the evening.'],
    ['主体一 · 早间广播', '沿广播曲线从六点读到八点左右，再说明其后总体回落。用 about 或 roughly 表明是估读。', 'The radio audience grew from about 6% at six in the morning to roughly a quarter of the population around eight, before declining through much of the day.'],
    ['主体二 · 午后和夜间电视', '抓住电视反超广播、晚高峰与深夜回落三个节点，估值要与纵轴的百分比对应。', 'Television overtook radio at around one in the afternoon and reached about 45% between seven and eight in the evening before falling to a few per cent overnight.']
  ],
  '三国老龄化': [
    ['引言 · 年龄和时段', '介绍日本、瑞典和美国的 65 岁及以上人口占比，并指出后段包含预测。', 'The graph traces the percentage of people aged 65 and over in Japan, Sweden and the United States from 1940 to 2040, including projections for the later years.'],
    ['概览 · 排名逆转', '三国终点都高于起点。重点说清日本从占比最低到预计最高的转折。', 'All three countries are projected to end the period with older populations, with Japan moving from the lowest share of people aged 65 and over to the highest.'],
    ['主体一 · 瑞典与美国', '从 1940 年美国约 9%、瑞典约 7% 写起，再说明之后瑞典反超及两国的预测终点。', 'The United States began above Sweden, at about 9% compared with 7%, but Sweden is forecast to reach roughly 25% by 2040, two points above the US figure.'],
    ['主体二 · 日本的低位和跃升', '从约 5% 降至约 3% 说起，再写预测段。将十年间从约 10% 跃至约 27% 的时间交代清楚。', 'Japan’s figure remained near 3% for several decades and is projected to climb from around 10% in 2030 to approximately 27% by 2040.']
  ],
  '小麦出口': [
    ['引言 · 出口和单位', '交代澳大利亚、加拿大、欧洲共同体，以及 1985 至 1990 年的小麦出口量。', 'The line graph compares annual wheat exports from Australia, Canada and the European Community between 1985 and 1990, measured in millions of tonnes.'],
    ['概览 · 波动与终点', '比较加拿大的波动、欧洲共同体的期末排名、澳大利亚的整体走向。', 'Canada experienced the sharpest fluctuations, while the European Community became the largest exporter by the end of the period and Australia finished last.'],
    ['主体一 · 加拿大的转折', '抓住 1988 年最高点、次年的下跌和 1990 年的回升，再与 1985 年起点比较。', 'Canadian exports peaked at about 25 million tonnes in 1988, fell to 14 million the following year and recovered to their initial level of 19 million in 1990.'],
    ['主体二 · 另外两地', '澳大利亚短暂上升后总体走低。欧洲共同体先下降再回升，把两者终点放进同一句作比较。', 'In 1990 the European Community exported around 21 million tonnes, up from 17 million in 1985, while Australian exports had fallen from 15 million tonnes to about 11 million.']
  ],
  '美国能源构成': [
    ['引言 · 能源占比', '写明美国、1980 和 1990 年，以及五种能源占总供应的份额。', 'The pie charts compare the contributions of five sources to the US energy supply in 1980 and 1990.'],
    ['概览 · 主导来源', '指出石油份额下降但仍居首位，煤和核能份额上升。', 'Oil remained the largest source of energy despite losing ground, while coal and nuclear power both accounted for larger shares in 1990.'],
    ['主体一 · 三种化石能源', '石油由 42% 变为 33%。再写煤的上升与天然气的小幅下降如何改变第二名。', 'Coal rose from 22% to 27%, overtaking natural gas, whose share edged down from 26% to 25%.'],
    ['主体二 · 核能与水电', '两种能源的起点相同。对照一个翻倍、一个持平，并用两年的占比说明。', 'Nuclear and hydroelectric power each accounted for 5% in 1980, but by 1990 the nuclear share had doubled to 10% while the hydroelectric share was unchanged.']
  ],
  '酒店服务评价': [
    ['引言 · 两次调查', '说明 Parkway 酒店的调查对象和年份。每次各有 100 位客人，图表比较他们的服务评价。', 'The charts compare the ratings given to customer service at the Parkway Hotel by two groups of 100 guests, surveyed in 2005 and 2010.'],
    ['概览 · 评价转好', '哪类评价在 2005 年最多？到 2010 年，两个最高等级合计是否已经过半？', 'In 2005 the most common rating was satisfactory, but by 2010 a clear majority of guests considered the service good or excellent.'],
    ['主体一 · 两档好评', '分别写 excellent 的 5% 到 28% 和 good 的 14% 到 39%，用两项合计说明整体变化。', 'The proportion rating the service good rose from 14% to 39%, and the corresponding rise in excellent ratings took the combined positive share from 19% to 67%.'],
    ['主体二 · 中评和差评', '写 satisfactory 的回落，再比较 poor 和 very poor 的合计变化。留意 36% 到 16% 相差 20 个百分点。', 'Satisfactory ratings fell from 45% to 17%, while the combined share of poor and very poor responses dropped by 20 percentage points to 16%.']
  ],
  '分地区文盲率': [
    ['引言 · 按地区和性别', '交代比较的是 2000 年六组地区按性别划分的估算文盲率。', 'The chart compares estimated illiteracy rates for men and women across six regional groupings in 2000.'],
    ['概览 · 共同规律', '先检查六组中女性和男性的高低关系，再指出南亚和发达国家所处的两个极端。', 'The female rate exceeded the male rate in every group. South Asia recorded the highest figures for both sexes and developed countries the lowest.'],
    ['主体一 · 整体较低地区', '把发达国家、拉美及加勒比、东亚及大洋洲归一组。用后两者说明较低地区之间的性别差距也有变化。', 'In Latin America and the Caribbean the two rates were close, at roughly 10% for men and 12% for women, whereas the figures for East Asia and Oceania were about 8% and 20%.'],
    ['主体二 · 整体较高地区', '比较撒哈拉以南非洲、阿拉伯国家与南亚。女性超过一半的是哪两组？再选一组说明男女差距。', 'Female illiteracy exceeded half in both South Asia and the Arab States, while the corresponding male figures were approximately 34% and 29%.']
  ],
  '固定电话与手机': [
    ['引言 · 每百人电话数', '说明指标为七国每百人拥有的手机和固定电话数量。', 'The bar chart compares the numbers of mobile phones and landlines per 100 people in seven countries.'],
    ['概览 · 哪一种更多', '先按手机和固定电话谁更多来分组，再用意大利与丹麦分别代表差距很大和两者接近的情形。', 'Mobiles outnumbered landlines in four of the seven countries, with the widest gap in Italy. The two figures were much closer in Denmark.'],
    ['主体一 · 固定电话领先', '比较加拿大、美国和丹麦。用加拿大举例，再用丹麦较接近的两根柱作对照。', 'Canada had roughly 64 landlines and 37 mobiles per 100 people, whereas Denmark recorded about 88 landlines and 83 mobiles.'],
    ['主体二 · 手机领先', '从德国、英国、瑞典和意大利中选择有代表性的对比。意大利的手机数约为固定电话数的两倍。', 'Italy had around 90 mobiles per 100 people compared with about 43 landlines, a much larger lead than in Germany, where the figures were roughly 71 and 61.']
  ],
  '巧克力制作': [
    ['引言 · 产品与原料', '把起点的成熟可可荚与终点的液态巧克力写进同一句。', 'The diagram illustrates how ripe cacao pods are processed to produce liquid chocolate.'],
    ['概览 · 三个阶段', '把十个步骤压缩为产地处理、运输、工厂加工，让读者先看懂整体顺序。', 'The process begins where the trees grow, continues with the transport of dried beans and ends with a series of mechanical operations at the factory.'],
    ['主体一 · 采收到装袋', '可先点出产区，再按取出白色豆子、发酵、日晒、装袋的顺序写。', 'Once the ripe pods have been opened, the white beans are removed, fermented and dried in the sun before being packed into large sacks.'],
    ['主体二 · 运送到压榨', '从火车或卡车送厂接起，依次写烘烤、破碎去壳、压榨。说明最后受压的是哪部分。', 'At the factory the beans are roasted and crushed so that the shells can be removed, after which the inner parts are pressed to yield liquid chocolate.']
  ],
  '海岛旅游设施': [
    ['引言 · 开发前后', '点明两张地图是同一座海岛，比较项目是旅游设施建成前后的布局。', 'The maps show how an island was altered by the construction of facilities for tourists.'],
    ['概览 · 集中开发的区域', '比较原先几乎没有建筑的岛屿与新度假区。指出设施集中在哪里，哪一端仍较少开发。', 'An island with a beach and palm trees became a resort, with most facilities clustered in the centre and west and the far eastern end largely undeveloped.'],
    ['主体一 · 接待区和车道', '以南部码头为起点，顺着车道依次定位接待处与北面的餐厅。描述相对位置时选用统一方向。', 'From the new pier on the south coast, a vehicle track leads to the central reception building and continues north to the restaurant.'],
    ['主体二 · 住宿区和步道', '以接待处为参照，比较西边六栋与东边九栋小屋。再写步行道和西侧可游泳的海滩。', 'Two groups of huts stand on either side of reception, with six to the west and nine to the east. A footpath gives guests access to the western beach for swimming.']
  ]
};

const essayOutlines = {
  '图书馆': [
    ['引言 · 明确图书馆的职责', '交代“借书优先”和“扩展服务”两种主张。可以主张保住馆藏预算，同时用自习空间或网络帮助读者用好资料。', 'Lending books should remain a public library’s core service, but readers also need places and tools that help them use those books.'],
    ['主体一 · 为什么要保留借阅', '从预算有限说起，解释缩减购书或馆际互借怎样影响借不起专业书的读者。用一个人的借阅经历落地。', 'If a library stops replacing worn textbooks to pay for events, an apprentice who depends on its engineering collection may have nowhere else to borrow them.'],
    ['主体二 · 哪些扩展服务值得办', '选一个具体障碍，例如家里没有安静书桌。说明共享电脑、辅导课或自习区怎样帮读者完成学习。', 'A student researching local history can borrow a book, then use a library computer to compare its account with digitised newspapers.'],
    ['结论 · 给出预算取舍', '说明经费紧张时先保障什么，再用什么原则决定增设哪项服务。', 'I would protect the borrowing budget first and fund additional services where they remove a clear barrier to reading or research.']
  ],
  '通勤': [
    ['引言 · 回应降价的作用程度', '围绕题目中的 alone 表态。可承认价格影响部分通勤者，再指出可靠和准时是另一些人换乘公交的前提。', 'Lower fares can persuade some drivers to take public transport, but their influence depends on whether the service already fits the journey.'],
    ['主体一 · 哪些人会因票价改变选择', '设定一条班次本来就密的线路，对比月票与停车费。解释为什么价格下降能改变每天的决定。', 'For someone living beside a frequent bus route, a cheaper monthly pass may tip the balance once the daily cost of parking is taken into account.'],
    ['主体二 · 哪些人仍要开车', '写一个必须准时到岗的早班员工。说明即使票价再低，首班车时间或接驳断点仍决定能否通勤。', 'A nurse whose shift starts before the first bus arrives gains little from a fare cut, whereas an earlier service would give her a genuine alternative to driving.'],
    ['结论 · 说明降价何时有效', '回到“单靠降价”的判断，把服务已经便利的线路和有时间缺口的线路分别交代。', 'Fare reductions are most likely to change travel habits on routes people can already use reliably. Elsewhere, the timetable has to change as well.']
  ],
  '水资源': [
    ['引言 · 两种计价方式', '提出统一单价与递增单价各自要解决的问题。示范立场可以是低价保障基本用水，超额部分加价。', 'A single price per litre is easy to apply, but I favour a basic allowance at a low rate with higher charges for consumption above it.'],
    ['主体一 · 统一单价的理由', '从家庭人数和必要需求切入。比较人数不同的家庭，说明账单高未必意味着浪费。', 'A family of six may use more water for cooking and washing than a couple next door, even if both households are equally careful.'],
    ['主体二 · 递增费率如何节水', '选日常用水和可推迟的浇草坪作对比。解释为什么给额外一升水加价会改变后者的选择。', 'Once basic needs are covered, a higher rate for the next litre gives households a reason to fix a leaking sprinkler or water the lawn less often.'],
    ['结论 · 同时处理节水和负担', '说明怎样给基本用水定额度，例如按家庭人数计算，再指出哪部分用量适用较高价格。', 'A basic allowance scaled to household size would protect necessary use while allowing higher rates to discourage avoidable consumption.']
  ],
  '课后活动': [
    ['引言 · 选择优先项', '题目要求排出优先级。可限定“核心课程已足够”的学校，明确新增时段应优先投向社团。', 'Where the core timetable already covers essential subjects, I would give additional time to clubs because they offer forms of learning that lessons rarely reproduce.'],
    ['主体一 · 社团如何带来额外收获', '具体描述一次学生组织的活动。写明分工、沟通、纠错怎样产生课堂讲授难以替代的经验。', 'When a drama club stages a play, the students have to negotiate rehearsal times and solve problems together because the performance depends on all of them.'],
    ['主体二 · 认真回应学科课的理由', '承认基础薄弱的学生需要补课。解释定向辅导如何与社团时段共存，并说明为何不必给全校加同一节课。', 'Pupils who still struggle with fractions may benefit from a small tutorial, even if an extra lesson for their entire year group would achieve little.'],
    ['结论 · 回到学校的决定', '明确新增时间和资源的去向，再点明对确有学业缺口的学生如何安排。', 'I would use the extra period primarily for clubs and reserve targeted academic support for pupils whose progress depends on it.']
  ],
  '粮食与浪费': [
    ['引言 · 确定问题和方案', '将捐赠拆成食品安全与物资匹配两件事，交代下文分别讨论配套办法。', 'Donating unsold food can help local groups, provided the shops and recipients can keep it safe and arrange for the right quantities to arrive on time.'],
    ['主体一 · 冷藏与安全交接', '沿着店铺打烊、收取冷藏食品、送达三个时点找风险。给出负责检查、标记和冷链运输的具体办法。', 'If chilled food sits at a shop door after closing, it may become unsafe before collection, so both parties need an agreed handover time and refrigerated transport.'],
    ['主体二 · 数量和需求不匹配', '以突然收到大量面包为例，写出储存或分发瓶颈，再说明提前报数、分流或预约如何奏效。', 'A shelter offered sixty loaves might only be able to use twenty, but an early stock update would allow another group to collect the surplus that evening.'],
    ['结论 · 概括执行条件', '回扣两项困难，以安全到达且实际用掉的食品来衡量成效。', 'The scheme can reduce waste if collection arrangements protect food safety and donation quantities reflect what community groups can actually distribute.']
  ],
  '能源': [
    ['引言 · 表明同意程度', '可以赞成技术与工人利益都进入规划。明确自己对 equal attention 的理解，再提出判断。', 'I agree that governments should plan for workers’ futures as carefully as they plan the technology that will replace existing energy supplies.'],
    ['主体一 · 技术规划决定什么', '以替换一座旧电厂为例，写清新设备、输电网或储能为何需要先测试配合，才能维持供电。', 'Installing new turbines will do little for a town if the grid cannot deliver their electricity when demand is high.'],
    ['主体二 · 工人规划如何落实', '沿着旧厂关闭、岗位消失、新岗出现的顺序写。展示带薪培训和明确上岗时间如何减少就业空档。', 'A maintenance worker offered paid electrical training before a plant closes can qualify for a grid job while still earning a wage.'],
    ['结论 · 把两条时间线放到一起', '概括为何社会和技术条件都必须到位，说明“同等重视”在审批或实施时长什么样。', 'Before approving a closure date, a government should be able to show both how power will be supplied and what realistic routes affected workers have into new jobs.']
  ],
  '公园': [
    ['引言 · 两类需求和立场', '交代运动场地和安静空间两种诉求。可主张保留连贯的安静区域，并把球场集中安排在适合的一侧。', 'Public parks should accommodate organised sport, but I would protect a continuous quiet area whenever a new pitch is proposed.'],
    ['主体一 · 为什么需要运动场', '选缺少自家花园或付费场馆的居民，解释固定球场怎样让队伍有地方定期训练。', 'A marked pitch lets a youth team practise regularly at little cost, an important benefit in districts where few families have access to private sports facilities.'],
    ['主体二 · 为什么要留安静区', '以散步或休息的人为例，说明零散摆几张长椅为何仍会受球赛干扰，再提出空间安排。', 'Placing pitches near the entrance would leave a quieter loop of paths for walkers who might otherwise have to cross a crowded playing area.'],
    ['结论 · 空间有限时怎样选', '明确先满足哪一种底线，再说明新增运动场地的条件。', 'I would approve extra sports space where residents can still complete a quiet walk, and keep the existing balance where the park is too small for both uses.']
  ],
  '博物馆': [
    ['引言 · 明确利弊权衡', '直接回答 advantages outweigh。可主张扩大接触的好处更大，但博物馆仍要负担数字化成本并维护实物展览。', 'On balance, putting collections online benefits both museums and visitors because it opens access to people who could rarely see the objects in person.'],
    ['主体一 · 谁获得新机会', '举偏远学校的例子，说明老师与学生能怎样反复查看一件藏品，也可带出馆方教育覆盖面的变化。', 'A rural class can examine a manuscript online throughout a history project, giving the museum a sustained educational role beyond the reach of a single school visit.'],
    ['主体二 · 代价如何衡量', '写清拍摄、标注或维护的成本，再以大型雕塑为例说明线上观看会损失什么，以及怎样用有限资源选材。', 'Photographing a large sculpture costs staff time, yet even a detailed image gives visitors little sense of how its scale changes as they walk around it.'],
    ['结论 · 重申净收益', '权衡新增受众与保存、展示的成本，给出优先数字化哪类藏品的判断。', 'The gains outweigh these limits, especially when museums first digitise fragile or rarely displayed objects and keep physical exhibitions available for closer encounters.']
  ],
  '培训': [
    ['引言 · 区分当前和未来岗位', '介绍两种培训策略。可主张先保证当前工作安全熟练，再为有明确发展路径的员工投资未来课程。', 'Employers should first ensure that staff can do their present jobs well, but I also support funding courses linked to foreseeable changes in their roles.'],
    ['主体一 · 现岗培训的回报', '从具体的设备故障或安全流程入手，解释技能改进为什么能立刻影响质量和安全。', 'A technician taught how to shut down a faulty machine safely can put that training to use on the next shift, reducing the risk to colleagues.'],
    ['主体二 · 提前准备未来岗位', '以工厂将要改用自动化设备为例，说明提前培训一名熟悉生产线的员工如何减少重新招聘和交接。', 'If a factory plans to automate a production line, training an experienced operator to maintain the new controls gives it someone who already understands the equipment.'],
    ['结论 · 提供投入规则', '用安全或胜任现职作底线，再用已知岗位变化或晋升计划判断是否支持另一类课程。', 'Current competence deserves guaranteed funding, and future-oriented courses deserve support when employees and managers can identify a realistic route into the new work.']
  ],
  '住房': [
    ['引言 · 两问各答一层', '先用收入与租房门槛解释同住，再预告这种安排对家庭开支、分工或相处带来的影响。', 'High housing costs can make staying with parents a practical choice for young workers, though sharing a home also changes how families divide money and responsibilities.'],
    ['主体一 · 什么促成同住', '选一位刚上班的人，解释押金和房租为什么让搬家延后。说明选择如何产生，避免只列原因。', 'A graduate may be able to cover monthly rent but still need several months at home to save the deposit a landlord requires in advance.'],
    ['主体二 · 家庭生活怎样改变', '选经济支持和家务两个相连的影响，用在家分摊开支与隐私冲突的例子说明条件不同、结果也不同。', 'Sharing grocery bills and caring for a younger sibling can ease pressure on parents, while disagreements about privacy may emerge if everyone assumes the old house rules still apply.'],
    ['结论 · 归拢原因和后果', '收束为何推迟搬走，再指出家庭能在什么条件下从同住中受益。', 'Housing costs help explain why independence is delayed, and the arrangement is more likely to benefit the family when adults agree on contributions and personal space.']
  ],
  '邮件与快递': [
    ['引言 · 同意到什么程度', '说明你对普通订单放宽配送时限的态度，同时界定哪些急件需要保留快速服务。', 'I largely agree that giving couriers more time to deliver ordinary purchases would benefit communities, provided urgent items can still reach people quickly.'],
    ['主体一 · 放宽时限如何有益', '从同一街区的多笔订单写起，串起合并派送、减少车次、降低街道交通干扰这条因果链。', 'If several households can wait until Friday, one van can serve the whole street in a single round instead of returning each afternoon with one parcel.'],
    ['主体二 · 考虑谁不能等', '选一件有明确期限的物品，解释延迟的成本，再提出普通配送和加急配送如何并存。', 'A replacement part for a broken wheelchair may justify a separate delivery, since making its owner wait several days would sharply restrict their mobility.'],
    ['结论 · 落实配送选择', '用一句话对题目表态，并说明怎样设计默认时限和例外。', 'A slower default for routine orders would reduce unnecessary journeys, while a clearly available express option would protect customers with a genuine deadline.']
  ],
  '社区课程': [
    ['引言 · 两类成人教育价值', '点出就业课程与社会文化课程服务的人群，说明你认为二者是否同样值得支持。', 'Adult education should help people into work, but it should give comparable weight to the social and cultural needs of residents at other stages of life.'],
    ['主体一 · 就业课程的作用', '选重返职场的成人，说明具体技能如何补足岗位要求，从进入面试一直写到日后工作。', 'For an applicant returning after a long career break, a spreadsheet course can turn an unfamiliar requirement in a job advertisement into a skill they can demonstrate at interview.'],
    ['主体二 · 文化和社交的作用', '让退休居民或新搬来的居民进入一个具体课堂。说明共同任务如何形成长期联系或保留地方记忆。', 'A local history class can bring older residents and newcomers together to record oral histories, building relationships while preserving accounts that might otherwise be lost.'],
    ['结论 · 回应公共经费的用途', '明确比较两类价值，用课程服务的居民范围收束观点。', 'A publicly funded programme should measure its success both by the jobs learners gain and by the opportunities it creates for residents to participate in community life.']
  ]
};

export function writingOutline(task) {
  return task.chart ? chartOutlines[task.chart.title] : essayOutlines[task.title.split(' · ').at(-1)];
}

const epoch=Date.UTC(2026,10,23);
const week=7*86400000;
const firstTopics=[36,18,33,28,14,32,21,12,24,19,40,6];
const topicOrder=[...firstTopics,...Array.from({length:46},(_,i)=>i+1).filter(i=>!firstTopics.includes(i))];
const fail=message=>{throw Object.assign(Error(message),{status:422})};
export function currentIdeasWeek(now=Date.now()){
  const local=new Date(now+8*3600000);
  const day=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate());
  return new Date(day-((local.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);
}
function legacyReview(book,unitId,now=Date.now()){
  const match=/^ideas-(\d{4}-\d{2}-\d{2})$/.exec(unitId);
  const day=match&&Date.parse(match[1]+'T00:00:00Z');
  if(!match||!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==match[1]||day<epoch||match[1]>currentIdeasWeek(now)||(day-epoch)%week!==0)fail('本周观点练习尚未开放。');
  const index=(day-epoch)/week,topic=book.find(t=>t.id===topicOrder[index%topicOrder.length]);
  if(!topic)fail('本周观点缺少资料。');
  const other=book.filter(t=>t.id!==topic.id);
  const configs=[
    ['reason','逻辑衔接','读到「'+topic.steps[0]+'」时，哪一句能解释它怎样引出后果？',t=>t.steps[1]],
    ['result','推导结果','在「'+topic.steps[1]+'」的基础上，本章推导出什么结果？',t=>t.steps[2]],
    ['expression','论证表达','哪一项英语表达对应「'+topic.gloss+'」？',t=>t.expressions[0]]
  ];
  const questions=configs.map(([id,skill,prompt,expression],i)=>{
    const offsets=[0,11,24].map(x=>(index*5+i*8+x)%other.length);
    const options=offsets.map(n=>expression(other[n]));options.splice((index+i+1)%4,0,expression(topic));
    return {questionId:'idea-'+topic.id+'-'+id,skill,prompt,options,expected:expression(topic)};
  });
  return {topic,questions};
}
function gradeLegacy(book,body,now=Date.now()){
  if(body.type!=='ideas'||!Array.isArray(body.items)||body.items.length!==3)fail('请完成三道观点复习题。');
  const {topic,questions}=legacyReview(book,body.unitId,now);
  const given=new Map(body.items.map(q=>[q?.questionId,q?.answer]));
  const items=questions.map(({questionId,prompt,expected,skill,options})=>{
    const answer=given.get(questionId);
    if(typeof answer!=='string'||!options.includes(answer))fail('请核对本周题目和答案。');
    return {questionId,prompt,expected,answer,skill,correct:answer===expected,explanation:skill==='论证表达'?topic.expressions[0]+' · '+topic.gloss:topic.chain};
  });
  return {type:'ideas',unitId:body.unitId,title:'每周观点复习 · '+topic.topic,items};
}

const angles = [
  ["适当减轻小企业税负，可以给当地增加就业的机会。", "有人愿意买面包，店里又付得起下一名帮工的工资，减下来的税才可能真正变成一个岗位。", "When there are extra orders to fill, money saved on tax can pay the wages of an additional worker.", "减税|税|店|生意|企业|税负|tax|business|bakery|shop|firm|employer|budget", "省|成本|开支|工资|钱|周转|订单|顾客|cash|cost|bill|saving|save|afford|orders|wages|margin", "岗位|雇|招人|招工|职位|就业|工作机会|hire|employ|job|take on|staff|recruit", "招人.*更难|岗位.*(?:减少|变少)|fewer jobs|less likely to hire"],
  ["为部分初犯者安排有监督的社区服务，有助于减少再犯。", "保住学业或正当收入，意味着处罚结束后已有可以继续的生活，也就少了一项重犯的诱因。", "Keeping a lawful routine gives an offender something to return to when the sentence ends.", "初犯|犯人|罪犯|犯罪|社区服务|处罚|offend|sentenc|community service|convict", "工作|学业|责任|学校|修复|技能|弥补|守时|信任|收入|work|school|responsib|skill|repair|routine|trust|income", "再犯|守法|正轨|重新融入|重返社会|就业|reoffend|offend again|lawful|another crime|crime again|return to crime|reintegrat", "更容易再犯|再犯.*增加|more likely to reoffend|increases? reoffending"],
  ["让人看懂废物造成的损害，有助于改变处理垃圾的习惯。", "知道废物会到哪里，人们才有理由改变丢弃方式；附近还要有能使用的垃圾桶。", "Knowing where discarded plastic goes gives a person a reason to dispose of it differently.", "垃圾|环保|海洋|海龟|塑料|废物|litter|waste|plastic|turtle|beach", "伤|危害|误食|吞|了解|明白|认出|知道|困住|看见|harm|swallow|trap|learn|realise|realize|see|show|suffer", "处理|垃圾桶|少扔|不再乱|带走|回收|捡|减少|bin|dispose|recycl|pick up|take.*home|less litter|stop litter", "乱[扔丢].*(?:更多|更频繁)|更愿意乱[扔丢]|encourages? littering|more likely to litter"],
  ["不同性别的人都能参与设计时，产品更容易照顾到不同用户。", "需求有人提出来，团队才有机会在生产前修改设计，让本来用不了产品的人也能用。", "Hearing about a problem before production lets designers change a product that would otherwise exclude some users.", "性别|设计|女性|男性|男女|团队|设计师|design|gender|women|woman|men|team", "经验|需求|尺寸|试用|反馈|发现|测试|意见|察觉|提议|experience|need|size|trial|test|notice|feedback|suggest", "用户|使用|适合|服务|顾客|客群|人群|消费者|customer|user|fit|serve|use|access|market", "用户.*(?:更少|变窄)|更难满足.*需求|serves? fewer users|narrower customer base"],
  ["让愿意留下的年长员工带教，有助于保住企业的经验。", "年轻同事能在老师傅不在场时处理故障，经验才算真正留在了团队里。", "The firm keeps the benefit when junior staff can solve the problem after their colleague has retired.", "年长|老员工|老师傅|老年|退休|资深|older|senior|retir|experienced|veteran", "传|教|演示|示范|带|解释|观察|记录|show|teach|pass|demonstrat|explain|watch|mentor", "经验|解决|独立|技术|知识|少走弯路|少犯错|knowledge|solve|independent|mistake|expertise|skill|know.how", "经验.*(?:丧失|消失)|学不到.*经验|knowledge is lost|cannot learn from"],
  ["把数学放进日常问题里教，有助于学生独立作消费决定。", "能算出同样份量的真实费用，学生下次买东西就有依据判断哪一项更划算。", "Comparing like quantities gives a student a basis for making the next spending decision independently.", "数学|购物|学生|超市|预算|商品|math|student|shopping|supermarket|budget", "计算|比较|折扣|单价|换算|大小|每克|每件|每斤|compare|calculat|discount|unit price|per kilo|per gram|divide", "预算|省钱|消费|独立|划算|合理|挑选|少花|买|选择|budget|save|spend|choice|choose|cheaper|better value|decide", "更难.*(?:预算|比较价格)|更不会算|harder to budget|worse.*spending decisions"],
  ["家长在共同游戏中认真听孩子说明，会给孩子练习思考的机会。", "孩子能解释自己的决定并根据追问修改，而不是光跟着指令做，这才练到了思考和表达。", "When children explain a choice and revise it after a question, they practise reasoning and expression.", "父母|家长|家庭|孩子|游戏|parent|child|family|game|play", "问|解释|交谈|轮流|推理|选择|规则|讨论|猜|ask|explain|talk|turn|reason|choose|rule|discuss|guess", "表达|思考|说清|语言|思维|理解|解决|学会|表达能力|express|think|reason|language|understand|solve|learn|communicat", "妨碍.*(?:思考|表达)|更难.*表达|prevents? children from thinking|less able to express"],
  ["任务一直重复且没有新挑战，学生可能逐渐不愿参与。", "后来学生连熟悉的任务也敷衍，说明重复练习已经消耗了继续学习的兴趣。", "When students start doing even familiar exercises carelessly, repetition is costing them the will to learn.", "课堂|练习|重复|学生|作业|class|exercis|repet|student|worksheet|task", "单调|没变|无聊|乏味|分心|无挑战|走神|熟悉|bored|monoton|attention|distract|same|familiar|no challenge", "兴趣|不愿|放弃|动力|参与|应付|敷衍|少做|interest|stop|engage|motivat|participat|give up|skip", "重复.*(?:更有趣|越有兴趣)|more repetition makes.*more interested"],
  ["合作中兑现承诺，会让下一次机会更容易出现。", "一次按约完成的工作给了对方依据，让他在下一次找合作者时愿意再次托付。", "A promise kept gives a partner a reason to trust the same person with another opportunity.", "诚实|守信|承诺|合作|诚信|honest|trust|promise|commitment|partner", "履行|兑现|按时|可靠|信任|交付|遵守|坦白|deliver|keep|on time|reliable|trust|admit|depend", "再次|机会|推荐|续约|长期|下次|目标|合作|again|recommend|refer|renew|opportunit|future|next|cooperat", "守信.*(?:失去信任|不可信)|honesty.*makes partners distrust"],
  ["在紧张的学习或工作之后听音乐，可以帮助人放松。", "节奏给注意力一个新的落点，人才能暂时放下反复想着的事情，得到休息。", "Following the music gives attention somewhere else to settle, allowing worries to recede for a while.", "音乐|歌|旋律|乐曲|music|song|melody|rhythm|listen", "注意|转移|节奏|跟唱|跟着|分散|专心|呼吸|focus|attention|rhythm|sing|distract|follow|breath|tune", "放松|平静|舒缓|休息|压力|紧张|烦恼|心情|relax|calm|stress|tension|unwind|rest|worry", "更加焦虑|压力.*更大|makes .*more anxious|increases?.{0,15}stress"],
  ["一个有人愿意专程参观的艺术场馆，可能给周边带来收入。", "钱只有在当地商店或服务中花出去，参观人数才会转化为当地可以分享的收入。", "Visitor numbers benefit the neighbourhood economically when visitors actually spend money there.", "画廊|艺术|美术馆|展览|游客|gallery|galleries|art|museum|exhibit|visitor", "吸引|前来|参观|停留|看展|来访|逛|attract|visit|stay|travel|draw|come", "经济|收入|消费|商店|住宿|餐馆|生意|购买|钱|economic|income|spend|shop|hotel|restaurant|business|buy", "当地收入.*(?:变少|下降)|local income falls|brings? fewer visitors"],
  ["保存博物馆里的实物，能给后来的人留下认识历史的证据。", "修好的器物还保留材料和使用痕迹，后来人就能从实物检验文字记载。", "An object that survives with its original materials and wear can be compared with written accounts by later generations.", "博物馆|文物|藏品|古物|器物|museum|artefact|artifact|object|relic|collection", "保护|修复|保存|湿度|维护|修补|防止|褪色|protect|repair|preserv|restor|humid|conserv|prevent|fade", "历史|过去|后代|下一代|实物|证据|研究|了解|历史课|history|past|future|generation|evidence|understand|study|learn", "修复.*(?:更快消失|更难了解)|restoration makes objects disappear"],
  ["负担得起的体检能让一部分疾病较早得到处理。", "早发现使患者能在病情变重前治疗，更少因病中断工作或日常生活。", "Someone treated before a condition becomes severe has a better chance of maintaining an ordinary working routine.", "体检|检查|医疗|筛查|病人|健康|病|screen|check.up|clinic|medical|patient|health", "早|发现|诊断|检测|治疗|血压|及时|early|detect|diagnos|treat|pressure|test|sooner", "工作|稳定|恢复|缺勤|请假|住院|病假|健康|work|steady|recover|absence|days off|hospital|health", "早发现.*(?:更难治疗|更晚治疗)|screening delays treatment"],
  ["更好的储运和保鲜条件能减少农产品在途中报废。", "同一车货有更多件能卖出去，说明保存带来的收益是少浪费食物，并非只是延长车程。", "If more of the same shipment arrives fit to sell, storage has reduced food loss along the route.", "农产品|果蔬|蔬菜|水果|农民|冷链|食物|food|crop|fruit|vegetable|farmer|cold chain|milk", "冷|保鲜|温度|延缓|保温|储存|冷藏|包装|防止腐|cool|fresh|temperature|slow|storage|refrigerat|pack|ice", "损耗|浪费|腐烂|报废|送达|顾客|出售|卖出|丢弃|waste|spoil|rot|discard|reach|sell|sold|customer|loss", "冷藏.*(?:腐烂更快|更易腐烂)|refrigeration makes food spoil faster"],
  ["适合规模生产的机械，有时能让商品更便宜。", "每件商品分摊的成本下降后，企业才有降价的空间；市场竞争决定消费者能否分享这笔节省。", "Lower cost per item makes a price cut possible, especially when suppliers compete for buyers.", "机械|机器|批量|工厂|自动化|设备|machine|factory|mass produc|automat|equipment", "批量|效率|单位成本|摊|工时|生产更多|产量|大量|per unit|per item|efficien|batch|more units|output|labour|labor|cost", "价格|便宜|降价|买得起|花钱|price|cheaper|afford|pay less|costs less", "单位成本下降.*(?:只能涨价|必然涨价)|lower costs force prices up"],
  ["应对太空环境的技术，有时能转用于地面上的问题。", "地面设备若面对与航天设备相似的限制，同一种材料或设计就有实际用处。", "A design can transfer when a device on Earth faces a constraint similar to the one engineers solved in space.", "太空|航天|航天器|空间站|宇航|space|orbit|astronaut|satellite", "恶劣|轻便|耐热|隔热|重量|限制|真空|设计|过滤|harsh|lightweight|heat|insulat|weight|constraint|vacuum|design|filter", "地面|地球|医院|日常|转用|应用|救援|实用|earth|hospital|everyday|adapt|reuse|apply|applied|rescue|practical", "技术.*绝不可能.*(?:地球|地面)|space technology can never be applied"],
  ["资助科研可以改善生产，但研究结果还需变成可用工艺。", "企业能用研究成果减少工序、次品或耗材，发现才真正转化成了竞争优势。", "Research becomes a competitive advantage when it reduces a firm's production time, defects or material use.", "科研|研究|实验|企业|科学|research|science|laboratory|firm|invest", "工艺|新产品|试验|发现|技术|改进|方法|测试|process|product|discover|technolog|method|test|develop", "效率|竞争|成本|次品|产量|节约|更快|efficien|compet|cost|defect|output|save|faster", "效率反而下降|必然降低生产效率|always reduces productivity"],
  ["班次可靠、路线方便的公交，能让一部分通勤者放下车钥匙。", "当人们能够按时到岗，改乘公交才成了可持续的选择，路上的通勤车辆也可能减少。", "A commuter who can rely on arriving at work on time has a practical reason to leave the car at home.", "公交|巴士|地铁|公车|班车|公共交通|bus|buses|train|metro|subway|transit|public transport", "准点|准时|迟到|显示屏|下一趟|班次|等车|可靠|换乘|直达|专用道|发车|到岗|reliab|on time|frequen|wait|connect|direct|lane|regular|schedule|late", "开车|车流|拥堵|拥挤|私家车|少.*车|改乘|弃车|车留在家|car|congestion|traffic|drive|driving|switch|commut", "公交准时.*(?:更堵|更愿意开车)|所以.*(?:更多人开车|更多私家车上路)|leads? to more car journeys|so more people drive"],
  ["房价和租金上涨，会挤压一部分家庭的日常预算。", "收入没有同步增加时，住房每多花一笔，食物、交通或储蓄就少了一笔。", "When earnings remain unchanged, extra money spent on housing must come from another part of the household budget.", "住房|房价|房租|租金|首付|房源|rent|housing|mortgage|deposit|home", "上涨|涨|紧张|不够|变贵|收入|占用|开支|短缺|higher|rise|rose|rising|scarce|shortage|income|pay|expense", "少|缩减|压缩|不足|减少|挤占|放弃|结余|负担|less|cut|reduce|sacrifice|forego|give up|left over|afford|tight", "房租上涨.*(?:剩余的钱更多|可花的钱更多)|higher rent leaves more money"],
  ["城市距离拉长并依赖机动车时，交通环境会受影响。", "若新增出行主要靠小汽车，同样几条道路就要容纳更多车辆，排队和尾气随之增加。", "More trips by car put more vehicles on the same streets, which can increase queues and exhaust.", "城市|车辆|机动车|开车|公路|汽车|city|urban|car|vehicle|motor|road", "依赖|开车|距离|通勤|车多|驾车|出行|路远|rely|depend|drive|distance|commut|traffic|journey|trip", "拥堵|污染|尾气|排放|堵车|空气|交通压力|congestion|pollut|exhaust|emission|queue|air quality|traffic jam", "车流.*越多.*越畅通|more cars.*less congestion"],
  ["树木和绿地能改善城市居民每天接触的环境。", "雨水有地方渗入或被吸收，就不容易全涌进街道；对居民来说，价值体现在少积水或空气改善。", "When water can soak into planted ground, less runs onto streets, reducing the flood risk residents face.", "树木|树|绿地|植物|公园|tree|green space|plant|park|vegetation", "土壤|树根|叶子|吸收|渗|排水|过滤|拦截|soil|root|leaves|absorb|soak|drain|filter|capture", "洪水|积水|空气|污染|淹|居民|水涝|清洁|flood|standing water|air|pollut|resident|clean", "植树.*(?:洪水更多|更易被淹)|planting trees increases flooding"],
  ["专注自身学习和工作，有时能帮助人改善生活。", "把精力用在可以掌握的难点上，能力才会提高，随后才谈得上更好的生活机会。", "Better opportunities follow when focused effort builds a skill that someone can actually use.", "专注|学习|工作|个人|职业目标|学习目标|focus|study|work|goal|individual", "分心|精力|练习|专心|时间|投入|练|distract|attention|practi|concentrat|time|effort", "能力|潜力|技能|生活水平|收入|机会|进步|ability|potential|skill|living|income|opportunit|improv", "专心.*(?:能力变差|完全学不会)|focus makes it harder to learn"],
  ["共享空间中的简单规则可以减少彼此打扰。", "守规则的人不必一再争位置或提醒别人，一处公共设施就更容易被大家公平使用。", "A rule that prevents interruptions or disputes makes a shared facility easier for everyone to use.", "排队|安静|音量|公共场所|秩序|规则|queue|noise|public|rule|library|shared", "打扰|插队|轮流|礼让|低声|顺序|小声|中断|interrupt|turn|quiet|disturb|order|wait|volume", "秩序|公平|顺利|共享|冲突|争执|干扰|效率|fair|order|share|conflict|argument|smooth|access|efficient", "排队.*更多争执|queueing creates more disputes"],
  ["与岗位需要相符的培训，可以给员工带来增加收入的机会。", "新技能让员工能独立承担更难或更稀缺的任务，加薪才有相应的理由。", "A pay rise becomes plausible when training prepares someone to do valuable work that few colleagues can do.", "培训|上班族|员工|职业|岗位|train|employee|job|workplace|worker", "技能|掌握|学会|证书|任务|技术|学习|承担|skill|master|learn|qualif|task|specialis|specializ", "收入|薪水|工资|加薪|晋升|职位|待遇|earn|pay|salary|wage|promot|income", "掌握新技能.*一定降薪|learning new skills guarantees lower pay"],
  ["如果屏幕活动替代了相聚的时间，面对面交往会减少。", "原本用来见面的那个晚上被独处占用，朋友间自发交谈的机会才真的变少了。", "A screen reduces social contact when solitary use takes the place of time friends would have spent together.", "屏幕|电子|游戏|电影|手机|独自|上网|screen|electronic|game|film|phone|online|alone", "在家|独自|占用|取代|挤占|替代|不出门|取消|stay home|alone|solitar|replace|displace|cancel|skip|instead", "见面|交谈|聚会|面对面|交往|联系|社交|face.to.face|meet|convers|gather|social|contact|together", "独处取代见面.*(?:见面更多|更常聚会)|replacing meetings with solitary gaming increases face.to.face contact"],
  ["收入能覆盖日常需要时，工作往往更让人安心。", "知道下个月的房租和紧急开支有着落，员工便少了一项对工作的担忧。", "Covering basic bills and emergencies removes a source of anxiety about a job.", "工资|工作|求职|收入|薪酬|worker|job|income|salary|wage|pay", "账单|住房|房租|储蓄|退休|日常|基本开销|生活费|bill|housing|rent|saving|retire|expense|basic|household", "稳定|安全感|安心|满意|担忧|焦虑|压力|security|secure|stable|satisfaction|satisf|anxiety|worry|stress", "付得起房租.*必然更焦虑|covering (?:the )?bills makes workers less secure"],
  ["看到运动员如何练习，年轻人更容易理解坚持的价值。", "年轻人模仿的是一次次可以做到的练习，才可能把对运动员的欣赏变成自己的坚持。", "An example becomes useful when a young person copies a repeatable habit and keeps practising after a setback.", "运动员|榜样|明星|年轻人|athlete|player|sport star|role model|young|teen", "训练|努力|多年|失败|练习|重复|坚持|观察|train|effort|years|fail|practi|repeat|persist|watch", "激励|坚持|动力|不放弃|继续|目标|训练习惯|inspir|persist|motivat|continue|keep|goal|carry on", "坚持练习.*只会使人放弃|regular practice can only discourage young people"],
  ["学业或工作占用晚间时间，会让规律运动更难维持。", "运动需要一段可以预先留出的时间；训练总被临时任务打断，就很难形成习惯。", "Regular exercise requires a predictable stretch of time, which repeated late assignments can take away.", "学习|学业|工作|作业|课业|任务|加班|study|work|homework|assignment|deadline|overtime", "时间|挤占|下班|太晚|延长|取消|加班|课后|time|crowd out|late|longer|cancel|overtime|evening|shift", "锻炼|运动|训练|体育|跑步|踢球|健身|exercis|sport|train|run|football|gym|swim|fitness", "加班.*(?:运动时间更多|有更多时间锻炼)|overtime leaves more time for exercise"],
  ["方便食品能为忙碌的家庭省下备餐时间。", "少了洗切和烹调的步骤，家人才真正多出一段可用于照护、吃饭或休息的时间。", "Fewer preparation steps leave a stretch of the evening available for another family need.", "方便食品|快餐|速冻|即食|预制|做饭|晚餐|convenience food|ready meal|frozen|takeaway|fast food|supper|dinner", "准备|加热|切菜|做饭|烹|洗菜|几分钟|少洗|prep|heat|chop|cook|wash|minute", "省时|时间|照顾|休息|陪|腾出|更快|省下|time|care|rest|spend|free up|quicker|save", "少了备餐时间.*更没空|less cooking leaves less time for other tasks"],
  ["把新款商品和同伴认可联系起来，可能让人更频繁地购物。", "当商品能换来赞赏，已有物品仍然可用也可能被提前换掉。", "Approval attached to a new purchase gives someone a reason to replace an item that still works.", "购物|潮流|时尚|新款|同伴|消费|shopping|trend|fashion|new model|peer|consumer", "同伴|认可|同学|夸|赞赏|合群|羡慕|跟上|peer|approval|classmate|prais|belong|admire|fit in", "买|换新|更换|升级|购物|花钱|buy|replace|upgrad|purchase|spend|shop", "想靠新款获得认可.*绝不会买|seeking approval prevents all fashion purchases"],
  ["过于严格的着装规定有时会压缩员工试新想法的空间。", "如果连无关安全的小选择都不能作，员工可能把服从习惯带进本来需要创意的任务。", "When conformity becomes a habit, people may hesitate to propose alternatives even on tasks that require imagination.", "服装|制服|着装|穿着|衣服|uniform|dress|clothes|clothing|attire", "统一|服从|表达|个性|限制|选择|遵从|conform|obey|express|individu|restrict|choice|identical", "创意|创作|新意|创新|想法|创造|建议|creativ|innovat|imagin|idea|suggest|alternative", "强制服装.*必然促进创意|compulsory uniforms always improve creativity"],
  ["人口和能源密集型消费一同增长，会加大能源供应压力。", "当更多家庭同时用电和出行，总需求可能超过原有供应设施能承受的水平。", "When extra households need power and transport at the same time, existing supplies must serve a higher combined demand.", "能源|人口|电力|燃料|电器|用电|energy|population|electric|power|fuel|household", "电器|发电|通勤|运输|空调|同时|户|汽车|购买|appliance|power|commut|transport|air.condition|simultaneous|household|car", "需求|压力|供应|消耗|短缺|负荷|负担|demand|pressure|suppl|consum|shortage|load|strain", "需求增加.*供应压力更小|higher demand reduces pressure on supply"],
  ["水价和可用的节水办法结合，可以降低对自来水的需求。", "花园或清洁工作可以改用雨水，意味着即使照常生活也能少取一部分处理过的水。", "Replacing treated water with collected rain for a routine task cuts demand without leaving that task undone.", "水|雨桶|草坪|灌溉|water|rain|irrigat|lawn|tap", "水价|账单|收费|收集|雨水|修漏|关掉|水桶|节水|浇|bill|charg|price|collect|rain|leak|turn off|barrel|reuse|garden", "需求|少用|节省|减少|自来水|水源|用水量|用量|浪费|少了|demand|less|reduce|save|tap water|supply|consumption|waste", "少用自来水.*(?:需求增加|用量增加)|using less tap water increases demand"],
  ["保护传播种子的野生动物，也有助于保护森林。", "种子被带到新的地点并发芽，受益的就不限于传播种子的那一种动物。", "Seeds carried to new sites can grow into trees that support many other species.", "动物|鸟|森林|野生|蝙蝠|种子|animal|bird|forest|wildlife|bat|seed", "传播|带到|搬运|种子|散布|果实|粪便|carry|carrie|dispers|spread|seed|fruit|dropping", "繁殖|发芽|幼苗|森林|生态|生长|恢复|植被|reproduc|sprout|seedling|forest|ecosystem|grow|recover|vegetation", "传播种子.*(?:阻止发芽|阻止森林恢复)|dispersing seeds prevents the forest from growing"],
  ["分担前期成本，可以让更多企业尝试环保技术。", "企业在投产前承担得起试验费用，才有机会把节能办法做出来并推广。", "Sharing the first expense helps firms test an idea before the savings from using it are available.", "环保|节能|绿色|补贴|资助|企业|green|environment|efficient|subsid|grant|firm|clean tech", "成本|风险|前期|负担|试验|投入|资金|购买|cost|risk|initial|afford|trial|invest|fund|purchase", "推广|使用|采用|减排|普及|生产|节能|节省|adopt|install|use|emission|spread|production|energy|save", "补贴.*(?:加重前期成本|增加前期成本)|a subsidy raises the initial cost"],
  ["读长篇论证时，安静的环境和随手批注有助于读懂作者的推理。", "读者能把后文的反驳和前面的主张对上，就更容易看懂作者为何得出这个结论。", "Tracing a later objection back to an earlier claim helps the reader understand how the conclusion was reached.", "阅读|读书|图书馆|阅览室|作者|纸质|纸书|书页|读者|段落|文中|电子书|读文章|读文|书中|library|reader|read|book|passage|paragraph|text", "安静|不.*干扰|专注|便笺|便签|批注|标注|笔记|回看|划线|画线|做记号|不被打断|少.*分心|关掉|翻回|标记|quiet|focus|note|annotat|reread|underline|refer back|look back|margin|mark|switch off|highlight|distract|silence", "理解|明白|读懂|看懂|想清|弄清|理清|思路|论证|论点|反驳|前提|推理|联系|作者.*意思|总结|读透|understand|follow|argument|claim|objection|reason|connection|meaning|link|summari|conclusion|grasp|comprehend", "(?:因此|所以|从而|结果|反而|却|让读者|使读者).{0,12}(?:无法理解|不能理解|更难理解|看不懂|读不懂|更加分心|更容易分心)|(?:安静|批注|标记|记笔记).{0,12}(?:妨碍理解|阻碍理解|让人分心)|(?:so |therefore |which |this |it )?(?:makes? it harder to|cannot|can't|fail to|prevents?.{0,16}from) (?:understand|follow|grasp|reading)|understand (?:nothing|less)|fail(?:s|ed)? to (?:follow|understand)|完全不懂|越读越糊涂|more distract(?:ed|ing)|less able to follow"],
  ["广告把产品说成解决办法时，可能诱导消费者购买效果未经证实的商品。", "需求是真的，也不能证明广告中的商品有效；把两者混在一起，购买决定就可能失准。", "A genuine need does not establish that the advertised product meets it, so the promise can lead to a poor purchase.", "广告|消费者|商品|产品|宣传|保健品|advert|commercial|consumer|product|supplement|promotion", "夸大|声称|担心|焦虑|承诺|需求|害怕|误以为|exaggerat|claim|worry|anxi|promise|need|fear|believe", "购买|下单|花钱|效果|冲动|浪费|买|purchas|order|spend|effect|impuls|waste|buy", "夸大宣传.*杜绝冲动购买|exaggerated claims prevent impulse purchases"],
  ["过度依赖单一出资方，可能使新闻报道失去独立性。", "即使每条消息都没有说假话，长期不报道对赞助商不利的事，也会让读者看到片面情况。", "Repeatedly omitting unfavourable stories can give readers a partial picture even when individual reports are accurate.", "新闻|记者|媒体|报道|赞助|新闻机构|news|journalis|media|report|sponsor|press", "撤资|资金|资助|广告商|赞助|收入|不敢|压力|withdraw|fund|sponsor|advertiser|income|pressure|fear|financ", "片面|独立|偏向|选题|删掉|遗漏|隐瞒|不报|回避|partial|independen|bias|select|omit|hide|avoid|silence|balanced", "依赖一个赞助商.*(?:必然更独立|确保独立)|relying on one sponsor guarantees independence"],
  ["纪录片能让观众接触到自己平时看不到的生活细节。", "把陌生习俗放在它的日常场景里看，观众才有依据修正原来的印象。", "Seeing a custom in its ordinary setting gives viewers evidence with which to revise a first impression.", "电影|电视|纪录片|观众|影像|他国|film|television|documentar|viewer|video|country", "看到|观看|采访|展示|画面|习俗|生活|做饭|庆典|watch|see|interview|show|custom|routine|daily|festival", "了解|理解|认识|文化|偏见|印象|视野|understand|learn|culture|prejudic|impression|perspective|recognis", "了解背景.*必然加深偏见|understanding the context always reinforces prejudice"],
  ["网购和配送结合，可以省去顾客亲自到店的路程。", "挑选、付款和收货都能在家完成时，顾客才真正免去了去实体店的一趟往返。", "Being able to choose, pay and receive a parcel at home removes the need for a separate journey.", "网购|购物|快递|商店|下单|网店|online|shopping|parcel|delivery|order|retail", "在家|查|下单|付款|浏览|比较|网页|手机|home|search|order|pay|browse|compare|website|phone", "送到|收货|出门|到店|路程|跑一趟|往返|上门|deliver|receive|door|trip|journey|travel|visiting|going out", "送货到家.*必须亲自到店|home delivery requires a personal visit to the shop"],
  ["跨国投资可以扩大当地资源，前提是经营收益有一部分留在当地。", "当地企业拿到订单，公共部门取得税收，外来资金才可能持续改善本地生活。", "Local orders and tax receipts turn investment from outside into resources a community can use.", "投资|跨国|外资|当地|发展中国家|invest|multinational|foreign|local|developing", "资金|企业|厂|税|订单|采购|雇|capital|firm|factor|tax|order|suppl|hire|financ", "发展|资源|学校|服务|收入|机会|社区|就业|develop|resource|school|service|income|opportunit|community|job", "当地留存更多税收.*资源必然减少|more local tax revenue removes community resources"],
  ["网上接触外语材料并实际使用，能增加语言练习机会。", "从听懂一段内容到能够用外语作出回应，学习者练到的是以后用得上的交流。", "Responding to another speaker turns exposure to a language into practice a learner can use later.", "外语|语言|英语|外文|语伴|外教|language|english|speaker|foreign|vocab", "在线|网络|文章|看剧|视频|交流|听|对话|课程|线上|online|web|article|video|exchange|listen|dialog|course|conversation", "练习|运用|回应|表达|词汇|开口|交流|流利|practi|use|respond|express|vocab|speak|communicat|fluenc", "练习外语.*必然不会表达|practising a language prevents communication"],
  ["从合适的产地进口，能让部分家庭买到更合算的商品。", "进口后的实际售价若仍较低，家庭用同一笔预算便能买到更多所需物品。", "Households gain when the imported item remains better value after transport and other costs are included.", "进口|贸易|产地|外国|商品|进口货|import|trade|producer|foreign|goods|product", "成本|生产|优势|品质|价格|高产|气候|运费|cost|produc|advantage|quality|price|yield|climate|shipping", "便宜|负担|省钱|开支|生活成本|合算|消费|买得起|cheaper|afford|save|spend|living cost|value|household", "进口品更便宜.*家庭开支必然增加|cheaper imports necessarily increase living costs"],
  ["短暂停留又缺少交流，旅行有时会强化原有的刻板印象。", "把偶然看到的一幕当成所有人的做法，会让一次出游变成对成见的确认。", "Treating one encounter as typical turns a visit into apparent confirmation of an existing stereotype.", "游客|旅行|旅游|异地|语言障碍|当地人|visitor|travel|touris|trip|local|language barrier", "时间短|短暂|匆忙|不通|难以交流|听不懂|一幕|一次|个别|brief|short|rush|cannot ask|language|single|one encounter|isolated", "刻板|成见|偏见|误解|以偏概全|印象|误以为|stereotyp|prejudic|misunderstand|generalis|generaliz|impression|assume", "旅行时间越短.*了解必然越深入|shorter contact guarantees deeper understanding"],
  ["独自在国外学习，会给学生练习独立生活的机会。", "没有家人代办时，学生要自己比较选择并承担后果，独立处理问题的经验就逐渐积累起来。", "Making everyday choices and dealing with their consequences builds experience that a family cannot supply on a student's behalf.", "留学|国外|海外|异国|离家|abroad|overseas|foreign|away from home|international student", "自己|房租|账单|预约|做饭|预算|处理|办理|求助|alone|rent|bill|appoint|cook|budget|handle|arrange|manage", "独立|自理|自信|解决|学会|自主|判断|independen|self.reli|confidence|solve|learn|judgement|decision", "自己处理日常事务.*更依赖他人|managing tasks alone increases dependence"],
  ["跨国媒体反复呈现相同的消费和娱乐选择，可能缩小地方文化的空间。", "本地表演和习俗失去经常参与的人，接收下一代学徒和维持日常实践都会更困难。", "When fewer people take part in local customs, there are fewer occasions for the next generation to learn them.", "媒体|影视|全球|流行文化|传统|media|television|film|global|popular culture|tradition", "重复|相同|相似|模仿|接触|流行|取代|观看|repeat|same|similar|imitat|expos|popular|replace|watch", "多样性|传统|差异|习俗|地方文化|下一代|失传|diversity|tradition|difference|custom|local culture|generation|disappear", "地方习俗失传.*多样性增加|losing local traditions increases diversity"]
];

const compiled = angles.map(([, , ,subject,how,why,opposite]) =>
  [subject,how,why,opposite].map(pattern => new RegExp(pattern,'iu')));

export function ideaArgument(topic) {
  const [claim,why,whyEn] = angles[topic.id-1];
  return {claim,why,whyEn};
}
export function ideaReview(book,unitId,now=Date.now()) {
  const {topic}=legacyReview(book,unitId,now);
  return {topic,questions:[{questionId:'idea-'+topic.id+'-argument',skill:'逻辑链写作',prompt:ideaArgument(topic).claim}]};
}

const discourse=/因为|由于|一旦|如果|只要|当.{1,22}时|这样|所以|那么|因而|从而|因此|于是|才能|就会|就能|使得|以便|导致|有助于|意味着|给了|让|使|以致|\b(because|since|as a result|therefore|so|if|when|once|which|in turn|instead|by|means?|allows?|enables?|helps?|lets?|leads? to|makes?|make it|can then|leaves?)\b/iu;
const action=/可以|能够|能[够把将从在让用听给看]|会[把将让习发听学]|不[必用再]|发现|开始|学会|需要|用来|给|把|让|使|帮助|避免|减少|增加|看见|更|少了|多了|记下|听到|找到|拿出|集中|回看|得到|供|愿|研究|认识|[了着]|\b(?:is|are|was|were|can|could|may|might|will|would|helps?|lets?|makes?|made|keeps?|reduces?|get[s]?|becomes?|tends?|means?|gives?|takes?|saves?|chooses?|prevents?|pays?|use[sd]?|finds?|learns?|sees?|need[s]?|leaves?|allow[s]?|reads?|notices?|explains?|write[s]?|work[s]?|understands?|follows?|pick[s]?|decides?|tr(?:y|ies)|[a-z]{4,}(?:ed|ing))\b/iu;
const explicitDenial=/^(?:我(?:完全)?不同意[，。 ]*因为这不可能|这条逻辑不成立[。！! ]*$|this argument is false[.! ]*$)/iu;
const listLike=/^(?:\s*(?:论点|how|what|why|观点|机制|结果|例子|原因|结论)\s*[:：]?\s*)+$/iu;
function splitThoughts(answer){return answer.split(/[。！？；;.!?\n，,]+|(?:所以|因此|从而|因而|于是)|\b(?:because|therefore|which means|so that|so)\b/iu).map(s=>s.trim()).filter(Boolean);}
function invertedCause(text,mechanism,result){
  const separators=/(?:因此|所以|因而|从而|使得|导致|\b(?:therefore|consequently|so|hence|as a result)\b)/iu;
  const parts=text.split(separators);
  if(parts.length===2&&result.test(parts[0])&&!mechanism.test(parts[0])&&mechanism.test(parts[1])&&!result.test(parts[1]))return true;
  const reverse=text.split(/(?:是因为|是由于|\bbecause\b)/iu);
  return reverse.length===2&&mechanism.test(reverse[0])&&!result.test(reverse[0])&&result.test(reverse[1])&&!mechanism.test(reverse[1]);
}
function firstLast(pattern,text){
  const matches=[...text.matchAll(new RegExp(pattern.source,'giu'))];
  return matches.length?[matches[0].index,matches.at(-1).index+matches.at(-1)[0].length]:null;
}
const stopWords=new Set('the and but for with from that this they their them which where when there then some same its than has have can are per may might more less into who one our what use also not too as was how been being such these those why must would people something another very even only often'.split(' '));
const stopChinese=new Set(['可以','能够','因为','所以','这种','一个','什么','如果','可能','这样','之后','时候','需要','以为','不会','这是','对于','这些','没有','一旦','自己','他们','人们','一种','这就','因此']);
function conceptTokens(value){
  const tokens=[];
  for(const part of value.toLowerCase().match(/[a-z]+|[\u3400-\u9fff]+/gu)||[]){
    if(/^[a-z]/u.test(part)){
      if(part.length>2&&!stopWords.has(part))tokens.push(part.length>6?part.replace(/(?:ing|ed|es|s)$/u,''):part);
    }else for(let i=0;i<part.length-1;i++){
      const term=part.slice(i,i+2);if(!stopChinese.has(term))tokens.push(term);
    }
  }
  return new Set(tokens);
}
function related(text,reference){
  const words=conceptTokens(text),source=conceptTokens(reference);
  let hits=0;for(const word of words)if(source.has(word))hits++;
  return hits>=3 || (hits>=2&&source.size<=8);
}
export function assessArgument(topic,raw){
  const text=raw.normalize('NFKC').replace(/[‘’]/g,"'").replace(/\s+/g,' ').trim();
  const [subject,mechanism,result,opposite]=compiled[topic.id-1];
  const thoughts=splitThoughts(raw.normalize('NFKC'));
  const argument=ideaArgument(topic),detail=topic.reasoning||[];
  const topicReference=[topic.topic,topic.steps[0],...topic.keywords,argument.claim,detail[0]?.en||''].join(' ');
  const mechanismReference=[topic.steps[1],detail[0]?.zh||'',detail[0]?.en||''].join(' ');
  const resultReference=[topic.steps[2],argument.why,argument.whyEn].join(' ');
  const isHow=clause=>mechanism.test(clause)||related(clause,mechanismReference);
  const isResult=clause=>result.test(clause)||related(clause,resultReference);
  const how=firstLast(mechanism,text),why=firstLast(result,text);
  const hasTopic=subject.test(text)||related(text,topicReference);
  let feedback;
  if(!hasTopic) feedback='先回答本题要解释的事：'+ideaArgument(topic).claim;
  else if(opposite.test(text)||explicitDenial.test(text)||invertedCause(text,mechanism,result)) feedback='再核对结果的方向。'+ideaArgument(topic).why+' 若要说明一个例外，请交代什么条件改变了结果。';
  else if(!isHow(text)) feedback='再写一步：什么做法改变了谁的处境？可以写你想到的具体情景。';
  else if(!isResult(text)) feedback='已经提到中间的变化。接下来谁会怎样做，或者会出现什么结果？把它和论点连起来。';
  else {
    const linked=thoughts.some((a,i)=>isHow(a)&&thoughts.some((b,j)=>i!==j&&isResult(b)))||
      (how&&why&&Math.max(Math.abs(how[0]-why[0]),Math.abs(how[1]-why[1]))>7&&discourse.test(text));
    const hasAction=thoughts.filter(clause=>action.test(clause)).length>=2 || (discourse.test(text)&&action.test(text)) || thoughts.filter(clause=>/[\u3400-\u9fff]{7}/u.test(clause)&&/(?:[动得使较]以|就|才|会|能|让|取|加|变|当|用|改|把|得|多|不|看|更|来|说明|真正|没有|留下|收到|认出|练|记|靠)/u.test(clause)).length>=2;
    if(!linked||!hasAction||listLike.test(text)) feedback='把这些词写成有因果关系的话：先写发生了什么变化，再写这个变化为什么会带来你说的结果。';
  }
  return {correct:!feedback,explanation:feedback||'这段回答交代了中间发生的变化，也把结果连回了论点。'};
}
export function gradeIdeas(book,body,now=Date.now()) {
  const {topic,questions}=ideaReview(book,body.unitId,now);
  if(body.type!=='ideas'||!Array.isArray(body.items))fail('请填写本周的逻辑链。');
  // Accept the previously published exercise when it is submitted from an already-open lesson.
  if(body.items.length===3&&body.unitId==='ideas-2026-11-23'&&body.items.every(row=>/^idea-\d+-(reason|result|expression)$/.test(row?.questionId)))return gradeLegacy(book,body,now);
  const question=questions[0],submitted=body.items[0];
  if(body.items.length!==1||submitted?.questionId!==question.questionId||typeof submitted.answer!=='string')fail('请提交当前话题的一段解释。');
  const answer=submitted.answer.trim();
  if(!answer||answer.length>4000)fail(answer?'这段文字超过 4000 个字符，请保留与本题相关的论证。':'先写下你的解释，再提交。');
  const assessment=assessArgument(topic,answer);
  return {type:'ideas',unitId:body.unitId,title:'每周观点复习 · '+topic.topic,ideasVersion:'argument-v1',items:[{...question,answer,expected:topic.chain,...assessment}]};
}

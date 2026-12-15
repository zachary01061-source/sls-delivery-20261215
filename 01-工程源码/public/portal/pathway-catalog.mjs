// Each selectable entry is a named programme or a school-map progression plan.
// Numeric targets outside the SIM programme pages are planning references from the school.
const simGroup = 'SIM 新加坡管理学院';
const simBase = 'https://www.sim.edu.sg/degrees-diplomas/programmes/programme-listing/';
const guideNote = '语言和高中成绩为校内参考目标。实际入学与转段要求以所选年份、专业的招生简章为准。';

function goal(id, title, action = '', requires) {
  return { id, title, action, evidence:'', ...(requires ? {requires} : {}) };
}

const simEnglish = (threshold, description = '') => goal('language','雅思'+threshold,description);
const schoolDiploma = () => goal('materials','备齐高中毕业证和成绩单');
const application = () => goal('materials','备齐学历证明、成绩单和英语证明','如项目要求译件，与原件一并准备。');

function sim(id, name, qualification, note, slug, goals) {
  return {
    id, title:'SIM · '+name, group:simGroup, summary:qualification,
    details:[note,'语言目标按雅思途径列出，项目认可的其他英语资格见 SIM 官网。'], source:{label:'查看 SIM 官方项目与入学条件', href:simBase+slug}, stages:goals
  };
}

const simPreparation = [
  sim('sim-mfs','管理预科','Management Foundation Studies · 预科',
    '目标是取得 SIM 管理预科结业资格，衔接 SIM 指定文凭课程。','management-foundation-studies',[
      goal('academic','O-Level 至少三科达到 1–6 级，或取得认可的等效学历'),
      simEnglish('总分至少 5.5','入学时，雅思成绩须未满两年。'),
      application(),
      goal('foundation','通过管理预科全部 5 门课'),
      goal('progression','满足下一段 SIM 文凭课程的入学条件','预科五门全过满足指定文凭课程的学术门槛，英语等条件按所选文凭执行。',['foundation'])
    ]),
  sim('sim-dms','管理学文凭','Diploma in Management Studies · 文凭',
    '可凭认可学历申请；未达直接入学学术要求时，官网列出的衔接途径是先完成 SIM 管理预科。','diploma-management-studies',[
      goal('academic','至少一科 A-Level 或 H2 合格，或取得认可的等效资格','也可以凭已完成的 SIM 管理预科申请。'),
      simEnglish('总分至少 5.5','入学时，雅思成绩须未满两年。'),
      application(),
      goal('diploma','通过文凭课程的全部 15 门课')
    ])
];

const london = [
  ['accounting','会计与金融','Accounting and Finance','bachelor-of-science-honours-in-accounting-and-finance'],
  ['economics','经济与管理','Economics and Management','bachelor-of-science-honours-economics-and-management'],
  ['management','商业与管理','Business and Management','bachelor-of-science-honours-business-and-management']
].map(([id,cn,en,url])=>sim('sim-uol-'+id,'伦敦大学 · '+cn,'BSc (Hons) in '+en+' · 本科',
  '在 SIM 就读，由伦敦大学授予学位。以下为标准入学途径。',url,[
    simEnglish('总分至少 6.0，单项至少 5.5'),
    goal('academic','取得伦敦大学认可的入学学历','例如符合要求的 A-Level 与 O-Level 科目组合、IB 文凭或大学认可的等效学历。'),
    goal('maths','数学达到 O-Level C6 或认可的同等水平'),
    goal('age','在注册当年 11 月 30 日或之前满 17 周岁'),application()
  ]));

const birmingham = [
  ['business','商业管理','Business Management','bachelor-of-science-honours-business-management-top-up','取得认可的商科文凭，或获其他资格途径认可','官网列 SIM 指定商科文凭及本地理工学院商科文凭等；非商科文凭持有人需按规定完成商科衔接课。'],
  ['accounting','会计与金融','Accounting and Finance','bachelor-of-science-honours-accounting-and-finance-top-up','取得认可的会计文凭，或完成所需会计与金融衔接课','SIM 会计文凭为官网列出的途径之一；其他相关文凭的衔接课豁免由大学评估。']
].map(([id,cn,en,url,title,note])=>sim('sim-bham-'+id,'伯明翰大学 · '+cn+'（Top-up）','BSc (Hons) '+en+' (Top-up) · 文凭后衔接本科',
  '这是面向具备适当文凭或等效资格申请者的本科衔接项目。大学可能要求面试。',url,[
    simEnglish('总分至少 6.5，写作和口语各至少 6.5，听力和阅读各至少 6.0'),
    goal('diploma',title,note),goal('academic','文凭课程的平均成绩达到 B 或以上'),application()
  ]));

const rmit = [
  ['supply','物流与供应链','Logistics and Supply Chain'],
  ['finance','金融','Finance'],
  ['marketing','市场营销','Marketing']
].map(([id,cn,en])=>sim('sim-rmit-'+id,'皇家墨尔本理工大学 · 商学（'+cn+'）','Bachelor of Business · '+en+' 主修方向',
  '学位为 RMIT 商学学士。官网在该学位下列出本方向；持认可文凭申请学分减免时，入学层级由 RMIT 评估。','bachelor-of-business',[
    goal('academic','取得 RMIT 商学本科认可的入学学历','新加坡 A-Level 标准入学示例为三科 H2 合计至少 3 点。持其他学历、文凭可按个人背景申请评估。'),
    simEnglish('（学术类）总分至少 6.5，单项至少 6.0'),
    goal('major','确定'+cn+'主修的选课组合','按本人进入的学年选课；已有文凭者可查看学分减免结果。'),application()
  ]));

const wollongong = [
  ['cyber','网络安全','Cyber Security','bachelor-of-computer-science-cyber-security'],
  ['games','游戏与移动开发','Game and Mobile Development','bachelor-of-computer-science-game-and-mobile-development']
].map(([id,cn,en,url])=>sim('sim-uow-'+id,'伍伦贡大学 · 计算机科学（'+cn+'）','Bachelor of Computer Science ('+en+') · 本科',
  '由伍伦贡大学授予计算机科学学士学位；有文凭者的学分减免按既有学业评估。',url,[
    goal('academic','取得伍伦贡大学认可的本科入学学历','可以是符合分数要求的 A-Level 成绩、本地理工学院三年文凭或等效资格。国内高中生可在项目页查看海外学历要求。'),
    simEnglish('（学术类）总分至少 6.0，单项至少 6.0'),
    application()
  ]));

function guideTargets(english, grade) {
  return [
    goal('language','雅思 '+english+' · 校内参考目标'),
    goal('academic','高中平均成绩（GPA）'+grade+' · 校内参考目标')
  ];
}
function schoolProject(id, title, group, summary, details, stages) {
  return {id,title,group,summary,details:[...details,guideNote],stages};
}

const sgGroup = '新加坡其他项目';
const singapore = [
  ['nafa-illustration','南洋艺术学院 · 数字插画与叙事','插画与叙事','一组能体现叙事和创作过程的作品'],
  ['nafa-interior','南洋艺术学院 · 室内与空间设计','室内与空间设计','一组空间方案及设计过程材料'],
  ['lasalle-product','拉萨尔艺术学院 · 产品设计','产品设计','原型、设计说明及过程作品'],
  ['lasalle-animation','拉萨尔艺术学院 · 动画艺术','动画艺术','能体现动画创作过程的作品材料']
].map(([id,title,subject,examples])=>schoolProject('sg-'+id,title,sgGroup,'新加坡艺术大学 · '+subject+'方向，导图学制 3 年。',
  ['按所选专业当年说明准备作品与面试。'],[
    ...guideTargets('6.0（个别专业为 5.0）','75+'),schoolDiploma(),
    goal('portfolio','完成专业作品集','可先整理'+examples+'，提交形式及数量按专业简章。'),
    goal('interview','完成专业面试或考核')
  ]));

singapore.push(schoolProject('sg-sit-digipen','新加坡理工大学与迪吉彭 · 数字娱乐与创意科技',sgGroup,'数字娱乐与创意科技方向，导图学制 2 年 8 个月。',[],[
  ...guideTargets('5.0','75+'),schoolDiploma(),goal('portfolio','完成作品集及个人陈述','交代本人在作品中的职责及制作过程。'),goal('interview','完成项目面试')
]));
for (const [key,title] of [['logistics','物流与供应链管理和市场营销'],['it','信息技术']]) {
  singapore.push(schoolProject('sg-curtin-'+key,'科廷大学新加坡方向 · '+title,sgGroup,'学校导图列出的科廷大学方向。',[
    '核实新加坡授课地点、专业名称、学制及适用入学途径。'
  ],[...guideTargets('5.5+','75+'),schoolDiploma(),goal('progression','确认所选专业及入读层级','按科廷项目的正式回复核实直入或衔接条件。')]));
}

// In the UK/Australia panel the duration is attached to the institution;
// the named subjects are examples on the map, not programme-specific offers.
const ukauRows = [
  ['uk-ucl','英国','伦敦大学学院','1+3','建筑、教育学、考古、药学、地理'],
  ['uk-edinburgh','英国','爱丁堡大学','1+4','兽医、语言学、英语、教育学、计算机'],
  ['uk-kcl','英国','伦敦国王学院','1+3','医学、护理、牙医、药学、法学、人文社科'],
  ['uk-manchester','英国','曼彻斯特大学','1+3','发展研究、材料、化工、地理、护理、建筑'],
  ['uk-bristol','英国','布里斯托大学','1+3','地球科学、地理、航空航天、社会政策'],
  ['uk-birmingham','英国','伯明翰大学','1+2','会计与金融、商业管理、计算机科学、机械工程、法律、心理学'],
  ['uk-nottingham','英国','诺丁汉大学','1+2','金融会计与管理、经济学、计算机科学、建筑学、法律、心理学'],
  ['au-unsw','澳大利亚','新南威尔士大学','1+2','采矿、土木、金融、会计、法律、建筑'],
  ['au-monash','澳大利亚','莫纳什大学','1+2','药学、医学、工程、商科、IT、护理'],
  ['au-uwa','澳大利亚','西澳大学','1+2','采矿、石油、地球科学、农业、海洋生物、心理学'],
  ['au-adelaide','澳大利亚','阿德莱德大学','1+2','农业、自动化、采矿、医学、计算机'],
  ['au-uts','澳大利亚','悉尼科技大学','1+2','计算机、工程、设计、护理、量化金融、媒体'],
  ['au-melbourne','澳大利亚','墨尔本大学','1+3','医学、法律、教育、人文、商科、工程、计算机'],
  ['au-sydney','澳大利亚','悉尼大学','1+3','医学、法律、人文、建筑与设计、兽医、教育']
];
const ukau = ukauRows.map(([id,group,school,duration,subjects])=>schoolProject(id+'-route',school+' · '+duration+' 衔接',group+'院校衔接',
  '导图列举的学科方向包括'+subjects+'。',[
    '学制和院校名称沿用学校导图。请先核实该学制是否适用于意向专业及当年招生。'
  ],[...guideTargets(group==='英国'?'5.5–6.0':'5.5–6.0+','75–80'),schoolDiploma(),
    goal('progression','达到目标专业的转段学业与语言条件','以对应项目书面确认的课程、成绩及英语要求核实。')
  ]));

const malaysiaSchools = [
  ['um','马来亚大学','图书情报、人工智能、教育、英语文学、语言学'],
  ['ukm','马来西亚国立大学','化工、电子、土木、机械、数据与人工智能'],
  ['utm','马来西亚理工大学','电子电气工程、计算机科学、土木、机械、环境'],
  ['taylors','泰莱大学','酒店休闲、市场营销、数据与人工智能、艺术设计'],
  ['ucsi','思特雅大学','表演艺术、酒店、艺术设计、石油工程'],
  ['inti','英迪大学','商科与会计、计算机与信息技术、工程、酒店与旅游管理'],
  ['monash','莫纳什大学马来西亚分校','药学、化工、土木、机械、电子、医学、计算机'],
  ['nottingham','诺丁汉大学马来西亚分校','药学、教育、机械、化工、心理学'],
  ['southampton','南安普顿大学马来西亚分校','电子电气工程、软件工程、人工智能、网络安全、会计与金融']
];
function malaysiaGoals(english, grade) {
  return [
    goal('foundation','完成目标本科专业认可的预科','本班安排先读预科，须取得预科结业成绩单。'),
    ...guideTargets(english,grade),schoolDiploma(),
    goal('progression','达到本科升读条件','用预科成绩单和语言成绩，对照目标专业规定的最低成绩及先修科目。',['foundation'])
  ];
}
const malaysia = malaysiaSchools.map(([id,school,subjects])=>schoolProject('my-'+id+'-foundation',school+' · 预科 → 本科','马来西亚预科升本科',
  '班级安排先读目标专业认可的预科，再申请升读'+school+'本科。',[
    '学校导图列举的学科方向包括'+subjects+'。先请升导确认预科提供方及目标专业的认可关系。'
  ],malaysiaGoals('5.5–6.0','75–80')));

const localRows = [
  ['sjtu','上海交通大学','商务管理与会计、市场营销、国际理财、国际贸易与商务、商务信息技术、计算机网络技术、创意艺术设计','商科、计算机、艺术设计'],
  ['ecnu','华东师范大学','国际理财、商务会计、国际贸易与商务、国际商务、创意艺术设计','会计与金融、商业管理、市场营销、商业分析、教育学、人工智能、数据科学、网络安全'],
  ['sufe','上海财经大学','商务信息技术、商务会计、国际理财、商务管理','会计金融经济、商业分析、计算机、人工智能、软件工程、数字媒体、教育、传媒、设计'],
  ['lixin','上海立信会计金融学院','会计、金融、管理、人力资源管理、商业分析、市场营销','会计金融、管理、市场营销、银行与数字金融、商业分析、人文社科、计算机科学、信息系统'],
  ['sisu','上海外国语大学',null,'商科、计算机、传媒、音乐、人文社科']
];
function domestic(id, school, kind, majors, overseas, english, grade) {
  return schoolProject(id,school+' · '+kind,'国内国际本科','导图专业示例包括'+majors+'。',[
    '导图在该类型旁列出的衔接方向为'+overseas+'。国内专业与海外学位的实际对应关系由项目确认。'
  ],[...guideTargets(english,grade),schoolDiploma(),
    goal('match','确认国内专业与目标海外学位的对应关系','获取适用于本人届次的衔接专业及学分说明。'),
    goal('progression','达到对应项目的转段条件','用国内阶段成绩单、已获学分及所需语言证明核实。')
  ]);
}
const domesticProjects = [];
for (const [key,school,majors] of localRows) {
  if(majors)domesticProjects.push(domestic('cn-'+key+'-sqa31',school,'SQA 3+1',majors,'英国埃克塞特大学、纽卡斯尔大学、约克大学','4.5+','75+'));
}
for (const [key,school,,majors] of localRows) {
  domesticProjects.push(domestic('cn-'+key+'-22',school,'2+2（英澳衔接意向）',majors,'澳大利亚莫纳什大学、昆士兰大学或英国伯明翰大学','5.0+','75+'));
}
domesticProjects.push(domestic('cn-sisu-12','上海外国语大学','1+2','会计、精算研究、商业法、经济、金融、管理、可持续发展研究、传媒与创意、教育','澳大利亚莫纳什大学','5.5+','80+'));
for(const [key,school] of malaysiaSchools.filter(([key])=>key==='nottingham'||key==='southampton')) {
  domesticProjects.push(schoolProject('cn-22-my-'+key,'2+2 衔接意向 · '+school,'马来西亚预科升本科',
    '学校导图将该分校列为国内 2+2 的衔接意向；本班赴马来西亚的选择须先完成认可预科。',[
      '先请升导确认国内院校、本人专业与预科的衔接是否可行，以及预科如何计入学制。图中未逐一配对，也未说明学分抵扣。', '目标中的雅思 5.0+ 和 GPA 75+ 属国内 2+2 起点参考；另请按导图马来西亚方向参考（雅思 5.5–6.0、GPA 75–80）及目标校实际要求核对。'
    ],malaysiaGoals('5.0+','75+').flatMap(g=>g.id==='progression'
      ? [goal('match','取得项目方对本人衔接安排的确认','核对预科提供方、国内项目、目标专业及预科与 2+2 的学分安排。'),g]
      : [g])));
}

export const pathways = [
  ...london,...birmingham,...rmit,...wollongong,...simPreparation,...malaysia,
  ...singapore,...ukau,...domesticProjects
];
export const consultationDestinations = ['美国','加拿大','中国香港','新西兰'];
export const archivedPathwayTitles = {
  uk:'英国院校申请',australia:'澳大利亚院校申请',malaysia:'马来西亚院校申请',
  'sg-international':'新加坡 · 海外院校课程','sg-arts':'新加坡 · 艺术与设计','sg-digital':'新加坡 · 数字娱乐与创意科技',
  'sqa-3-1':'国际本科 · SQA 3+1','joint-2-2':'国际本科 · 2+2','joint-1-2':'国际本科 · 1+2',
  'consult-us':'美国 · 升学咨询意向','consult-canada':'加拿大 · 升学咨询意向','consult-hk':'中国香港 · 升学咨询意向','consult-nz':'新西兰 · 升学咨询意向'
};

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'safemed.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_no TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      hospital TEXT NOT NULL,
      department TEXT NOT NULL,
      description TEXT NOT NULL,
      injury_impact TEXT,
      urgency_level TEXT NOT NULL DEFAULT 'normal',
      status TEXT NOT NULL DEFAULT 'reported',
      reporter TEXT NOT NULL,
      report_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      response_time DATETIME,
      investigate_time DATETIME,
      close_time DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS disposition_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      action TEXT NOT NULL,
      department TEXT NOT NULL,
      operator TEXT NOT NULL,
      remark TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS public_opinions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      platform TEXT,
      spread_count INTEGER DEFAULT 0,
      spread_level TEXT,
      found_time DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      level TEXT,
      address TEXT
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );
  `);
}

function seedInitialData() {
  const hospitalCount = db.prepare('SELECT COUNT(*) as count FROM hospitals').get().count;
  if (hospitalCount > 0) return;

  const insertHospital = db.prepare('INSERT INTO hospitals (name, level, address) VALUES (?, ?, ?)');
  const hospitals = [
    ['市第一人民医院', '三甲', '市中心区人民路1号'],
    ['市第二人民医院', '三甲', '城东区建设路88号'],
    ['市中医院', '三甲', '城西区健康路56号'],
    ['区妇幼保健院', '二甲', '南区滨河大道12号'],
    ['社区卫生服务中心', '一甲', '北区文化路33号']
  ];
  const insertDept = db.prepare('INSERT INTO departments (name) VALUES (?)');
  const departments = ['急诊科', '内科', '外科', '儿科', '妇产科', '骨科', '神经内科', '心内科', '门诊部', '住院部'];

  const insertIncident = db.prepare(`
    INSERT INTO incidents 
    (incident_no, type, hospital, department, description, injury_impact, urgency_level, status, reporter, report_time, response_time, investigate_time, close_time)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertLog = db.prepare(`
    INSERT INTO disposition_logs (incident_id, status, action, department, operator, remark)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertOpinion = db.prepare(`
    INSERT INTO public_opinions (incident_id, title, url, platform, spread_count, spread_level, found_time)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  hospitals.forEach(h => insertHospital.run(h[0], h[1], h[2]));
  departments.forEach(d => insertDept.run(d));

  const incidents = [
    {
      no: 'YL20240601001',
      type: 'violence',
      hospital: '市第一人民医院',
      dept: '急诊科',
      desc: '患者家属因对抢救结果不满，殴打值班医生，致医生头部受伤',
      injury: '值班医生头部裂伤，轻度脑震荡',
      urgency: 'critical',
      status: 'closed',
      reporter: '张护士',
      reportTime: '2024-06-01 08:30:00',
      responseTime: '2024-06-01 08:35:00',
      investigateTime: '2024-06-01 09:10:00',
      closeTime: '2024-06-01 16:30:00',
      logs: [
        { status: 'reported', action: '接报', dept: '医院安保科', operator: '李安保', remark: '急诊科护士电话报警' },
        { status: 'responding', action: '联动响应', dept: '医院安保科', operator: '李安保', remark: '保安3分钟到达现场控制局面' },
        { status: 'responding', action: '联动响应', dept: '辖区派出所', operator: '王警官', remark: '民警10分钟到达现场' },
        { status: 'investigating', action: '调查', dept: '辖区派出所', operator: '王警官', remark: '调取监控，询问证人，固定证据' },
        { status: 'investigating', action: '调查', dept: '医院医务科', operator: '赵主任', remark: '组织专家评估医疗行为' },
        { status: 'closed', action: '处理结案', dept: '辖区派出所', operator: '王警官', remark: '对打人者处以行政拘留10日，罚款500元' }
      ],
      opinions: []
    },
    {
      no: 'YL20240602001',
      type: 'gathering',
      hospital: '市第二人民医院',
      dept: '外科',
      desc: '患者术后并发症死亡，家属组织20余人在医院大厅拉横幅、烧纸钱',
      injury: '造成门诊大厅秩序混乱，部分诊疗活动暂停',
      urgency: 'critical',
      status: 'investigating',
      reporter: '刘主任',
      reportTime: '2024-06-02 10:15:00',
      responseTime: '2024-06-02 10:25:00',
      investigateTime: '2024-06-02 14:00:00',
      closeTime: null,
      logs: [
        { status: 'reported', action: '接报', dept: '医院医务科', operator: '刘主任', remark: '外科主任电话报告' },
        { status: 'responding', action: '联动响应', dept: '医院安保科', operator: '陈队长', remark: '组织保安维持秩序' },
        { status: 'responding', action: '联动响应', dept: '市卫健局', operator: '孙科长', remark: '医政科人员赶赴现场' },
        { status: 'responding', action: '联动响应', dept: '辖区派出所', operator: '周警官', remark: '民警到达现场劝导' },
        { status: 'investigating', action: '调查', dept: '市卫健局', operator: '孙科长', remark: '组织专家讨论病例' }
      ],
      opinions: []
    },
    {
      no: 'YL20240603001',
      type: 'online',
      hospital: '市中医院',
      dept: '门诊部',
      desc: '网友在微博发帖称中医院"小病大治"，短短半天转发5000+',
      injury: '医院声誉受损，咨询投诉电话激增',
      urgency: 'high',
      status: 'responding',
      reporter: '舆情监测员',
      reportTime: '2024-06-03 09:00:00',
      responseTime: '2024-06-03 09:30:00',
      investigateTime: null,
      closeTime: null,
      logs: [
        { status: 'reported', action: '接报', dept: '医院宣传科', operator: '舆情监测员', remark: '日常舆情监测发现' },
        { status: 'responding', action: '联动响应', dept: '市卫健局宣传处', operator: '吴处长', remark: '启动舆情应对预案' }
      ],
      opinions: [
        { title: '中医院坑人！感冒花了三千块', url: 'https://weibo.com/123456789/abcdef', platform: '微博', count: 5680, level: 'high', foundTime: '2024-06-03 08:45:00' },
        { title: '曝光市中医院过度医疗', url: 'https://bbs.example.com/thread-12345', platform: '本地论坛', count: 1200, level: 'medium', foundTime: '2024-06-03 09:10:00' }
      ]
    },
    {
      no: 'YL20240604001',
      type: 'threat',
      hospital: '区妇幼保健院',
      dept: '妇产科',
      desc: '产妇家属因对分娩过程不满，扬言要"找医生算账"',
      injury: '当事医生心理受影响，暂时停岗',
      urgency: 'high',
      status: 'investigating',
      reporter: '护士长',
      reportTime: '2024-06-04 15:20:00',
      responseTime: '2024-06-04 15:35:00',
      investigateTime: '2024-06-04 17:00:00',
      closeTime: null,
      logs: [
        { status: 'reported', action: '接报', dept: '妇产科', operator: '护士长', remark: '家属在护士站大声争吵时出言威胁' },
        { status: 'responding', action: '联动响应', dept: '医院安保科', operator: '保安队长', remark: '加强妇产科安保力量' },
        { status: 'responding', action: '联动响应', dept: '辖区派出所', operator: '社区民警', remark: '上门约谈家属' },
        { status: 'investigating', action: '调查', dept: '医院医务科', operator: '医务科主任', remark: '核查诊疗过程是否规范' }
      ],
      opinions: []
    },
    {
      no: 'YL20240605001',
      type: 'violence',
      hospital: '社区卫生服务中心',
      dept: '全科门诊',
      desc: '醉酒患者因排队问题推搡医生，摔砸办公物品',
      injury: '医生手臂擦伤，电脑显示器损坏',
      urgency: 'medium',
      status: 'reported',
      reporter: '导诊护士',
      reportTime: '2024-06-05 19:45:00',
      responseTime: null,
      investigateTime: null,
      closeTime: null,
      logs: [
        { status: 'reported', action: '接报', dept: '社区卫生服务中心', operator: '导诊护士', remark: '患者醉酒后滋事' }
      ],
      opinions: []
    },
    {
      no: 'YL20240606001',
      type: 'online',
      hospital: '市第一人民医院',
      dept: '心内科',
      desc: '抖音视频称心内科医生收红包，点赞过万',
      injury: '涉事医生名誉受损，科室工作受影响',
      urgency: 'high',
      status: 'investigating',
      reporter: '宣传科',
      reportTime: '2024-06-06 11:00:00',
      responseTime: '2024-06-06 11:20:00',
      investigateTime: '2024-06-06 14:30:00',
      closeTime: null,
      logs: [
        { status: 'reported', action: '接报', dept: '医院宣传科', operator: '宣传干事', remark: '抖音短视频平台监测到' },
        { status: 'responding', action: '联动响应', dept: '市卫健局', operator: '纪检组', remark: '介入调查' },
        { status: 'investigating', action: '调查', dept: '医院纪委', operator: '纪委书记', remark: '调取相关记录，约谈当事人' }
      ],
      opinions: [
        { title: '实拍市一院心内科医生收红包', url: 'https://www.douyin.com/video/1234567890', platform: '抖音', count: 15200, level: 'high', foundTime: '2024-06-06 10:30:00' }
      ]
    },
    {
      no: 'YL20240607001',
      type: 'gathering',
      hospital: '市中医院',
      dept: '住院部',
      desc: '老年患者病逝，家属十余人群聚住院部讨说法',
      injury: '住院部秩序受影响，其他患者家属有意见',
      urgency: 'medium',
      status: 'closed',
      reporter: '住院部主任',
      reportTime: '2024-06-07 08:00:00',
      responseTime: '2024-06-07 08:15:00',
      investigateTime: '2024-06-07 10:00:00',
      closeTime: '2024-06-07 18:00:00',
      logs: [
        { status: 'reported', action: '接报', dept: '住院部', operator: '住院部主任', remark: '患者凌晨病逝，早晨家属聚集' },
        { status: 'responding', action: '联动响应', dept: '医院安保科', operator: '安保科长', remark: '到场维持秩序' },
        { status: 'responding', action: '联动响应', dept: '辖区派出所', operator: '民警', remark: '到场劝导疏散' },
        { status: 'investigating', action: '调查', dept: '医务科', operator: '医务科长', remark: '向家属解释病情和治疗过程' },
        { status: 'closed', action: '处理结案', dept: '医患纠纷调解中心', operator: '调解员', remark: '家属理解病情，达成和解，离开医院' }
      ],
      opinions: []
    },
    {
      no: 'YL20240608001',
      type: 'threat',
      hospital: '市第二人民医院',
      dept: '骨科',
      desc: '患者对手术效果不满意，短信威胁主治医生',
      injury: '医生收到威胁短信，情绪紧张',
      urgency: 'normal',
      status: 'responding',
      reporter: '主治医生',
      reportTime: '2024-06-08 14:30:00',
      responseTime: '2024-06-08 15:00:00',
      investigateTime: null,
      closeTime: null,
      logs: [
        { status: 'reported', action: '接报', dept: '骨科', operator: '主治医生', remark: '收到患者威胁短信已截图保存' },
        { status: 'responding', action: '联动响应', dept: '医院安保科', operator: '安保人员', remark: '加强医生上下班安保' }
      ],
      opinions: []
    }
  ];

  incidents.forEach(inc => {
    const info = insertIncident.run(
      inc.no, inc.type, inc.hospital, inc.dept, inc.desc, inc.injury,
      inc.urgency, inc.status, inc.reporter,
      inc.reportTime, inc.responseTime, inc.investigateTime, inc.closeTime
    );
    const incidentId = info.lastInsertRowid;

    inc.logs.forEach(log => {
      insertLog.run(incidentId, log.status, log.action, log.dept, log.operator, log.remark);
    });

    inc.opinions.forEach(op => {
      insertOpinion.run(incidentId, op.title, op.url, op.platform, op.count, op.level, op.foundTime);
    });
  });
}

initDatabase();
seedInitialData();

module.exports = db;

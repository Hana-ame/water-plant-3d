export type UnitKind = 'intake' | 'screen' | 'coagulation' | 'sedimentation' | 'filtration' | 'disinfection' | 'reservoir' | 'pump';

export interface ProcessUnit {
  id: string;
  index: number;
  name: string;
  en: string;
  kind: UnitKind;
  color: number;
  position: [number, number, number];
  summary: string;
  detail: string;
  metrics: { label: string; value: string }[];
}

export const PROCESS_UNITS: ProcessUnit[] = [
  {
    id: 'intake',
    index: 1,
    name: '取水与提升',
    en: 'Intake & Pump',
    kind: 'intake',
    color: 0x2f9ed4,
    position: [-26, 0, 2],
    summary: '从水源取水，经格栅拦截大块杂物后由提升泵送入处理线。',
    detail:
      '取水泵房将原水提升至厂区高程，为后续重力流程提供水头。进水口设置粗格栅与细格栅两级拦截，去除漂浮物、树枝及大颗粒杂质，保护后续水泵与构筑物。',
    metrics: [
      { label: '设计流量', value: '12 万 m³/d' },
      { label: '提升扬程', value: '18 m' },
      { label: '格栅间隙', value: '5 / 20 mm' },
    ],
  },
  {
    id: 'screen',
    index: 2,
    name: '混凝反应',
    en: 'Coagulation',
    kind: 'coagulation',
    color: 0x2bb3a3,
    position: [-18.5, 0, -1],
    summary: '投加混凝剂，经机械搅拌使胶体脱稳，形成微小絮体。',
    detail:
      '在原水中投加聚合氯化铝（PAC）与助凝剂，通过多级机械搅拌池完成混合与反应。胶体颗粒脱稳后相互碰撞黏结，逐步形成可视的矾花絮体，为沉淀创造条件。',
    metrics: [
      { label: '搅拌级数', value: '3 级' },
      { label: 'GT 值', value: '60~80 s⁻¹' },
      { label: 'PAC 投加', value: '20 mg/L' },
    ],
  },
  {
    id: 'sedimentation',
    index: 3,
    name: '沉淀池',
    en: 'Sedimentation',
    kind: 'sedimentation',
    color: 0x4c8fd6,
    position: [-9, 0, 1.5],
    summary: '絮体在中心进水辐流式沉淀池中沉降，泥水分离。',
    detail:
      '采用中心进水、周边出水的辐流式沉淀池。絮体在池内缓慢沉降形成污泥层，由刮泥机连续刮至中心污泥斗，经排泥管排出；澄清水从周边溢流堰汇入集水渠。',
    metrics: [
      { label: '池体直径', value: '32 m' },
      { label: '表面负荷', value: '1.2 m³/(m²·h)' },
      { label: '停留时间', value: '2.5 h' },
    ],
  },
  {
    id: 'filtration',
    index: 4,
    name: '过滤池',
    en: 'Filtration',
    kind: 'filtration',
    color: 0x6f7fd8,
    position: [0, 0, -1.5],
    summary: '石英砂滤料截留残余悬浮物，进一步降低浊度。',
    detail:
      '采用 V 型滤池，滤料为均质石英砂，垫层为承托砾石。沉淀出水自上而下通过滤料层，残余絮体与微生物被截留。滤池按水头损失或周期自动进行气水反冲洗。',
    metrics: [
      { label: '滤池格数', value: '8 格' },
      { label: '滤速', value: '8 m/h' },
      { label: '出水浊度', value: '< 0.5 NTU' },
    ],
  },
  {
    id: 'disinfection',
    index: 5,
    name: '消毒接触',
    en: 'Disinfection',
    kind: 'disinfection',
    color: 0x2fa8c9,
    position: [9, 0, 1],
    summary: '投加次氯酸钠，在接触池中灭活病原微生物。',
    detail:
      '滤后水投加次氯酸钠消毒液，在折板式接触池中保证足够的接触时间，使细菌与病毒被有效灭活，同时维持管网末梢的余氯，抑制二次污染。',
    metrics: [
      { label: '接触时间', value: '≥ 30 min' },
      { label: '余氯', value: '0.3~0.5 mg/L' },
      { label: '消毒方式', value: 'NaClO' },
    ],
  },
  {
    id: 'reservoir',
    index: 6,
    name: '清水池',
    en: 'Clear Well',
    kind: 'reservoir',
    position: [18, 0, -0.5],
    color: 0x3fbfd6,
    summary: '储存达标清水，调节产水与供水之间的流量差。',
    detail:
      '清水池用于调节净水厂产水量与管网用水量之间的不平衡，并保证消毒接触时间。池体为全封闭钢筋混凝土结构，内壁食品级防腐涂层，配备液位在线监测。',
    metrics: [
      { label: '有效容积', value: '8000 m³' },
      { label: '池体数量', value: '2 座' },
      { label: '液位监测', value: '在线' },
    ],
  },
  {
    id: 'pump',
    index: 7,
    name: '送水泵房',
    en: 'Distribution',
    kind: 'pump',
    color: 0x27a6b8,
    position: [26, 0, 1.5],
    summary: '变频送水泵组将清水加压送入城市供水管网。',
    detail:
      '送水泵房配置多台变频调速泵组，根据管网压力反馈自动调节出水流量与压力，保障高峰用水期的稳定供水。出厂水经流量计与压力计在线计量后进入主干管网。',
    metrics: [
      { label: '泵组配置', value: '4 用 2 备' },
      { label: '出厂压力', value: '0.42 MPa' },
      { label: '出厂水质', value: '达标率 100%' },
    ],
  },
];

export const STAGE_COLORS = {
  water: 0x2ba7d6,
  waterDeep: 0x14779e,
  concrete: 0x9fb3bd,
  concreteDark: 0x5c757f,
  metal: 0x879aa4,
  pipe: 0x3b6f83,
};

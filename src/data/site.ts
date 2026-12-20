export const siteConfig = {
  name: "WXYG关系网",
  tagline: "把一起开黑的人，连成一张会呼吸的网",
  description:
    "记录每位伙伴常玩的游戏、出没时间与性格，用圆形头像卡片自由连线、拖拽，形成属于你们的专属关系网。",
  promptChips: ["三角洲", "游戏麦", "TS", "周六", "周末"],
  nav: [
    { key: "network", label: "关系网" },
    { key: "manage", label: "人物档案" },
    { key: "guide", label: "使用说明" },
  ],
};

export const gameOptions = [
  "三角洲行动",
  "无畏契约",
  "英雄联盟",
  "CS2",
  "永劫无间",
  "绝地求生",
  "魔兽世界",
  "原神",
  "星际争霸",
  "其他",
];

export const timeOptions = [
  "工作日晚上",
  "周末白天",
  "周末通宵",
  "午休碎片时间",
  "深夜场",
  "随缘在线",
];

export const personalityOptions = [
  "指挥型",
  "冲锋型",
  "气氛组",
  "稳健老铁",
  "技术流",
  "陪玩型",
  "沉默狙击手",
];

export const categoryPalette = [
  { name: "开黑核心", color: "#6aa9ff" },
  { name: "周末常驻", color: "#7bd8b8" },
  { name: "气氛担当", color: "#ffc46b" },
  { name: "技术指导", color: "#c39bff" },
  { name: "偶尔路过", color: "#ff9db0" },
  { name: "新朋友", color: "#8fd2ff" },
];

export const guideSteps = [
  {
    title: "添加伙伴档案",
    text: "在「人物档案」里填写名称、头像、常玩游戏、空余时间与性格，分类会自动帮你归纳。",
  },
  {
    title: "点开圆形头像",
    text: "关系网中每位伙伴默认只露出圆形头像与名称，点击卡片才会展开完整资料。",
  },
  {
    title: "自由连线与拖拽",
    text: "在连线模式下，依次点击两张头像卡片即可建立关系；拖动卡片可任意调整布局。",
  },
  {
    title: "随处同步",
    text: "所有改动会写入云端数据库，其他人打开同一域名即可看到最新关系网。",
  },
];

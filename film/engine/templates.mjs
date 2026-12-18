// 模板注册表（引擎 v0.4）—— props 默认值 / 模板组件 / 锚点白名单。由脚本生成，手改请谨慎。
export const PROP_DEFAULTS = {
  "toast.title": "陈屿",
  "toast.body": "北哥，在吗。",
  "qq.meName": "小北",
  "qq.contact": "陈屿",
  "gpt.title": "旧硬盘恢复",
  "gpt.project": "小北的资料",
  "gpt.userName": "小北",
  "xp.chatTitle": "与 陈屿 聊天中",
  "xp.sign": "离高考，还有 361 天",
  "xp.infoLine": "陈屿：暑假还剩好多天 ^_^",
  "w11.icon.pc": "此电脑",
  "w11.icon.recycle": "回收站",
  "w11.icon.backup": "旧硬盘备份",
  "w11.weather.temp": "14°C",
  "w11.weather.cond": "晴",
  "w11.search": "搜索",
  "qq.search": "搜索",
  "qq.time": "23:41",
  "qq.daytime": "今天 23:41",
  "qq.typing": "对方正在输入…",
  "qq.send": "发送",
  "qq.online": "在线",
  "qq.offline": "离线",
  "gpt.newchat": "新建聊天",
  "gpt.nav.search": "搜索聊天",
  "gpt.nav.images": "图片",
  "gpt.nav.library": "库",
  "gpt.nav.projects": "项目",
  "gpt.nav.scheduled": "已安排",
  "gpt.nav.apps": "应用",
  "gpt.sec.projects": "项目",
  "gpt.sec.recent": "最近",
  "gpt.recent1": "离职补偿怎么算",
  "gpt.recent1.date": "昨天",
  "gpt.recent2": "爸的体检报告",
  "gpt.recent2.date": "周一",
  "gpt.recent3": "周末回家车票",
  "gpt.recent3.date": "周日",
  "gpt.recent4": "宽带怎么续费",
  "gpt.recent4.date": "7月11日",
  "gpt.placeholder": "询问任何问题",
  "gpt.thinking": "正在思考…",
  "gpt.thought": "已思考 2 秒 ›",
  "xp.icon.album": "相册",
  "xp.task1": "腾讯QQ 2009",
  "xp.nick": "北",
  "xp.tab.friends": "QQ好友",
  "xp.group.friends": "我的好友 (9/12)",
  "xp.group.mid": "初中同学 (5/31)",
  "xp.group.family": "家人 (2/2)",
  "xp.group.strangers": "陌生人",
  "xp.btn.contacts": "通讯录",
  "xp.btn.groups": "QQ 群 / 社区",
  "xp.btn.recent": "最近联系人",
  "xp.tab.chat": "聊天",
  "xp.tab.fun": "娱乐",
  "xp.tab.apps": "应用",
  "xp.tab.tools": "工具",
  "xp.tool.voice": "🎙️ 语音 ▾",
  "xp.tool.file": "📁 传文件 ▾",
  "xp.tool.sms": "📱 短信 ▾",
  "xp.tool.invite": "👥 邀请",
  "xp.tool2.history": "聊天记录 ▾",
  "xp.hint": "按Ctrl+Enter键发送消息",
  "xp.btn.close": "关闭(C)",
  "xp.btn.send": "发送(S)"
};

export const ANCHOR_SELECTORS = {"center": null, "toast": "#w11-toast", "gpt.window": "#gpt-window", "gpt.compose": ".gpt-compose", "gpt.input": ".gpt-input", "gpt.thread": ".gpt-thread", "qq.window": "#qq-modern", "qq.compose": ".qqm-compose", "qq.input": ".qqm-input", "qq.messages": ".qqm-msgs", "xp.chat": "#qq-chat", "xp.chatlog": ".qqc-log", "xp.chatinput": ".qqc-input", "xp.panel": "#qq-panel", "ime.modern": "#ime-modern", "ime.legacy": "#ime-legacy-cand"};
export const ANCHOR_NAMES = Object.keys(ANCHOR_SELECTORS);

export const CLICK_ANCHORS = {"toast": "toast", "qq.input": "qq.input", "gpt.input": "gpt.input", "taskbar.qq": "taskbar.qq", "taskbar.gpt": "taskbar.gpt"};
export const CLICK_ANCHOR_SELECTORS = {"taskbar.gpt": "[data-anchor=\"taskbar.gpt\"]", "taskbar.qq": "[data-anchor=\"taskbar.qq\"]"};

export const TEMPLATES = {
  "win11.desktop": { name: "Win11 桌面 + 任务栏", selector: "#world-w11", props: ["w11.icon.pc", "w11.icon.recycle", "w11.icon.backup", "w11.weather.temp", "w11.weather.cond", "w11.search"] },
  "win11.toast": { name: "现代 QQ 通知", selector: "#w11-toast", props: ["toast.title", "toast.body"] },
  "win11.qq": { name: "现代 QQ 窗口", selector: "#qq-modern", props: ["qq.meName", "qq.contact", "qq.search", "qq.time", "qq.daytime", "qq.typing", "qq.send", "qq.online", "qq.offline"] },
  "win11.gpt": { name: "ChatGPT 窗口", selector: "#gpt-window", props: ["gpt.title", "gpt.project", "gpt.userName", "gpt.newchat", "gpt.nav.search", "gpt.nav.images", "gpt.nav.library", "gpt.nav.projects", "gpt.nav.scheduled", "gpt.nav.apps", "gpt.sec.projects", "gpt.sec.recent", "gpt.recent1", "gpt.recent1.date", "gpt.recent2", "gpt.recent2.date", "gpt.recent3", "gpt.recent3.date", "gpt.recent4", "gpt.recent4.date", "gpt.placeholder", "gpt.thinking", "gpt.thought"] },
  "xp.desktop": { name: "XP 桌面 + 任务栏", selector: "#world-xp", props: ["xp.icon.album", "xp.task1", "xp.chatTitle"] },
  "xp.qq-panel": { name: "QQ2009 主面板", selector: "#qq-panel", props: ["xp.nick", "xp.sign", "xp.tab.friends", "xp.group.friends", "xp.group.mid", "xp.group.family", "xp.group.strangers", "xp.btn.contacts", "xp.btn.groups", "xp.btn.recent"] },
  "xp.qq-chat": { name: "QQ2009 聊天窗口", selector: "#qq-chat", props: ["xp.chatTitle", "xp.infoLine", "xp.tab.chat", "xp.tab.fun", "xp.tab.apps", "xp.tab.tools", "xp.tool.voice", "xp.tool.file", "xp.tool.sms", "xp.tool.invite", "xp.tool2.history", "xp.hint", "xp.btn.close", "xp.btn.send"] },
  "ime.modern": { name: "现代搜狗候选框", selector: "#ime-modern", props: [] },
  "ime.legacy": { name: "XP 老式输入法", selector: "#ime-legacy-cand", props: [] },
};

export const JS_PROP_KEYS = ["qq.online", "qq.offline", "qq.typing", "gpt.placeholder", "gpt.thinking", "gpt.thought"];

export const LIST_KEYS = ["qq.sessions", "xp.friends"];
export const IMAGE_KEYS = ["toast.avatar", "win11.wall", "xp.wall"];

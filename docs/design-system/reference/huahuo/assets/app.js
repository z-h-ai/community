/* 花火 Collective 网站原型：数据和账号都存在浏览器 localStorage，只做演示，不上传任何服务器。 */
const EVENTS = [
	{
		id: "bh01",
		vol: "VOL.01",
		type: "Build Hour",
		kw: "AI MV",
		status: "open",
		title: ["1 小时", "用 AI 做出", "一支 MV"],
		short: "1 小时，用 AI 做出一支 MV",
		date: "2026-11-28",
		dateText: "11.28 周六",
		time: "14:00–17:00",
		city: "深圳",
		place: "深圳湾科技生态园 2A 号楼 1107 · MIP",
		cap: 24,
		seeded: 17,
		price: "原价 ¥99，限时免费",
		who: "零基础也能来，带上电脑和好奇心就行",
		award: "前三名颁发奖状",
		tools: "Tunee、即梦、剪映",
		partners: [
			["支持", "周周黑客松"],
			["场地支持", "MIP"],
		],
		highlights: [
			"助教全程带，现场教会工具",
			"做完带走一支自己的 MV",
			"路演互投，现场颁奖",
		],
		agenda: [
			["13:30", "签到组队", "凑满 4–5 人成一队"],
			["14:00", "开场", "认识花火、队伍亮相、讲规则"],
			["14:20", "创作 1 小时", "写词 → 做歌 + 出画面 → 剪成 MV"],
			["15:25", "路演", "每队 4 分钟：播作品 + 讲"],
			["16:05", "投票", "每人最多 3 票，不投自己队"],
			["16:25", "颁奖", "感言、合影、下期预告"],
		],
		how: [
			["签到组队", "现场凑满 4–5 人成一队"],
			["创作 1 小时", "围绕当期题目，用 AI 做出作品"],
			["路演 4 分钟", "播作品，讲你们怎么做的"],
			["互投颁奖", "每人 3 票，不投自己队"],
		],
		rule: "第 1 个提交 +2 票，第 2、3 个 +1 票；4 分钟内讲完 +1 票",
		remind: "带上电脑和充电器，13:30 前到场",
		poster: "assets/posters/bh01.jpg",
		// 活动阶段：到点自动切换，统筹也可以在后台手动切
		stageAt: {
			signup: "2026-11-13T12:00",
			confirm: "2026-11-26T20:00",
			live: "2026-11-28T14:00",
			vote: "2026-11-28T16:05",
			result: "2026-11-28T16:25",
		},
		stageText: {
			signup: "11.13 – 11.26",
			confirm: "11.26 – 11.27",
			live: "11.28 14:00",
			vote: "11.28 16:05",
			result: "11.28 16:25",
		},
		prize: ["前三名颁发奖状", "人气王：得票最多的队"],
		sponsors: [], // 赞助位：空着就显示“招募中”
	},
	{
		id: "cf1108",
		vol: "合办场",
		type: "合办场",
		kw: "AI × Aha",
		status: "done",
		title: ["柴房", "开个好局"],
		short: "柴房开业邀请场 · AI × Aha 系列首期",
		date: "2026-11-08",
		dateText: "11.08 周日",
		time: "20:00–21:30",
		city: "深圳",
		place: "Caai Fong 柴房 · 南山区华文大厦一楼",
		cap: 30,
		seeded: 0,
		price: "免费，邀请制",
		who: "受邀嘉宾",
		partners: [["合作", "柴房"]],
		poster: "assets/posters/cf1108.jpg",
		highlights: ["柴房的故事", "AI × Aha 系列发布", "首期 Aha People 介绍"],
		agenda: [
			["19:40", "签到", "领开局手环"],
			["20:00", "开场欢迎", "Jeff"],
			["20:05", "柴房的故事", "主理人"],
			["20:17", "AI × Aha 系列", "Jeff"],
			["20:29", "首期 Aha People", "3–5 位"],
			["20:54", "合影", "结束"],
		],
	},
	// 12 月示例场次：题目还没定，上线前换成真实活动
	...[
		["bh02", "VOL.02", "2026-12-05", "12.05 周六"],
		["bh03", "VOL.03", "2026-12-12", "12.12 周六"],
		["bh04", "VOL.04", "2026-12-19", "12.19 周六"],
	].map(([id, vol, date, dateText]) => ({
		id,
		vol,
		type: "Build Hour",
		kw: "题目投票中",
		status: "soon",
		demo: true,
		title: ["题目", "投票中"],
		short: "1 小时 AI 黑客松 · 题目由大家投票决定",
		date,
		dateText,
		time: "14:00–17:00",
		city: "深圳",
		place: "地点待定",
		cap: 24,
		seeded: 0,
		price: "待定",
		who: "零基础也能来",
		partners: [],
		highlights: [
			"题目由社群投票决定",
			"现场组队，1 小时做出作品",
			"路演互投，现场颁奖",
		],
		agenda: [
			["13:30", "签到组队", ""],
			["14:00", "开场", ""],
			["14:20", "创作 1 小时", ""],
			["15:25", "路演", ""],
			["16:05", "投票", ""],
			["16:25", "颁奖", ""],
		],
		prize: ["前三名颁发奖状"],
		sponsors: [],
	})),
];
const PARTNER_LOGO = {
	周周黑客松: "assets/logos/zhouzhou.png",
	MIP: "assets/logos/mip.png",
};
const STAGES = [
	["signup", "开放报名"],
	["confirm", "名单确认"],
	["live", "活动进行"],
	["vote", "现场投票"],
	["result", "结果公布"],
];

// 示例作品：第一场还没办，上线后换成真实提交
const SEED_WORKS = [
	{
		id: "w1",
		eventId: "bh01",
		team: "第 1 队 · 夜航",
		title: "深圳湾的晚风",
		desc: "AI 写词、Tunee 作曲，用即梦把深圳湾夜景做成 MV。",
		author: "示例",
		status: "approved",
		votes: 12,
		v: "",
	},
	{
		id: "w2",
		eventId: "bh01",
		team: "第 2 队 · 早八人",
		title: "打工人的周一",
		desc: "一首 Rap，画面用表情包风格的分镜拼出来。",
		author: "示例",
		status: "approved",
		votes: 9,
		v: "v2",
	},
	{
		id: "w3",
		eventId: "bh01",
		team: "第 3 队 · 猫猫头",
		title: "我家猫的一天",
		desc: "用猫的视角写歌，所有镜头都是 AI 生成的猫。",
		author: "示例",
		status: "approved",
		votes: 15,
		v: "v3",
	},
	{
		id: "w4",
		eventId: "bh01",
		team: "第 4 队 · 回声",
		title: "给十年后的自己",
		desc: "慢歌，把队员小时候的照片做成动态画面。",
		author: "示例",
		status: "approved",
		votes: 7,
		v: "v2",
	},
	{
		id: "w5",
		eventId: "bh01",
		team: "第 5 队 · 无名",
		title: "1 小时之歌",
		desc: "把这 1 小时的创作过程写成了一首歌。",
		author: "示例",
		status: "approved",
		votes: 11,
		v: "",
	},
	{
		id: "w6",
		eventId: "bh01",
		team: "第 6 队 · 方言组",
		title: "潮汕阿嬷",
		desc: "潮汕话歌词，AI 生成老街和工夫茶画面。",
		author: "示例",
		status: "approved",
		votes: 13,
		v: "v3",
	},
];
// 示例成员：上线后换成真实注册用户；微信号只给一起来过同一场活动的人看
const MEMBERS = [
	{
		id: "m1",
		name: "阿肯",
		job: "独立开发",
		city: "深圳",
		bio: "白天写后端，晚上用 AI 做小工具。",
		tags: ["Cursor", "自动化", "小程序"],
		status: ["可以一起做项目"],
		wechat: "aken_dev",
	},
	{
		id: "m2",
		name: "Lily",
		job: "产品经理",
		city: "深圳",
		bio: "想把 AI 用到教育产品里。",
		tags: ["需求分析", "Prompt"],
		status: ["想认识同行"],
		wechat: "lily_pm",
	},
	{
		id: "m3",
		name: "小鱼",
		job: "视频剪辑",
		city: "广州",
		bio: "剪了 5 年片子，最近在玩 AI 视频。",
		tags: ["AI 视频", "剪映", "即梦"],
		status: ["在找队友"],
		wechat: "xiaoyu_cut",
	},
	{
		id: "m4",
		name: "大宇",
		job: "品牌设计",
		city: "深圳",
		bio: "用 AI 出图，做过两个品牌的视觉。",
		tags: ["设计", "Midjourney"],
		status: ["可以一起做项目"],
		wechat: "dayu_design",
	},
	{
		id: "m5",
		name: "Momo",
		job: "学生",
		city: "深圳",
		bio: "大三，对 AI 音乐特别感兴趣。",
		tags: ["AI 音乐", "Suno"],
		status: ["在找队友", "想认识同行"],
		wechat: "momo_music",
	},
	{
		id: "m6",
		name: "阿杰",
		job: "运营",
		city: "深圳",
		bio: "做社群运营，用 AI 写文案和做海报。",
		tags: ["文案", "社群"],
		status: ["想认识同行"],
		wechat: "ajie_ops",
	},
	{
		id: "m7",
		name: "Kiki",
		job: "插画师",
		city: "东莞",
		bio: "画猫的，也让 AI 画猫。",
		tags: ["插画", "AI 绘图"],
		status: ["在找队友"],
		wechat: "kiki_draw",
	},
	{
		id: "m8",
		name: "老周",
		job: "创业者",
		city: "深圳",
		bio: "在做跨境电商，想找人一起做 AI 客服。",
		tags: ["电商", "Agent"],
		status: ["可以一起做项目"],
		wechat: "laozhou_biz",
	},
	{
		id: "m9",
		name: "南风",
		job: "前端开发",
		city: "深圳",
		bio: "喜欢把想法一晚上做成网页。",
		tags: ["前端", "v0", "Cursor"],
		status: ["在找队友"],
		wechat: "nanfeng_fe",
	},
	{
		id: "m10",
		name: "一一",
		job: "咨询顾问",
		city: "香港",
		bio: "帮企业落地 AI，周末来做点好玩的。",
		tags: ["AI 落地", "培训"],
		status: ["可以一起做项目"],
		wechat: "yiyi_consult",
	},
	{
		id: "m11",
		name: "Sam",
		job: "数据分析",
		city: "深圳",
		bio: "Python 和表格的老朋友。",
		tags: ["数据", "Python"],
		status: ["想认识同行"],
		wechat: "sam_data",
	},
	{
		id: "m12",
		name: "橙子",
		job: "短视频博主",
		city: "深圳",
		bio: "小红书 2 万粉，记录用 AI 做东西的过程。",
		tags: ["小红书", "AI 视频"],
		status: ["在找队友"],
		wechat: "chengzi_vlog",
	},
	{
		id: "m13",
		name: "阿布",
		job: "后端开发",
		city: "深圳",
		bio: "在研究怎么让 Agent 稳定干活。",
		tags: ["Agent", "Python"],
		status: ["可以一起做项目"],
		wechat: "abu_backend",
	},
	{
		id: "m14",
		name: "青禾",
		job: "音乐人",
		city: "汕头",
		bio: "写潮汕话歌，用 AI 补编曲。",
		tags: ["AI 音乐", "作词"],
		status: ["想认识同行"],
		wechat: "qinghe_music",
	},
	{
		id: "m15",
		name: "Leo",
		job: "产品设计",
		city: "深圳",
		bio: "做 B 端产品，想多做点有趣的东西。",
		tags: ["UI", "Figma"],
		status: ["在找队友"],
		wechat: "leo_ux",
	},
	{
		id: "m16",
		name: "七七",
		job: "老师",
		city: "深圳",
		bio: "中学老师，想用 AI 帮学生做作品集。",
		tags: ["教育", "Prompt"],
		status: ["想认识同行"],
		wechat: "qiqi_teacher",
	},
];
// 到场和分队：活动后统筹在后台录入（签到表加一列“队名”）
const SEED_ATTEND = [
	...["m1", "m2", "m4", "m6", "m8", "m10"].map((m) => ({
		eventId: "cf1108",
		member: m,
		team: "",
	})),
	...[
		["第 1 队 · 夜航", "m1 m2 m3"],
		["第 2 队 · 早八人", "m4 m5 m6"],
		["第 3 队 · 猫猫头", "m7 m8"],
		["第 4 队 · 回声", "m9 m10 m11"],
		["第 5 队 · 无名", "m12 m13"],
		["第 6 队 · 方言组", "m14 m15 m16"],
	].flatMap(([team, ms]) =>
		ms.split(" ").map((m) => ({ eventId: "bh01", member: m, team })),
	),
];
// 徽章：auto = 系统按记录自动发；其余由统筹 / 助教活动后发，不能自己领
const BADGES = {
	first: { g: "✦", name: "新人首秀", desc: "第一次来花火", by: "自动" },
	regular: { g: "∞", name: "老朋友", desc: "来过 3 场活动", by: "自动" },
	allin: { g: "◎", name: "全勤", desc: "一个月 4 场都来了", by: "自动" },
	fav: { g: "♥", name: "人气王", desc: "本场作品得票最多", by: "自动" },
	top: { g: "★", name: "最佳作品", desc: "本场投票前三名", by: "自动" },
	flash: {
		g: "⚡",
		name: "第一个提交",
		desc: "本场第一个交作品",
		by: "统筹",
	},
	ontime: { g: "⏱", name: "准时收工", desc: "路演 4 分钟内讲完", by: "统筹" },
	assist: {
		g: "✚",
		name: "最佳助攻",
		desc: "主动帮了别的队",
		by: "助教提名",
	},
	captain: { g: "⚑", name: "队长", desc: "带着队伍做完作品", by: "助教提名" },
	newbie: {
		g: "☀",
		name: "破冰王",
		desc: "帮新朋友融入队伍",
		by: "助教提名",
	},
	mentor: { g: "◆", name: "助教", desc: "在现场带过队", by: "统筹" },
	volunteer: { g: "✿", name: "志愿者", desc: "帮忙办过活动", by: "统筹" },
	speaker: { g: "❝", name: "分享嘉宾", desc: "在活动上做过分享", by: "统筹" },
	topic: {
		g: "✎",
		name: "出题人",
		desc: "提的题目被选为活动题目",
		by: "统筹",
	},
	inviter: {
		g: "✉",
		name: "拉新达人",
		desc: "带 3 位朋友来过活动",
		by: "自动",
	},
	cocreate: {
		g: "⬡",
		name: "共创成员",
		desc: "参与过花火共创项目",
		by: "统筹",
	},
	recorder: {
		g: "▣",
		name: "记录官",
		desc: "帮活动拍照、写回顾",
		by: "统筹",
	},
};
const SEED_AWARDS = [
	["m7", "fav", "bh01"],
	["m7", "top", "bh01"],
	["m8", "top", "bh01"],
	["m14", "top", "bh01"],
	["m15", "top", "bh01"],
	["m1", "top", "bh01"],
	["m2", "top", "bh01"],
	["m3", "top", "bh01"],
	["m12", "flash", "bh01"],
	["m4", "ontime", "bh01"],
	["m2", "assist", "bh01"],
	["m1", "captain", "bh01"],
	["m9", "newbie", "bh01"],
	["m10", "speaker", "cf1108"],
	["m6", "volunteer", "cf1108"],
	["m6", "inviter", "bh01"],
	["m5", "topic", "bh01"],
	["m4", "recorder", "cf1108"],
].map(([member, badge, eventId]) => ({ member, badge, eventId }));
const STATUS = ["在找队友", "可以一起做项目", "想认识同行"];

/* ---------- 本地存储 ---------- */
const DB = {
	get(k, d) {
		try {
			return JSON.parse(localStorage.getItem("hh_" + k)) ?? d;
		} catch {
			return d;
		}
	},
	set(k, v) {
		localStorage.setItem("hh_" + k, JSON.stringify(v));
	},
};
const me = () => DB.get("user", null);
const regs = () => DB.get("regs", []);
const myRegs = () => {
	const u = me();
	return u ? regs().filter((r) => r.phone === u.phone) : [];
};
const myReg = (eventId) => myRegs().find((r) => r.eventId === eventId);
const isRegistered = (eventId) => !!myReg(eventId);
// 报名审核：pending 待确认 → approved 已确认 / rejected 未通过；候补(waitlist)转正后才算确认
const regState = (r) =>
	!r ? "" : r.waitlist ? "waitlist" : r.status || "pending";
const REG_TEXT = {
	pending: "待确认",
	approved: "已确认",
	rejected: "未通过",
	waitlist: "候补中",
};
const isApproved = (eventId) => regState(myReg(eventId)) === "approved";
const regCount = (ev) =>
	ev.seeded +
	regs().filter((r) => r.eventId === ev.id && r.status !== "rejected").length;
const evById = (id) => EVENTS.find((e) => e.id === id);
// 阶段：soon 即将开放 / signup … result；已结束的场次直接算 result
function stageOf(ev) {
	if (ev.status === "soon") return "soon";
	if (ev.status === "done") return "result";
	const o = DB.get("stage", {})[ev.id];
	if (o) return o;
	let cur = "signup";
	const now = Date.now();
	for (const [k] of STAGES)
		if (ev.stageAt?.[k] && now >= new Date(ev.stageAt[k]).getTime())
			cur = k;
	return cur;
}
const stageIdx = (ev) => STAGES.findIndex((s) => s[0] === stageOf(ev));
const STAGE_TAG = {
	soon: "即将开放",
	signup: "报名中",
	confirm: "名单确认中",
	live: "进行中",
	vote: "投票中",
	result: "已结束",
};
// 上传：报名已确认，且活动已开始
const uploadBlock = (eventId) => {
	const r = myReg(eventId),
		ev = evById(eventId),
		st = regState(r);
	if (!r) return "你没有报名这一场，只能上传你报名过的场次";
	if (st === "waitlist") return "你还在候补，转正后才能上传";
	if (st === "pending") return "报名还在确认中，确认后才能上传";
	if (st === "rejected") return "这一场的报名没有通过，不能上传";
	if (stageIdx(ev) < 2) return "活动开始后才能上传作品";
	return "";
};
const canUpload = (eventId) => !uploadBlock(eventId);
// 作品：审核通过才公开；自己的待审核作品只有自己能看到
const allWorks = () => [...DB.get("works", []), ...SEED_WORKS];
const works = () => {
	const u = me();
	return allWorks().filter(
		(w) => w.status === "approved" || (u && w.phone === u.phone),
	);
};
const myVotes = () => DB.get("votes", []);
const votesOf = (w) =>
	w.votes +
	(DB.get("simvotes", {})[w.id] || 0) +
	(myVotes().includes(w.id) ? 1 : 0);
const ranking = (eventId) =>
	works()
		.filter((w) => w.eventId === eventId && w.status === "approved")
		.sort((a, b) => votesOf(b) - votesOf(a));
const qs = (k) => new URLSearchParams(location.search).get(k);
const esc = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#39;",
			})[c],
	);
const maskPhone = (p) => p.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2");
// 海报封面：没有海报的场次用火花占位
const posterImg = (ev, cls = "poster") =>
	ev.poster
		? `<div class="${cls} lz">${lzImg(ev.poster, ev.short + " 海报")}</div>`
		: `<div class="${cls} ph"><img class="sp" src="assets/spark-light.svg" alt=""><b class="en">${esc(ev.vol)}</b><span>${esc(ev.kw)}</span></div>`;
// 自动封面：没有上传封面的作品，按作品名和队名排一张，配色按 id 固定
const hashOf = (t) =>
	[...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function coverHTML(w, big) {
	const ev = evById(w.eventId);
	const team = String(w.team || "").split(" · ");
	if (w.cover)
		return `<div class="cover lz ${big ? "big" : ""}"><img src="${w.cover}" alt="" onload="this.parentNode.classList.add('ok')"></div>`;
	return `<div class="cover auto c${hashOf(w.id) % 4} ${big ? "big" : ""}"><i class="shape"></i>
    <span class="cv-top en">${esc(ev?.vol || "")}${team[0] ? " · " + esc(team[0]) : ""}</span>
    <b class="cv-title">${esc(w.title)}</b><span class="cv-team">${esc(team[1] || w.author || "")}</span></div>`;
}
// 分享：手机走系统分享，电脑复制链接
function share(url, title) {
	url = url ? new URL(url, location.href).href : location.href;
	if (navigator.share && matchMedia("(max-width: 900px)").matches)
		return navigator
			.share({ title: title || document.title, url })
			.catch(() => {});
	(navigator.clipboard?.writeText(url) || Promise.reject()).then(
		() => toast("链接已复制，发给朋友吧"),
		() => prompt("复制这个链接", url),
	);
}
// 列表重绘时淡入，不闪
const fade = (el) => {
	if (!el) return;
	el.classList.remove("fade");
	void el.offsetWidth;
	el.classList.add("fade");
};
// 加到日历：生成 .ics
function addCalendar(ev) {
	const [a, b] = ev.time.split("–");
	const d = ev.date.replace(/-/g, "");
	const t = (x) => d + "T" + x.replace(":", "") + "00";
	const ics = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//huahuo//CN",
		"BEGIN:VEVENT",
		`UID:${ev.id}@huahuo`,
		`DTSTART;TZID=Asia/Shanghai:${t(a)}`,
		`DTEND;TZID=Asia/Shanghai:${t(b)}`,
		`SUMMARY:花火 ${ev.vol} · ${ev.short}`,
		`LOCATION:${ev.place}`,
		`DESCRIPTION:${ev.remind || ""} ${new URL("event.html?id=" + ev.id, location.href).href}`,
		"BEGIN:VALARM",
		"TRIGGER:-P1D",
		"ACTION:DISPLAY",
		"DESCRIPTION:明天去花火",
		"END:VALARM",
		"END:VEVENT",
		"END:VCALENDAR",
	].join("\r\n");
	const a2 = document.createElement("a");
	a2.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
	a2.download = `花火_${ev.vol}.ics`;
	a2.click();
	toast("已生成日历文件，打开就能加到日历");
}
// 图片懒加载骨架：加载完去掉闪光
const lzImg = (src, alt = "") =>
	`<img src="${src}" alt="${esc(alt)}" loading="lazy" onload="this.parentNode.classList.add('ok')">`;
// 奖励与赞助：广告位，没有赞助商时显示招募
function sponsorHTML(ev, compact) {
	const logo = (n) =>
		PARTNER_LOGO[n] ? `<img src="${PARTNER_LOGO[n]}" alt="">` : "";
	const partners = ev.partners
		.map(
			(p) =>
				`<span class="sp-item">${logo(p[1])}<span><small>${esc(p[0])}</small>${esc(p[1])}</span></span>`,
		)
		.join("");
	const sponsors = ev.sponsors?.length
		? ev.sponsors
				.map(
					(p) =>
						`<span class="sp-item"><span><small>赞助</small>${esc(p)}</span></span>`,
				)
				.join("")
		: `<a class="sp-item sp-open" href="javascript:toast('原型：联系统筹洽谈赞助，可提供奖品、Token 或场地')"><span><small>赞助位</small>招募中 · 成为本场赞助商 →</span></a>`;
	if (compact) return `<div class="sp-row">${partners}${sponsors}</div>`;
	return `<div class="card sponsor"><div class="kicker">奖励与赞助</div>
    ${ev.prize?.length ? `<ul class="prize">${ev.prize.map((p) => `<li>🏆 ${esc(p)}</li>`).join("")}</ul>` : ""}
    <div class="sp-row">${partners}${sponsors}</div></div>`;
}
/* ---------- 成员、足迹、徽章、队友 ---------- */
const myId = () => {
	const u = me();
	return u ? "u" + u.phone : null;
};
const asMember = (u) => ({
	id: "u" + u.phone,
	name: u.name || "花火新朋友",
	job: u.job || "",
	city: u.city || "",
	bio: u.bio || "",
	tags: u.tags || [],
	status: u.status || [],
	wechat: u.wechat || "",
	self: true,
});
const allMembers = () => {
	const u = me();
	return u ? [asMember(u), ...MEMBERS] : MEMBERS;
};
const memberById = (id) => allMembers().find((m) => m.id === id);
const attends = () => [...SEED_ATTEND, ...DB.get("checkins", [])];
const attendOf = (id) => attends().filter((a) => a.member === id);
const teamOf = (eventId, team) =>
	attends()
		.filter((a) => a.eventId === eventId && a.team === team)
		.map((a) => a.member);
const teammates = (id) =>
	attendOf(id)
		.filter((a) => a.team)
		.map((a) => ({
			...a,
			people: teamOf(a.eventId, a.team).filter((x) => x !== id),
		}))
		.filter((a) => a.people.length);
function badgesOf(id) {
	const list = [...SEED_AWARDS, ...DB.get("awards", [])].filter(
		(a) => a.member === id,
	);
	const at = attendOf(id);
	if (at.length)
		list.unshift({ member: id, badge: "first", eventId: at[0].eventId });
	if (at.length >= 3) list.unshift({ member: id, badge: "regular" });
	return list;
}
// 联系方式：只有一起来过同一场活动的人能看到
const sharedEvents = (a, b) => {
	const ea = attendOf(a).map((x) => x.eventId);
	return [
		...new Set(
			attendOf(b)
				.map((x) => x.eventId)
				.filter((e) => ea.includes(e)),
		),
	];
};
// 社交页暂时隐藏：只有自己的头像能点进个人主页，别人的只显示名字
const avatar = (m, cls = "") =>
	m.self
		? `<a href="me.html" class="avatar ${cls}" title="${esc(m.name)}">${esc(m.name.slice(0, 1))}</a>`
		: `<span class="avatar ${cls}" title="${esc(m.name)}">${esc(m.name.slice(0, 1))}</span>`;
function badgeChip(a) {
	const b = BADGES[a.badge];
	const ev = a.eventId ? evById(a.eventId) : null;
	return `<div class="badge" title="${esc(b.desc)}"><i>${b.g}</i><div><b>${esc(b.name)}</b><small>${ev ? esc(ev.vol) + " · " : ""}${esc(b.desc)}</small></div></div>`;
}
function memberCard(m) {
	const n = badgesOf(m.id).length,
		at = attendOf(m.id).length;
	return `<div class="card mcard">
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px"><span class="avatar">${esc(m.name.slice(0, 1))}</span>
      <div style="min-width:0"><b>${esc(m.name)}</b><div class="muted" style="font-size:12px">${esc([m.job, m.city].filter(Boolean).join(" · ") || "还没填资料")}</div></div></div>
    <p class="muted" style="font-size:13px;margin-bottom:12px">${esc(m.bio || "这个人很懒，什么都没写。")}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${m.status.map((s) => `<span class="tag hot">${esc(s)}</span>`).join("")}${m.tags
		.slice(0, 3)
		.map((t) => `<span class="tag">#${esc(t)}</span>`)
		.join("")}</div>
    <div class="muted" style="font-size:12px;margin-top:auto">来过 ${at} 场 · ${n} 枚徽章</div></div>`;
}
// 个人主页主体（自己和别人共用）
function profileHTML(m) {
	const viewer = myId();
	const shared = viewer && !m.self ? sharedEvents(viewer, m.id) : [];
	const at = attendOf(m.id),
		bs = badgesOf(m.id),
		tm = teammates(m.id);
	const W = works().filter(
		(w) =>
			(m.self && w.phone === me().phone) ||
			at.some(
				(a) => a.team && a.eventId === w.eventId && a.team === w.team,
			),
	);
	const contact = m.self
		? `<span class="tag">微信：${esc(m.wechat || "未填")} · 只有一起来过同一场的人能看到</span>`
		: shared.length && m.wechat
			? `<span class="tag hot">微信：${esc(m.wechat)}</span><span class="muted" style="font-size:12px">你们一起来过 ${shared.map((e) => esc(evById(e).vol)).join("、")}</span>`
			: `<span class="tag">🔒 一起参加过同一场活动后，可以看到 TA 的微信</span>`;
	return (
		`
  <div class="card hero profile">
    <img class="spark-bg" src="assets/spark-light.svg" alt="">
    <div class="z">
      <div class="phead">
        <span class="avatar lg">${esc(m.name.slice(0, 1))}</span>
        <div style="flex:1;min-width:200px">
          <h1 class="h1">${esc(m.name)}</h1>
          <p class="muted" style="font-size:14px">${esc([m.job, m.city].filter(Boolean).join(" · ") || "还没填职业和城市")}</p>
        </div>
        <div class="acts" id="profileActs"></div>
      </div>
      <p style="margin:18px 0 14px;max-width:560px">${esc(m.bio || (m.self ? "还没有一句话介绍。写一句，让一起参加活动的人认识你。" : "这个人很懒，什么都没写。"))}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px">${m.status.map((s) => `<span class="tag hot">${esc(s)}</span>`).join("")}${m.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${contact}</div>
      <div class="pstats">
        <div><div class="num">${at.length}</div><small class="muted">场活动</small></div>
        <div><div class="num">${W.length}</div><small class="muted">个作品</small></div>
        <div><div class="num orange">${bs.length}</div><small class="muted">枚徽章</small></div>
        <div><div class="num">${new Set(tm.flatMap((t) => t.people)).size}</div><small class="muted">个队友</small></div>
      </div>
    </div>
  </div>` +
		secTitle("徽章") +
		(bs.length
			? `<div class="badges">${bs.map(badgeChip).join("")}</div>`
			: `<div class="card dashed"><h3 class="h3">还没有徽章</h3><p class="muted" style="font-size:14px">来一场活动，就能拿到第一枚「新人首秀」。</p></div>`) +
		secTitle("活动足迹") +
		(at.length
			? `<div class="grid">${at
					.map((a) => {
						const e = evById(a.eventId);
						return `<a class="card trail" href="event.html?id=${e.id}">
      <span class="tag hot">${esc(e.vol)}</span><div style="flex:1"><b>${esc(e.short)}</b><div class="muted" style="font-size:12px">${esc(e.dateText)}${a.team ? " · " + esc(a.team) : ""}</div></div>
      <div class="stack">${
			a.team
				? teamOf(a.eventId, a.team)
						.map((id) => memberById(id))
						.filter(Boolean)
						.map(
							(p) =>
								`<span class="avatar sm">${esc(p.name.slice(0, 1))}</span>`,
						)
						.join("")
				: ""
		}</div></a>`;
					})
					.join("")}</div>`
			: `<div class="card dashed"><h3 class="h3">还没有到场记录</h3><p class="muted" style="font-size:14px">活动结束后，统筹会录入到场和分队。</p></div>`) +
		secTitle("一起做过东西的人") +
		(tm.length
			? `<div class="grid g2">${tm
					.map(
						(
							t,
						) => `<div class="card"><div class="muted" style="font-size:12px;margin-bottom:12px">${esc(evById(t.eventId).vol)} · ${esc(t.team)}</div>
      <div style="display:flex;gap:14px;flex-wrap:wrap">${t.people
			.map((id) => memberById(id))
			.filter(Boolean)
			.map(
				(p) =>
					`<div style="text-align:center;font-size:12px;width:56px"><span class="avatar" style="margin:0 auto 4px">${esc(p.name.slice(0, 1))}</span>${esc(p.name)}</div>`,
			)
			.join("")}</div></div>`,
					)
					.join("")}</div>`
			: `<div class="card dashed"><h3 class="h3">还没有队友</h3><p class="muted" style="font-size:14px">在活动现场组队之后，队友会出现在这里。</p></div>`) +
		secTitle("作品") +
		(W.length
			? `<div class="grid g3">${W.map((w) => workCard(w, { noVote: m.self })).join("")}</div>`
			: `<div class="card dashed"><h3 class="h3">还没有作品</h3><p class="muted" style="font-size:14px">参加活动后就能上传那一场的作品。</p></div>`)
	);
}

/* ---------- 公共外壳：电脑顶栏（logo 左 / 导航和头像右）、手机底部 Tab、弹窗 ---------- */
const ICON = {
	home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
	events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
	works: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
	members:
		'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
	me: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	admin: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
	search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
};
const icon = (k) =>
	`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
const isMobile = () => matchMedia("(max-width: 900px)").matches;
function shell(active) {
	const u = me();
	// 导航只有三项：作品和成员都收在活动详情页里，不单独占导航
	const NAV = [
		["index.html", "home", "首页"],
		["events.html", "events", "活动"],
	];
	const navLink = ([href, key, text]) =>
		`<a href="${href}" class="${active === key ? "on" : ""}">${text}</a>`;
	const meBtn = u
		? `<a href="me.html" class="me ${active === "me" ? "on" : ""}"><span class="avatar sm">${esc((u.name || "我").slice(0, 1))}</span><span class="nm">${esc(u.name || maskPhone(u.phone))}</span></a>`
		: `<a href="javascript:openLogin()" class="me login">${icon("me")}<span class="nm">登录</span></a>`;
	// 页面内容统一放进 main
	const main = document.createElement("main");
	main.className = "main";
	const page = document.createElement("div");
	page.className = "page";
	main.appendChild(page);
	[...document.body.children]
		.filter((n) => n.tagName !== "SCRIPT")
		.forEach((n) => page.appendChild(n));
	document.body.classList.add("pg-" + active);
	page.insertAdjacentHTML(
		"beforeend",
		`<footer>花火 Collective · A collective of creative builders · Ideas spark here.
    <span class="foot-links"><a href="javascript:openUpload()" class="only-desktop">上传作品</a><a href="admin.html">统筹后台 · 演示</a></span><br>
    <span class="proto-line">原型演示 · 数据只存在你的浏览器里</span></footer>`,
	);
	document.body.prepend(main);
	document.body.insertAdjacentHTML(
		"afterbegin",
		`
    <header class="topbar"><div class="in">
      <a class="brand" href="index.html"><img src="assets/logo-light.svg" alt="花火 Collective"></a>
      <nav>${NAV.map(navLink).join("")}</nav>
      <span class="sep"></span>
      <span id="topMe">${meBtn}</span>
    </div></header>`,
	);
	document.body.insertAdjacentHTML(
		"beforeend",
		`
    <nav class="tabbar">
      ${tab("index.html", "home", "首页", active)}${tab("events.html", "events", "活动", active)}
      ${tab(u ? "me.html" : "javascript:openLogin()", "me", "我的", active)}
    </nav>
    <div class="toast" id="toast"></div>
    <div class="modal" id="loginModal"><div class="box">
      <button class="x" onclick="closeModal('loginModal')">×</button>
      <div class="kicker">登录 / 注册</div>
      <h3 class="h2" style="margin-bottom:6px">手机号验证一下</h3>
      <p class="muted" style="margin-bottom:22px">没有账号会自动注册。验证后查看报名和作品都用这个账号。</p>
      <div class="form">
        <div class="field"><label>手机号</label><input class="input" id="lgPhone" inputmode="numeric" maxlength="11" placeholder="11 位手机号"></div>
        <div class="field"><label>验证码</label><div style="display:flex;gap:10px"><input class="input" id="lgCode" maxlength="6" placeholder="演示版填任意 4 位">
          <button class="btn btn-ghost" type="button" onclick="toast('演示版不发短信，填任意 4 位数字')">获取</button></div></div>
        <button class="btn btn-primary" onclick="doLogin()">确定</button>
      </div>
    </div></div>`,
	);
}
// 登录 / 报名后只刷新导航里的“我”，页面不重载
function paintUser() {
	const u = me();
	if (!u) return;
	const el = document.getElementById("topMe");
	if (el)
		el.innerHTML = `<a href="me.html" class="me ${document.body.classList.contains("pg-me") ? "on" : ""}"><span class="avatar sm">${esc((u.name || "我").slice(0, 1))}</span><span class="nm">${esc(u.name || maskPhone(u.phone))}</span></a>`;
	document
		.querySelectorAll('.tabbar a[href="javascript:openLogin()"]')
		.forEach((a) => (a.href = "me.html"));
}
const tab = (href, key, text, active) =>
	`<a href="${href}" class="${active === key ? "on" : ""}"><b>${icon(key)}</b>${text}</a>`;
// 分组标题：标题 + 细线 + 右侧操作
const secTitle = (text, action = "") =>
	`<div class="sec-title"><h3>${text}</h3><i></i>${action}</div>`;

/* ---------- 弹窗、提示、登录 ---------- */
function toast(msg) {
	const t = document.getElementById("toast");
	t.textContent = msg;
	t.classList.add("show");
	clearTimeout(t._h);
	t._h = setTimeout(() => t.classList.remove("show"), 2600);
}
function openModal(id) {
	document.getElementById(id)?.classList.add("show");
}
function closeModal(id) {
	document.getElementById(id)?.classList.remove("show");
}
let afterLogin = null;
function openLogin(cb) {
	afterLogin = cb || null;
	openModal("loginModal");
}
function doLogin() {
	const phone = document.getElementById("lgPhone").value.trim();
	const code = document.getElementById("lgCode").value.trim();
	if (!/^1\d{10}$/.test(phone)) return toast("请填写 11 位手机号");
	if (!/^\d{4,6}$/.test(code)) return toast("请填写验证码");
	const users = DB.get("users", {});
	users[phone] = users[phone] || {
		phone,
		name: "",
		joined: new Date().toISOString().slice(0, 10),
	};
	DB.set("users", users);
	DB.set("user", users[phone]);
	closeModal("loginModal");
	paintUser();
	toast("已登录");
	if (afterLogin) {
		const cb = afterLogin;
		afterLogin = null;
		cb();
		return;
	}
	window.onAuth ? window.onAuth() : location.reload();
}
function logout() {
	localStorage.removeItem("hh_user");
	location.href = "index.html";
}
function requireLogin(cb) {
	me() ? cb() : openLogin(cb);
}

/* ---------- 作品卡、投票 ---------- */
function workCard(w, opts = {}) {
	const ev = evById(w.eventId);
	const voted = myVotes().includes(w.id);
	const review =
		w.status === "pending"
			? '<span class="tag warn">审核中 · 只有你能看到</span>'
			: w.status === "rejected"
				? '<span class="tag">未通过审核</span>'
				: "";
	return `<article class="work ${opts.big ? "big" : ""}" data-w="${w.id}">
    <a class="stretch" href="work.html?id=${w.id}" aria-label="${esc(w.title)}"></a>
    ${coverHTML(w, opts.big)}
    <div class="body">
      <div style="display:flex;gap:6px;flex-wrap:wrap"><span class="tag ink">${esc(ev.vol)}</span><span class="tag">${esc(w.team)}</span>${review}</div>
      ${w.cover ? `<h3 class="h3">${esc(w.title)}</h3>` : ""}
      <p class="muted">${esc(w.desc)}</p>
      <div class="foot">${(() => {
			const ppl = teamOf(w.eventId, w.team)
				.map(memberById)
				.filter(Boolean);
			return ppl.length
				? `<div class="stack above">${ppl.map((p) => avatar(p, "sm")).join("")}</div>`
				: `<span class="muted">${esc(w.author === "示例" ? "花火 Build Hour" : w.author)}</span>`;
		})()}
        ${opts.noVote ? "" : voteBtn(w)}</div>
    </div></article>`;
}
// 投票按钮：只有投票阶段能点，其余时候只显示票数
function voteBtn(w, big) {
	if (w.status !== "approved") return "";
	const ev = evById(w.eventId),
		voted = myVotes().includes(w.id);
	return stageOf(ev) === "vote"
		? `<button class="vote above ${voted ? "on" : ""} ${big ? "big" : ""}" data-v="${w.id}" onclick="vote('${w.id}', this)">▲ ${votesOf(w)}</button>`
		: `<span class="vote static ${big ? "big" : ""}" title="投票只在活动现场开放">▲ ${votesOf(w)}</span>`;
}
// 现场投票：只在投票阶段、只给本场确认到场的人；每人 3 票，不投自己
function vote(id, btn) {
	event?.stopPropagation?.();
	requireLogin(() => {
		const w = works().find((x) => x.id === id);
		const v = myVotes();
		const ev = evById(w.eventId);
		if (stageOf(ev) !== "vote") return toast("投票只在活动现场开放");
		if (!isApproved(w.eventId)) return toast("只有本场确认到场的人能投票");
		if (w.phone && w.phone === me().phone)
			return toast("不能给自己的作品投票");
		if (v.includes(id)) {
			DB.set(
				"votes",
				v.filter((x) => x !== id),
			);
		} else {
			const used = v.filter(
				(x) =>
					allWorks().find((y) => y.id === x)?.eventId === w.eventId,
			).length;
			if (used >= 3) return toast("每场最多投 3 票");
			DB.set("votes", [...v, id]);
		}
		const on = myVotes().includes(id);
		document.querySelectorAll(`[data-v="${id}"]`).forEach((b) => {
			b.classList.toggle("on", on);
			b.textContent = `▲ ${votesOf(w)}`;
			b.classList.remove("pop");
			void b.offsetWidth;
			b.classList.add("pop");
		});
		toast(
			on
				? `已投票，本场还剩 ${3 - myVotes().filter((x) => allWorks().find((y) => y.id === x)?.eventId === w.eventId).length} 票`
				: "已取消",
		);
		window.onVote?.();
	});
}

/* ---------- 上传作品：只在电脑上开放；报名已确认 + 活动开始后，只能传自己那一场 ---------- */
// 不写死域名：部署到哪个域名都成立，微信里也能照着操作
const PC_TEXT =
	"上传作品要用电脑打开这个网站（微信里点右上角「···」→ 在浏览器打开），手机上只用来报名和投票。";
function openUpload(eventId) {
	// 手机端完全不给上传入口，任何路径走到这里都只提示去用电脑
	if (isMobile()) return toast(PC_TEXT);
	if (!me()) return openLogin(() => openUpload(eventId));
	const mine = myRegs()
		.map((r) => evById(r.eventId))
		.filter((e) => e && canUpload(e.id));
	if (eventId && uploadBlock(eventId)) return toast(uploadBlock(eventId));
	if (!mine.length)
		return toast(
			myRegs().length
				? myRegs().map((r) => uploadBlock(r.eventId))[0]
				: "报名过活动才能上传作品，先报名一场吧",
		);
	if (!document.getElementById("upModal"))
		document.body.insertAdjacentHTML(
			"beforeend",
			`
    <div class="modal" id="upModal"><div class="box">
      <button class="x" onclick="closeModal('upModal')">×</button>
      <div class="kicker">上传作品</div>
      <h3 class="h2" style="margin-bottom:6px">提交你们队的作品</h3>
      <p class="muted" style="font-size:13px;margin-bottom:20px">提交后统筹会审核，通过后出现在作品墙和现场投票里。</p>
      <div class="form">
        <div class="field"><label>场次<em>*</em></label><select class="select" id="upEvent"></select>
          <small>只列出你报名已确认、且已经开始的场次</small></div>
        <div class="field"><label>作品名<em>*</em></label><input class="input" id="upTitle" maxlength="20" placeholder="例如：深圳湾的晚风"></div>
        <div class="field"><label>队名<em>*</em></label><input class="input" id="upTeam" maxlength="16" placeholder="例如：第 3 队 · 猫猫头"></div>
        <div class="field"><label>一句话介绍<em>*</em></label><textarea class="textarea" id="upDesc" maxlength="80" placeholder="做了什么、用了哪些工具"></textarea></div>
        <div class="field"><label>作品链接</label><input class="input" id="upLink" placeholder="视频号 / B 站 / 网盘链接"></div>
        <div class="field"><label>封面图</label><label class="drop" for="upCover" id="upDrop"><b>点击选择图片</b><br><span class="muted" style="font-size:13px">JPG / PNG，建议 4:3</span></label>
          <input type="file" id="upCover" accept="image/*" hidden onchange="readCover(this)"></div>
        <button class="btn btn-primary" onclick="submitWork()">提交审核</button>
      </div>
    </div></div>`,
		);
	document.getElementById("upEvent").innerHTML = mine
		.map(
			(e) =>
				`<option value="${e.id}" ${e.id === eventId ? "selected" : ""}>${esc(e.vol)} · ${esc(e.short)}</option>`,
		)
		.join("");
	openModal("upModal");
}
let coverData = "";
function readCover(input) {
	const f = input.files[0];
	if (!f) return;
	const img = new Image();
	const url = URL.createObjectURL(f);
	img.onload = () => {
		// 压缩到 800 宽，避免撑满 localStorage
		const c = document.createElement("canvas");
		const s = Math.min(1, 800 / img.width);
		c.width = img.width * s;
		c.height = img.height * s;
		c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
		coverData = c.toDataURL("image/jpeg", 0.8);
		document.getElementById("upDrop").innerHTML =
			`<img src="${coverData}" style="max-height:160px;margin:0 auto;border-radius:8px">`;
	};
	img.src = url;
}
function submitWork() {
	const val = (id) => document.getElementById(id).value.trim();
	const eventId = val("upEvent");
	if (!canUpload(eventId)) return toast(uploadBlock(eventId));
	if (!val("upTitle") || !val("upTeam") || !val("upDesc"))
		return toast("作品名、队名、介绍都要填");
	const link = val("upLink");
	if (link && !/^https?:\/\//.test(link)) return toast("链接要以 http 开头");
	const u = me();
	const list = DB.get("works", []);
	list.unshift({
		id: "u" + Date.now(),
		eventId,
		title: val("upTitle"),
		team: val("upTeam"),
		desc: val("upDesc"),
		link,
		cover: coverData,
		author: u.name || maskPhone(u.phone),
		phone: u.phone,
		votes: 0,
		v: "",
		status: "pending",
		at: new Date().toISOString(),
	});
	try {
		DB.set("works", list);
	} catch {
		return toast("图片太大了，换一张小一点的");
	}
	coverData = "";
	closeModal("upModal");
	toast("已提交，审核通过后上墙");
	window.onWorks
		? window.onWorks()
		: setTimeout(() => location.reload(), 800);
}

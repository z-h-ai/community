/* 活动详情：深色头 + 左内容 / 右侧常驻操作区；报名、投票都就地更新，不刷新页面 */
shell("events");
const E = evById(qs("id")) || EVENTS[0];
document.title = `${E.title.join(" ")} · 花火 Collective`;
const $ = (id) => document.getElementById(id);
const url = () => new URL("event.html?id=" + E.id, location.href).href;
function qrSVG(u) {
	const q = qrcode(0, "M");
	q.addData(encodeURI(decodeURI(u)));
	q.make();
	return q.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
}

// 每次状态变化都重算，再局部重绘
const S = () => {
	const st = stageOf(E),
		r = myReg(E.id),
		n = regCount(E);
	return {
		st,
		si: stageIdx(E),
		r,
		rs: regState(r),
		n,
		left: Math.max(0, E.cap - n),
		open: st === "signup",
		done: st === "result",
	};
};

function mainAction(s, cls = "btn btn-primary") {
	if (s.st === "soon")
		return `<button class="btn btn-ghost" onclick="toast('原型：开放报名时短信提醒你')">开放报名时提醒我</button>`;
	if (s.r) return "";
	if (s.open)
		return `<button class="${cls}" onclick="signup()">${s.left ? "立即报名" : "登记候补"}</button>`;
	if (s.done)
		return `<a class="btn btn-ghost" href="events.html">看看近期活动</a>`;
	return `<button class="btn btn-ghost" disabled>报名已截止</button>`;
}

/* ---------- 头部 ---------- */
function paintHead() {
	const s = S();
	$("head").innerHTML = `<img class="spark-bg" src="assets/spark.svg" alt="">
  <div class="z">
    <a class="muted" href="events.html" style="font-size:13px">← 全部活动</a>
    <div class="kicker" style="margin-top:18px">${E.type === "Build Hour" ? "BUILD HOUR" : esc(E.type)} · ${esc(E.kw)} · ${esc(E.vol)}</div>
    <h1 class="hero-title" style="margin-bottom:16px">${E.title.map(esc).join("<br>")}</h1>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:24px"><span class="tag hot">${STAGE_TAG[s.st]}</span>${E.demo ? '<span class="tag">示例场次</span>' : ""}<span class="tag">${esc(E.price)}</span></div>
    <dl class="meta"><div><dt>日期</dt><dd>${esc(E.dateText)}</dd></div><div><dt>时间</dt><dd>${esc(E.time)}</dd></div>
      <div><dt>报名</dt><dd>${s.n}<span class="muted" style="font-size:14px"> / ${E.cap}</span></dd></div><div><dt>地点</dt><dd style="font-family:var(--cn);font-size:14px;max-width:260px">${esc(E.place)}</dd></div></dl>
  </div>${posterImg(E)}`;
}

/* ---------- 右侧常驻：报名状态 / 下一步 / 排行 / 二维码分享 / 赞助 ---------- */
function paintRail() {
	const s = S();
	let box;
	if (s.r) {
		const t = {
			pending: [
				"报名已提交",
				`统筹会在 ${esc(E.stageText?.confirm || "活动前")} 确认名单，结果短信发到 ${maskPhone(s.r.phone)}。`,
			],
			approved: [
				"报名已确认 ✓",
				`${esc(E.dateText)} ${esc(E.time.split("–")[0])} 见。${E.remind ? esc(E.remind) + "。" : ""}`,
			],
			rejected: [
				"这一场没能排上",
				"名额有限，下一场开放报名时优先通知你。",
			],
			waitlist: ["已登记候补", "有人退出时按顺序转正，短信通知你。"],
		}[s.rs];
		box = `<div class="kicker">我的报名 · ${REG_TEXT[s.rs]}</div><h3 class="h2" style="font-size:19px">${t[0]}</h3><p class="muted" style="font-size:13px;margin-top:4px">${t[1]}</p>
      ${
			["pending", "approved", "waitlist"].includes(s.rs)
				? `<div class="next-steps">
        <button onclick="addCalendar(E)"><i>📅</i>加到日历，前一天提醒</button>
        ${E.tools ? `<button onclick="toast('原型：预习材料确认名单后短信发送')"><i>📖</i>预习材料：${esc(E.tools)}</button>` : ""}
        ${!me()?.name || !me()?.bio ? `<a href="me.html"><i>✎</i>完善资料，让队友认识你</a>` : `<a href="me.html"><i>☺</i>看我的主页</a>`}
        ${s.rs === "approved" && canUpload(E.id) ? `<button class="only-desktop" onclick="openUpload('${E.id}')"><i>＋</i>上传本场作品</button>` : ""}
      </div>`
				: ""
		}`;
	} else if (s.open) {
		box = `<div class="kicker">报名${s.left ? "" : "（候补）"}</div>
      <div style="display:flex;align-items:baseline;gap:6px"><span class="num">${s.left}</span><span class="muted" style="font-size:13px">个名额 · 已有 ${s.n} 人报名</span></div>
      <div class="progress" style="margin:10px 0 14px"><i style="width:${Math.min(100, (s.n / E.cap) * 100)}%"></i></div>
      <button class="btn btn-primary" style="width:100%;height:46px" onclick="signup()">${s.left ? "立即报名" : "登记候补"}</button>
      <p class="muted" style="font-size:12px;margin-top:10px">不用注册，填手机号和昵称就报上了。统筹确认后短信通知，活动前一天再提醒一次。报名即同意活动中拍摄的照片和作品用于宣传，详见<a class="orange" href="javascript:toast('原型：上线前补《报名信息使用说明》')">《报名信息使用说明》</a></p>`;
	} else
		box = `<div class="kicker">报名</div><h3 class="h3">${{ soon: "还没开放报名", confirm: "报名已截止", live: "活动进行中", vote: "现场投票中", result: "这一场已经结束" }[s.st]}</h3>
      <p class="muted" style="font-size:13px;margin:4px 0 12px">${s.st === "soon" ? "题目由社群投票决定，定下来就开放。" : "去看看近期还有哪些活动。"}</p>${mainAction(s)}`;
	const list = ranking(E.id),
		max = Math.max(1, ...list.map(votesOf));
	const rank =
		s.si >= 3 && list.length
			? `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div class="kicker" style="margin:0">${s.done ? "比赛结果" : "投票排行 · 实时"}</div>${s.st === "vote" ? '<i class="dot" style="width:8px;height:8px;border-radius:50%;background:var(--orange);animation:pulse 1.6s infinite"></i>' : ""}</div>
      <ol class="rank" style="margin-top:6px">${list
			.slice(0, 5)
			.map(
				(w, i) =>
					`<li style="grid-template-columns:24px 1fr 40px"><span class="no" style="font-size:15px">${i + 1}</span><a href="work.html?id=${w.id}"><b style="font-size:13px">${esc(w.title)}</b><div class="bar"><i style="width:${(votesOf(w) / max) * 100}%"></i></div></a><span class="n" style="font-size:15px">${votesOf(w)}</span></li>`,
			)
			.join("")}</ol>
      <a class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px" href="#s-rank">看全部</a></div>`
			: "";
	$("rail").innerHTML = `<div class="card fade">${box}</div>${rank}
    <div class="card"><div class="qr-mini"><div class="qr">${qrSVG(url())}</div><div><b style="font-size:14px">拉朋友一起来</b><p class="muted" style="font-size:12px;margin:2px 0 10px">扫码直达这一场</p>
      <button class="btn btn-ink btn-sm" onclick="share(null, '花火 ${esc(E.vol)} · ${esc(E.short)}')">复制链接</button></div></div>
      ${s.si >= 2 && E.stageAt ? `<a class="btn btn-ghost btn-sm" style="width:100%;margin-top:12px" href="screen.html?id=${E.id}" target="_blank">打开现场大屏 ↗</a>` : ""}</div>
    ${E.prize ? sponsorHTML(E) : ""}`;
	// 手机：底部报名条（滚过头部后出现）
	const act = mainAction(s, "btn btn-primary btn-sm");
	$("mbar").innerHTML = s.r
		? `<div style="flex:1"><small>我的报名</small><b>${REG_TEXT[s.rs]}</b></div><button class="btn btn-sm" style="background:#fff;color:var(--ink)" onclick="addCalendar(E)">加日历</button>`
		: act
			? `<div style="flex:1"><small>${esc(E.dateText)} · ${s.open ? `剩 ${s.left} 席` : STAGE_TAG[s.st]}</small><b>${esc(E.short)}</b></div>${act}`
			: "";
}

/* ---------- 左栏各段 ---------- */
const TABS = [
	["s-stage", "进度"],
	["s-rank", "排行"],
	["s-how", "玩法"],
	["s-agenda", "议程"],
	["s-works", "作品"],
	["s-people", "本场的人"],
	["s-about", "关于"],
];
function paintStage() {
	const s = S();
	if (!E.stageAt) return ($("s-stage").innerHTML = "");
	const tip = {
		signup: [
			"报名中",
			`截止后统筹确认名单（${E.stageText.confirm}），结果短信通知。`,
		],
		confirm: ["名单确认中", "统筹正在确认到场名单，确认后短信通知。"],
		live: ["活动进行中", "做完就上传作品，审核通过后进入现场投票。"],
		vote: [
			"现场投票中",
			"确认到场的人每人 3 票，不能投自己队。排行实时更新。",
		],
		result: ["比赛结果已公布", "恭喜获奖的队伍！所有作品都在下面。"],
	}[s.st];
	$("s-stage").innerHTML =
		`<h2>活动进度</h2><div class="card"><div class="stagebar">${STAGES.map(([k, t], i) => `<div class="st ${i < s.si ? "done" : i === s.si ? "on" : ""}"><b>${t}</b><small>${esc(E.stageText[k])}</small></div>`).join("")}</div>
    <div class="banner">${["live", "vote"].includes(s.st) ? '<i class="dot"></i>' : ""}<div style="flex:1;min-width:200px"><b>${tip[0]}</b><p class="muted" style="font-size:13px">${tip[1]}</p></div>
    ${s.st === "vote" ? '<a class="btn btn-primary btn-sm" href="#s-works">去投票</a>' : ""}${s.st === "live" && canUpload(E.id) ? '<button class="btn btn-primary btn-sm only-desktop" onclick="openUpload(\'' + E.id + "')\">上传作品</button>" : ""}</div></div>`;
}
function paintRank() {
	const s = S(),
		list = ranking(E.id);
	if (s.si < 3 || !list.length) return ($("s-rank").innerHTML = "");
	const max = Math.max(1, ...list.map(votesOf));
	const podium = s.done
		? `<div class="podium" style="margin-bottom:20px">${[1, 0, 2]
				.map(
					(i) =>
						list[i] &&
						`<a class="pd ${i ? "" : "p1"}" href="work.html?id=${list[i].id}">
      <div class="rk">${["🥇 第一名", "🥈 第二名", "🥉 第三名"][i]}</div><h4>${esc(list[i].title)}</h4><p class="muted" style="font-size:13px">${esc(list[i].team)} · ${votesOf(list[i])} 票</p></a>`,
				)
				.join("")}</div>`
		: "";
	$("s-rank").innerHTML =
		`<h2>${s.done ? "比赛结果" : "投票排行 · 实时"}</h2><div class="card">${podium}
    <ol class="rank">${list.map((w, i) => `<li><span class="no">${i + 1}</span><a href="work.html?id=${w.id}"><b>${esc(w.title)}</b> <span class="muted" style="font-size:12px">${esc(w.team)}</span><div class="bar"><i style="width:${(votesOf(w) / max) * 100}%"></i></div></a><span class="n">${votesOf(w)}</span></li>`).join("")}</ol></div>`;
}
function paintStatic() {
	$("s-how").innerHTML = E.how
		? `<h2>${esc(E.type)} 怎么玩</h2><div class="card"><div class="grid g4 keep2" style="gap:24px">${E.how
				.map(
					(h, i) =>
						`<div><b class="en orange" style="font-size:13px">0${i + 1}</b><h3 class="h3" style="margin:4px 0">${esc(h[0])}</h3><p class="muted" style="font-size:13px">${esc(h[1])}</p></div>`,
				)
				.join("")}</div>
    ${E.rule ? `<div class="divider"></div><p style="font-size:14px"><b>规则：</b>每人最多 3 票，不投自己队。${esc(E.rule)}。</p>` : ""}</div>`
		: "";
	// 活动当天：高亮现在进行到的议程
	const today = new Date().toISOString().slice(0, 10) === E.date,
		nowHM = new Date().toTimeString().slice(0, 5);
	const cur = today
		? E.agenda
				.map((a) => a[0])
				.filter((t) => t <= nowHM)
				.pop()
		: null;
	$("s-agenda").innerHTML =
		`<h2>议程</h2><div class="card"><ul class="agenda">${E.agenda
			.map(
				(a) =>
					`<li class="${a[0] === cur ? "now" : ""}"><b class="en">${esc(a[0])}</b><div><b>${esc(a[1])}</b>${a[2] ? `<div class="muted" style="font-size:14px">${esc(a[2])}</div>` : ""}</div></li>`,
			)
			.join("")}</ul>
    <div class="divider"></div><p style="font-size:14px">适合谁：${esc(E.who)}</p>${E.tools ? `<p class="muted" style="font-size:13px;margin-top:4px">会用到：${esc(E.tools)}（确认后发预习材料）</p>` : ""}
    <div class="grid g3" style="gap:10px;margin-top:16px">${E.highlights.map((h, i) => `<div class="card soft" style="padding:14px"><b class="en orange" style="font-size:12px">0${i + 1}</b><div style="font-size:14px;font-weight:600">${esc(h)}</div></div>`).join("")}</div></div>`;
	$("s-about").innerHTML =
		`<h2>关于花火</h2><div class="card" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
    <div style="flex:1;min-width:240px"><h3 class="h3"><span class="en">Ideas spark here.</span> 想法在这里点燃</h3>
    <p class="muted" style="font-size:14px;margin-top:4px">花火 Collective 是一群用 AI 做东西的人。每月 4 场线下活动，来过一次现场就能进花火大群。</p></div>
    <a class="btn btn-ghost" href="index.html">认识花火 →</a></div>`;
}
function paintWorks() {
	const s = S();
	const evW = works().filter((w) => w.eventId === E.id);
	if (!evW.length && !s.r) return ($("s-works").innerHTML = "");
	$("s-works").innerHTML =
		`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h2 style="margin:0">本场作品 · ${evW.length}</h2>
    <button class="btn btn-primary btn-sm only-desktop" onclick="openUpload('${E.id}')">上传本场作品</button></div>
    ${s.st === "vote" ? `<div class="notice" style="margin-bottom:12px">投票中：你还有 <b>${3 - myVotes().filter((x) => allWorks().find((y) => y.id === x)?.eventId === E.id).length}</b> 票。点 ▲ 投票，再点一次取消。</div>` : ""}
    <div class="grid g2">${evW.length ? evW.map((w) => workCard(w)).join("") : '<p class="muted">还没有作品，活动开始后就能上传。</p>'}</div>`;
}
function paintPeople() {
	const s = S();
	const att = attends().filter((a) => a.eventId === E.id);
	const teams = [...new Set(att.filter((a) => a.team).map((a) => a.team))];
	const regN = regs().filter(
		(r) => r.eventId === E.id && regState(r) === "approved",
	).length;
	if (!att.length && !regN) return ($("s-people").innerHTML = "");
	$("s-people").innerHTML =
		`<h2>本场的人 · ${att.length || regN}</h2><div class="card">
    ${
		teams.length
			? teams
					.map((t) => {
						const ppl = teamOf(E.id, t)
							.map(memberById)
							.filter(Boolean);
						const w = works().find(
							(x) =>
								x.eventId === E.id &&
								x.team === t &&
								x.status === "approved",
						);
						return `<div class="teamrow"><div class="tt">${esc(t)}${w ? ` · <a class="orange" href="work.html?id=${w.id}">${esc(w.title)}</a>` : ""}</div>
        <div class="faces">${ppl.map((p) => `<span class="f"><span class="avatar">${esc(p.name.slice(0, 1))}</span>${esc(p.name)}</span>`).join("")}</div></div>`;
					})
					.join("")
			: `<p class="muted" style="font-size:14px">${regN} 人已确认到场，现场组队后会出现在这里。</p>`
	}
    ${
		teams.length
			? `<p class="muted" style="font-size:12px;margin-top:16px">按现场分队排列。想把名字从这一页去掉，报名时联系统筹即可。</p>`
			: `<p class="muted" style="font-size:12px;margin-top:12px">名单只显示已确认到场的人。</p>`
	}
  </div>`;
}
function paintTabs() {
	$("tabs").innerHTML = TABS.filter(([id]) => $(id).innerHTML.trim())
		.map(([id, t]) => `<a href="#${id}" data-t="${id}">${t}</a>`)
		.join("");
}
function paintAll() {
	paintHead();
	paintRail();
	paintStage();
	paintRank();
	paintStatic();
	paintWorks();
	paintPeople();
	paintTabs();
	spy();
}
// 只重绘会变的部分
function refresh() {
	paintHead();
	paintRail();
	paintStage();
	paintRank();
	paintWorks();
	paintPeople();
	paintTabs();
	spy();
}
paintAll();

// 滚动高亮当前段落；手机滚过头部后显示底部报名条
function spy() {
	const y = scrollY + 80;
	let on = TABS[0][0];
	TABS.forEach(([id]) => {
		const el = $(id);
		if (el.innerHTML.trim() && el.offsetTop <= y) on = id;
	});
	document
		.querySelectorAll("#tabs a")
		.forEach((a) => a.classList.toggle("on", a.dataset.t === on));
	// 手机：底部报名条一直挂着，进页面第一屏就能点报名
	$("mbar").classList.toggle("show", !!$("mbar").innerHTML && isMobile());
}
addEventListener("scroll", spy, { passive: true });

// 投票阶段：实时刷新排行；投完票就地更新
if (S().st === "vote") {
	setInterval(() => {
		paintRank();
		paintRail();
	}, 3000);
	addEventListener("storage", refresh);
}
window.onVote = () => {
	paintRank();
	paintRail();
	paintWorks();
};
window.onWorks = refresh;
window.onAuth = refresh;

/* ---------- 报名：一步提交 → 统筹确认 → 短信通知；页面不刷新 ---------- */
// 已经登录并且填过昵称的，点一下就直接报上；否则弹一张两格的小表单（手机号 + 昵称）
function signup() {
	const s = S();
	if (!s.open) return;
	if (isRegistered(E.id)) return refresh();
	const u = me();
	if (u && u.name) return doSignup(u.phone, u.name);
	openSignupSheet();
}
function openSignupSheet() {
	const u = me();
	if (!document.getElementById("signupModal"))
		document.body.insertAdjacentHTML(
			"beforeend",
			`
    <div class="modal" id="signupModal"><div class="box">
      <button class="x" onclick="closeModal('signupModal')">×</button>
      <div class="kicker">${esc(E.vol)} · 报名</div>
      <h3 class="h2" style="margin-bottom:6px">${s_left() ? "填完就报上，不用注册" : "名额满了，先登记候补"}</h3>
      <p class="muted" style="font-size:13px;margin-bottom:20px">手机号用来发确认和提醒短信，昵称会显示在本场的队伍里。</p>
      <div class="form">
        <div class="field"><label>手机号<em>*</em></label><input class="input" id="suPhone" inputmode="numeric" maxlength="11" placeholder="11 位手机号" value="${u ? esc(u.phone) : ""}" ${u ? 'readonly style="background:var(--fill)"' : ""}></div>
        <div class="field"><label>昵称<em>*</em></label><input class="input" id="suName" maxlength="20" placeholder="大家怎么叫你" value="${u ? esc(u.name || "") : ""}"></div>
        <button class="btn btn-primary" style="height:46px" onclick="submitSignup()">${s_left() ? "确认报名" : "登记候补"}</button>
        <p class="muted" style="font-size:12px;line-height:1.6;margin-top:-6px">提交后统筹会确认名单，结果短信发到你的手机；活动前一天还会再提醒一次。手机号只用来联系和签到，不外传。</p>
      </div>
    </div></div>`,
		);
	openModal("signupModal");
	setTimeout(() => {
		const el = document.getElementById(u ? "suName" : "suPhone");
		el && el.focus();
	}, 120);
}
const s_left = () => {
	const s = S();
	return s.left > 0;
};
function submitSignup() {
	const phone = document
		.getElementById("suPhone")
		.value.trim()
		.replace(/\s/g, "");
	const name = document.getElementById("suName").value.trim();
	if (!/^1\d{10}$/.test(phone)) return toast("请填写 11 位手机号");
	if (!name) return toast("填个昵称，队伍里好认人");
	doSignup(phone, name);
}
function doSignup(phone, name) {
	const s = S();
	const users = DB.get("users", {});
	const u = users[phone] || {
		phone,
		joined: new Date().toISOString().slice(0, 10),
	};
	users[phone] = { ...u, name: name || u.name || "" };
	DB.set("users", users);
	DB.set("user", users[phone]);
	DB.set("regs", [
		...regs(),
		{
			eventId: E.id,
			name: users[phone].name,
			phone,
			waitlist: !s.left,
			status: "pending",
			at: new Date().toISOString(),
		},
	]);
	closeModal("signupModal");
	paintUser();
	toast(
		s.left
			? "报名成功，统筹确认后短信通知你"
			: "已登记候补，有人退出会短信通知你",
	);
	refresh();
}

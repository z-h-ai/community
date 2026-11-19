/* QA-11 浏览器取证公共库 · 断言判定式与探针 */
const crypto = require("crypto");

const SECRET = "better-auth-secret-12345678901234567890";
function signToken(token) {
	const sig = crypto
		.createHmac("sha256", SECRET)
		.update(token)
		.digest("base64");
	return `${token}.${sig}`;
}
const COOKIE_LIN = `better-auth.session_token=${signToken("qa11-session-token-lin")}`;
const COOKIE_HE = `better-auth.session_token=${signToken("qa11-session-token-he")}`;

// 色 = rgb() / rgba() 字符串解析
function parseRgb(s) {
	const m = s.match(/rgba?\(([^)]+)\)/);
	if (!m) return null;
	const parts = m[1].split(",").map((x) => parseFloat(x.trim()));
	return {
		r: parts[0],
		g: parts[1],
		b: parts[2],
		a: parts.length > 3 ? parts[3] : 1,
	};
}
function hue(r, g, b) {
	const max = Math.max(r, g, b),
		min = Math.min(r, g, b),
		d = max - min;
	if (d === 0) return -1;
	if (max === r) return 60 * (((g - b) / d) % 6);
	if (max === g) return 60 * ((b - r) / d + 2);
	return 60 * ((r - g) / d + 4);
}
function sat(r, g, b) {
	const max = Math.max(r, g, b),
		min = Math.min(r, g, b);
	return max === 0 ? 0 : (max - min) / max;
}
// D-2 修正判定式：靛蓝/蓝紫 = b>=150 && b>g && b-r>60 && r<=130
function isIndigo(v) {
	const c = parseRgb(v);
	if (!c) return false;
	return c.b >= 150 && c.b > c.g && c.b - c.r > 60 && c.r <= 130;
}
// 红：hue<12° 或 >348°，高饱和，非橙（橙族 hue≈15°）
function isRed(v) {
	const c = parseRgb(v);
	if (!c || c.a < 0.05) return false;
	// 白/灰/黑直接排除
	const max = Math.max(c.r, c.g, c.b),
		min = Math.min(c.r, c.g, c.b);
	if (max - min < 40) return false;
	const h = hue(c.r, c.g, c.b);
	return ((h >= 0 && h < 12) || h > 348) && sat(c.r, c.g, c.b) > 0.45;
}
// 值表豁免：橙族（12°<=hue<48）、ink、中性、warn 族
const EXEMPT_EXACT = new Set([
	"rgb(185, 94, 64)",
	"rgb(217, 119, 87)",
	"rgb(20, 20, 19)",
	"rgb(255, 244, 214)",
	"rgb(138, 100, 0)",
	"rgb(232, 152, 120)",
	"rgb(251, 239, 233)",
	"rgb(113, 112, 107)",
]);

const SCAN_PROPS = [
	"color",
	"background-color",
	"border-color",
	"border-top-color",
	"border-bottom-color",
	"border-left-color",
	"border-right-color",
	"outline-color",
	"box-shadow",
	"text-decoration-color",
	"fill",
	"stroke",
	"caret-color",
];

// 已登记残留值族（S-07 白名单 5 语义链）：--brand-main/--brand-soft/--brand-gradient-*/--shadow-color/--sidebar-accent/--sidebar-ring + --primary(=brand-main)
const REG_INDIGO =
	/rgba\(\s*79\s*,\s*70\s*,\s*229(\s*,\s*0?\.(12|14|24|28|34))?\s*\)|rgb\(\s*79\s*,\s*70\s*,\s*229\s*\)|#4f46e5[0-9a-f]{0,2}|#6366f1|#4338ca/i;
// 共享组件语义红（sonner toast 错误态 / --destructive #dc2626）：基线共享件，非迁移域
const SEMANTIC_RED_CLS = /group toast|sonner|toaster/;

function classifyHits(raw) {
	const indigoNew = [],
		indigoReg = [];
	for (const h of raw.indigo || []) {
		if (REG_INDIGO.test(h.value)) indigoReg.push(h);
		else indigoNew.push(h);
	}
	const redNew = [],
		redSem = [];
	for (const h of raw.red || []) {
		if (h.inToast || (h.cls && SEMANTIC_RED_CLS.test(h.cls)))
			redSem.push(h);
		else redNew.push(h);
	}
	return { indigoNew, indigoReg, redNew, redSem };
}

// 页内全元素扫描（viewBox 内 SVG 属性也查）
async function scanPage(page) {
	return page.evaluate((props) => {
		function parseRgb(s) {
			const m = s.match(/rgba?\(([^)]+)\)/);
			if (!m) return null;
			const parts = m[1].split(",").map((x) => parseFloat(x.trim()));
			return {
				r: parts[0],
				g: parts[1],
				b: parts[2],
				a: parts.length > 3 ? parts[3] : 1,
			};
		}
		function hue2(r, g, b) {
			const max = Math.max(r, g, b),
				min = Math.min(r, g, b),
				d = max - min;
			if (d === 0) return -1;
			if (max === r) return 60 * (((g - b) / d) % 6);
			if (max === g) return 60 * ((b - r) / d + 2);
			return 60 * ((r - g) / d + 4);
		}
		function sat2(r, g, b) {
			const max = Math.max(r, g, b),
				min = Math.min(r, g, b);
			return max === 0 ? 0 : (max - min) / max;
		}
		function isIndigo2(v) {
			const c = parseRgb(v);
			return (
				!!c && c.b >= 150 && c.b > c.g && c.b - c.r > 60 && c.r <= 130
			);
		}
		function isRed2(v) {
			const c = parseRgb(v);
			if (!c || c.a < 0.05) return false;
			if (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 40)
				return false;
			const h = hue2(c.r, c.g, c.b);
			return (
				((h >= 0 && h < 12) || h > 348) && sat2(c.r, c.g, c.b) > 0.45
			);
		}
		function hasIndigoInside(v) {
			return (
				/rgba?\(\s*79\s*,\s*70\s*,\s*229/.test(v) ||
				/4f46e5|6366f1|818cf8|a5b4fc|4338ca/i.test(v)
			);
		}
		const red = [],
			indigo = [];
		const els = document.querySelectorAll("*");
		for (const el of els) {
			const inToast = !!el.closest(
				"[data-sonner-toast], [data-sonner-toaster], .group.toast",
			);
			const cs = getComputedStyle(el);
			for (const p of props) {
				const v = cs[p];
				if (!v || v === "none" || v === "auto") continue;
				// box-shadow 可含多值，逐段判
				const segs = p === "box-shadow" ? v.split(/,(?![^(]*\))/) : [v];
				for (const seg of segs) {
					if (isIndigo2(seg) || hasIndigoInside(seg)) {
						indigo.push({
							prop: p,
							value: seg.trim().slice(0, 120),
							tag: el.tagName,
							cls:
								(el.className &&
									String(el.className).slice(0, 80)) ||
								"",
							text: (el.textContent || "").trim().slice(0, 40),
							inToast,
						});
						break;
					}
				}
				if (isRed2(v)) {
					red.push({
						prop: p,
						value: v.slice(0, 120),
						tag: el.tagName,
						cls:
							(el.className &&
								String(el.className).slice(0, 80)) ||
							"",
						text: (el.textContent || "").trim().slice(0, 40),
						inToast,
					});
				}
			}
			// SVG 属性
			const fill = el.getAttribute && el.getAttribute("fill");
			const stroke = el.getAttribute && el.getAttribute("stroke");
			for (const [k, val] of [
				["fill", fill],
				["stroke", stroke],
			]) {
				if (val && /^#|^rgb/.test(val)) {
					if (isIndigo2(val) || hasIndigoInside(val))
						indigo.push({
							prop: `svg:${k}`,
							value: val,
							tag: el.tagName,
							cls: "",
							text: "",
							inToast,
						});
					if (isRed2(val))
						red.push({
							prop: `svg:${k}`,
							value: val,
							tag: el.tagName,
							cls: "",
							text: "",
							inToast,
						});
				}
			}
		}
		return {
			redCount: red.length,
			indigoCount: indigo.length,
			red: red.slice(0, 8),
			indigo: indigo.slice(0, 8),
			scanned: els.length,
		};
	}, SCAN_PROPS);
}

// 画布断言：body 背景 ∈ {#FAFAF8, #FAFAF9}
async function canvasBg(page) {
	const bodyBg = await page.evaluate(
		() => getComputedStyle(document.body).backgroundColor,
	);
	const ok = ["rgb(250, 250, 248)", "rgb(250, 250, 249)"].includes(bodyBg);
	return { bodyBg, ok };
}

function assert(name, pass, detail) {
	return {
		name,
		pass: !!pass,
		detail:
			detail === undefined
				? ""
				: typeof detail === "string"
					? detail
					: JSON.stringify(detail),
	};
}

module.exports = {
	COOKIE_LIN,
	COOKIE_HE,
	signToken,
	scanPage,
	canvasBg,
	assert,
	isIndigo,
	isRed,
	parseRgb,
	classifyHits,
	REG_INDIGO,
};

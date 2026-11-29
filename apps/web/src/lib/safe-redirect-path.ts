/**
 * 登录回跳地址白名单（proxy 与登录表单共用）。
 *
 * TEAM-QR-01：proxy 的 /auth 分支与登录表单此前把 ?redirectTo= / ?callbackUrl=
 * 原样交给 `new URL(x, origin)` / router.replace(x)——攻击者构造
 * /auth/login?redirectTo=https://evil.com 即可把刚登录的用户带离本站（开放
 * 重定向）。扫码入队链接依赖这条回跳链（扫码 → 登录 → 回到入队页），在此收口：
 * 只接受「以单个 / 开头的站内相对路径」，其余视同未传。
 *
 * 拒绝形态（均能被 WHATWG URL 解析改写成站外地址或非 http 协议）：
 * - 绝对 URL（https://…、javascript:…、data:…）
 * - 协议相对 //host，以及等价的 /\host（特殊协议下反斜杠等同 /）
 * - 反斜杠、控制字符、空格：解析器会先剥掉 tab / 换行，"/\t/evil.com" → "//evil.com"
 */
/**
 * 是否含危险字符：C0 控制字符与空格（U+0000–U+0020）、DEL（U+007F）、反斜杠。
 * 用码点比较而非正则，避免在正则里书写控制字符。
 */
function hasUnsafeRedirectChar(value: string): boolean {
	for (let index = 0; index < value.length; index += 1) {
		const code = value.charCodeAt(index);
		if (code <= 0x20 || code === 0x7f || value[index] === "\\") {
			return true;
		}
	}
	return false;
}

export function isSafeRedirectPath(value: unknown): value is string {
	if (typeof value !== "string" || value.length === 0) {
		return false;
	}
	if (!value.startsWith("/")) {
		return false;
	}
	// 第二个字符不能是 / 或 \（协议相对 //host 及其等价写法）
	if (value[1] === "/" || value[1] === "\\") {
		return false;
	}
	return !hasUnsafeRedirectChar(value);
}

/**
 * 按顺序取第一个安全的回跳地址；全部不安全则回落 fallback。
 * fallback 本身不安全时回落根路径——默认落点来自配置，同样不把风险带出去。
 */
export function pickSafeRedirectPath(
	candidates: readonly (string | null | undefined)[],
	fallback: string,
): string {
	for (const candidate of candidates) {
		if (isSafeRedirectPath(candidate)) {
			return candidate;
		}
	}
	return isSafeRedirectPath(fallback) ? fallback : "/";
}

/**
 * 把「站内绝对地址」归一成相对路径（path + query + hash）；非本站或不合法 → null。
 *
 * 用于把 window.location.href 这类带 origin 的当前页地址变成回跳参数（如相册页
 * 「去登录」的 callbackUrl）：回跳白名单只收相对路径，带 origin 的地址——哪怕是
 * 同源——会被整体丢弃（TEAM-QR-01 回归修复）。
 *
 * 同源判定：按 WHATWG 规范化后的 origin 精确比较（scheme + host + port，缺省端口
 * 与显式默认端口视为相同），不做前缀或后缀匹配；带 userinfo 的地址一律拒绝。
 */
export function toSameOriginRelativePath(
	href: string,
	origin: string,
): string | null {
	let originUrl: URL;
	try {
		originUrl = new URL(origin);
	} catch {
		return null;
	}
	if (originUrl.origin === "null") {
		return null;
	}
	let url: URL;
	try {
		url = new URL(href, originUrl);
	} catch {
		return null;
	}
	if (url.origin !== originUrl.origin || url.username || url.password) {
		return null;
	}
	const relative = `${url.pathname}${url.search}${url.hash}`;
	// 同源地址的路径可能以 // 开头（https://host//evil.example）→ 相对形态即站外
	return isSafeRedirectPath(relative) ? relative : null;
}

/**
 * 「资料完善后跳转」参数（redirectAfterProfile）的解析（TEAM-QR-01 安全跟进）。
 *
 * 该参数有两种合法形态：站内路径（/u/alice）或裸用户名（alice → /u/alice）。
 * 以 / 开头但不过白名单的值（//host、/\host 等）既不能当地址——WHATWG 会把它们
 * 解析成站外——也不该当用户名，一律返回 null，即不跳转。
 */
export function resolveProfileRedirectTarget(
	value: string | null | undefined,
): string | null {
	if (!value) {
		return null;
	}
	// 不以 / 开头 → 按用户名处理：拼在 /u/ 之后恒为站内路径（既有行为）
	if (!value.startsWith("/")) {
		return `/u/${value}`;
	}
	// 以 / 开头：只有过站内白名单才当地址，否则（//host、/\host…）不跳转
	return isSafeRedirectPath(value) ? value : null;
}

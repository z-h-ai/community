/**
 * 外链安全工具（add-event-submission-showcase §5）：
 * 作品「打开作品页面」入口只接受 http/https 外链。协议不在白名单
 * （javascript: / data: / ftp: 等）、相对地址、无法解析或 trim 后内部
 * 仍含空白 / 控制字符的输入一律返回 null，页面据此不渲染入口。
 * 校验通过时返回 trim 后的原字符串，不用 url.href 改写，保证展示与跳转一致。
 */
export function getSafeExternalUrl(
	raw: string | null | undefined,
): string | null {
	if (typeof raw !== "string") {
		return null;
	}

	const trimmed = raw.trim();
	if (!trimmed) {
		return null;
	}

	if (containsInternalWhitespaceOrControl(trimmed)) {
		return null;
	}

	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
			return null;
		}
	} catch {
		// new URL() 解析失败（相对路径、协议残缺等）
		return null;
	}

	return trimmed;
}

/**
 * trim 后字符串内部仍含空白或控制字符（如 "https://a.com x"）→ 拒绝。
 * 用码点判断控制字符，避免在正则里写控制字符转义。
 */
function containsInternalWhitespaceOrControl(value: string): boolean {
	for (const character of value) {
		const code = character.codePointAt(0) ?? 0;
		if (code <= 0x1f || code === 0x7f) {
			return true;
		}
		if (/\s/u.test(character)) {
			return true;
		}
	}
	return false;
}

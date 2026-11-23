/**
 * 内置头像分配策略 · T-SHELL-V32-01 SH-1
 *
 * 纯函数模块（无 React 依赖）：client 组件与 server route 共用。
 * 按 id（用户 id 优先）hash 稳定分配 public/avatars/avatar-1~5.svg——
 * 同一用户刷新/换设备永远同一头像。
 */

const BUILT_IN_AVATAR_COUNT = 5;

/** FNV-1a 32bit：稳定、均匀、无依赖 */
export function builtInAvatarIndexFor(id: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < id.length; i++) {
		hash ^= id.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return ((hash >>> 0) % BUILT_IN_AVATAR_COUNT) + 1;
}

/** 同源相对路径（client <img>/AvatarImage 直接用，SSR/CSR 一致） */
export function builtInAvatarPath(id: string): string {
	return `/avatars/avatar-${builtInAvatarIndexFor(id)}.svg`;
}

/**
 * 完整 http URL：供 packages/ui UserAvatar（对 http 前缀原样采用、相对路径
 * 会拼 storage COS 端点）的调用链注入——如评论列表 API 响应组装。
 */
export function builtInAvatarAbsoluteUrl(id: string, origin: string): string {
	return `${origin}${builtInAvatarPath(id)}`;
}

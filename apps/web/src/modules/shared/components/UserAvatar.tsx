import { config } from "@community/config";
import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { builtInAvatarPath } from "@shared/lib/avatar-policy";
import { forwardRef, useMemo } from "react";

/**
 * 全站统一用户头像 · T-SHELL-V32-01 SH-1
 *
 * 语义对齐原版 packages/ui UserAvatar（真实头像优先：avatarUrl 存在则显示，
 * 相对路径拼 storage public 端点、http(s) 原样）——本组件不改该语义，仅升级
 * fallback：无上传头像时按 userId hash 稳定分配内置人物剪影 SVG
 * （public/avatars/avatar-1~5.svg，自绘、无外部素材；同一用户刷新/换设备
 * 永远同一头像）。userId 缺省（无 hash 场景）保留首字母兜底；内置 SVG 加载
 * 失败时 Radix AvatarImage 自动回退首字母，不报错。
 *
 * 同名替换 packages/ui/shared/UserAvatar 的调用点：JSX 标签名不变，
 * import 源改本文件 + 数据可用处补 userId prop。packages/** 禁改，故落地于
 * apps/web（票面文件边界「components 全站共享组件（Avatar）」）。
 */

export const UserAvatar = forwardRef<
	HTMLSpanElement,
	{
		name: string;
		avatarUrl?: string | null;
		/** 稳定头像分配键：优先用户 id；无 id 场景省略即回退首字母 */
		userId?: string | null;
		className?: string;
		fallbackClassName?: string;
	}
>(({ name, avatarUrl, userId, className, fallbackClassName }, ref) => {
	const initials = useMemo(
		() =>
			name
				.split(" ")
				.slice(0, 2)
				.map((n) => n[0])
				.join(""),
		[name],
	);

	const avatarSrc = useMemo(() => {
		if (avatarUrl) {
			// 同源相对路径（S3 mock local driver 的 publicUrl=/api/uploads/file/...）
			// 原样使用：再拼 storage public 端点会得到「COS 域名 + 本站路由」的死链。
			// 裸 object key（历史 S3 形态，不以 / 开头）保留原拼接语义。
			if (avatarUrl.startsWith("http") || avatarUrl.startsWith("/")) {
				return avatarUrl;
			}
			return `${config.storage.endpoints.public}/${avatarUrl}`;
		}
		// 无上传头像 → 内置人物剪影（相对路径同源加载，SSR/CSR 一致）
		if (userId) {
			return builtInAvatarPath(userId);
		}
		return undefined;
	}, [avatarUrl, userId]);

	return (
		<Avatar ref={ref} className={className}>
			<AvatarImage src={avatarSrc} />
			<AvatarFallback
				className={cn(
					"bg-secondary/10 text-secondary-foreground",
					fallbackClassName,
				)}
			>
				{initials}
			</AvatarFallback>
		</Avatar>
	);
});

UserAvatar.displayName = "UserAvatar";

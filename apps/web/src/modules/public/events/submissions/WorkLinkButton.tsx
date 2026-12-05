import type { ReactNode } from "react";

import { cn } from "@community/lib-shared/utils";

import styles from "./WorkLinkButton.module.css";

interface WorkLinkButtonProps {
	/** 必须是已经通过 getSafeExternalUrl 校验的地址 */
	href: string;
	/** 由父级的 CSS Module 提供，决定尺寸和外观 */
	className?: string;
	/** true 时 ::after 铺满最近的定位祖先，让整块媒体可点 */
	stretched?: boolean;
	children: ReactNode;
}

/**
 * 「打开作品页面」共用入口（投屏页与作品详情页共用）。
 * 外观交给父级 className；href 必须先过 getSafeExternalUrl，组件不再校验。
 */
export function WorkLinkButton({
	href,
	className,
	stretched = false,
	children,
}: WorkLinkButtonProps) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noreferrer noopener"
			aria-label="打开作品页面"
			className={cn(
				styles.workLink,
				stretched && styles.stretched,
				className,
			)}
		>
			{children}
		</a>
	);
}

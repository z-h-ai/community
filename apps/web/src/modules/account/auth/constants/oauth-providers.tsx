import type { JSXElementConstructor } from "react";
import Image from "next/image";

type IconProps = {
	className?: string;
};

// 2026-11-26 用户裁决：微信登录暂不支持，登录/注册页入口全端隐藏。
// 恢复时把开关改回 true 即可——图标、文案与 better-auth 插件资产均保留。
export const WECHAT_LOGIN_ENABLED = false;

export const oAuthProviders = {
	wechat: {
		name: "WeChat",
		icon: ({ className, ...props }: IconProps) => (
			<Image
				src="/images/wechat_btn.svg"
				alt="WeChat"
				width={28}
				height={28}
				className={className}
				{...props}
			/>
		),
	},
} as const satisfies Record<
	string,
	{
		name: string;
		icon: JSXElementConstructor<React.SVGProps<SVGSVGElement>>;
	}
>;

export type OAuthProvider = keyof typeof oAuthProviders;

import Image from "next/image";
import type { JSXElementConstructor } from "react";

type IconProps = {
	className?: string;
};

/**
 * 微信登录总开关（WX-AUTH-01）。
 *
 * 取值来源是构建期环境变量 NEXT_PUBLIC_WECHAT_LOGIN_ENABLED：仅当取值 trim +
 * 小写后严格等于 "true" 才启用；未设置或其它任意值一律关闭（默认安全）。
 * 修复前这里是硬编码 false，恢复入口必须改代码发版；改成环境变量后运营可
 * 自行开启，但开启前必须确认：微信网站应用已获 snsapi_login 权限、防重复
 * 账号合并方案已就绪。
 *
 * 作为纯函数导出以便单测；构建期会被内联成字面量，改动后需重新构建部署。
 */
export const parseWeChatLoginEnabled = (raw: string | undefined): boolean =>
	typeof raw === "string" && raw.trim().toLowerCase() === "true";

export const WECHAT_LOGIN_ENABLED = parseWeChatLoginEnabled(
	process.env.NEXT_PUBLIC_WECHAT_LOGIN_ENABLED,
);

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

/**
 * 当前对外暴露的 OAuth provider（WX-AUTH-01）。
 *
 * 登录/注册入口与「连接账号」设置项统一从这里派生：微信随总开关进出，其它
 * provider 不受影响。修复前设置页只判 config.auth.enableSocialLogin（恒
 * true），登录关闭时仍露出可点的「连接微信」。
 */
export const getEnabledOAuthProviders = (): OAuthProvider[] =>
	(Object.keys(oAuthProviders) as OAuthProvider[]).filter(
		(provider) => provider !== "wechat" || WECHAT_LOGIN_ENABLED,
	);

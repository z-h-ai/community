/**
 * 微信OAuth客户端插件
 *
 * 提供客户端的微信登录功能，包括：
 * 1. 设备检测和自动选择合适的provider
 * 2. 便捷的登录方法
 * 3. 与Better Auth客户端的完整集成
 *
 * WX-AUTH-01：出参统一由纯函数 ./wechat-oauth-requests.ts 生成，这里只做
 * 「浏览器环境取默认值 → 构造请求 → 交给 $fetch」。
 */

import { getWeChatProviderId } from "@community/lib-shared/utils/wechat-environment";
import type { BetterAuthClientPlugin } from "better-auth/client";
import {
	type WeChatOAuthRequest,
	buildOAuthSignInRequest,
	buildWeChatLinkRequest,
} from "../wechat-oauth-requests";

export interface WeChatSignInOptions {
	/** 登录成功后的回调URL */
	callbackURL?: string;
	/**
	 * 登录后要回到的站内路径（WX-AUTH-01）。
	 * 用于生成失败回登录页的 errorCallbackURL（保留去向）。
	 */
	redirectTo?: string;
	/** 错误回调URL */
	errorCallbackURL?: string;
	/** 新用户回调URL */
	newUserCallbackURL?: string;
	/** 是否禁用重定向 */
	disableRedirect?: boolean;
	/** 强制指定provider类型 */
	forceProvider?: "wechat-pc" | "wechat-mobile";
}

/**
 * 账号绑定选项（WX-AUTH-01）。
 * /oauth2/link 只接受 callbackURL 与 errorCallbackURL，没有 disableRedirect。
 */
export interface WeChatLinkOptions {
	/** 绑定完成后的回跳地址；缺省为当前页（origin + pathname，不含 query，沿用历史语义） */
	callbackURL?: string;
	/** 绑定失败后的回跳地址；缺省为回跳地址 + error=wechat */
	errorCallbackURL?: string;
}

/** 浏览器当前页（origin + pathname）。非浏览器环境返回空串，由构造器报 callbackURL 必填 */
const getCurrentPageURL = (): string =>
	typeof window === "undefined"
		? ""
		: `${window.location.origin}${window.location.pathname}`;

/** 站点首页（origin + /）。非浏览器环境返回空串，由 better-auth 回落到 baseURL */
const getSiteHomeURL = (): string =>
	typeof window === "undefined" ? "" : `${window.location.origin}/`;

export function wechatOAuthClient(): BetterAuthClientPlugin {
	return {
		id: "wechat-oauth-client",

		// 扩展authClient的方法
		getActions: ($fetch) => {
			const post = (request: WeChatOAuthRequest) =>
				$fetch(request.path, {
					method: request.method,
					body: request.body,
				});

			/**
			 * 通用微信账号绑定：只接受 wechat-pc / wechat-mobile。
			 * 页面导航由 better-auth 客户端内置的 redirect 插件完成
			 * （响应 { url, redirect: true } 即自动跳转）。请求本身失败时
			 * better-fetch 不抛异常，只返回 { data: null, error }，由调用方提示。
			 */
			const linkWeChat = async (
				providerId: string,
				options: WeChatLinkOptions = {},
			) => {
				const request = buildWeChatLinkRequest({
					providerId,
					callbackURL: options.callbackURL || getCurrentPageURL(),
					errorCallbackURL: options.errorCallbackURL,
				});
				return post(request);
			};

			/**
			 * 微信登录请求（WX-AUTH-01）：callbackURL 缺省为站点首页（沿用历史
			 * 默认值）；errorCallbackURL 缺省回登录页并带上失败标记与 redirectTo。
			 */
			const signIn = async (
				providerId: string,
				options: Omit<WeChatSignInOptions, "forceProvider">,
			) =>
				post(
					buildOAuthSignInRequest({
						providerId,
						callbackURL: options.callbackURL || getSiteHomeURL(),
						redirectTo: options.redirectTo,
						errorCallbackURL: options.errorCallbackURL,
						newUserCallbackURL: options.newUserCallbackURL,
						disableRedirect: options.disableRedirect,
					}),
				);

			return {
				/**
				 * 微信登录 - 自动检测设备类型
				 */
				signInWithWeChat: async (options: WeChatSignInOptions = {}) =>
					signIn(
						options.forceProvider || getWeChatProviderId(),
						options,
					),

				/**
				 * PC端微信登录（QR码）
				 */
				signInWithWeChatPC: async (
					options: Omit<WeChatSignInOptions, "forceProvider"> = {},
				) => signIn("wechat-pc", options),

				/**
				 * 移动端微信登录
				 */
				signInWithWeChatMobile: async (
					options: Omit<WeChatSignInOptions, "forceProvider"> = {},
				) => signIn("wechat-mobile", options),

				/**
				 * 通用微信账号绑定（WX-AUTH-01）：非微信 providerId 直接抛错
				 */
				linkWeChat,

				/**
				 * PC端微信账号链接（QR码）
				 */
				linkWeChatPC: async (options: WeChatLinkOptions = {}) =>
					linkWeChat("wechat-pc", options),

				/**
				 * 移动端微信账号链接
				 */
				linkWeChatMobile: async (options: WeChatLinkOptions = {}) =>
					linkWeChat("wechat-mobile", options),

				/**
				 * 检查当前环境是否支持微信登录
				 */
				isWeChatLoginAvailable: () => {
					if (typeof window === "undefined") {
						return true; // SSR环境默认支持
					}

					const userAgent = window.navigator.userAgent;
					const isWeChat = /MicroMessenger/i.test(userAgent);
					const isMiniProgram = userAgent
						.toLowerCase()
						.includes("miniprogram");
					const isMobile =
						/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
							userAgent,
						);

					return {
						isWeChat,
						isMobile,
						isMiniProgram,
						weChatEnvironmentType: isMiniProgram
							? "miniprogram"
							: isWeChat
								? "wechat"
								: "none",
						recommendedProvider: getWeChatProviderId(userAgent),
						availableProviders: [
							"wechat-pc",
							"wechat-mobile",
						] as const,
					};
				},
			};
		},
	};
}

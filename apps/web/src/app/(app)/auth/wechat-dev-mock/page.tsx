"use client";

/**
 * 微信登录 · dev 模拟授权页（仅 dev 可达）。
 *
 * 真实微信 OAuth 需要微信开放平台 appid/secret，dev 环境没有也连不上微信
 * 服务器。此页模拟「微信授权确认」：点击确认后由 /api/dev-auth/wechat-mock/login
 * 创建/登录 mock 微信用户并下发真实 session。生产环境 SocialSigninButton
 * 不再跳到此链路（走真微信 OAuth），本页不会被触达。
 */

import { useState } from "react";

export default function WechatDevMockPage() {
	const [state, setState] = useState<"idle" | "loading" | "error">("idle");
	const [errorMsg, setErrorMsg] = useState("");

	const confirm = async () => {
		setState("loading");
		try {
			const res = await fetch("/api/dev-auth/wechat-mock/login", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ nickname: "微信用户" }),
			});
			if (!res.ok) {
				const text = await res.text().catch(() => "");
				throw new Error(text.slice(0, 200) || `HTTP ${res.status}`);
			}
			window.location.href = "/events";
		} catch (e) {
			setState("error");
			setErrorMsg(e instanceof Error ? e.message : "登录失败，请重试");
		}
	};

	return (
		<div className="flex min-h-[70vh] w-full items-center justify-center px-4 lg:min-h-0 lg:px-0">
			{/* DARK-R1-ACCOUNT T1：桌面进 auth 分栏壳右栏后摊平内层小卡（避免卡中卡）；
			    <lg 保持原有内层卡片不动 */}
			<div className="w-full max-w-[380px] rounded-[24px] border border-hh-line bg-hh-surface p-8 text-center shadow-hh lg:max-w-none lg:rounded-[24px] lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
				<div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#07C160]/10 text-[28px]">
					💬
				</div>
				<h1 className="mt-4 text-lg font-bold text-hh-ink">微信登录</h1>
				<p className="mt-2 text-xs leading-relaxed text-hh-muted">
					dev 环境模拟授权（未配置微信开放平台凭据）
					<br />
					登录后与真实账号功能完全一致
				</p>
				{state === "error" ? (
					<p className="mt-3 rounded-lg bg-hh-orange-soft px-3 py-2 text-xs text-hh-orange-d">
						{errorMsg}
					</p>
				) : null}
				<button
					type="button"
					onClick={confirm}
					disabled={state === "loading"}
					className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-full bg-hh-primary text-sm font-semibold text-hh-white shadow-hh-primary transition-[box-shadow,transform] duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97] disabled:opacity-60"
				>
					{state === "loading" ? "登录中…" : "确认授权"}
				</button>
				<p className="mt-4 text-[11px] text-hh-muted">
					模拟账号：微信用户（wechat-dev@wechat.mock）
				</p>
			</div>
		</div>
	);
}

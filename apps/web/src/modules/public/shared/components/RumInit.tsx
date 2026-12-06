"use client";

import Script from "next/script";

/**
 * 腾讯云 RUM（Aegis）接入：仅当构建时注入 NEXT_PUBLIC_RUM_ID 才加载，
 * 未配置时零开销跳过。上报 JS/接口/资源/Promise 错误与用户行为面包屑；
 * version 使用构建版本，用于在 RUM 控制台按发布聚合报错。
 *
 * NEXT_PUBLIC_RUM_ID 是 RUM 应用的 18 位字符串 Key（OpenAPI DescribeProjects 的
 * Key 字段），不是数字项目 ID：数字 ID 也能让 SDK 加载，但采集端会对每条上报
 * 回 403，表现为页面无感、监控无数据。
 */
export function RumInit() {
	const rumId = process.env.NEXT_PUBLIC_RUM_ID;
	const version = process.env.NEXT_PUBLIC_BUILD_VERSION ?? "development";

	if (!rumId) {
		return null;
	}

	return (
		<Script
			src="https://cdn-go.cn/aegis/aegis-sdk/latest/aegis.min.js"
			strategy="afterInteractive"
			onReady={() => {
				const Aegis = (
					window as unknown as {
						Aegis?: new (
							config: Record<string, unknown>,
						) => unknown;
					}
				).Aegis;
				if (!Aegis) {
					console.warn("[rum] Aegis SDK loaded but global missing");
					return;
				}
				new Aegis({
					id: rumId,
					version,
					reportApiSpeed: true,
					reportAssetSpeed: true,
					onError: true,
				});
			}}
		/>
	);
}

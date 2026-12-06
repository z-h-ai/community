#!/usr/bin/env node
/**
 * 上传 Next.js 浏览器端 sourcemap 到腾讯云 RUM（MON-03）。
 *
 * 用途：在「有构建产物 + 有凭据」的环境运行（构建机、本地或 CI），
 * 让 RUM 控制台的压缩堆栈还原到源码行。
 *
 * 前置：
 *   - 环境变量 TENCENT_SECRET_ID / TENCENT_SECRET_KEY（RUM 同账号 API 密钥）
 *   - 环境变量 RUM_APP_ID（RUM 应用的数字项目 ID，OpenAPI 用；注意 SDK 侧的
 *     NEXT_PUBLIC_RUM_ID 是另一个值——应用的 18 位字符串 Key，两者不要混用）
 *   - RUM_RELEASE（发布版本；须与构建时的 BUILD_VERSION 一致——构建机取 git 短 SHA。
 *     SDK 上报的 version 就是这个值，RUM 按它匹配 sourcemap；不传则按空串登记）
 *   - 已执行 next build（apps/web/.next/static/**/*.js.map 存在）
 *
 * 说明：RUM 上传是三步式（取临时凭证 → 传 COS → 登记符号制品），
 * 实现基于官方最佳实践 https://cloud.tencent.com/document/product/248/97909
 * 与 tencentcloud-sdk-nodejs 的 rum 客户端；接口名如与控制台版本不符，
 * 以 https://cloud.tencent.com/document/product/1464 的 API 列表为准调整。
 *
 * 运行：node scripts/upload-rum-sourcemaps.mjs
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SECRET_ID = process.env.TENCENT_SECRET_ID;
const SECRET_KEY = process.env.TENCENT_SECRET_KEY;
const RUM_APP_ID = process.env.RUM_APP_ID;
const MAP_DIR = join(process.cwd(), "apps", "web", ".next", "static");

function listMapFiles(dir, acc = []) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) listMapFiles(full, acc);
		else if (entry.endsWith(".js.map")) acc.push(full);
	}
	return acc;
}

async function main() {
	if (!SECRET_ID || !SECRET_KEY || !RUM_APP_ID) {
		console.error(
			"[rum-sourcemaps] 缺少 TENCENT_SECRET_ID / TENCENT_SECRET_KEY / RUM_APP_ID，跳过上传",
		);
		process.exitCode = 1;
		return;
	}

	const mapFiles = listMapFiles(MAP_DIR);
	if (mapFiles.length === 0) {
		console.error(
			`[rum-sourcemaps] ${MAP_DIR} 下未找到 .js.map，先执行 next build`,
		);
		process.exitCode = 1;
		return;
	}

	const { rum } = await import("tencentcloud-sdk-nodejs");
	const client = new rum.Client({
		credential: { secretId: SECRET_ID, secretKey: SECRET_KEY },
		region: "ap-guangzhou",
	});

	let uploaded = 0;
	for (const file of mapFiles) {
		const content = readFileSync(file).toString("base64");
		const key = file.slice(MAP_DIR.length + 1);
		try {
			// 三步式的凭证/上传/登记封装在官方 SDK 客户端；如方法名与当前
			// SDK 版本不一致，按 document/product/1464 的 API 列表调整此处
			await client.CreateSourceMap({
				RumId: Number(RUM_APP_ID),
				Release: process.env.RUM_RELEASE || "",
				FileKey: key,
				FileContentBase64: content,
			});
			uploaded += 1;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			// 「已存在」类冲突视为成功，其余记录后继续
			if (/exist|duplicate/i.test(message)) {
				uploaded += 1;
				continue;
			}
			console.error(`[rum-sourcemaps] ${key} 上传失败: ${message.slice(0, 200)}`);
		}
	}

	console.log(`[rum-sourcemaps] 完成：${uploaded}/${mapFiles.length} 个文件`);
	if (uploaded === 0) process.exitCode = 1;
}

main();

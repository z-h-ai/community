#!/usr/bin/env node
/**
 * 打包浏览器端 sourcemap（MON-03），在 Dockerfile 的 builder 阶段、next build 之后运行。
 *
 * 产出两样东西，runner 阶段只拿这两样：
 *   - <out>/（随后被 tar 成 /opt/community-sourcemaps.tgz）
 *       version        构建版本 BUILD_VERSION，与 SDK 上报的 version 一致
 *       manifest.json  [{ js, map }]，相对 .next/static 的路径；没有 JS 引用的孤儿 map 的 js 为 null
 *       maps/          所有 .js.map，保持相对路径
 *   - <pruned>/         删掉全部 .map 的 static 副本，作为运行镜像对外提供的静态目录
 *
 * .map 带 sourcesContent，对外可下载就等于公开前端源码，所以不放进运行镜像的静态目录；
 * CI 部署后从镜像里取出 tgz，用 upload-rum-sourcemaps.mjs 上传腾讯云 RUM。
 *
 * Turbopack 产出的 map 与 JS 文件不同名（a.js 的映射叫 b.js.map），对应关系从 JS
 * 文件末尾的 sourceMappingURL 注释里读，写进 manifest 供上传时登记两种文件名。
 *
 * 环境变量（本地测试用，默认值是镜像内路径）：
 *   SM_ROOT    next 的 .next/static 目录
 *   SM_OUT     打包输出目录
 *   SM_PRUNED  去掉 .map 的副本目录
 *   BUILD_VERSION
 */

import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const ROOT = process.env.SM_ROOT || "/app/apps/web/.next/static";
const OUT = process.env.SM_OUT || "/opt/community-sourcemaps";
const PRUNED = process.env.SM_PRUNED || "/app/apps/web/.next/static-nomaps";
const VERSION = process.env.BUILD_VERSION || "";

function walk(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = join(dir, entry.name);
		return entry.isDirectory() ? walk(full) : [full];
	});
}

function main() {
	const files = walk(ROOT);
	const referrers = new Map();
	for (const js of files.filter((file) => file.endsWith(".js"))) {
		const referenced = readFileSync(js, "utf8")
			.slice(-400)
			.match(/sourceMappingURL=([^\s]+\.map)\s*$/);
		if (!referenced) continue;
		const mapRel = relative(ROOT, join(dirname(js), referenced[1]));
		if (!referrers.has(mapRel)) referrers.set(mapRel, relative(ROOT, js));
	}

	rmSync(OUT, { recursive: true, force: true });
	const manifest = [];
	for (const map of files.filter((file) => file.endsWith(".js.map"))) {
		const mapRel = relative(ROOT, map);
		const dest = join(OUT, "maps", mapRel);
		mkdirSync(dirname(dest), { recursive: true });
		copyFileSync(map, dest);
		manifest.push({ js: referrers.get(mapRel) || null, map: mapRel });
	}
	if (manifest.length === 0) {
		// 没产出任何 sourcemap 多半是 next.config 关掉了 productionBrowserSourceMaps，
		// 这时 RUM 无法还原堆栈，应当显式失败而不是静默发布
		throw new Error(`${ROOT} 下没有 .js.map：确认 next.config 开启了 productionBrowserSourceMaps`);
	}
	writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest));
	writeFileSync(join(OUT, "version"), VERSION);

	rmSync(PRUNED, { recursive: true, force: true });
	cpSync(ROOT, PRUNED, { recursive: true });
	let removed = 0;
	for (const file of walk(PRUNED)) {
		if (file.endsWith(".map")) {
			unlinkSync(file);
			removed += 1;
		}
	}
	console.log(
		`sourcemap: packed ${manifest.length} maps for version ${VERSION || "(no BUILD_VERSION)"}; removed ${removed} .map from the served static copy`,
	);
}

main();

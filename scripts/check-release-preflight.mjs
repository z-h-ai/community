#!/usr/bin/env node
/**
 * 发布预检：在动构建机之前拦住「本地测试测不出来、构建必挂」的两类问题。
 *
 *   1. 仓库内任一 package.json 不是合法 JSON
 *   2. 受版本控制的文件里残留合并/变基冲突标记
 *
 * 背景：rebase 解冲突走 `git rebase --continue`，不触发 pre-commit 钩子，
 * 一次没清理干净的 apps/web/package.json 冲突标记被推上 main 后，
 * turbo prune 在构建机的 pruner 阶段直接失败，而部署脚本的输出只落在
 * 构建机本地日志里，CI 侧只看到一个退出码。
 *
 * 用法：node scripts/check-release-preflight.mjs（退出码非 0 = 存在问题）
 */

import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const MARKER = /^(<<<<<<< |>>>>>>> |\|{7} )/;
// 单独一行 ======= 只在非 Markdown 文件里算冲突标记：
// Markdown 允许用它做标题下划线，照报会是误报
const RULE_ONLY_MARKER = /^=======$/;
const MARKDOWN = /\.(md|mdx)$/i;

function trackedFiles() {
	const out = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" });
	return out.split("\0").filter(Boolean);
}

function isBinary(buffer) {
	return buffer.subarray(0, 8000).includes(0);
}

/** 读取受版本控制的普通文件；符号链接（指向目录或悬空）等读不到的条目返回 null */
function readTrackedFile(file) {
	try {
		return statSync(file).isFile() ? readFileSync(file) : null;
	} catch {
		return null;
	}
}

function parseFailure(file) {
	const buffer = readTrackedFile(file);
	if (!buffer) return null;
	try {
		JSON.parse(buffer.toString("utf8"));
		return null;
	} catch (error) {
		return `${file}: 不是合法 JSON（${error instanceof Error ? error.message : String(error)}）`;
	}
}

function main() {
	const problems = [];
	const files = trackedFiles();

	for (const file of files) {
		if (!file.endsWith("package.json")) continue;
		const failure = parseFailure(file);
		if (failure) problems.push(failure);
	}

	for (const file of files) {
		const buffer = readTrackedFile(file);
		if (!buffer || isBinary(buffer)) continue;
		const lines = buffer.toString("utf8").split("\n");
		lines.forEach((line, index) => {
			const text = line.replace(/\r$/, "");
			const hit =
				MARKER.test(text) ||
				(!MARKDOWN.test(file) && RULE_ONLY_MARKER.test(text));
			if (hit) problems.push(`${file}:${index + 1}: 残留冲突标记 ${text.slice(0, 60)}`);
		});
	}

	if (problems.length > 0) {
		console.error("[release-preflight] 发布预检未通过：");
		for (const problem of problems) console.error(`  - ${problem}`);
		console.error(
			"[release-preflight] 清理冲突标记后重试；推送前可本地运行 node scripts/check-release-preflight.mjs",
		);
		process.exitCode = 1;
		return;
	}
	console.log("[release-preflight] 通过：package.json 均为合法 JSON，无残留冲突标记");
}

main();

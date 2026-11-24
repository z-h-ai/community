/**
 * T-ACCT-V5-01 缺口 A：/me/edit 保存后基本信息卡片即时回显。
 *
 * 现象（修复前）：保存昵称成功后，顶栏（session 链）立即变新值，但同页
 * 「基本信息」卡片仍显示旧名，直到整页刷新——卡片消费的是 RSC 冻结 prop
 * （me/edit/page.tsx 的 db.user.findUnique 快照），saveSectionData 成功后
 * 只做 cacheInvalidation + reloadSession + form.reset，RSC prop 不更新。
 * 修复：成功分支追加 router.refresh() 重取服务端组件（失败/中断分支不执行）。
 *
 * 为什么是「源码契约」而不是组件渲染测试：ProfileEditForm 经 @account/*
 * 别名互相引用，vitest.config.ts alias 不含该前缀，组件级 import 无法
 * 解析（同 profile-save-chain.test.ts 说明）；契约断言在改动被回退时
 * 立即红灯，配合真实运行的浏览器证据使用。
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
// here = src/modules/account/profile/components/__tests__ → 上溯 5 级到 src/
const srcDir = resolve(here, "../../../../..");
const read = (rel: string) =>
	readFileSync(resolve(srcDir, rel.replace(/^src\//, "")), "utf8");

describe("保存成功后 router.refresh 重取 RSC prop（T-ACCT-V5-01 缺口 A）", () => {
	const form = read(
		"src/modules/account/profile/components/ProfileEditForm.tsx",
	);

	it("saveSectionData 成功分支调用 router.refresh()", () => {
		// 锚定成功分支：reloadSession 之后紧跟 router.refresh()
		expect(form).toMatch(
			/await reloadSession\(\)\.catch\(\(\) => undefined\);[\s\S]{0,400}router\.refresh\(\);/,
		);
	});

	it("onSubmit（保存全部）成功分支同样调用 router.refresh()", () => {
		expect(form).toMatch(/router\.refresh\(\)/);
		const refreshCalls = form.match(/router\.refresh\(\)/g) || [];
		expect(refreshCalls.length).toBeGreaterThanOrEqual(2);
	});

	it("失败分支不 refresh：catch 块内无 router.refresh", () => {
		// 括号配平提取每个 catch 块体，断言其内无 refresh（避免正则贪婪跨块）
		const catchBodies: string[] = [];
		const marker = "} catch (error) {";
		let from = 0;
		while (true) {
			const start = form.indexOf(marker, from);
			if (start === -1) break;
			const bodyStart = start + marker.length;
			let depth = 1;
			let i = bodyStart;
			while (i < form.length && depth > 0) {
				if (form[i] === "{") depth += 1;
				else if (form[i] === "}") depth -= 1;
				i += 1;
			}
			catchBodies.push(form.slice(bodyStart, i - 1));
			from = i;
		}
		expect(catchBodies.length).toBeGreaterThanOrEqual(2);
		for (const body of catchBodies) {
			expect(body).not.toMatch(/router\.refresh\(\)/);
		}
	});

	it("router 依赖已加入 saveSectionData 的 useCallback deps", () => {
		expect(form).toMatch(
			/\[showToast, form, queryClient, reloadSession, router\]/,
		);
	});
});

/**
 * TEAM-QR-01 安全跟进：ProfileEditForm 的「资料完善后跳转」不得直接使用 URL 参数。
 *
 * 为什么是「源码契约」而不是组件渲染测试：保存链路要过整份资料 schema、
 * 十余个子组件与 /api/profile/update 之后才走到跳转，jsdom 下驱动成本与脆弱度
 * 都过高（同目录 login-session-refetch.test.tsx 同款说明）。跳转决策已抽成纯函数
 * resolveProfileRedirectTarget（单测见 hooks/__tests__/use-safe-redirect-target），
 * 本文件锁定：组件只经由该函数取跳转目标，URL 参数 redirectAfterProfile 不再
 * 直达 router.push。
 *
 * 背景：/me/edit?redirectAfterProfile=//evil.example（登录表单的
 * sendCardBack 流程会把 targetUser 原样拼进该参数）在保存资料后被带离本站。
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
// here = src/modules/account/profile/components/__tests__ → 上溯 1 级到 components/
const source = readFileSync(resolve(here, "../ProfileEditForm.tsx"), "utf8");

describe("ProfileEditForm · redirectAfterProfile 回跳白名单", () => {
	it("跳转目标只来自 resolveProfileRedirectTarget(URL 参数)", () => {
		expect(source).toMatch(
			/import \{[^}]*resolveProfileRedirectTarget[^}]*\} from "@\/lib\/safe-redirect-path"/,
		);
		expect(source).toMatch(
			/redirectAfterProfile\s*=\s*resolveProfileRedirectTarget\(\s*searchParams\?\.get\("redirectAfterProfile"\)/,
		);
	});

	it("不再自行把参数拼成 /u/${…} 去跳转（用户名分支已收进解析函数）", () => {
		expect(source).not.toMatch(
			/router\.push\(\s*`\/u\/\$\{redirectAfterProfile\}`\s*\)/,
		);
	});

	it('旧的 startsWith("/") 自行判定已移除（它会放行 //host 与 /\\host）', () => {
		expect(source).not.toMatch(/redirectAfterProfile\.startsWith\("\/"\)/);
	});
});

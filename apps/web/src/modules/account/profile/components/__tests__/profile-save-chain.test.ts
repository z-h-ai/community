/**
 * S3ACCT-3 票2：前端保存链路修复的源码契约测试。
 *
 * 为什么是「源码契约」而不是组件渲染测试：
 * - BasicInfoDialog/ProfileEditForm 通过 `@account/*` 别名互相引用，
 *   vitest.config.ts 的 alias 只覆盖 `@` 与 `@community/*`，不含
 *   `@account/*`/`@shared/*`，组件级 import 无法解析；
 * - 补 alias 需要改 vitest.config.ts（不在本票白名单），故退化为对
 *   源码关键行为的契约断言（改动被回退时立即红灯），配合真实运行
 *   的 curl/浏览器证据使用。
 *
 * 锁定的三个行为（回退任一都会挂）：
 * 1. email 假保存：表单 schema/payload 不再有 email；弹窗 email 只读
 *    展示 + 指引「账号安全」。
 * 2. me/edit select 补齐 7 个身份列（Identity 弹窗预填/徽章数据源）。
 * 3. 保存成功后 reloadSession 同步 session；隐私设置保存后 router.refresh。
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

describe("fix1: email 假保存入口移除", () => {
	const dialog = read(
		"src/modules/shared/profile/components/BasicInfoDialog.tsx",
	);
	const form = read(
		"src/modules/account/profile/components/ProfileEditForm.tsx",
	);

	it("BasicInfoDialog schema 不再声明 email", () => {
		expect(dialog).not.toMatch(/^\s*email:\s*z\.string\(\)\.email/m);
	});

	it("BasicInfoDialog 表单默认值不再含 email", () => {
		expect(dialog).not.toMatch(/^\s*email:\s*initialData\.email/m);
	});

	it("BasicInfoDialog email 输入框为只读展示", () => {
		expect(dialog).toMatch(/readOnly/);
		expect(dialog).toMatch(/aria-readonly="true"/);
	});

	it("文案改为指引「账号安全」，旧的『修改后将重新验证』下线", () => {
		expect(dialog).toMatch(/账号安全」设置/);
		expect(dialog).not.toMatch(/修改后将重新验证/);
	});

	it("ProfileEditForm 表单 schema 不再声明 email", () => {
		expect(form).not.toMatch(/^\s*email:\s*z\.string\(\)\.email/m);
	});

	it("saveBasicInfo payload 不再上送 email", () => {
		expect(form).not.toMatch(/^\s*email:\s*data\.email/m);
	});

	it("资料完整度统计的 email 取 user prop（展示值），不取表单值", () => {
		expect(form).toMatch(/email: user\.email/);
		expect(form).not.toMatch(/email: watchedValues\.email/);
	});
});

describe("fix2: me/edit select 补齐身份列", () => {
	const page = read("src/app/(main)/(account)/me/edit/page.tsx");

	it("select 包含全部 7 个身份列", () => {
		for (const col of [
			"realName",
			"idCard",
			"idCardVerified",
			"shippingAddress",
			"shippingName",
			"shippingPhone",
			"identityVerifiedAt",
		]) {
			expect(page).toMatch(new RegExp(`^\\s*${col}: true,`, "m"));
		}
	});

	it("身份列仅在登录门槛之后查询（本人会话）", () => {
		const redirectAt = page.indexOf('redirect("/auth/login")');
		const selectAt = page.indexOf("realName: true");
		expect(redirectAt).toBeGreaterThan(-1);
		expect(selectAt).toBeGreaterThan(redirectAt);
		expect(page).toMatch(/id:\s*session\.user\.id/);
	});
});

describe("fix3: 保存后 session/页面刷新", () => {
	const form = read(
		"src/modules/account/profile/components/ProfileEditForm.tsx",
	);
	const privacy = read(
		"src/modules/account/settings/components/PrivacySettingsForm.tsx",
	);

	it("saveSectionData 与 onSubmit 成功分支都调用 reloadSession", () => {
		const calls = form.match(/await reloadSession\(\)\.catch/g) || [];
		expect(calls.length).toBeGreaterThanOrEqual(2);
	});

	it("PrivacySettingsForm 保存成功后 router.refresh()", () => {
		expect(privacy).toMatch(/router\.refresh\(\)/);
	});
});

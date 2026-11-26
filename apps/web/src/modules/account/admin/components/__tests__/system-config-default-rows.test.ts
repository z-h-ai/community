import { DEFAULT_VISITOR_RESTRICTIONS } from "@/features/permissions/visitor-restrictions";
import { describe, expect, it } from "vitest";
import { mergeDefaultConfigRows } from "../SystemConfigCenter";
import { COMMENT_CONFIG_ENTRIES } from "../system-config-constants";

/**
 * DEF-ADMIN-004（B4）：配置中心默认行合并单测。
 *
 * 服务端 GET /api/super-admin/config 只返回 db.systemConfig 已落库行；
 * 全新环境 visitor_restrictions 无行时「新朋友权限限制」卡不渲染，
 * 管理界面不可达（票体「无管理界面」的真实可达性缺口）。修复：fetchConfigs
 * 经 mergeDefaultConfigRows 以 DEFAULT_VISITOR_RESTRICTIONS 补行，与
 * contact_form / comments.* 既有兜底同构。本测锁定：
 * 1) 未落库时 visitor_restrictions 必被注入（默认值 + 中文描述）；
 * 2) 已落库行原样保留（自定义值/updatedBy 不被默认覆盖）；
 * 3) contact_form 与 comments.* 兜底不回归；beta_banner 仍被过滤；
 * 4) 输出按 key 排序且无重复 key。
 */
describe("DEF-ADMIN-004 mergeDefaultConfigRows", () => {
	const commentsEnabledKey = COMMENT_CONFIG_ENTRIES[0].key;

	it("空列表注入 visitor_restrictions 默认行（值=DEFAULT、描述中文）", () => {
		const rows = mergeDefaultConfigRows([]);

		const row = rows.find((item) => item.key === "visitor_restrictions");
		expect(row).toBeDefined();
		expect(row?.value).toEqual(DEFAULT_VISITOR_RESTRICTIONS);
		expect(row?.description).toBe("新朋友操作限制配置");
	});

	it("已落库 visitor_restrictions 行原样保留，不被默认覆盖", () => {
		const customized = {
			create_comment: true,
			create_project: true,
			create_organization: true,
			create_event: true,
			like_project: true,
			bookmark_project: true,
		};
		const rows = mergeDefaultConfigRows([
			{
				key: "visitor_restrictions",
				value: customized,
				description: "运营改过的配置",
				updatedAt: "2026-01-01T00:00:00.000Z",
				updatedBy: { name: "admin", email: "admin@example.com" },
			},
		]);

		const row = rows.find((item) => item.key === "visitor_restrictions");
		expect(row?.value).toEqual(customized);
		expect(row?.description).toBe("运营改过的配置");
		expect(row?.updatedBy?.name).toBe("admin");
		expect(row?.updatedAt).toBe("2026-01-01T00:00:00.000Z");
	});

	it("contact_form 与 comments.* 兜底注入不回归", () => {
		const rows = mergeDefaultConfigRows([]);

		expect(rows.some((item) => item.key === "contact_form")).toBe(true);
		expect(rows.some((item) => item.key === commentsEnabledKey)).toBe(true);
	});

	it("beta_banner 被过滤", () => {
		const rows = mergeDefaultConfigRows([
			{
				key: "beta_banner",
				value: { enabled: true },
				updatedAt: "2026-01-01T00:00:00.000Z",
			},
		]);

		expect(rows.some((item) => item.key === "beta_banner")).toBe(false);
	});

	it("输出按 key 排序且无重复 key（重复调用幂等）", () => {
		const once = mergeDefaultConfigRows([]);
		const twice = mergeDefaultConfigRows(once);

		expect(twice).toHaveLength(once.length);
		const keys = twice.map((item) => item.key);
		expect(new Set(keys).size).toBe(keys.length);
		expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
	});
});

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STORAGE_OBJECT_REFERENCE_COLUMNS } from "../object-cleanup";

/**
 * 对象引用清单守卫。
 *
 * 删除作品 / 通用对象删除端点 / 活动照片原图清理都靠 STORAGE_OBJECT_REFERENCE_COLUMNS
 * 判断「还有谁在用这个对象」。清单漏一列，那一列里的引用就可能被当成孤儿删掉，
 * 所以反过来从 Prisma schema 核对：
 * 1. 名字像「对象地址」的字符串列必须已归入清单；
 * 2. 列名或注释表明是 Markdown / HTML / 富文本的列（正文能内嵌对象地址）必须已归入；
 * 3. 清单里每列都必须真实存在，且数组 / JSON 归类与 schema 类型一致——归错类时
 *    运行时 SQL 会报错，表现为静默不清理。
 *
 * 新增其它会嵌对象地址的列时，需要手动归入 object-cleanup.ts 的清单。
 */

const schemaSource = readFileSync(
	path.join(
		process.cwd(),
		"..",
		"..",
		"packages/lib-server/src/database/prisma/schema.prisma",
	),
	"utf8",
);

/** 明确不是对象地址的列：外部链接（作品网址、GitHub 等）、文件元信息、支付码 */
const NOT_OBJECT_REFERENCE_COLUMNS = new Set([
	"event.externalUrl",
	"event.onlineUrl",
	"event_project_submission.demoUrl",
	"event_project_submission.presentationUrl",
	"event_order.codeUrl", // 微信支付的 code_url
	"notification.actionUrl",
	"project.url",
	"project.githubUrl",
	"project.demoVideoUrl",
	"project.slidesUrl",
	"project_attachment.fileName",
	"project_attachment.fileType",
	"user.githubUrl",
	"user.twitterUrl",
	"user.websiteUrl",
	"website.url",
]);

const OBJECT_URL_LIKE =
	/url|image|logo|qr|poster|cover|avatar|screenshot|photo|banner|thumbnail|media|icon|certificate|evidence/i;
const RICH_TEXT_LIKE = /markdown|html|富文本|rich/i;

const { managed, guarded, array, json } = STORAGE_OBJECT_REFERENCE_COLUMNS;
const managedLabels = Object.keys(managed);
const guardedLabels = guarded.map(({ table, column }) => `${table}.${column}`);

interface SchemaColumn {
	/** <表>.<列> */
	label: string;
	name: string;
	type: string;
	isList: boolean;
	comment: string;
}

/** schema 里的 String / Json 标量列（按 @@map / @map 还原成真实的表名、列名） */
function schemaColumns(): SchemaColumn[] {
	const columns: SchemaColumn[] = [];
	const blocks = schemaSource.split(/^model (\w+) \{$/m).slice(1);
	for (let index = 0; index < blocks.length; index += 2) {
		const body = blocks[index + 1].split(/^}$/m)[0];
		const table = /@@map\("([^"]+)"\)/.exec(body)?.[1] ?? blocks[index];
		for (const line of body.split("\n")) {
			const field = /^\s+(\w+)\s+(\w+)(\[\])?(\?)?(.*)$/.exec(line);
			if (!field || (field[2] !== "String" && field[2] !== "Json"))
				continue;
			const column = /@map\("([^"]+)"\)/.exec(field[5])?.[1] ?? field[1];
			columns.push({
				label: `${table}.${column}`,
				name: field[1],
				type: field[2],
				isList: Boolean(field[3]),
				comment: /\/\/\s*(.*)$/.exec(field[5])?.[1] ?? "",
			});
		}
	}
	return columns;
}

const columns = schemaColumns();
const byLabel = new Map(columns.map((column) => [column.label, column]));

describe("对象引用清单与 Prisma schema 一致", () => {
	it("schema 解析能读到带表名映射的列（解析器自身失灵时后面几条会变成空转）", () => {
		expect(byLabel.get("project_attachment.fileUrl")?.type).toBe("String");
		expect(byLabel.get("event.contentImages")?.isList).toBe(true);
		expect(byLabel.get("project.customFields")?.type).toBe("Json");
		expect(byLabel.get("community_task.description")?.comment).toContain(
			"Markdown",
		);
	});

	it("每个名字像对象地址的字符串列都已归入清单", () => {
		const classified = new Set([...managedLabels, ...guardedLabels]);
		expect(
			columns
				.filter(
					(column) =>
						column.type === "String" &&
						!NOT_OBJECT_REFERENCE_COLUMNS.has(column.label) &&
						OBJECT_URL_LIKE.test(column.name) &&
						!classified.has(column.label),
				)
				.map((column) => column.label),
		).toEqual([]);
	});

	it("列名或注释表明是 Markdown / HTML / 富文本的列都已归入清单", () => {
		const classified = new Set([...managedLabels, ...guardedLabels]);
		const richText = columns.filter(
			(column) =>
				column.type === "String" &&
				(RICH_TEXT_LIKE.test(column.name) ||
					RICH_TEXT_LIKE.test(column.comment)),
		);
		expect(richText.length).toBeGreaterThan(5);
		expect(
			richText
				.filter((column) => !classified.has(column.label))
				.map((column) => column.label),
		).toEqual([]);
	});

	it("清单里的每一列都真实存在（改名 / 删列后清单不能悄悄失效）", () => {
		expect(
			[...managedLabels, ...guardedLabels].filter(
				(label) => !byLabel.has(label),
			),
		).toEqual([]);
	});

	it("数组 / JSON 归类与 schema 类型一致（归错类运行时 SQL 会报错）", () => {
		for (const label of [...managedLabels, ...guardedLabels]) {
			const column = byLabel.get(label);
			if (!column) continue;
			expect(column.isList, `${label} 是否数组列`).toBe(array.has(label));
			expect(column.type === "Json", `${label} 是否 JSON 列`).toBe(
				json.has(label),
			);
		}
	});

	it("名字和注释都认不出、但会存对象地址的列被显式登记", () => {
		// 提交描述是作品描述（Markdown）的副本，编辑器图片会留在里面
		expect(managed["event_project_submission.description"]).toBe(
			"submission",
		);
		// JSON 列里的字符串值会内嵌对象地址：动态字段的文件、作品快照里的截图
		for (const label of [
			"project.customFields",
			"event_project_submission.projectSnapshot",
		]) {
			expect(json.has(label), `${label} 应按 JSON 列展开`).toBe(true);
			expect(managed[label], `${label} 应已归类`).toBeTruthy();
		}
	});

	it("名单没有重复归类", () => {
		expect(
			managedLabels.filter((label) => guardedLabels.includes(label)),
		).toEqual([]);
	});
});

import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { STORAGE_OBJECT_REFERENCE_COLUMNS } from "../object-cleanup";

/**
 * 对象引用清单守卫。
 *
 * 删除作品 / 通用对象删除端点靠 STORAGE_OBJECT_REFERENCE_COLUMNS 判断「还有谁在
 * 用这个对象」。清单漏一列，那一列里的引用就可能被当成孤儿删掉，所以从 Prisma
 * 模型里反向核对：名字像「对象地址」的字符串列必须已归入清单。
 *
 * JSON 列（如 feedbackConfig）按列名认不出来，新增这类会嵌对象地址的字段时需要
 * 手动归入 object-cleanup.ts 的 JSON_REFERENCE_COLUMNS。
 */

const models = Prisma.dmmf.datamodel.models;

/** 明确不是对象地址的列：外部链接（作品网址、GitHub 等）与文件元信息 */
const NOT_OBJECT_REFERENCE_COLUMNS = new Set([
	"event.externalUrl",
	"event.onlineUrl",
	"event_project_submission.demoUrl",
	"event_project_submission.presentationUrl",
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

const managedLabels = Object.keys(STORAGE_OBJECT_REFERENCE_COLUMNS.managed);
const guardedLabels = STORAGE_OBJECT_REFERENCE_COLUMNS.guarded.map(
	({ table, column }) => `${table}.${column}`,
);

/** 模型里所有名字像对象地址的字符串列：<表>.<列> */
function objectUrlLikeColumns() {
	const labels: string[] = [];
	for (const model of models) {
		for (const field of model.fields) {
			if (field.kind !== "scalar" || field.type !== "String") {
				continue;
			}
			const label = `${model.dbName ?? model.name}.${field.dbName ?? field.name}`;
			if (NOT_OBJECT_REFERENCE_COLUMNS.has(label)) {
				continue;
			}
			if (OBJECT_URL_LIKE.test(field.name)) {
				labels.push(label);
			}
		}
	}
	return labels.sort();
}

describe("对象引用清单与 Prisma 模型一致", () => {
	it("模型里每个名字像对象地址的字符串列都已归入清单", () => {
		const classified = new Set([...managedLabels, ...guardedLabels]);
		expect(
			objectUrlLikeColumns().filter((label) => !classified.has(label)),
		).toEqual([]);
	});

	it("清单里的每一列都还存在于模型中（改名 / 删列后清单不能悄悄失效）", () => {
		const existing = new Set(
			models.flatMap((model) =>
				model.fields
					.filter((field) => field.kind === "scalar")
					.map(
						(field) =>
							`${model.dbName ?? model.name}.${field.dbName ?? field.name}`,
					),
			),
		);
		expect(
			[...managedLabels, ...guardedLabels].filter(
				(label) => !existing.has(label),
			),
		).toEqual([]);
	});

	it("名单没有重复归类", () => {
		expect(
			managedLabels.filter((label) => guardedLabels.includes(label)),
		).toEqual([]);
	});
});

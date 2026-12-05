import { describe, expect, it } from "vitest";

/**
 * add-event-submission-showcase §3：投屏亮点提取（纯逻辑回归）。
 * stripHtmlToText / extractHighlights 自 SubmissionsSlideDeck.tsx 原样搬入；
 * getSlideHighlights 用大屏参数 maxItems: 3 / limitPerItem: 18，
 * 提取不到时回落 tagline。
 *
 * 注意：vitest 为 node 环境，无 DOMParser，stripHtmlToText 走 regex 兜底；
 * HTML 用例的期望值在浏览器（DOMParser）与 regex 两条路径下结果一致。
 */
import {
	extractHighlights,
	getSlideHighlights,
	stripHtmlToText,
} from "../slide-highlights";

const input = (
	description: string | null | undefined,
	tagline?: string | null,
) => ({ description, tagline });

describe("getSlideHighlights（大屏参数 3 条 / 每条 18 字）", () => {
	// 与组件既有链路一致：先 stripHtmlToText 展平空白（换行 → 空格），
	// 再 extractHighlights，因此多行输入按标点切分，而非按行切分
	it("多行描述展平后按标点切分，最多 3 条", () => {
		expect(
			getSlideHighlights(input("亮点一。\n亮点二。\n亮点三。\n亮点四。")),
		).toEqual(["亮点一", "亮点二", "亮点三"]);
	});

	it("无标点的多行描述展平为一条", () => {
		expect(getSlideHighlights(input("亮点甲\n亮点乙"))).toEqual([
			"亮点甲 亮点乙",
		]);
	});

	it("单行描述按标点切分", () => {
		expect(getSlideHighlights(input("做了A。做了B，做了C；做了D"))).toEqual(
			["做了A", "做了B", "做了C"],
		);
	});

	it("HTML 描述去掉标签后仍按标点切分", () => {
		expect(
			getSlideHighlights(
				input("<p>亮点一。</p><p>亮点二。</p><p>亮点三。</p>"),
			),
		).toEqual(["亮点一", "亮点二", "亮点三"]);
	});

	it("重复段落去重", () => {
		expect(getSlideHighlights(input("亮点A。亮点A。亮点B。"))).toEqual([
			"亮点A",
			"亮点B",
		]);
	});

	it("长度超 18 字截断加省略号（无空格）", () => {
		// 22 个字符 > 18：截到 18 字 + "..."
		expect(
			getSlideHighlights(
				input("一二三四五六七八九十甲乙丙丁戊己庚辛壬癸"),
			),
		).toEqual(["一二三四五六七八九十甲乙丙丁戊己庚辛..."]);
	});

	it("长度超 18 字在空格处截断加省略号", () => {
		// 25 个字符、空格在第 12 位：截到 18 字内最后一个空格处
		expect(getSlideHighlights(input("abcdefghijk mnoqrstuvwxyz"))).toEqual([
			"abcdefghijk...",
		]);
	});

	it("描述为空 / 纯空白时回落 tagline", () => {
		expect(getSlideHighlights(input(null, "一句话介绍"))).toEqual([
			"一句话介绍",
		]);
		expect(getSlideHighlights(input("", "一句话介绍"))).toEqual([
			"一句话介绍",
		]);
		expect(getSlideHighlights(input("   ", "一句话介绍"))).toEqual([
			"一句话介绍",
		]);
		expect(getSlideHighlights(input("<p></p>", "一句话介绍"))).toEqual([
			"一句话介绍",
		]);
	});

	it("描述与 tagline 都为空 → 空数组", () => {
		expect(getSlideHighlights(input(null, null))).toEqual([]);
		expect(getSlideHighlights(input("", ""))).toEqual([]);
		expect(getSlideHighlights(input(undefined, undefined))).toEqual([]);
	});
});

describe("原样搬入的函数（行为不变）", () => {
	it("stripHtmlToText 去掉标签并压缩空白", () => {
		expect(stripHtmlToText("<p>你好</p>")).toBe("你好");
		expect(stripHtmlToText("a<br/> b")).toBe("a b");
		expect(stripHtmlToText("")).toBe("");
	});

	it("extractHighlights 默认参数仍为 4 条 / 80 字", () => {
		expect(extractHighlights("a\nb\nc\nd\ne")).toEqual([
			"a",
			"b",
			"c",
			"d",
		]);
	});
});

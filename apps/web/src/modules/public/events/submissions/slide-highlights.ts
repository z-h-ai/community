import type { EventSubmission } from "@/features/event-submissions/types";

/**
 * 投屏亮点提取（add-event-submission-showcase §3）。
 * stripHtmlToText / extractHighlights 自 SubmissionsSlideDeck.tsx 原样搬入：
 * 组件继续以 maxItems: 4 / limitPerItem: 88 调用，行为不变；
 * 大屏新版式走 getSlideHighlights（maxItems: 3 / limitPerItem: 18）。
 */

export function stripHtmlToText(value: string) {
	if (!value) return "";
	try {
		const doc = new DOMParser().parseFromString(value, "text/html");
		return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
	} catch {
		return value
			.replace(/<[^>]*>/g, " ")
			.replace(/\s+/g, " ")
			.trim();
	}
}

export function extractHighlights(
	value: string | null | undefined,
	{
		maxItems = 4,
		limitPerItem = 80,
	}: { maxItems?: number; limitPerItem?: number } = {},
) {
	if (!value) return [];
	const normalized = value.replace(/\r\n/g, "\n").trim();
	if (!normalized) return [];

	let segments = normalized
		.split(/\n+/)
		.map((segment) => segment.replace(/\s+/g, " ").trim())
		.filter(Boolean);

	if (segments.length <= 1) {
		segments = normalized
			.split(/[、，,；;。.!?]/)
			.map((segment) => segment.replace(/\s+/g, " ").trim())
			.filter(Boolean);
	}

	const unique: string[] = [];
	for (const segment of segments) {
		if (!unique.includes(segment)) {
			unique.push(segment);
		}
		if (unique.length >= maxItems * 2) break;
	}

	const result: string[] = [];
	for (const segment of unique) {
		const trimmed = segment.trim();
		if (!trimmed) continue;
		if (trimmed.length <= limitPerItem) {
			result.push(trimmed);
		} else {
			const cut = trimmed.slice(0, limitPerItem);
			const lastSep = cut.lastIndexOf(" ");
			result.push(
				lastSep > Math.floor(limitPerItem * 0.5)
					? `${cut.slice(0, lastSep)}...`
					: `${cut}...`,
			);
		}
		if (result.length >= maxItems) break;
	}

	return result;
}

/**
 * 大屏亮点：从 description 提取，最多 3 条、每条 18 字；
 * 一条都提取不到时回落到 tagline（为空则返回空数组）。
 */
export function getSlideHighlights(
	submission: Pick<EventSubmission, "description" | "tagline">,
): string[] {
	const descriptionText = stripHtmlToText(submission.description ?? "");
	const list = extractHighlights(descriptionText, {
		maxItems: 3,
		limitPerItem: 18,
	});
	if (list.length > 0) return list;
	if (!submission.tagline) return [];
	return [submission.tagline];
}

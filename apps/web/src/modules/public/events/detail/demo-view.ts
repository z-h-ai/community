import type { DemoEventDetail, DemoSubmissionList } from "@/server/demo/types";
import type { EventData } from "./components/types";

/**
 * demo 投影 → P081 页面消费的 EventData。
 *
 * - 供 SSR（`page.tsx`）与客户端 refetch（`EventDetailsWrapper`）共用，
 *   保证首屏与轮询同构（ISOLATE）；
 * - `isEventAdmin` 固定 false：与真实路径保持同一结构（page.tsx 的 SSR 硬编码），
 *   管理员 UI 由客户端 refetch 的真值（demo DTO `isEventAdmin`）补齐；
 * - demo 投影不携带报名者个人信息，`registrations` 保持空数组，
 *   参与人数走 `approvedRegistrationCount`（EventData 上的可选扩展字段）。
 */
export function demoEventDetailToEventData(raw: DemoEventDetail): EventData {
	return {
		id: raw.id,
		shortId: raw.shortId ?? undefined,
		title: raw.title,
		description: raw.description ?? "",
		shortDescription: raw.shortDescription ?? undefined,
		type: raw.type,
		status: raw.status,
		startTime: raw.startTime,
		endTime: raw.endTime,
		timezone: "Asia/Shanghai",
		isOnline: raw.isOnline,
		address: raw.location ?? undefined,
		isExternalEvent: false,
		requireApproval: false,
		requireProjectSubmission: undefined,
		submissionsEnabled: raw.submissionsEnabled,
		registrationOpen: raw.registrationOpen,
		submissionsOpen: raw.isSubmissionsOpen,
		approvedRegistrationCount: raw.approvedRegistrationCount,
		coverImage: raw.coverImage ?? undefined,
		tags: [],
		featured: false,
		viewCount: 0,
		createdAt: raw.startTime,
		isEventAdmin: false,
		organizer: {
			id: raw.organization?.id ?? raw.id,
			name: raw.organization?.name ?? "主办方",
			email: "",
		},
		organization: raw.organization
			? {
					id: raw.organization.id,
					name: raw.organization.name,
					slug: raw.organization.slug || undefined,
					logo: raw.organization.logo ?? undefined,
				}
			: undefined,
		registrations: [],
		questions: [],
		feedbacks: [],
		_count: {
			registrations: raw.approvedRegistrationCount,
			checkIns: 0,
		},
		ticketTypes: [],
	};
}

/** 客户端 refetch 的 demo 真值：允许 isEventAdmin 非假（demo 身份 = lin 时为 true）。 */
export function demoEventDetailToEventDataRefetched(
	raw: DemoEventDetail,
): EventData {
	const event = demoEventDetailToEventData(raw);
	event.isEventAdmin = raw.isEventAdmin;
	return event;
}

/**
 * 「作品广场」预览所需的最小投影（WorksSection 的 ProjectSubmission 形状）。
 * demo 没有 /api/events/:id/project-submissions 端点（只读层禁改），
 * 因此从画廊投影派生预览；点击链接仍走画廊/投稿页（ID 同一体系）。
 */
export interface DemoWorkPreview {
	id?: string;
	project?: {
		id?: string | null;
		shortId?: string | null;
		title?: string | null;
		subtitle?: string | null;
		projectTags?: string[];
		stage?: string | null;
		screenshots?: string[] | null;
		user?: { id?: string | null; name?: string | null };
	};
	user?: { id?: string; name?: string | null } | null;
	submitter?: { id?: string } | null;
	submitterId?: string | null;
	userId?: string | null;
}

export function demoSubmissionListToWorkPreviews(
	raw: DemoSubmissionList,
): DemoWorkPreview[] {
	return raw.submissions.map((submission) => ({
		id: submission.id,
		project: {
			id: submission.projectId,
			title: submission.name,
			subtitle: submission.tagline,
			projectTags: [submission.status],
			stage: null,
			screenshots: submission.coverImage ? [submission.coverImage] : [],
			user: {
				id: submission.submitter.id,
				name: submission.submitter.name,
			},
		},
		user: {
			id: submission.submitter.id,
			name: submission.submitter.name,
		},
		submitter: { id: submission.submitter.id },
		submitterId: submission.submitter.id,
		userId: submission.submitter.id,
	}));
}

import type { EventSubmission } from "@/features/event-submissions/types";
import type {
	DemoSubmissionDetail,
	DemoSubmissionList,
} from "@/server/demo/types";

/**
 * 票数相关字段可缺席的作品视图。
 *
 * votes-hidden 场景下 demo 投影（以及未来的响应级权限）整体省略
 * `voteCount / baseVoteCount / manualVoteAdjustment / rank`，
 * UI 必须按「字段不存在」判断（`typeof x === "number"`），不能只靠页面 flag。
 */
export type GallerySubmission = Omit<
	EventSubmission,
	"voteCount" | "baseVoteCount" | "manualVoteAdjustment" | "rank"
> & {
	voteCount?: number;
	baseVoteCount?: number;
	manualVoteAdjustment?: number;
	rank?: number | null;
};

/** 画廊列表响应：真实 API 无 `canShowVotes`，demo 投影带响应级权限结果。 */
export interface GalleryListResponse {
	submissions: GallerySubmission[];
	total: number;
	userVotes: string[];
	remainingVotes: number | null;
	publicVoting: {
		allowPublicVoting: boolean;
		scope: "ALL" | "REGISTERED" | "PARTICIPANTS";
		mode: "FIXED_QUOTA" | "PER_PROJECT_LIKE";
		quota: number | null;
	};
	canShowVotes?: boolean;
}

/** 字段缺席语义：只有字段真的下发时才算「有票数」。 */
export function hasVoteCount(
	submission: GallerySubmission,
): submission is GallerySubmission & { voteCount: number } {
	return typeof submission.voteCount === "number";
}

/** demo 投影 → 画廊/详情共用的作品视图（缺省字段整体不写入）。 */
export function demoSubmissionToGallerySubmission(
	raw: DemoSubmissionDetail,
): GallerySubmission {
	const view: GallerySubmission = {
		id: raw.id,
		submissionId: raw.submissionId,
		projectId: raw.projectId,
		eventId: raw.eventId,
		name: raw.name,
		tagline: raw.tagline,
		description: raw.description,
		demoUrl: raw.demoUrl,
		communityUseAuthorization: raw.communityUseAuthorization,
		status: raw.status,
		submittedAt: raw.submittedAt,
		updatedAt: raw.updatedAt,
		coverImage: raw.coverImage,
		attachments: raw.attachments.map((attachment) => ({
			id:
				attachment.id ??
				`${raw.id}-attachment-${attachment.order ?? 0}`,
			fileName: attachment.fileName,
			fileUrl: attachment.fileUrl,
			fileType: attachment.fileType,
			mimeType: attachment.mimeType,
			fileSize: attachment.fileSize ?? 0,
			order: attachment.order ?? 0,
		})),
		teamLeader: raw.teamLeader
			? {
					id: raw.teamLeader.id,
					name: raw.teamLeader.name,
					avatar: raw.teamLeader.image,
					username: raw.teamLeader.username,
					bio: raw.teamLeader.bio,
					userRoleString: raw.teamLeader.userRoleString,
					role: raw.teamLeader.role,
				}
			: null,
		teamMembers: raw.teamMembers.map((member) => ({
			id: member.id,
			name: member.name,
			avatar: member.image,
			username: member.username,
			bio: member.bio,
			userRoleString: member.userRoleString,
			role: member.role,
		})),
		teamSize: raw.teamSize,
		submitter: {
			id: raw.submitter.id,
			name: raw.submitter.name,
			image: raw.submitter.image,
			username: raw.submitter.username,
		},
		event: {
			id: raw.event.id,
			title: raw.event.title,
			startTime: raw.event.startTime,
			endTime: raw.event.endTime,
		},
		awards: raw.awards.map((item) => ({
			id: item.id,
			award: { id: item.id, name: item.award },
		})),
		customFields: raw.customFields ?? undefined,
	};

	// GUARD：票数相关字段仅在响应真的下发时写入，绝不补 0
	if (typeof raw.voteCount === "number") view.voteCount = raw.voteCount;
	if (typeof raw.baseVoteCount === "number") {
		view.baseVoteCount = raw.baseVoteCount;
	}
	if (typeof raw.manualVoteAdjustment === "number") {
		view.manualVoteAdjustment = raw.manualVoteAdjustment;
	}
	if (raw.rank !== undefined) view.rank = raw.rank;

	return view;
}

/** demo 画廊列表 → 画廊视图响应（含响应级 canShowVotes）。 */
export function demoSubmissionListToGalleryResponse(
	raw: DemoSubmissionList,
): GalleryListResponse {
	return {
		submissions: raw.submissions.map(demoSubmissionToGallerySubmission),
		total: raw.total,
		userVotes: raw.userVotes,
		remainingVotes: raw.remainingVotes,
		publicVoting: raw.publicVoting,
		canShowVotes: raw.canShowVotes,
	};
}

import type { TeamJoinBlockReason } from "./utils/team-join-policy";

export type SubmissionAttachment = {
	id: string;
	fileName: string;
	fileUrl: string;
	fileType: string;
	mimeType?: string | null;
	fileSize: number;
	order: number;
};

export type SubmissionAttachmentInput = {
	fileName: string;
	fileUrl: string;
	fileType: string;
	mimeType?: string;
	fileSize: number;
	order?: number;
};

export type SubmissionTeamMember = {
	id: string;
	name: string;
	avatar?: string | null;
	username?: string | null;
	bio?: string | null;
	email?: string | null;
	phoneNumber?: string | null;
	wechatId?: string | null;
	region?: string | null;
	userRoleString?: string | null;
	currentWorkOn?: string | null;
	role: string;
};

export type SubmissionSubmitter = {
	id: string;
	name: string;
	image?: string | null;
	username?: string | null;
	email?: string | null;
	phoneNumber?: string | null;
	wechatId?: string | null;
	region?: string | null;
	userRoleString?: string | null;
	currentWorkOn?: string | null;
};

export type SubmissionEventSummary = {
	id: string;
	title: string;
	startTime?: string | null;
	endTime?: string | null;
};

export type SubmissionAward = {
	id: string;
	award: {
		id: string;
		name: string;
		description?: string | null;
		iconUrl?: string | null;
		badgeUrl?: string | null;
		level?: string | null;
		category?: string | null;
	};
};

/**
 * 作品页面快照（add-event-submission-showcase §8）：随活动作品提交记录存放，
 * 展示优先级见 §12。与提交时的作品数据快照（projectSnapshot）无关。
 */
export interface SubmissionPageSnapshot {
	url: string;
	capturedAt: string | null;
	width: number | null;
	height: number | null;
	source: "capture" | "upload" | null;
}

export interface EventSubmission {
	id: string;
	submissionId: string;
	projectId: string;
	eventId: string;
	name: string;
	tagline?: string | null;
	description?: string | null;
	demoUrl?: string | null;
	communityUseAuthorization: boolean;
	status: string;
	voteCount: number;
	baseVoteCount?: number;
	manualVoteAdjustment?: number;
	rank?: number | null;
	submittedAt?: string | null;
	updatedAt?: string | null;
	coverImage?: string | null;
	pageSnapshot?: SubmissionPageSnapshot | null;
	attachments: SubmissionAttachment[];
	teamLeader: SubmissionTeamMember | null;
	teamMembers: SubmissionTeamMember[];
	teamSize: number;
	submitter: SubmissionSubmitter;
	event: SubmissionEventSummary;
	awards?: SubmissionAward[];
	customFieldAnswers?: SubmissionCustomFieldAnswer[];
	customFields?: Record<string, unknown> | null;
}

export interface SubmissionListResponse {
	submissions: EventSubmission[];
	total: number;
	userVotes: string[];
	remainingVotes: number | null;
	publicVoting: {
		allowPublicVoting: boolean;
		scope: "ALL" | "REGISTERED" | "PARTICIPANTS";
		mode: "FIXED_QUOTA" | "PER_PROJECT_LIKE";
		quota: number | null;
	};
}

export interface SubmissionVoteResponse {
	success: boolean;
	voteCount: number;
	remainingVotes: number | null;
}

/**
 * 作品审核载荷（DEF-EVENTS-001，B1）：与 PUT /api/submissions/:id/review 的
 * zod schema（event-projects.ts）对齐。
 * DEF-EVENTS-005（B2）：端点已放开 AWARDED（评奖语义），三态对齐。
 */
export interface ReviewSubmissionPayload {
	status: "APPROVED" | "REJECTED" | "AWARDED";
	reviewNote?: string;
	judgeScore?: number;
}

export interface SubmissionFormValues {
	name: string;
	tagline?: string;
	description?: string;
	demoUrl?: string;
	teamLeaderId?: string;
	teamMemberIds: string[];
	/**
	 * TEAM-QR-01：编辑表单加载时已知的成员快照（当时的队长 + 队员 id）。
	 * 服务端据此保留其后经二维码入队的队员，不被过期表单状态清掉。仅编辑态发送。
	 */
	knownTeamMemberIds?: string[];
	attachments?: SubmissionAttachmentInput[];
	/**
	 * 网页快照（add-event-submission-showcase §8/§11）：对象=新增/替换，
	 * null=移除，不带该字段=不动。服务端创建/部分更新接口已接受。
	 */
	pageSnapshot?: SubmissionPageSnapshot | null;
	communityUseAuthorization: boolean;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	customFields?: Record<string, any>;
	/**
	 * HH-ITER-R1-A5：管理员代提交的目标用户 ID。仅活动管理面在
	 * /submissions/new?userId= 代提交态透传；缺省不发送（= 本人提交）。
	 */
	userId?: string;
}

export interface SubmissionCustomFieldAnswer {
	key: string;
	label: string;
	type: SubmissionFieldType;
	required: boolean;
	enabled: boolean;
	publicVisible: boolean;
	order: number;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	value: any;
	description?: string;
}

export interface VoteStatsSummary {
	totalVotes: number;
	totalParticipants: number;
	votedParticipants: number;
	topSubmissions: Array<{
		id: string;
		projectId: string;
		name: string;
		voteCount: number;
		rank: number;
	}>;
}

export interface UserSearchResult {
	id: string;
	name: string;
	username?: string | null;
	image?: string | null;
	email?: string | null;
	bio?: string | null;
	userRoleString?: string | null;
	isParticipant?: boolean;
}

/**
 * 投票结果端点行（DEF-EVENTS-010，B3）：与
 * GET /api/events/:eventId/voting-results（routes/hackathon.ts）返回结构对齐。
 * rank/weightedScore 由服务端按 judgeWeight/publicWeight 统一口径计算，
 * 前端结果页（最终榜单）不再自行排序。
 */
export interface VotingResultEntry {
	id: string;
	projectId: string;
	title: string;
	description?: string | null;
	project: {
		id: string;
		title: string;
		description?: string | null;
		screenshots?: unknown;
	};
	user: {
		id: string;
		name?: string | null;
		username?: string | null;
		image?: string | null;
	};
	judgeScore?: number | null;
	audienceScore?: number | null;
	finalScore?: number | null;
	weightedScore: number;
	rank: number;
	awards: Array<{
		award: {
			id: string;
			name: string;
			description?: string | null;
			level?: string | null;
			iconUrl?: string | null;
			badgeUrl?: string | null;
		};
	}>;
}

export interface VotingResultsResponse {
	submissions: VotingResultEntry[];
	config: {
		judgeWeight: number;
		publicWeight: number;
		[key: string]: unknown;
	};
	lastUpdated: string;
}

// Submission form configuration types
export type SubmissionFieldType =
	| "text"
	| "textarea"
	| "url"
	| "phone"
	| "email"
	| "image"
	| "file"
	| "select"
	| "radio"
	| "checkbox";

export interface SubmissionFormField {
	key: string;
	label: string;
	type: SubmissionFieldType;
	required: boolean;
	enabled: boolean;
	publicVisible: boolean;
	placeholder?: string;
	description?: string;
	options?: string[];
	order: number;
}

export type SubmissionBaseFieldKey = "tagline" | "demoUrl" | "attachments";

export interface SubmissionBaseFieldConfig {
	label?: string;
	description?: string;
	placeholder?: string;
	required?: boolean;
	enabled?: boolean;
}

export interface SubmissionFormConfig {
	fields?: SubmissionFormField[];
	baseFields?: Partial<
		Record<SubmissionBaseFieldKey, SubmissionBaseFieldConfig>
	>;
	settings?: {
		attachmentsEnabled?: boolean;
		communityUseAuthorizationEnabled?: boolean;
		workAuthorizationAgreementMarkdown?: string;
	};
}

// ===== TEAM-QR-01：队伍二维码邀请 + 扫码入队 =====

/** 队长侧：当前邀请状态（joinPath 为 null = 未创建 / 已关闭） */
export interface TeamInviteState {
	/** 站内相对路径 /events/<shortId>/submissions/<id>/join/<token>；令牌在路径里 */
	joinPath: string | null;
	/** 队伍容量（1 队长 + 队员总人数） */
	maxTeamSize: number;
	/** 当前队员数（不含队长） */
	memberCount: number;
}

/** 扫码入队页预览（公开；不含任何成员联系方式 / id） */
export interface TeamJoinPreview {
	teamName: string;
	leaderName: string | null;
	/** 当前队员数（不含队长） */
	memberCount: number;
	maxTeamSize: number;
	eventTitle: string;
	eventEnded: boolean;
	/** 已是本队队长或队员 */
	joined: boolean;
	/** 调用入队接口会成功（含幂等的 already） */
	canJoin: boolean;
	reason: TeamJoinBlockReason | null;
}

export interface TeamJoinResult {
	joined: boolean;
	/** 重复扫码的幂等结果 */
	already: boolean;
	memberCount?: number;
}

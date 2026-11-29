import { CheckCircle2, UserRound } from "lucide-react";
import NextLink from "next/link";

import type { TeamJoinPreview } from "@/features/event-submissions/types";
import {
	TEAM_JOIN_BLOCK_ERRORS,
	type TeamJoinAttempt,
} from "@/features/event-submissions/utils/team-join-policy";
import { cn } from "@community/lib-shared/utils";

import { StatusState } from "@/modules/public/shared/components/StatusState";

import { HH_BTN_PRIMARY, HH_CARD, HH_TAG_HOT } from "./hh-style";

// TEAM-QR-01：扫码入队页展示组件（纯展示，无 hooks / 无请求）。
// 状态机与请求在 TeamJoinCard；本组件只负责把「预览 + 入队进度」渲染成各终态，
// 便于用 renderToStaticMarkup 逐态验证。
// 视觉沿用值表（docs/design-system/rules/huahuo-derived-v1.md）：.card 卡、
// .kicker 眉题、.tag.hot 标签、.btn.primary 主操作、.notice 橙浅底提示。

const HH_KICKER =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";
const HH_NOTICE =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

export interface TeamJoinPanelProps {
	/** URL 上的活动标识（通常为 shortId），仅用于失效态的返回链接 */
	eventId: string;
	preview: TeamJoinPreview;
	/** 入队成功后的去向：/events/<shortId>/submissions/<submissionId> */
	submissionPath: string;
	/** 会话失效时的登录入口（带回跳本页） */
	loginHref: string;
	attempt: TeamJoinAttempt;
	onJoin: () => void;
}

export function TeamJoinPanel({
	eventId,
	preview,
	submissionPath,
	loginHref,
	attempt,
	onJoin,
}: TeamJoinPanelProps) {
	if (attempt.kind === "invalid_invite") {
		return <TeamJoinInvalid eventId={eventId} />;
	}

	// 人数口径与容量一致：N = 队长 + 队员
	const headcount = 1 + preview.memberCount;
	const justJoined = attempt.kind === "joined";
	const isJoined = preview.joined || justJoined;

	if (isJoined) {
		return (
			<div
				data-testid="team-join-panel"
				className={cn(HH_CARD, "flex flex-col gap-5")}
			>
				<PanelHeader preview={preview} headcount={headcount} />
				<div
					role="status"
					className="flex items-start gap-3 rounded-[16px] bg-hh-orange-soft p-4"
				>
					<CheckCircle2 className="mt-0.5 size-5 shrink-0 text-hh-orange-d" />
					<div className="min-w-0">
						<p className="text-sm leading-[1.6] font-semibold text-hh-ink">
							{justJoined
								? `已加入「${preview.teamName}」`
								: `你已在「${preview.teamName}」队伍中`}
						</p>
						<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
							队长 {preview.leaderName ?? "—"} · 队伍人数{" "}
							{headcount} / {preview.maxTeamSize}
						</p>
					</div>
				</div>
				<NextLink
					href={submissionPath}
					className={cn(
						HH_BTN_PRIMARY,
						"inline-flex items-center justify-center self-start",
					)}
				>
					查看作品
				</NextLink>
			</div>
		);
	}

	const busy = attempt.kind === "joining";
	const sessionExpired = attempt.kind === "login_required";
	// 禁用原因优先级：本次请求被服务端拒绝 > 预览给出的原因
	const blockMessage =
		attempt.kind === "blocked"
			? attempt.message
			: !preview.canJoin && preview.reason
				? TEAM_JOIN_BLOCK_ERRORS[preview.reason].message
				: null;
	const failureMessage =
		attempt.kind === "retryable" ? attempt.message : null;
	const needsLogin =
		sessionExpired ||
		(!preview.canJoin && preview.reason === "login_required");
	const canSubmit =
		preview.canJoin &&
		attempt.kind !== "joining" &&
		attempt.kind !== "blocked" &&
		!sessionExpired;

	return (
		<div
			data-testid="team-join-panel"
			className={cn(HH_CARD, "flex flex-col gap-5")}
		>
			<PanelHeader preview={preview} headcount={headcount} />

			<p className="text-[13px] leading-[1.6] text-hh-muted">
				加入后你将出现在该作品的团队成员中。
			</p>

			{blockMessage ? (
				<p role="status" className={HH_NOTICE}>
					{blockMessage}
				</p>
			) : null}
			{failureMessage ? (
				<p role="alert" className={HH_NOTICE}>
					{failureMessage}
				</p>
			) : null}

			<div className="flex flex-col items-start gap-3">
				<button
					type="button"
					data-testid="team-join-button"
					disabled={!canSubmit}
					onClick={onJoin}
					className={cn(
						HH_BTN_PRIMARY,
						"inline-flex w-full items-center justify-center disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
					)}
				>
					{busy ? "加入中…" : "加入队伍"}
				</button>
				{needsLogin ? (
					<NextLink
						href={loginHref}
						className="text-[13px] leading-[1.6] font-semibold text-hh-orange-d underline underline-offset-4"
					>
						{sessionExpired ? "重新登录" : "去登录"}
					</NextLink>
				) : null}
			</div>
		</div>
	);
}

function PanelHeader({
	preview,
	headcount,
}: {
	preview: TeamJoinPreview;
	headcount: number;
}) {
	return (
		<div className="flex flex-col gap-3">
			<div>
				<p className={HH_KICKER}>加入队伍</p>
				<p className="mt-2 text-sm leading-[1.6] text-hh-muted">
					{preview.eventTitle}
				</p>
				<h1 className="mt-1 font-brand text-[22px] leading-[1.3] font-extrabold text-hh-ink">
					{preview.teamName}
				</h1>
			</div>
			<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
				<span className={HH_TAG_HOT}>
					<UserRound className="size-3" />
					队伍人数 {headcount} / {preview.maxTeamSize}
				</span>
				<span className="text-[13px] leading-[1.6] text-hh-muted">
					队长 {preview.leaderName ?? "—"}
				</span>
			</div>
		</div>
	);
}

/** 邀请失效终态：令牌无效 / 已轮换 / 已关闭（接口统一 404，页面不区分原因） */
export function TeamJoinInvalid({ eventId }: { eventId: string }) {
	return (
		<StatusState
			kicker="邀请失效"
			title="邀请链接无效或已关闭"
			description="二维码可能已被队长重置或关闭，请向队长索取最新的邀请二维码。"
			testId="team-join-invalid"
			actions={[
				{
					label: "返回活动页",
					href: `/events/${eventId}`,
					variant: "primary",
				},
			]}
		/>
	);
}

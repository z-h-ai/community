import { normalizeSubmissionFormConfig } from "@/features/event-submissions/utils";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import {
	getSubmissionDeadline,
	isSubmissionDeadlinePassed,
} from "@/features/event-submissions/utils/submission-deadline";
import { resolveTeamMaxSize } from "@/features/event-submissions/utils/team-join-policy";
import { canManageEventRegistrations } from "@/features/permissions/events";
import { getSession } from "@/modules/account/auth/lib/server";
import { EventSubmissionForm } from "@/modules/account/events/components/submissions/EventSubmissionForm";
import { SubmissionPageShell } from "@/modules/account/events/components/submissions/SubmissionPageShell";
import {
	getEventById,
	getEventRegistration,
} from "@community/lib-server/database";
import { db } from "@community/lib-server/database/prisma";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

interface PageProps {
	params: Promise<{ eventId: string }>;
	searchParams: Promise<{ userId?: string }>;
}

export default async function NewSubmissionPage({
	params,
	searchParams,
}: PageProps) {
	const { eventId } = await params;
	const { userId: onBehalfParam } = await searchParams;
	const event = await getEventById(eventId);

	if (!event) {
		notFound();
	}
	if (!isEventSubmissionsEnabled(event as any)) {
		notFound();
	}

	// HH-ITER-R1-A2：报名/提交解耦——原 ensureActiveEventRegistration
	// 硬重定向（未报名 → /register）移除，登录校验保留（投稿要求登录态，
	// 与服务端 requireSession 对齐）。未报名用户不再被弹去报名页，
	// 页面内给轻提示「可直接提交作品」，不阻断。
	const session = await getSession();
	if (!session) {
		redirect(
			`/auth/login?redirectTo=${encodeURIComponent(
				`/events/${eventId}/submissions/new`,
			)}`,
		);
	}

	// HH-ITER-R1-A5：管理员代提交态（/submissions/new?userId=）。仅活动
	// 管理面（canManageEventRegistrations）或平台超管可代他人提交，否则
	// 静默剥离 userId 回落本人投稿态（与服务端 403 闸同口径的双保险）。
	const isOnBehalf =
		Boolean(onBehalfParam) && onBehalfParam !== session.user.id;
	let onBehalfUserId: string | undefined;
	let onBehalfUserName: string | undefined;
	if (isOnBehalf && onBehalfParam) {
		const canProxy =
			isAdmin(session.user) ||
			(await canManageEventRegistrations(event.id, session.user.id));
		if (canProxy) {
			const targetUser = await db.user.findUnique({
				where: { id: onBehalfParam },
				select: { id: true, name: true, username: true },
			});
			if (targetUser) {
				onBehalfUserId = targetUser.id;
				onBehalfUserName =
					targetUser.name || targetUser.username || targetUser.id;
			}
		} else {
			redirect(`/events/${eventId}/manage?tab=submissions`);
		}
	}

	const registration = await getEventRegistration(event.id, session.user.id);
	const hasActiveRegistration = Boolean(registration);

	// HH-ITER-R1-A2（含 SUBMIT-ENTRY-UNCLOSED 遗留修复）：endTime 硬闸——
	// 活动结束后投稿入口关闭，与服务端 POST 的 endTime 闸（DEF-EVENTS-027）
	// 同口径 new Date(endTime) < now。
	if (event.endTime && new Date(event.endTime) < new Date()) {
		return (
			<SubmissionPageShell
				eyebrow="提交作品"
				title={event.title}
				backHref={`/events/${eventId}`}
				backLabel="返回活动主页"
			>
				<div className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-6 py-10 text-center">
					<p className="text-sm font-medium text-hh-ink">
						活动已结束，投稿入口已关闭
					</p>
					<p className="mt-2 text-xs text-hh-muted">
						结束时间：
						{new Date(event.endTime).toLocaleString("zh-CN", {
							timeZone: event.timezone || undefined,
						})}
					</p>
					<Link
						href={`/events/${eventId}/submissions`}
						className="mt-4 inline-block text-sm text-hh-orange-d underline underline-offset-4"
					>
						查看本场作品
					</Link>
				</div>
			</SubmissionPageShell>
		);
	}

	// DEF-EVENTS-021（B4）：投稿截止前置感知——截止已过不再渲染表单
	//（服务端 POST 本会 400 "Project submission deadline has passed"，
	// 原行为是用户填完整表提交才失败）。明确告知截止时间与去向。
	if (isSubmissionDeadlinePassed(event as any)) {
		const deadline = getSubmissionDeadline(event as any);
		return (
			<SubmissionPageShell
				eyebrow="提交作品"
				title={event.title}
				backHref={`/events/${eventId}`}
				backLabel="返回活动主页"
			>
				<div className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-6 py-10 text-center">
					<p className="text-sm font-medium text-hh-ink">
						投稿截止时间已过，无法提交新作品
					</p>
					<p className="mt-2 text-xs text-hh-muted">
						截止时间：
						{deadline?.toLocaleString("zh-CN", {
							timeZone: event.timezone || undefined,
						}) ?? "已过期"}
					</p>
					<Link
						href={`/events/${eventId}/submissions`}
						className="mt-4 inline-block text-sm text-hh-orange-d underline underline-offset-4"
					>
						查看本场作品
					</Link>
				</div>
			</SubmissionPageShell>
		);
	}

	// Parse submissionFormConfig from event
	const submissionFormConfig = normalizeSubmissionFormConfig(
		event.submissionFormConfig ?? null,
	);

	return (
		<SubmissionPageShell
			eyebrow="提交作品"
			title={
				onBehalfUserId
					? `为 ${onBehalfUserName} 代提交 · ${event.title}`
					: event.title
			}
			backHref={
				onBehalfUserId
					? `/events/${eventId}/manage?tab=submissions`
					: `/events/${eventId}`
			}
			backLabel={onBehalfUserId ? "返回作品管理" : "返回活动主页"}
		>
			{!hasActiveRegistration && !onBehalfUserId && (
				<div className="mb-4 rounded-[12px] border border-hh-warn-bg bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text">
					你尚未报名本活动，可直接提交作品；如需现场参与，欢迎先报名。
				</div>
			)}
			<EventSubmissionForm
				eventId={eventId}
				eventTitle={event.title}
				submissionFormConfig={submissionFormConfig}
				maxTeamSize={resolveTeamMaxSize(event.hackathonConfig)}
				onBehalfUserId={onBehalfUserId}
				onBehalfUserName={onBehalfUserName}
			/>
		</SubmissionPageShell>
	);
}

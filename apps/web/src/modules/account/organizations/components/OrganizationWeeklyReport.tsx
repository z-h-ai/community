"use client";

import {
	HH_CARD,
	HH_CARD_SOFT,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_SELECT_TRIGGER,
	HH_STAT_NUM,
} from "@account/organizations/components/huahuo-org-settings";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
import { Button } from "@community/ui/ui/button";
import { CalendarDays, Mail, Send, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * DEF-ORG-007（B4）：组织周报设置页——GET /weekly-report/data 与
 * POST /weekly-report/send 此前全站零前端调用方（send 还因自 fetch 断
 * cookie 恒 500，端点侧已一并修复）。本页为两个端点的唯一消费面：
 * 周选择器（?week= 与发送同窗口）+ 真实数据预览 + 二次确认发送（FE-5），
 * 失败透出服务端真实错误，不 mock 200。
 */
interface WeeklyReportData {
	weekRange: string;
	newMembers: number;
	organizationEvents: Array<{
		id: string;
		title: string;
		startTime: string;
		attendeeCount: number;
		status: string;
	}>;
	memberContributions: Array<{
		id: string;
		userName: string;
		type: string;
		cpValue: number;
		description: string | null;
	}>;
	organizationProjects: Array<{
		id: string;
		title: string;
		description: string | null;
		author: string;
		stage: string;
	}>;
	memberHighlights: Array<{
		id: string;
		name: string;
		cpValue: number;
		achievement: string;
	}>;
}

/** 上周一（data 端点默认窗口同口径：周一为一周起点） */
function lastMondayISO(): string {
	const today = new Date();
	const dayOfWeek = today.getDay();
	const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1) - 7;
	const d = new Date(today.setDate(diff));
	return d.toISOString().slice(0, 10);
}

export function OrganizationWeeklyReport() {
	const params = useParams<{ slug: string }>();
	const slug = params.slug;
	const [week, setWeek] = useState<string>(lastMondayISO);
	const [report, setReport] = useState<WeeklyReportData | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [sending, setSending] = useState(false);
	const [sendResult, setSendResult] = useState<string | null>(null);

	const baseUrl = useMemo(
		() => `/api/organizations/${slug}/admin/emails/weekly-report`,
		[slug],
	);

	const loadReport = useCallback(
		async (weekValue: string) => {
			setLoading(true);
			setError(null);
			try {
				const response = await fetch(
					`${baseUrl}/data?week=${encodeURIComponent(weekValue)}`,
				);
				const body = (await response.json()) as {
					data?: WeeklyReportData;
					error?: string;
				};
				if (!response.ok) {
					throw new Error(body.error || "加载周报数据失败");
				}
				setReport(body.data ?? null);
			} catch (e) {
				setError(e instanceof Error ? e.message : "加载周报数据失败");
				setReport(null);
			} finally {
				setLoading(false);
			}
		},
		[baseUrl],
	);

	useEffect(() => {
		loadReport(week);
	}, [loadReport, week]);

	const handleSend = async () => {
		setSending(true);
		setError(null);
		try {
			const response = await fetch(
				`${baseUrl}/send?week=${encodeURIComponent(week)}`,
				{ method: "POST" },
			);
			const body = (await response.json()) as {
				message?: string;
				recipientCount?: number;
				skipped?: number;
				error?: string;
			};
			if (!response.ok) {
				throw new Error(body.error || "发送周报失败");
			}
			setSendResult(
				`已开始发送：${body.recipientCount ?? 0} 位订阅者${
					body.skipped ? `（跳过 ${body.skipped}）` : ""
				}`,
			);
			setConfirmOpen(false);
		} catch (e) {
			setError(e instanceof Error ? e.message : "发送周报失败");
			setConfirmOpen(false);
		} finally {
			setSending(false);
		}
	};

	return (
		<div className="space-y-6">
			<div>
				<h1 className={HH_SEC_TITLE}>组织周报</h1>
				<p className={HH_PAGE_SUB}>
					汇总一周新增成员、活动、贡献与作品，向订阅组织邮件的成员发送周报。
				</p>
			</div>

			<div className="flex flex-wrap items-center gap-3">
				<label className="flex items-center gap-2 text-sm text-hh-muted">
					<CalendarDays className="h-4 w-4" />
					周起始日
					<input
						type="date"
						value={week}
						onChange={(e) => {
							setSendResult(null);
							setWeek(e.target.value);
						}}
						className={`h-9 rounded-[10px] border px-3 text-sm ${HH_SELECT_TRIGGER}`}
					/>
				</label>
				<Button
					onClick={() => setConfirmOpen(true)}
					disabled={loading || !report}
					className="gap-2"
				>
					<Send className="h-4 w-4" />
					发送周报
				</Button>
				{sendResult && (
					<span className="text-sm text-hh-ink">{sendResult}</span>
				)}
			</div>

			{error && (
				<div className="rounded-[12px] border border-hh-orange/40 bg-hh-fill p-4 text-sm text-hh-orange-d">
					{error}
				</div>
			)}

			{loading ? (
				<div className={`${HH_CARD_SOFT} p-6 text-sm ${HH_MUTED_TEXT}`}>
					加载中…
				</div>
			) : report ? (
				<div className="space-y-4">
					<div className={`${HH_CARD} p-6`}>
						<div className="flex items-center justify-between">
							<h2 className={HH_H3}>{report.weekRange}</h2>
							<span className={HH_META}>周报预览</span>
						</div>
						<div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
							<div className={`${HH_CARD_SOFT} p-4`}>
								<Users className="h-4 w-4 text-hh-muted" />
								<div className={HH_STAT_NUM}>
									{report.newMembers}
								</div>
								<div className={HH_MUTED_TEXT}>新增成员</div>
							</div>
							<div className={`${HH_CARD_SOFT} p-4`}>
								<CalendarDays className="h-4 w-4 text-hh-muted" />
								<div className={HH_STAT_NUM}>
									{report.organizationEvents.length}
								</div>
								<div className={HH_MUTED_TEXT}>本周活动</div>
							</div>
							<div className={`${HH_CARD_SOFT} p-4`}>
								<Mail className="h-4 w-4 text-hh-muted" />
								<div className={HH_STAT_NUM}>
									{report.memberContributions.length}
								</div>
								<div className={HH_MUTED_TEXT}>
									已审贡献（TOP10）
								</div>
							</div>
						</div>
					</div>

					{report.organizationEvents.length > 0 && (
						<div className={`${HH_CARD} p-6`}>
							<h3 className={HH_H3}>本周活动</h3>
							<ul className="mt-3 space-y-2 text-sm">
								{report.organizationEvents.map((event) => (
									<li
										key={event.id}
										className="flex items-center justify-between"
									>
										<span>{event.title}</span>
										<span className={HH_META}>
											{event.attendeeCount} 人报名
										</span>
									</li>
								))}
							</ul>
						</div>
					)}

					{report.memberContributions.length > 0 && (
						<div className={`${HH_CARD} p-6`}>
							<h3 className={HH_H3}>贡献榜（已审）</h3>
							<ul className="mt-3 space-y-2 text-sm">
								{report.memberContributions.map(
									(contribution) => (
										<li
											key={contribution.id}
											className="flex items-center justify-between"
										>
											<span>
												{contribution.userName} ·{" "}
												{contribution.type}
											</span>
											<span className={HH_META}>
												CP +{contribution.cpValue}
											</span>
										</li>
									),
								)}
							</ul>
						</div>
					)}

					{report.memberHighlights.length > 0 && (
						<div className={`${HH_CARD} p-6`}>
							<h3 className={HH_H3}>成员亮点</h3>
							<ul className="mt-3 space-y-2 text-sm">
								{report.memberHighlights.map((highlight) => (
									<li key={highlight.id}>
										{highlight.name} ——{" "}
										{highlight.achievement}（CP{" "}
										{highlight.cpValue}）
									</li>
								))}
							</ul>
						</div>
					)}
				</div>
			) : (
				<div className={`${HH_CARD_SOFT} p-6 text-sm ${HH_MUTED_TEXT}`}>
					暂无数据
				</div>
			)}

			<AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>确认发送周报？</AlertDialogTitle>
						<AlertDialogDescription>
							将向{report?.weekRange ?? "所选周"}
							窗口内订阅组织邮件的
							全部成员发送周报邮件，该操作不可撤回。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={sending}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={(e) => {
								e.preventDefault();
								handleSend();
							}}
							disabled={sending}
						>
							{sending ? "发送中…" : "确认发送"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

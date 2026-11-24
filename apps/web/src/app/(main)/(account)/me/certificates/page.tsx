"use client";

import {
	HH_CANVAS,
	HH_CARD_BODY,
	HH_CARD_FLUSH,
	HH_CARD_HEAD,
	HH_H3,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
} from "@/modules/account/events/components/huahuo-events";

import { Skeleton } from "@community/ui/ui/skeleton";
import { useSession } from "@shared/auth/hooks/use-session";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * DEF-EVENTS-018（B3）· 我的证书——GET /api/user/certificates（
 * routes/certificates.ts:398）的前端接通面。此前个人证书零入口，
 * 获奖记录只在服务端沉睡；入口挂 /me 页「我的内容」清单。
 * 证书文件本体（certificateUrl）由颁奖方在管理台回填，这里只读展示。
 */

interface UserCertificate {
	id: string;
	reason?: string | null;
	score?: number | null;
	certificateUrl?: string | null;
	awardedAt: string;
	project: { id: string; title: string; description?: string };
	award: { id: string; name: string; level: string; category?: string };
	event: { id: string; title: string } | null;
}

const LEVEL_LABELS: Record<string, string> = {
	FIRST: "一等奖",
	SECOND: "二等奖",
	THIRD: "三等奖",
	EXCELLENCE: "优秀奖",
	PARTICIPATION: "参与奖",
	SPECIAL: "特别奖",
};

export default function MyCertificatesPage() {
	const { user, loaded } = useSession();
	const [certificates, setCertificates] = useState<UserCertificate[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!loaded) return;
		if (!user) {
			setLoading(false);
			return;
		}
		let cancelled = false;
		(async () => {
			try {
				const response = await fetch("/api/user/certificates");
				if (response.ok && !cancelled) {
					const payload = await response.json();
					setCertificates(payload?.data ?? []);
				}
			} catch (error) {
				console.error("Failed to fetch certificates:", error);
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [user, loaded]);

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mb-6">
					<h1 className={HH_PAGE_TITLE}>我的证书</h1>
				</div>

				<div className={HH_CARD_FLUSH}>
					<div className={HH_CARD_HEAD}>
						<h2 className={HH_H3}>
							<Trophy className="mr-1.5 inline h-4 w-4 text-hh-primary" />
							获奖记录（{certificates.length}）
						</h2>
					</div>
					<div className={HH_CARD_BODY}>
						{!loaded || loading ? (
							<div className="space-y-2">
								<Skeleton className="h-12 w-full" />
								<Skeleton className="h-12 w-full" />
							</div>
						) : certificates.length === 0 ? (
							<p className="py-8 text-center text-sm text-hh-muted">
								暂无获奖记录——参加活动并提交作品，获奖后证书会出现在这里
							</p>
						) : (
							<ul className="space-y-3">
								{certificates.map((certificate) => (
									<li
										key={certificate.id}
										className="flex flex-col gap-2 rounded-[16px] border border-hh-line px-4 py-3 md:flex-row md:items-center md:justify-between"
									>
										<div className="min-w-0">
											<p className="flex flex-wrap items-center gap-2 font-semibold text-hh-ink">
												<span>
													{certificate.award?.name ??
														"奖项"}
												</span>
												<span className="rounded-full bg-hh-orange-soft px-2 py-0.5 text-[11px] font-semibold text-hh-orange-d">
													{LEVEL_LABELS[
														certificate.award?.level
													] ??
														certificate.award
															?.level}
												</span>
											</p>
											<p className="mt-1 truncate text-[13px] text-hh-muted">
												作品「
												{certificate.project?.title ??
													"—"}
												」
												{certificate.event ? (
													<>
														· 活动{" "}
														<Link
															href={`/events/${certificate.event.id}`}
															className="text-hh-orange-d hover:underline"
														>
															{
																certificate
																	.event.title
															}
														</Link>
													</>
												) : null}
												·{" "}
												{new Date(
													certificate.awardedAt,
												).toLocaleDateString()}
											</p>
											{certificate.reason ? (
												<p className="mt-1 text-xs text-hh-muted">
													{certificate.reason}
												</p>
											) : null}
										</div>
										{certificate.certificateUrl ? (
											<a
												href={
													certificate.certificateUrl
												}
												target="_blank"
												rel="noreferrer"
												className="shrink-0 text-[13px] font-semibold text-hh-orange-d hover:underline"
											>
												查看证书
											</a>
										) : (
											<span className="shrink-0 text-xs text-hh-muted">
												证书生成中
											</span>
										)}
									</li>
								))}
							</ul>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

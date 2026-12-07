"use client";

import { Image as ImageIcon } from "lucide-react";
import Image from "next/image";

import { Button } from "@community/ui/ui/button";

import { HH_BTN_GHOST, HH_CARD_WORK } from "../../hh-style";
import { SectionCard } from "../common/SectionCard";

type Work = {
	title: string;
	stage?: string | null;
	tag: string;
	owner: string;
	cover?: string | null;
	href?: string;
};

type ProjectSubmission = {
	id?: string;
	project?: {
		title?: string | null;
		subtitle?: string | null;
		projectTags?: string[];
		stage?: string | null;
		screenshots?: string[] | null;
		user?: { id?: string | null; name?: string | null };
		id?: string | null;
		shortId?: string | null;
	};
	user?: { id?: string; name?: string | null } | null;
	submitter?: { id?: string } | null;
	submitterId?: string | null;
	userId?: string | null;
};

const formatStage = (stage?: string | null) => {
	switch (stage) {
		case "DEVELOPMENT":
			return "开发中";
		case "IDEA_VALIDATION":
			return "想法验证";
		case "PROTOTYPING":
			return "原型期";
		case "MVP":
			return "MVP";
		case "LAUNCHED":
			return "已上线";
		case "GROWTH":
			return "增长期";
		default:
			return stage || null;
	}
};

export function WorksSection({
	projectSubmissions = [],
	locale,
	eventId,
	userId,
	onRequireLogin,
	onSubmitWork,
	enabled = true,
}: {
	projectSubmissions?: ProjectSubmission[];
	locale: string;
	eventId: string;
	userId?: string;
	onRequireLogin?: (redirectTo?: string) => void;
	onSubmitWork?: () => void;
	enabled?: boolean;
}) {
	if (!enabled) return null;

	const works: Work[] = projectSubmissions.map((submission) => {
		const project = submission.project;
		const cover = project?.screenshots?.[0] || null;
		const stage = formatStage(project?.stage || null);
		const tag =
			project?.projectTags?.[0] || (stage ? `阶段：${stage}` : "作品");
		const owner = project?.user?.name || submission.user?.name || "参赛者";
		const href = submission.id
			? `/events/${eventId}/submissions/${submission.id}`
			: project?.id
				? `/projects/${project.shortId || project.id}`
				: `/events/${eventId}/submissions`;

		return {
			title: project?.title || "未命名作品",
			tag,
			stage,
			cover,
			owner,
			href,
		};
	});

	const userSubmission =
		projectSubmissions.find(
			(submission) =>
				submission.submitterId === userId ||
				submission.userId === userId ||
				submission.user?.id === userId ||
				submission.submitter?.id === userId,
		) || null;

	const submissionHref = userSubmission
		? `/events/${eventId}/submissions`
		: `/events/${eventId}/submissions/new`;
	const unauthenticatedSubmissionHref = `/events/${eventId}/submissions`;

	// HH-ITER-R1-A6：「查看全部作品」升级为全站作品广场 /works（聚合全部
	// 公开活动作品）；本场完整画廊仍可经 /events/:eventId/submissions 到达
	const handleViewAll = () => {
		window.location.assign("/works");
	};

	const handleSubmit = () => {
		if (onSubmitWork) {
			onSubmitWork();
			return;
		}
		if (!userId) {
			const redirectTarget = unauthenticatedSubmissionHref;
			if (onRequireLogin) {
				onRequireLogin(redirectTarget);
				return;
			}
			window.location.assign(redirectTarget);
			return;
		}
		window.location.assign(submissionHref);
	};

	const handleCardClick = (href?: string) => {
		if (!href) return;
		window.open(href, "_blank");
	};

	return (
		<SectionCard
			id="works"
			title="作品广场"
			ctaLabel="查看全部作品"
			ctaOnClick={handleViewAll}
		>
			{works.length > 0 ? (
				<div className="space-y-3">
					{works.slice(0, 3).map((work, idx) => (
						<div
							key={`${work.title}-${idx}`}
							className={`group cursor-pointer overflow-hidden p-2.5 transition-all duration-200 ease-hh hover:-translate-y-0.5 hover:shadow-hh-lg ${HH_CARD_WORK}`}
							onClick={() => handleCardClick(work.href)}
						>
							<div className="p-0.5">
								<div className="flex items-center gap-3">
									{/* Thumbnail */}
									<div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-hh-line bg-hh-fill">
										{work.cover ? (
											<Image
												src={work.cover}
												alt={work.title}
												fill
												className="object-cover transition-transform duration-500 group-hover:scale-105"
											/>
										) : (
											<div className="flex h-full w-full items-center justify-center bg-hh-paper text-hh-muted">
												<ImageIcon className="h-5 w-5 opacity-70" />
											</div>
										)}
									</div>

									{/* Content */}
									<div className="min-w-0 flex-1 flex flex-col gap-1">
										<div className="flex items-center gap-2 flex-wrap">
											<h4 className="line-clamp-1 text-sm font-semibold leading-tight text-hh-ink transition-colors duration-200 ease-hh group-hover:text-hh-orange-d md:text-base">
												{work.title}
											</h4>
										</div>

										<div className="flex items-center gap-2 text-xs text-hh-muted">
											<span className="truncate">
												{work.owner}
											</span>
											{work.stage && (
												<>
													<span>·</span>
													<span className="inline-flex h-5 items-center rounded-full bg-hh-fill px-2 text-[10px] font-semibold text-hh-muted">
														{work.stage}
													</span>
												</>
											)}
										</div>
									</div>
								</div>
							</div>
						</div>
					))}
				</div>
			) : (
				<p className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-6 py-10 text-center text-sm text-hh-muted">
					暂未提交作品，入口保留。
				</p>
			)}
			<div className="flex flex-wrap gap-2 pt-1">
				<Button
					variant="ghost"
					className={HH_BTN_GHOST}
					onClick={handleSubmit}
				>
					提交/修改作品
				</Button>
				{/* {userSubmission ? (
					<Badge variant="secondary">已提交作品</Badge>
				) : null} */}
			</div>
		</SectionCard>
	);
}

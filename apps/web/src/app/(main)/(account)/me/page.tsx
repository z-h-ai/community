"use client";

import { clearCache } from "@/actions/clear-cache";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_AVATAR_LG,
	HH_BTN_DANGER,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
	HH_PHEAD,
	HH_PHEAD_ACTS,
	HH_PROFILE_BIO,
	HH_PROGRESS_FILL,
	HH_PROGRESS_TRACK,
	HH_PSTATS,
	HH_ROW,
	HH_ROW_LAST,
	HH_SEC_TITLE,
	HH_STAT_LABEL,
	HH_STAT_NUM,
	HH_TAG_MUTED,
} from "@/modules/account/profile/components/huahuo-profile";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { COMMUNITY_FEEDBACK_FORM_URL } from "@/modules/shared/lib/community-feedback";
import { config } from "@community/config";
import {
	useEventBookmarksQuery,
	useProfileQuery,
	useProjectBookmarksQuery,
	useProjectsQuery,
	useUserEventsQuery,
	useUserFollowingExcludingMutualQuery,
	useUserRegistrationsQuery,
} from "@community/lib-client/api/api-hooks";
import { authClient } from "@community/lib-client/auth/client";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import {
	calculateLevelProgress,
	getNextLevelInfo,
} from "@community/lib-shared/level-utils";
import { cn } from "@community/lib-shared/utils";
import { ColorModeToggle } from "@community/ui/shared/ColorModeToggle";
import { LocaleSwitch } from "@community/ui/shared/LocaleSwitch";
import { Button } from "@community/ui/ui/button";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	ArrowRightStartOnRectangleIcon,
	BookOpenIcon,
	BookmarkIcon,
	BriefcaseIcon,
	CalendarDaysIcon,
	ChatBubbleLeftRightIcon,
	ChevronRightIcon,
	Cog6ToothIcon,
	DocumentTextIcon,
	HandThumbUpIcon,
	IdentificationIcon,
	PencilSquareIcon,
	RectangleStackIcon,
	ShieldCheckIcon,
	SparklesIcon,
	TrophyIcon,
	UserGroupIcon,
	UserPlusIcon,
	UsersIcon,
} from "@heroicons/react/24/outline";
import { updateLocale } from "@i18n/lib/update-locale";
import { useSession } from "@shared/auth/hooks/use-session";
import { UserLevelBadges } from "@shared/level/components/LevelBadge";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import { useOrganizationsByRoleQuery } from "@shared/organizations/lib/api";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";

interface ListItem {
	title: string;
	href: string;
	count?: number;
	icon: React.ComponentType<{ className?: string }>;
}

interface UserOrganization {
	id: string;
	name: string;
	slug: string | null;
	logo: string | null;
	memberRole?: string | null;
}

export default function MePage() {
	const t = useTranslations();
	const { user, loaded } = useSession();
	const [isLoggingOut, setIsLoggingOut] = useState(false);
	const { data: userProfile, isLoading: profileLoading } = useProfileQuery();
	const { data: registrations = [], isLoading: registrationsLoading } =
		useUserRegistrationsQuery();
	const { data: organizedEvents = [], isLoading: organizedLoading } =
		useUserEventsQuery();
	const { data: projects = [], isLoading: projectsLoading } =
		useProjectsQuery(user?.id);
	const { data: eventBookmarks = [], isLoading: eventBookmarksLoading } =
		useEventBookmarksQuery();
	const { data: projectBookmarks = [], isLoading: projectBookmarksLoading } =
		useProjectBookmarksQuery();
	const { data: following = [], isLoading: followingLoading } =
		useUserFollowingExcludingMutualQuery();
	const { data: organizationsData, isLoading: organizationsLoading } =
		useOrganizationsByRoleQuery();

	const { data: tasksData, isLoading: tasksLoading } = useQuery({
		queryKey: ["tasks", "mine", "stats"],
		queryFn: async () => {
			const response = await fetch("/api/tasks/mine");
			if (!response.ok) return null;
			return response.json();
		},
		enabled: !!user,
	});

	// DEF-EVENTS-018（B3）：我的证书入口计数——GET /api/user/certificates
	// 首次获得前端消费面（列表页 /me/certificates）
	const { data: certificatesData, isLoading: certificatesLoading } = useQuery(
		{
			queryKey: ["user-certificates", "count"],
			queryFn: async () => {
				const response = await fetch("/api/user/certificates");
				if (!response.ok) return null;
				return response.json();
			},
			enabled: !!user,
		},
	);

	const bookmarksCount = useMemo(
		() => eventBookmarks.length + projectBookmarks.length,
		[eventBookmarks.length, projectBookmarks.length],
	);

	const tasksCount = useMemo(() => {
		if (!tasksData) return 0;
		if (tasksData.stats) {
			return (
				(tasksData.stats.published || 0) +
				(tasksData.stats.assigned || 0)
			);
		}
		if (tasksData.tasks?.published && tasksData.tasks?.assigned) {
			return (
				tasksData.tasks.published.length +
				tasksData.tasks.assigned.length
			);
		}
		return Array.isArray(tasksData.tasks) ? tasksData.tasks.length : 0;
	}, [tasksData]);

	const isLoading =
		!loaded ||
		profileLoading ||
		registrationsLoading ||
		organizedLoading ||
		projectsLoading ||
		eventBookmarksLoading ||
		projectBookmarksLoading ||
		followingLoading ||
		organizationsLoading ||
		tasksLoading ||
		certificatesLoading;

	const certificatesCount = Array.isArray(certificatesData?.data)
		? certificatesData.data.length
		: 0;

	const contentItems: ListItem[] = [
		{
			title: t("tab_nav.projects"),
			href: "/projects?tab=my",
			count: projects.length,
			icon: BriefcaseIcon,
		},
		{
			title: t("eventManagement.registeredEvents"),
			href: "/events?tab=my",
			count: registrations.length,
			icon: CalendarDaysIcon,
		},
		{
			title: t("eventManagement.organizedEvents"),
			href: "/events?tab=manage",
			count: organizedEvents.length,
			icon: CalendarDaysIcon,
		},
		{
			// HH-ITER-R1-A3：草稿箱——保存草稿的统一落地入口
			title: "草稿箱",
			href: "/events/drafts",
			count: organizedEvents.filter(
				(event: { status: string }) => event.status === "DRAFT",
			).length,
			icon: PencilSquareIcon,
		},
		{
			title: t("tab_nav.tasks"),
			href: "/tasks?tab=my",
			count: tasksCount,
			icon: DocumentTextIcon,
		},
		{
			title: t("tab_nav.contributions"),
			href: "/me/contributions",
			count: userProfile?.totalContributions ?? 0,
			icon: SparklesIcon,
		},
		{
			// DEF-EVENTS-018（B3）：个人中心「我的证书」入口
			title: "我的证书",
			href: "/me/certificates",
			count: certificatesCount,
			icon: TrophyIcon,
		},
	];

	const favoriteItems: ListItem[] = [
		{
			title: t("bookmarks.title"),
			href: "/me/bookmarks",
			count: bookmarksCount,
			icon: BookmarkIcon,
		},
		{
			title: t("app.menu.following"),
			href: "/me/following",
			count: following.length,
			icon: UsersIcon,
		},
		{
			// DEF-ACCOUNT-005（B4）：/me/followers 此前站内零入站活链（B1 §三-7
			// 硬孤儿），个人域社交动线断——在「我的关注」旁补可达入口。
			title: "关注我的人",
			href: "/me/followers",
			icon: UserPlusIcon,
		},
		{
			// DEF-ACCOUNT-005（B4）：/me/interactive-users 同票硬孤儿（B1 §三-8，
			// 好友/互关双 Tab 页），与关注动线并排补入口。
			title: "我的朋友",
			href: "/me/interactive-users",
			icon: UserGroupIcon,
		},
		{
			// DEF-ACCOUNT-006（B4）：点赞历史页——GET /api/user/likes 此前零
			// 前端调用（B2 §3.2），个人域补「我点赞的人」动线。
			title: "我点赞的人",
			href: "/me/likes",
			icon: HandThumbUpIcon,
		},
		{
			// DEF-ACCOUNT-006（B4）：社区成员名录页——GET /api/profile/members
			// 此前零前端调用（B2 §3.2），公开资料名录能力首次获得消费面。
			title: "社区成员",
			href: "/me/members",
			icon: IdentificationIcon,
		},
		{
			title: t("mePage.messages"),
			href: "/notifications",
			icon: RectangleStackIcon,
		},
		{
			// DEF-ACCOUNT-005（B4）：/chatbot 硬孤儿（B1 §三-2，04 BTN-ACCOUNT-015
			// 断链）——原侧栏入口随设计迁移移除，个人中心补回 AI 助手动线。
			title: t("app.menu.aiChatbot"),
			href: "/chatbot",
			icon: ChatBubbleLeftRightIcon,
		},
	];

	const joinedOrganizations: UserOrganization[] =
		organizationsData?.organizations ?? [];

	const profileLink =
		userProfile?.username && userProfile.profilePublic
			? `/u/${userProfile.username}`
			: null;

	const getRoleLabel = (role?: string | null) => {
		switch ((role || "").toUpperCase()) {
			case "OWNER":
				return t("mePage.organizationRole.owner");
			case "ADMIN":
				return t("mePage.organizationRole.admin");
			case "MEMBER":
				return t("mePage.organizationRole.member");
			default:
				return t("mePage.organizationRole.unknown");
		}
	};

	const handleLogout = () => {
		setIsLoggingOut(true);
		authClient.signOut({
			fetchOptions: {
				onSuccess: async () => {
					try {
						await clearCache();
					} catch (error) {
						console.error(
							"Failed to clear cache after logout",
							error,
						);
					}
					window.location.href = new URL(
						config.auth.redirectAfterLogout,
						window.location.origin,
					).toString();
				},
				onError: () => {
					setIsLoggingOut(false);
				},
			},
		});
	};

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				{/* 资料头 · profile 版型（值表 §10.2：.card.hero.profile / .phead） */}
				<section className={cn(HH_CARD, "p-[22px] py-7 lg:p-12")}>
					<div className={HH_PHEAD}>
						<UserAvatar
							className={HH_AVATAR_LG}
							name={userProfile?.name || user?.name || ""}
							avatarUrl={userProfile?.image || user?.image}
							userId={userProfile?.id || user?.id}
						/>
						<div className="min-w-[200px] flex-1">
							<h1 className={HH_PAGE_TITLE}>
								{userProfile?.name || user?.name || "--"}
							</h1>
							{userProfile?.username && (
								<p className="mt-1.5 text-sm leading-[1.6] text-hh-muted">
									@{userProfile.username}
								</p>
							)}
						</div>
						<div className={cn(HH_PHEAD_ACTS, "w-full lg:w-auto")}>
							<Button
								asChild
								className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
							>
								<Link href="/me/edit">
									{t("userProfile.editProfile")}
								</Link>
							</Button>
							<Button
								asChild
								size="sm"
								variant="outline"
								disabled={!profileLink}
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							>
								{profileLink ? (
									<Link href={profileLink}>
										{t("profile.basicInfo.viewProfile")}
									</Link>
								) : (
									<span>
										{t("profile.basicInfo.viewProfile")}
									</span>
								)}
							</Button>
						</div>
					</div>

					{userProfile?.bio && (
						<p
							className={cn(
								HH_PROFILE_BIO,
								"line-clamp-3 text-hh-muted",
							)}
						>
							{userProfile.bio}
						</p>
					)}

					{/* 等级标签行（§10.5 .tag 语言：状态 hot、计数默认） */}
					<div className="mb-3.5 flex flex-wrap items-center gap-1.5">
						<UserLevelBadges
							user={{
								membershipLevel:
									userProfile?.membershipLevel ?? null,
								createdAt: user?.createdAt,
							}}
							size="sm"
							showTooltip={false}
						/>
						<span className={HH_TAG_MUTED}>
							积分 {userProfile?.cpValue ?? 0}
						</span>
					</div>

					{/* 摘要统计 · .pstats（值表 §10.2：1px line 分隔 + .num 30/800） */}
					<div className={HH_PSTATS}>
						<div>
							<div className={HH_STAT_NUM}>
								{registrations.length}
							</div>
							<small className={HH_STAT_LABEL}>
								{t("eventManagement.registeredEvents")}
							</small>
						</div>
						<div>
							<div className={HH_STAT_NUM}>
								{organizedEvents.length}
							</div>
							<small className={HH_STAT_LABEL}>
								{t("eventManagement.organizedEvents")}
							</small>
						</div>
						<div>
							<div className={HH_STAT_NUM}>{projects.length}</div>
							<small className={HH_STAT_LABEL}>
								{t("tab_nav.projects")}
							</small>
						</div>
						<div>
							<div className={HH_STAT_NUM}>
								{following.length}
							</div>
							<small className={HH_STAT_LABEL}>
								{t("app.menu.following")}
							</small>
						</div>
					</div>
				</section>

				{/* 升级进度（值表 §10.2 .progress：6px 轨道 fill 底 + orange 填充） */}
				{userProfile &&
					(() => {
						const currentLevel = (userProfile.membershipLevel ||
							"VISITOR") as string;
						const nextLevelInfo = getNextLevelInfo(currentLevel);
						const progress = calculateLevelProgress(
							userProfile.cpValue ?? 0,
							currentLevel,
						);

						return nextLevelInfo ? (
							<Link
								href="/docs/points-and-levels"
								className="mt-3 block rounded-[14px] bg-hh-fill p-4 transition-[box-shadow] duration-200 ease-hh hover:shadow-hh"
							>
								<div className="mb-2 flex items-center justify-between text-xs">
									<span className="font-brand text-hh-muted">
										升级进度
									</span>
									<span className="font-brand font-bold text-hh-ink">
										{progress}%
									</span>
								</div>
								<div
									className={cn(HH_PROGRESS_TRACK, "mb-1.5")}
								>
									<div
										className={HH_PROGRESS_FILL}
										style={{ width: `${progress}%` }}
									/>
								</div>
								<p className="text-xs text-hh-muted">
									距离「{nextLevelInfo.label}」还需{" "}
									{nextLevelInfo.threshold -
										(userProfile.cpValue ?? 0)}{" "}
									积分
								</p>
							</Link>
						) : null;
					})()}

				{/* AC-D5：桌面 ≥lg 双栏平铺——左栏「我的内容/我的组织」、右栏「我的收藏/
					设置与帮助」；移动 <lg 包装层透明，段落次序与 mt-9 间距零变化 */}
				<div className="lg:mt-[52px] lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
					<div className="min-w-0">
						<Section
							title={t("mePage.myContent")}
							className="lg:mt-0"
						>
							{contentItems.map((item, index) => (
								<ListRow
									key={item.href}
									item={item}
									isLoading={isLoading}
									isLast={index === contentItems.length - 1}
								/>
							))}
						</Section>

						<Section title={t("mePage.myOrganizations")}>
							<div className={HH_CARD}>
								{organizationsLoading ? (
									<div className="space-y-3">
										<Skeleton className="h-11 w-full rounded-[14px] bg-hh-fill" />
										<Skeleton className="h-11 w-full rounded-[14px] bg-hh-fill" />
									</div>
								) : joinedOrganizations.length > 0 ? (
									joinedOrganizations.map(
										(organization, index) => (
											<Link
												key={organization.id}
												href={`/orgs/${organization.slug ?? organization.id}`}
												className={cn(
													HH_ROW,
													"min-h-11 justify-between rounded-[8px] px-2 transition-colors duration-200 hover:bg-hh-fill",
													index ===
														joinedOrganizations.length -
															1
														? HH_ROW_LAST
														: null,
												)}
											>
												<div className="flex min-w-0 items-center gap-3">
													<OrganizationLogo
														name={organization.name}
														logoUrl={
															organization.logo
														}
														className="h-8 w-8 rounded-[8px]"
													/>
													<div className="min-w-0">
														<div className="truncate text-sm font-semibold text-hh-ink">
															{organization.name}
														</div>
														<div className="text-xs text-hh-muted">
															{getRoleLabel(
																organization.memberRole,
															)}
														</div>
													</div>
												</div>
												<ChevronRightIcon className="h-4 w-4 shrink-0 text-hh-muted" />
											</Link>
										),
									)
								) : (
									<div
										className={cn(
											HH_CARD_DASHED,
											"shadow-none",
										)}
									>
										<p className="text-[13px] leading-[1.6] text-hh-muted">
											{t("mePage.noOrganizations")}
										</p>
									</div>
								)}
								<Link
									href="/orgs"
									className={cn(
										HH_ROW,
										HH_ROW_LAST,
										"min-h-11 justify-between rounded-[8px] px-2 text-sm font-semibold text-hh-ink transition-colors duration-200 hover:bg-hh-fill",
									)}
								>
									<span>
										{t("mePage.discoverOrganizations")}
									</span>
									<ChevronRightIcon className="h-4 w-4 shrink-0 text-hh-muted" />
								</Link>
							</div>
						</Section>
					</div>
					<div className="min-w-0">
						<Section
							title={t("mePage.myFavorites")}
							className="lg:mt-0"
						>
							<div className={HH_CARD}>
								{favoriteItems.map((item, index) => (
									<ListRow
										key={item.href}
										item={item}
										isLoading={isLoading}
										showCount={item.count !== undefined}
										isLast={
											index === favoriteItems.length - 1
										}
									/>
								))}
							</div>
						</Section>

						<Section title={t("mePage.settingsAndHelp")}>
							<div className={HH_CARD}>
								{isAdmin(user) && (
									<ListRow
										item={{
											title: "超级管理中心",
											href: "/admin/dashboard",
											icon: ShieldCheckIcon,
										}}
										isLoading={false}
										showCount={false}
									/>
								)}
								<ListRow
									item={{
										title: t("tab_nav.docs"),
										href: "/docs",
										icon: BookOpenIcon,
									}}
									isLoading={false}
									showCount={false}
								/>
								<ListRow
									item={{
										title: t(
											"settings.menu.account.general",
										),
										href: "/settings/general",
										icon: Cog6ToothIcon,
									}}
									isLoading={false}
									showCount={false}
								/>
								<SettingsRow label={t("mePage.darkMode")}>
									<ColorModeToggle />
								</SettingsRow>
								<SettingsRow label={t("mePage.language")}>
									{config.i18n.enabled ? (
										<LocaleSwitch
											onLocaleChange={updateLocale}
										/>
									) : null}
								</SettingsRow>
								{/* D1（FORM-SOLO-R1）：反馈从底部全宽按钮收编为设置列表行，与相邻行同构 */}
								<a
									href={COMMUNITY_FEEDBACK_FORM_URL}
									target="_blank"
									rel="noreferrer"
									className={cn(
										HH_ROW,
										"min-h-11 justify-between rounded-[8px] px-2 transition-colors duration-200 hover:bg-hh-fill",
									)}
								>
									<div className="flex items-center gap-3">
										<ChatBubbleLeftRightIcon className="h-4 w-4 shrink-0 text-hh-muted" />
										<span className="text-sm font-semibold text-hh-ink">
											{t("mePage.feedbackSuggestion")}
										</span>
									</div>
									<ChevronRightIcon className="h-4 w-4 shrink-0 text-hh-muted" />
								</a>
								{/* D1（FORM-SOLO-R1）：退出登录入列（用户裁决④）红字行，页面底部全宽按钮删除 */}
								<button
									type="button"
									onClick={handleLogout}
									disabled={isLoggingOut}
									className={cn(
										HH_ROW,
										HH_ROW_LAST,
										"min-h-11 w-full justify-between rounded-[8px] px-2 text-left transition-colors duration-200 hover:bg-hh-fill disabled:pointer-events-none disabled:opacity-40",
									)}
								>
									<div className="flex items-center gap-3">
										<ArrowRightStartOnRectangleIcon className="h-4 w-4 shrink-0 text-hh-orange-d" />
										<span
											className={cn(
												"text-sm font-semibold",
												HH_BTN_DANGER,
											)}
										>
											{t("mePage.logout")}
										</span>
									</div>
								</button>
							</div>
						</Section>
					</div>
				</div>
			</div>
		</div>
	);
}

/** 值表 §2.2 `.sec-title`：20px/800 标题 + 1px line 延伸；移动上 36px、桌面 52px
 *  AC-D5：className 供桌面分栏时覆写 lg 外距（首段 lg:mt-0，改由分栏栅格承担），
 *  移动端 mt-9 恒不变。 */
function Section({
	title,
	children,
	className,
}: {
	title: string;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<section className={cn("mt-9", className ?? "lg:mt-[52px]")}>
			<div className="mb-[18px] flex items-center gap-4">
				<h2 className={HH_SEC_TITLE}>{title}</h2>
				<span aria-hidden className="h-px flex-1 bg-hh-line" />
			</div>
			{children}
		</section>
	);
}

/** 值表 §10.7 `.row` 行列表：下边 1px line、hover fill（topbar 导航项 hover 语言） */
function ListRow({
	item,
	isLoading,
	showCount = true,
	isLast = false,
}: {
	item: ListItem;
	isLoading: boolean;
	showCount?: boolean;
	isLast?: boolean;
}) {
	return (
		<Link
			href={item.href}
			className={cn(
				HH_ROW,
				"min-h-11 justify-between rounded-[8px] px-2 transition-colors duration-200 hover:bg-hh-fill",
				isLast ? HH_ROW_LAST : null,
			)}
		>
			<div className="flex items-center gap-3">
				<item.icon className="h-4 w-4 shrink-0 text-hh-muted" />
				<span className="text-sm font-semibold text-hh-ink">
					{item.title}
				</span>
			</div>
			<div className="flex items-center gap-2 font-brand text-sm text-hh-muted tabular-nums">
				{showCount &&
					(isLoading ? (
						<Skeleton className="h-4 w-6 bg-hh-fill" />
					) : (
						<span>{item.count ?? 0}</span>
					))}
				<ChevronRightIcon className="h-4 w-4" />
			</div>
		</Link>
	);
}

/** 值表 §10.7 `.row` 设置行：左标签 + 右侧控件 */
function SettingsRow({
	label,
	children,
	isLast = false,
}: {
	label: string;
	children: React.ReactNode;
	isLast?: boolean;
}) {
	return (
		<div
			className={cn(
				HH_ROW,
				"min-h-11 justify-between rounded-[8px] px-2",
				isLast ? HH_ROW_LAST : null,
			)}
		>
			<span className="text-sm font-semibold text-hh-ink">{label}</span>
			<div className="flex items-center">{children}</div>
		</div>
	);
}

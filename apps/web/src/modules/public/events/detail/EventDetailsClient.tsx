"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CalendarClock, Globe, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import {
	type TouchEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { cn } from "@community/lib-shared/utils";

import { EventRegistrationModal } from "@/modules/public/events/components";
import ContactOrganizerDialog from "@/modules/public/events/components/ContactOrganizerDialog";
import { SimpleEventFeedbackDialog } from "@/modules/public/events/components/SimpleEventFeedbackDialog";
import { RegistrationSuccessModal } from "@/modules/public/events/components/registration-success-modal";
import {
	formatEventDateLong,
	formatEventTime,
	getEventWallClock,
} from "@/modules/shared/lib/format-event-date";
import { EventSeriesSubscriptionButton } from "@community/ui/shared/EventSeriesSubscriptionButton";
import { EventShareModal } from "@shared/events/components/EventShareModal";
import { QRGenerator } from "@shared/events/components/QRGenerator";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { COMMUNITY_FEEDBACK_FORM_URL } from "@/modules/shared/lib/community-feedback";
import type { DemoSubmissionList } from "@/server/demo/types";
import { Button } from "@community/ui/ui/button";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import Link from "next/link";
import { EventActionSidebar } from "./components/EventActionSidebar";
import { Hero } from "./components/Hero";
import { OrganizationCard } from "./components/OrganizationCard";
import { OrganizerCard } from "./components/OrganizerCard";
import { EvHead } from "./components/common/EvHead";
import { LiveBanner } from "./components/common/LiveBanner";
import { MobileCTA } from "./components/common/MobileCTA";
import { QrShareCard } from "./components/common/QrShareCard";
import { SectionCard } from "./components/common/SectionCard";
import { StageBar } from "./components/common/StageBar";
import { AlbumSection } from "./components/sections/AlbumSection";
import { AwardsSection } from "./components/sections/AwardsSection";
import { HostsSection } from "./components/sections/HostsSection";
import { IntroSection } from "./components/sections/IntroSection";
import { ParticipantsSection } from "./components/sections/ParticipantsSection";
import { VolunteersSection } from "./components/sections/VolunteersSection";
import { WorksSection } from "./components/sections/WorksSection";
import type { EventData } from "./components/types";
import { demoSubmissionListToWorkPreviews } from "./demo-view";
import {
	HH_BTN_GHOST_SM,
	HH_CARD_SOFT,
	HH_TAB_COUNT,
	HH_TAB_TRIGGER,
} from "./hh-style";
import { useEventActions } from "./hooks/useEventActions";
import { useEventDetailsState } from "./hooks/useEventDetailsState";
import { RankSection } from "./sections/RankSection";

export interface EventDetailsProps {
	event: EventData;
}

type EventDetailsClientProps = {
	event: EventData;
	locale?: string;
	/** demo 数据面标记（DEMO_JSON 开启时由 SSR 传入） */
	dataSource?: "demo" | "live";
};

// ── 花火值表锚点：见 ./hh-style.ts ─────────────────────────────────────
const SOFT_CARD_CLASS = HH_CARD_SOFT;
const TAB_TRIGGER_CLASS = HH_TAB_TRIGGER;
const TAB_COUNT_CLASS = HH_TAB_COUNT;
const SWIPE_MIN_DISTANCE = 48;
const SWIPE_MAX_VERTICAL_OFFSET = 72;
const SWIPE_IGNORE_SELECTOR =
	"input, textarea, select, [contenteditable='true'], [data-slot='tabs-list'], [data-swipe-ignore='true']";

export function EventDetailsClient({
	event,
	locale = "zh",
	dataSource = "live",
}: EventDetailsClientProps) {
	const t = useTranslations();
	const eventIdentifier = event.shortId || event.id;
	// demo 数据面：真实 project-submissions 端点不存在（只读 demo 层），
	// 用画廊投影派生「作品广场」预览，保证作品入口与父→子链路可点通。
	const isDemoSource = dataSource === "demo";
	const state = useEventDetailsState(event, locale, {
		liveWorksEnabled: !isDemoSource,
	});
	const actions = useEventActions(event, state);
	const [showShareModal, setShowShareModal] = useState(false);
	const { data: demoWorkPreviews } = useQuery({
		queryKey: ["demo-event-work-previews", event.id],
		enabled: isDemoSource && state.showWorks,
		queryFn: async () => {
			const response = await fetch(
				`/api/demo/events/${event.id}/submissions?sort=createdAt&order=desc`,
				{ credentials: "include" },
			);
			if (!response.ok) return [];
			const payload = await response.json();
			return demoSubmissionListToWorkPreviews(
				payload.data as DemoSubmissionList,
			);
		},
		staleTime: 30 * 1000,
		refetchInterval: 60 * 1000,
	});

	const {
		user,
		showWorks,
		projectSubmissions,
		photos,
		isLoadingPhotos,
		isBookmarked,
		isLiked,
		likeCount,
		userFeedback,
		hasSubmittedFeedback,
		existingRegistration,
		// Modal state
		showRegistrationForm,
		setShowRegistrationForm,
		showSuccessInfo,
		setShowSuccessInfo,
		showQRGenerator,
		setShowQRGenerator,
		isContactDialogOpen,
		setIsContactDialogOpen,
		isFeedbackDialogOpen,
		setIsFeedbackDialogOpen,
		inviteCode,
		latestRegistration,
		setLatestRegistration,
		activeTab,
		setActiveTab,
		tabsRef,
		// Derived
		hasImportantInfo,
		registerLabelDisplay,
		registerDisabledDisplay,
		awards,
		resourcesGroups,
		volunteerRoles,
		volunteerStatuses,
		hasVolunteerSection,
		canCancel,
		canContactOrganizer,
		canShowFeedback,
		// Helpers
		redirectToLogin,
	} = state;

	const {
		handleRegister,
		handleSubmitWork,
		handleRegistrationComplete,
		handleShowSuccessInfo,
		handleCancelRegistration,
		handleVolunteerApply,
		handleFeedbackSubmit,
		handleBookmark,
		handleLike,
		handleOpenContact,
		handleOpenFeedback,
		handleViewParticipants,
		handleShareCopyLink,
	} = actions;

	// Participant data for header meta row
	const approvedRegs = (event.registrations ?? []).filter(
		(reg) => reg.status === "APPROVED",
	);
	// demo 投影不带报名者个人信息，参与人数回退到 approvedRegistrationCount
	const participantCount =
		approvedRegs.length || event.approvedRegistrationCount || 0;
	const displayAvatars = approvedRegs.slice(0, 4);
	const remainingParticipants = Math.max(
		0,
		participantCount - displayAvatars.length,
	);
	const remainingSeats = event.maxAttendees
		? Math.max(0, event.maxAttendees - participantCount)
		: null;
	const tags = event.tags ?? [];
	const formatLocale = locale.startsWith("zh") ? "zh" : "en";
	// 同日判断必须用业务时区墙上时钟：本地 toDateString 随访问者时区翻转，
	// SSR/水合首屏文本不同 → React #418（同 EvHead 修复）
	const startWall = getEventWallClock(event.startTime);
	const endWall = getEventWallClock(event.endTime);
	const isSameEventDay =
		startWall.year === endWall.year &&
		startWall.month === endWall.month &&
		startWall.day === endWall.day;
	const mobileDateLabel = formatEventDateLong(event.startTime, formatLocale);
	const mobileTimeLabel = isSameEventDay
		? `${formatEventTime(event.startTime, formatLocale)} - ${formatEventTime(
				event.endTime,
				formatLocale,
			)}`
		: `${formatEventTime(event.startTime, formatLocale)} → ${formatEventDateLong(event.endTime, formatLocale)} ${formatEventTime(event.endTime, formatLocale)}`;
	const mobileLocationLabel = event.isOnline
		? "线上活动"
		: event.address?.trim() || "地点待定";
	const tabsHeaderRef = useRef<HTMLDivElement | null>(null);
	const touchStartRef = useRef<{ x: number; y: number } | null>(null);
	const touchStartTabRef = useRef(activeTab);
	const tabOrder = useMemo(() => {
		const orderedTabs = ["intro"];
		if (showWorks) {
			orderedTabs.push("works");
		}
		orderedTabs.push("participants", "album", "organizer", "disclaimer");
		return orderedTabs;
	}, [showWorks]);

	useEffect(() => {
		touchStartTabRef.current = activeTab;
	}, [activeTab]);

	useEffect(() => {
		const activeTrigger = tabsHeaderRef.current?.querySelector<HTMLElement>(
			'[role="tab"][data-state="active"]',
		);
		activeTrigger?.scrollIntoView({
			behavior: "smooth",
			inline: "center",
			block: "nearest",
		});
	}, [activeTab]);

	/** M2（T-EVENTS-V31-04）：tab 条点击走原型 .tabs 锚点语义——切换分节并把
	 * 页面滚动到分节区顶部（scroll-mt-[68px] 对齐吸顶条下沿）。分节已在吸顶位
	 * 时跳过滚动（避免与 tab 条横滚 effect 竞争）；swipe 手势与程序化切换直调
	 * setActiveTab，不触发滚动。 */
	const handleTabSelect = useCallback(
		(value: string) => {
			setActiveTab(value);
			const container = tabsRef.current;
			if (!container) return;
			if (container.getBoundingClientRect().top <= 70) return;
			container.scrollIntoView({ behavior: "smooth", block: "start" });
		},
		[tabsRef, setActiveTab],
	);

	/** M2（T-EVENTS-V31-04）：吸顶态样式切换——sticky tab 条贴上吸顶线
	 * （top ≤ 68px）后加原型吸顶阴影（style.css:389 / shadow-hh-tabs token）。
	 * 用 header 自身 rect 判断（IntersectionObserver 区分不了「已滚过」与
	 * 「还没滚到」，快速跳滚时还会丢回调卡态）。 */
	const [tabsStuck, setTabsStuck] = useState(false);
	useEffect(() => {
		const header = tabsHeaderRef.current;
		if (!header) return;
		let raf = 0;
		const check = () =>
			setTabsStuck(header.getBoundingClientRect().top <= 68.5);
		const schedule = () => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(check);
		};
		check();
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
		};
	}, []);

	const shouldIgnoreSwipeTarget = useCallback(
		(target: EventTarget | null) => {
			if (!(target instanceof HTMLElement)) {
				return false;
			}

			if (target.closest(SWIPE_IGNORE_SELECTOR)) {
				return true;
			}

			let node: HTMLElement | null = target;
			while (node) {
				const style = window.getComputedStyle(node);
				const canScrollHorizontally =
					(style.overflowX === "auto" ||
						style.overflowX === "scroll") &&
					node.scrollWidth > node.clientWidth + 1;

				if (canScrollHorizontally) {
					return true;
				}

				node = node.parentElement;
			}

			return false;
		},
		[],
	);

	const handleContentTouchStart = useCallback(
		(event: TouchEvent<HTMLDivElement>) => {
			if (
				event.touches.length !== 1 ||
				shouldIgnoreSwipeTarget(event.target)
			) {
				touchStartRef.current = null;
				return;
			}

			const touch = event.touches[0];
			touchStartRef.current = { x: touch.clientX, y: touch.clientY };
			touchStartTabRef.current = activeTab;
		},
		[activeTab, shouldIgnoreSwipeTarget],
	);

	const handleContentTouchEnd = useCallback(
		(event: TouchEvent<HTMLDivElement>) => {
			if (event.changedTouches.length !== 1 || !touchStartRef.current) {
				return;
			}

			const { x, y } = touchStartRef.current;
			touchStartRef.current = null;

			const touch = event.changedTouches[0];
			const deltaX = touch.clientX - x;
			const deltaY = touch.clientY - y;

			if (
				Math.abs(deltaX) < SWIPE_MIN_DISTANCE ||
				Math.abs(deltaY) > SWIPE_MAX_VERTICAL_OFFSET ||
				Math.abs(deltaX) <= Math.abs(deltaY)
			) {
				return;
			}

			const currentIndex = tabOrder.indexOf(touchStartTabRef.current);
			if (currentIndex === -1) {
				return;
			}

			const direction = deltaX > 0 ? -1 : 1;
			const nextIndex = currentIndex + direction;
			if (nextIndex < 0 || nextIndex >= tabOrder.length) {
				return;
			}

			setActiveTab(tabOrder[nextIndex]);
		},
		[setActiveTab, tabOrder],
	);

	return (
		<div className="min-h-screen bg-hh-bg pb-24 lg:pb-0">
			<Hero
				event={event}
				locale={locale}
				registerLabel={registerLabelDisplay}
				onRegister={handleRegister}
				canCancel={canCancel}
				onCancel={handleCancelRegistration}
				onShare={() => setShowShareModal(true)}
				onToggleBookmark={handleBookmark}
				onToggleLike={handleLike}
				isBookmarked={isBookmarked}
				isLiked={isLiked}
				likeCount={likeCount}
				registerDisabled={registerDisabledDisplay}
				isEventAdmin={event.isEventAdmin}
				eventId={eventIdentifier}
				onContact={handleOpenContact}
				onFeedback={handleOpenFeedback}
				onShowSuccessInfo={handleShowSuccessInfo}
				canContact={canContactOrganizer}
				canFeedback={canShowFeedback}
				hasImportantInfo={hasImportantInfo}
			/>

			<div className="mx-auto max-w-[1040px] px-4 py-6 lg:px-8 lg:py-8">
				{/* EvHead 深色头（G-01）+ 现场态条 / 阶段条（G-03） */}
				<div className="space-y-4">
					<EvHead
						event={event}
						locale={locale}
						participantCount={participantCount}
					/>
					<LiveBanner event={event} locale={locale} />
					<StageBar event={event} />
				</div>

				<div className="relative mt-4 grid grid-cols-1 gap-6 lg:mt-6 lg:grid-cols-12 lg:gap-8">
					{/* Left Column: Header + Content */}
					<div className="lg:col-span-8 space-y-3 lg:space-y-4">
						{event.description ? (
							<p className="max-w-2xl text-[15px] leading-[1.6] text-hh-muted line-clamp-3">
								{event.description
									.replace(/<[^>]*>/g, "")
									.slice(0, 200)}
							</p>
						) : null}

						{event.series ? (
							<div className={`${SOFT_CARD_CLASS} p-4`}>
								<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
									<div className="min-w-0">
										<p className="text-[12px] font-bold tracking-[0.14em] text-hh-orange-d uppercase">
											系列活动
										</p>
										<Link
											href={`/events/series/${event.series.slug}`}
											className="mt-1 inline-flex text-sm font-semibold text-hh-ink underline-offset-4 hover:underline"
										>
											{event.series.title}
										</Link>
										{event.series.description ? (
											<p className="mt-1 line-clamp-2 text-xs text-hh-muted">
												{event.series.description}
											</p>
										) : null}
									</div>
									<div className="w-full sm:w-64">
										<EventSeriesSubscriptionButton
											seriesId={event.series.id}
											seriesName={event.series.title}
											size="sm"
										/>
									</div>
								</div>
							</div>
						) : null}

						{/* 信息行：主办方 + 报名人数（.card.soft） */}
						<div
							className={`${SOFT_CARD_CLASS} flex items-center gap-3 p-3`}
						>
							<UserAvatar
								name={event.organizer?.name ?? ""}
								avatarUrl={
									event.organizer?.image ??
									event.organization?.logo
								}
								className="h-10 w-10 border border-hh-line bg-hh-surface"
								userId={event.organizer?.id}
							/>
							<div className="flex-1">
								<div className="text-sm font-bold text-hh-ink">
									{event.organization?.name ||
										event.organizer?.name}
								</div>
								<div className="text-[12px] font-semibold tracking-[0.08em] text-hh-muted uppercase">
									{t("events.organizer")}
								</div>
							</div>
							<button
								type="button"
								onClick={handleViewParticipants}
								className="spring-press flex items-center gap-2 rounded-full transition-colors hover:text-hh-ink"
							>
								{displayAvatars.length > 0 ? (
									<div className="flex -space-x-2">
										{displayAvatars.map((reg, index) => (
											<div
												key={reg.id}
												className="relative"
												style={{
													zIndex:
														displayAvatars.length -
														index,
												}}
											>
												<UserAvatar
													name={reg.user.name}
													avatarUrl={reg.user.image}
													className="h-8 w-8 border-2 border-hh-bg"
													userId={reg.user.id}
													fallbackClassName="bg-hh-fill text-hh-ink"
												/>
											</div>
										))}
										{remainingParticipants > 0 ? (
											<div className="relative z-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-hh-bg bg-hh-fill text-[10px] font-bold text-hh-muted">
												+{remainingParticipants}
											</div>
										) : null}
									</div>
								) : null}
								<div className="hidden text-right sm:block">
									<div className="flex items-center justify-end gap-2 font-brand text-[13px] font-bold text-hh-ink">
										<span>{participantCount} 人已报名</span>
										{remainingSeats === 0 ? (
											<span className="inline-flex h-5 items-center rounded-full bg-hh-warn-bg px-1.5 text-[10px] font-semibold text-hh-warn-text">
												名额已满
											</span>
										) : null}
									</div>
									{remainingSeats !== null ? (
										<div className="text-[11px] text-hh-muted">
											{remainingSeats === 0
												? "当前无剩余名额"
												: `剩余 ${remainingSeats} 个名额`}
										</div>
									) : null}
								</div>
							</button>
						</div>

						<div
							className={`${SOFT_CARD_CLASS} grid gap-2.5 p-3.5 lg:hidden`}
						>
							<div className="flex items-start gap-2">
								<CalendarClock className="mt-0.5 h-4 w-4 text-hh-muted" />
								<div className="min-w-0">
									<p className="text-sm font-semibold text-hh-ink">
										{mobileDateLabel}
									</p>
									<p className="text-xs text-hh-muted">
										{mobileTimeLabel}
									</p>
								</div>
							</div>
							<div className="flex items-start gap-2">
								{event.isOnline ? (
									<Globe className="mt-0.5 h-4 w-4 text-hh-muted" />
								) : (
									<MapPin className="mt-0.5 h-4 w-4 text-hh-muted" />
								)}
								<p className="line-clamp-2 text-sm font-medium text-hh-ink">
									{mobileLocationLabel}
								</p>
							</div>
						</div>

						{/* Tabs + Content（M1 T-EVENTS-V31-04：去掉 min-h-[100vh]——
							它把分节壳强撑一整屏，内容不足时尾部留 ~640px 空白占位） */}
						<div ref={tabsRef} className="scroll-mt-[68px]">
							<Tabs
								value={activeTab}
								onValueChange={handleTabSelect}
								className="w-full"
							>
								<div
									ref={tabsHeaderRef}
									className={cn(
										"sticky top-[68px] z-30 -mx-4 border-b border-hh-line bg-hh-glass-tabs px-4 pt-2 pb-2 backdrop-blur transition-shadow duration-200 ease-hh md:mx-0 md:px-0",
										tabsStuck
											? "shadow-hh-tabs"
											: "shadow-none",
									)}
								>
									<div className="flex items-center justify-between gap-2">
										<TabsList className="h-auto w-full min-w-0 flex-1 justify-start gap-2 overflow-x-auto overflow-y-hidden rounded-none border-none bg-transparent p-0 md:w-full">
											<TabsTrigger
												value="intro"
												className={TAB_TRIGGER_CLASS}
											>
												介绍
											</TabsTrigger>
											{showWorks && (
												<TabsTrigger
													value="works"
													className={
														TAB_TRIGGER_CLASS
													}
												>
													作品
													{projectSubmissions?.length ? (
														<span
															className={
																TAB_COUNT_CLASS
															}
														>
															{
																projectSubmissions.length
															}
														</span>
													) : null}
												</TabsTrigger>
											)}
											<TabsTrigger
												value="participants"
												className={TAB_TRIGGER_CLASS}
											>
												报名者
											</TabsTrigger>
											<TabsTrigger
												value="album"
												className={TAB_TRIGGER_CLASS}
											>
												相册
											</TabsTrigger>
											<TabsTrigger
												value="organizer"
												className={TAB_TRIGGER_CLASS}
											>
												主办方
											</TabsTrigger>
											<TabsTrigger
												value="disclaimer"
												className={TAB_TRIGGER_CLASS}
											>
												免责声明
											</TabsTrigger>
										</TabsList>
										{showWorks ? (
											<Button
												variant="ghost"
												size="sm"
												asChild
												className={`${HH_BTN_GHOST_SM} shrink-0`}
											>
												<Link
													href={`/events/${eventIdentifier}/submissions`}
													data-testid="community-event-submissions"
												>
													本场作品
													<ArrowUpRight className="h-3.5 w-3.5" />
												</Link>
											</Button>
										) : null}
									</div>
								</div>

								<div
									className="touch-pan-y"
									onTouchStartCapture={
										handleContentTouchStart
									}
									onTouchEndCapture={handleContentTouchEnd}
									onTouchCancel={() => {
										touchStartRef.current = null;
									}}
								>
									<TabsContent
										value="intro"
										className="space-y-8 focus:outline-none mt-2 md:mt-4"
									>
										<IntroSection event={event} />

										{(awards.length > 0 ||
											resourcesGroups.length > 0) && (
											<AwardsSection
												awards={awards}
												resourcesGroups={
													resourcesGroups
												}
											/>
										)}
									</TabsContent>

									<TabsContent
										value="album"
										className="focus:outline-none mt-2 md:mt-4"
									>
										<AlbumSection
											photos={photos}
											isLoading={isLoadingPhotos}
											eventId={eventIdentifier}
											canUpload={
												!!user &&
												!!existingRegistration?.status &&
												existingRegistration.status !==
													"CANCELLED"
											}
										/>
									</TabsContent>

									{showWorks && (
										<TabsContent
											value="works"
											className="focus:outline-none mt-2 md:mt-4"
										>
											<WorksSection
												projectSubmissions={
													projectSubmissions?.length
														? projectSubmissions
														: isDemoSource
															? (demoWorkPreviews ??
																[])
															: projectSubmissions
												}
												locale={locale}
												eventId={eventIdentifier}
												userId={user?.id}
												onRequireLogin={redirectToLogin}
												onSubmitWork={handleSubmitWork}
												enabled={showWorks}
											/>
										</TabsContent>
									)}

									{hasVolunteerSection && (
										<TabsContent
											value="volunteers"
											className="focus:outline-none mt-2 md:mt-4"
										>
											<VolunteersSection
												event={event}
												volunteerRoles={volunteerRoles}
												volunteerStatuses={
													volunteerStatuses
												}
												onApply={handleVolunteerApply}
											/>
										</TabsContent>
									)}

									<TabsContent
										value="participants"
										className="focus:outline-none mt-2 md:mt-4"
									>
										<ParticipantsSection
											event={event}
											currentUserId={user?.id}
											onRequireLogin={() =>
												redirectToLogin()
											}
										/>
									</TabsContent>

									<TabsContent
										value="organizer"
										className="focus:outline-none mt-2 md:mt-4"
									>
										<HostsSection
											event={event}
											canContactOrganizer={
												canContactOrganizer
											}
										/>
									</TabsContent>

									<TabsContent
										value="disclaimer"
										className="focus:outline-none mt-2 md:mt-4"
									>
										<SectionCard
											id="disclaimer"
											title="免责声明"
										>
											<div className="space-y-4 text-sm leading-[1.7] text-hh-muted">
												<p>
													参加智回组织的活动，即表示您进入了一个可能会进行摄影、音频和视频直播和/或录制的区域。
												</p>
												<p>
													您参加和出席此类活动即表示您同意被拍照、摄像（包括现场直播）和/或以其他方式录制，并同意出于与智回社区倡议有关的任何目的，发布、出版、展示或复制任何及所有录制有您的外表、声音和姓名的媒体。
												</p>
												<p>
													参加该活动即表示您放弃并解除与在活动中使用您的此类媒体相关的任何权利主张。
												</p>
												<p>
													如不希望被拍摄，请在活动开始前提前与主办方沟通说明。
												</p>
											</div>
										</SectionCard>
									</TabsContent>
								</div>
							</Tabs>

							{/* G-12：vote/result 阶段投票排行/比赛结果（独立 section，
								阶段联动，无数据或未到阶段时整段不渲染） */}
							<RankSection
								eventId={eventIdentifier}
								status={event.status}
								startTime={event.startTime}
								endTime={event.endTime}
							/>
						</div>
					</div>

					{/* Right Column: Sticky Sidebar */}
					<div className="relative hidden lg:col-span-4 lg:block">
						<div className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col gap-4 overflow-y-auto pb-4">
							<EventActionSidebar
								event={event}
								locale={locale}
								registerLabel={registerLabelDisplay}
								onRegister={() => handleRegister()}
								onSubmitWork={handleSubmitWork}
								showWorksButton={
									/* HH-ITER-R1-A2：报名/提交解耦——投稿按钮放宽为
									   登录可见（不再要求 APPROVED），并补 endTime 收口
									  （SUBMIT-ENTRY-UNCLOSED：活动结束后入口关闭） */
									showWorks &&
									Boolean(user) &&
									!(
										event.endTime &&
										new Date(event.endTime) < new Date()
									)
								}
								canCancel={canCancel}
								onCancel={handleCancelRegistration}
								onShare={() => setShowShareModal(true)}
								onToggleBookmark={handleBookmark}
								onToggleLike={handleLike}
								isBookmarked={isBookmarked}
								isLiked={isLiked}
								likeCount={likeCount}
								registerDisabled={registerDisabledDisplay}
								isEventAdmin={event.isEventAdmin}
								eventId={eventIdentifier}
								onContact={handleOpenContact}
								onFeedback={handleOpenFeedback}
								onShowSuccessInfo={handleShowSuccessInfo}
								onShowQR={() => setShowQRGenerator(true)}
								canContact={canContactOrganizer}
								canFeedback={canShowFeedback}
								canShowQr={
									existingRegistration?.status === "APPROVED"
								}
								hasImportantInfo={hasImportantInfo}
							/>
							{/* EV-2：右栏常驻 QR 分享卡（原型 rail qr-mini；仅桌面，
								移动端收敛进现有分享入口不新增悬浮层） */}
							<QrShareCard
								eventHref={`/events/${eventIdentifier}`}
							/>
							{event.organization ? (
								<>
									<OrganizationCard
										title={t("events.organization")}
										organization={event.organization}
									/>
									<OrganizerCard
										title={t("events.organizer")}
										organizer={event.organizer}
										showSubscription={false}
									/>
								</>
							) : (
								<OrganizerCard
									title={t("events.organizer")}
									organizer={event.organizer}
								/>
							)}
						</div>
					</div>
				</div>
			</div>
			<div className="px-4 pb-6 text-center text-xs text-hh-muted lg:px-8">
				<a
					href={COMMUNITY_FEEDBACK_FORM_URL}
					target="_blank"
					rel="noreferrer"
					className="transition-colors hover:text-hh-ink"
				>
					活动页有建议或 Bug？点击这里反馈
				</a>
			</div>

			<MobileCTA
				locale={locale}
				eventId={eventIdentifier}
				isEventAdmin={event.isEventAdmin}
				submissionsEnabled={showWorks}
				registerLabel={registerLabelDisplay}
				metaLabel={
					remainingSeats !== null
						? `${mobileDateLabel} · 剩 ${remainingSeats} 席`
						: mobileDateLabel
				}
				eventTitle={event.title}
				onRegister={() =>
					handleRegister(() => setShowRegistrationForm(true))
				}
				onShowSuccessInfo={handleShowSuccessInfo}
				onCancel={handleCancelRegistration}
				onShare={() => setShowShareModal(true)}
				onFeedback={handleOpenFeedback}
				onContact={handleOpenContact}
				onShowQR={() => setShowQRGenerator(true)}
				canCancel={canCancel}
				hasPhotos={true}
				registerDisabled={registerDisabledDisplay}
				canShowQr={existingRegistration?.status === "APPROVED"}
				canContact={canContactOrganizer}
				canFeedback={canShowFeedback}
				hasImportantInfo={hasImportantInfo}
			/>

			{showQRGenerator && user && existingRegistration && (
				<QRGenerator
					isOpen={showQRGenerator}
					onClose={() => setShowQRGenerator(false)}
					eventId={eventIdentifier}
					userId={user.id}
					eventTitle={event.title}
					userName={user.name || "Unknown User"}
				/>
			)}

			{showSuccessInfo && (
				<RegistrationSuccessModal
					isOpen={showSuccessInfo}
					onClose={() => {
						setShowSuccessInfo(false);
						setLatestRegistration(null);
					}}
					eventTitle={event.title}
					successInfo={event.registrationSuccessInfo}
					successImage={event.registrationSuccessImage}
					requireApproval={event.requireApproval}
					registrationStatus={
						latestRegistration?.status ||
						existingRegistration?.status
					}
					pendingInfo={event.registrationPendingInfo}
					pendingImage={event.registrationPendingImage}
					onShowQR={() => setShowQRGenerator(true)}
					eventHref={`/events/${eventIdentifier}`}
					submissionsEnabled={
						// DEF-CROSS-02（B1）：投稿开放口径 = 插件开 + submissionsOpen 闸未关
						showWorks && event.submissionsOpen !== false
					}
					eventInfo={{
						startTime: event.startTime,
						endTime: event.endTime,
						isOnline: event.isOnline,
						address: event.address,
					}}
				/>
			)}

			{showRegistrationForm && (
				<EventRegistrationModal
					isOpen={showRegistrationForm}
					onClose={() => setShowRegistrationForm(false)}
					event={event}
					inviteCode={inviteCode ?? undefined}
					onRegistrationComplete={handleRegistrationComplete}
				/>
			)}

			{canContactOrganizer && (
				<ContactOrganizerDialog
					open={isContactDialogOpen}
					onOpenChange={setIsContactDialogOpen}
					organizerName={event.organizer?.name}
					organizerUsername={event.organizer?.username}
					email={
						event.organizerContact
							? undefined
							: event.organizer?.email
					}
					contact={event.organizerContact}
					wechatQr={undefined}
				/>
			)}

			{canShowFeedback && (
				<SimpleEventFeedbackDialog
					open={isFeedbackDialogOpen}
					onOpenChange={setIsFeedbackDialogOpen}
					eventTitle={event.title}
					eventId={eventIdentifier}
					onSubmit={handleFeedbackSubmit}
					existingFeedback={userFeedback}
					isEditing={hasSubmittedFeedback}
				/>
			)}

			<EventShareModal
				isOpen={showShareModal}
				onClose={() => setShowShareModal(false)}
				eventId={eventIdentifier}
				eventTitle={event.title}
				event={{
					startTime: event.startTime,
					endTime: event.endTime,
					address: event.address ?? undefined,
					isOnline: event.isOnline,
					onlineUrl: event.onlineUrl ?? undefined,
					coverImage: event.coverImage ?? undefined,
					richContent: event.richContent,
				}}
			/>
		</div>
	);
}

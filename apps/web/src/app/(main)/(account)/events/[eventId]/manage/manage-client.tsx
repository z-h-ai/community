"use client";

import { HH_BTN_PRIMARY } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
} from "@/modules/account/events/components/huahuo-events";

import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { EventAdminManager } from "@/modules/account/events/components/EventAdminManager";
import { EventCheckIn } from "@/modules/account/events/components/EventCheckIn";
import EventCommunicationsPage from "@/modules/account/events/components/EventCommunicationsPage";
import { EventFeedback } from "@/modules/account/events/components/EventFeedback";
import { EventInvitesTab } from "@/modules/account/events/components/EventInvitesTab";
import { EventManageHeader } from "@/modules/account/events/components/EventManageHeader";
import { EventOverviewTab } from "@/modules/account/events/components/EventOverviewTab";
import { EventQRGeneratorModal } from "@/modules/account/events/components/EventQRGeneratorModal";
import { EventQuickStats } from "@/modules/account/events/components/EventQuickStats";
import { EventRegistrationsTab } from "@/modules/account/events/components/EventRegistrationsTab";
import { EventStatusBanner } from "@/modules/account/events/components/EventStatusBanner";
import { HackathonManagement } from "@/modules/account/events/components/HackathonManagement";
import { QRScanner } from "@/modules/account/events/components/QRScanner";
import { SaveTemplateModal } from "@/modules/account/events/components/SaveTemplateModal";
import { VolunteerManagement } from "@/modules/account/events/components/VolunteerManagement";
import { EventAwardsManager } from "@/modules/account/events/components/submissions/EventAwardsManager";
import { EventSubmissionsManager } from "@/modules/account/events/components/submissions/EventSubmissionsManager";
import { useEventManagement } from "@/modules/account/events/hooks/useEventManagement";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { cn } from "@community/lib-shared/utils";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { EventShareModal } from "@shared/events/components/EventShareModal";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function EventManagePage() {
	const t = useTranslations("events.manage");
	const searchParams = useSearchParams();
	// 值表 §10.4 `.seg`/`.tabs` 语言：项 13px/600 muted、圆角 999px；
	// 选中 ink 底白字（C-05：selected=ink），hover 底 fill；无边框无卡片底。
	const tabTriggerClass = cn(
		"!flex-none min-w-[76px] rounded-full border-transparent px-3 py-2 text-xs font-semibold text-hh-muted touch-manipulation",
		"hover:bg-hh-fill hover:text-hh-ink",
		"data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:font-semibold data-[state=active]:shadow-none data-[state=active]:hover:bg-hh-ink-2",
		"outline-none focus-visible:shadow-[var(--hh-focus-ring)] lg:min-w-0 lg:px-3.5 lg:py-2 lg:text-[13px]",
	);
	const {
		event,
		registrations,
		filteredRegistrations,
		loading,
		registrationsLoading,
		activeTab,
		statusFilter,
		eventId,
		confirmedCount,
		pendingCount,
		setActiveTab,
		setStatusFilter,
		fetchEvent,
		updateRegistrationStatus,
		cancelRegistration,
		exportRegistrations,
		handleQRScanSuccess,
		deleteEvent,
		toggleRegistrationStatus,
		updateEventStatus,
	} = useEventManagement();

	// Modal states
	const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);
	const [isEventQRGeneratorOpen, setIsEventQRGeneratorOpen] = useState(false);
	const [isShareModalOpen, setIsShareModalOpen] = useState(false);
	const [isSaveTemplateOpen, setIsSaveTemplateOpen] = useState(false);

	// 初始化：根据 URL hash 设置当前 Tab，便于通过链接直接定位
	useEffect(() => {
		if (!event) return;
		if (typeof window === "undefined") return;
		const hash = window.location.hash.replace("#", "");
		if (hash) {
			setActiveTab(hash);
		}
	}, [event, setActiveTab]);

	// Auto-open QR scanner when navigated with ?scan=1
	useEffect(() => {
		if (!event) return;
		if (searchParams.get("scan") === "1") {
			setIsQRScannerOpen(true);
		}
	}, [event, searchParams]);

	if (loading) {
		return (
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<div className="mx-auto max-w-6xl">
						<Skeleton className="mb-2 h-8 w-1/3 rounded-full bg-hh-fill" />
						<Skeleton className="mb-8 h-4 w-2/3 rounded-full bg-hh-fill" />
						<div className="space-y-4">
							{[...Array(3)].map((_, i) => (
								<div
									key={i}
									className="rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh"
								>
									<Skeleton className="mb-4 h-6 w-1/2 rounded-full bg-hh-fill" />
									<Skeleton className="mb-2 h-4 w-full rounded-full bg-hh-fill" />
									<Skeleton className="h-4 w-3/4 rounded-full bg-hh-fill" />
								</div>
							))}
						</div>
					</div>
				</div>
			</div>
		);
	}

	if (!event) {
		return (
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<div className="mx-auto max-w-6xl text-center">
						<h1 className={cn("mb-4", HH_PAGE_TITLE)}>
							活动不存在
						</h1>
						<Link
							href="/events"
							className={cn(
								HH_BTN_PRIMARY,
								HH_BTN_SM,
								"inline-flex items-center",
							)}
						>
							返回我的活动
						</Link>
					</div>
				</div>
			</div>
		);
	}

	const hasHackathonTab = event.type === "HACKATHON";
	const hasSubmissionTab = isEventSubmissionsEnabled(event as any);
	const desktopTabCount =
		8 + Number(hasHackathonTab) + Number(hasSubmissionTab);

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader title={t("title")} />
			<div className={HH_PAGE_SHELL}>
				<div className="mx-auto max-w-6xl">
					<EventManageHeader
						event={event}
						onQRScannerOpen={() => setIsQRScannerOpen(true)}
						onEventQRGeneratorOpen={() =>
							setIsEventQRGeneratorOpen(true)
						}
						onShareOpen={() => setIsShareModalOpen(true)}
						onRefresh={fetchEvent}
						onDelete={deleteEvent}
						onToggleRegistration={toggleRegistrationStatus}
						onUpdateStatus={updateEventStatus}
					/>

					<EventStatusBanner
						event={event}
						eventId={event.id}
						onPublished={fetchEvent}
					/>

					<EventQuickStats
						event={event}
						confirmedCount={confirmedCount}
						pendingCount={pendingCount}
					/>

					{/* 根据 URL hash 初始化 Tab，并在切换时写入 hash 以便分享链接直接定位 */}
					<Tabs
						value={activeTab}
						onValueChange={(value) => {
							setActiveTab(value);
							if (typeof window !== "undefined") {
								window.history.replaceState(
									null,
									"",
									`#${value}`,
								);
							}
						}}
					>
						<TabsList
							className="-mx-1 h-auto w-[calc(100%+8px)] flex-nowrap gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh no-scrollbar lg:mx-0 lg:w-full lg:gap-1 lg:rounded-full lg:bg-hh-surface"
							style={{
								gridTemplateColumns: `repeat(${desktopTabCount}, minmax(0, 1fr))`,
							}}
						>
							<TabsTrigger
								value="overview"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">总览</span>
								<span className="hidden lg:inline">
									{t("tabs.overview")}
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="registrations"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">报名</span>
								<span className="hidden lg:inline">
									{t("tabs.registrations")} (
									{event._count?.registrations || 0})
								</span>
							</TabsTrigger>
							{hasHackathonTab && (
								<TabsTrigger
									value="hackathon"
									className={tabTriggerClass}
								>
									<span className="lg:hidden">黑客松</span>
									<span className="hidden lg:inline">
										黑客松管理 (
										{event._count?.hackathonProjects || 0})
									</span>
								</TabsTrigger>
							)}
							{hasSubmissionTab && (
								<TabsTrigger
									value="submissions"
									className={tabTriggerClass}
								>
									<span className="lg:hidden">作品</span>
									<span className="hidden lg:inline">
										作品管理
									</span>
								</TabsTrigger>
							)}
							<TabsTrigger
								value="invites"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">邀请</span>
								<span className="hidden lg:inline">
									{t("tabs.invites")}
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="volunteers"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">志愿者</span>
								<span className="hidden lg:inline">
									{t("tabs.volunteers")} (
									{event.volunteerRoles?.length || 0})
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="checkin"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">签到</span>
								<span className="hidden lg:inline">
									{t("tabs.checkin")}
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="feedback"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">反馈</span>
								<span className="hidden lg:inline">
									{t("tabs.feedback")} (
									{event._count?.feedbacks || 0}/
									{event._count?.registrations || 0})
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="reminders"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">提醒</span>
								<span className="hidden lg:inline">
									{t("tabs.reminders")}
								</span>
							</TabsTrigger>
							<TabsTrigger
								value="admins"
								className={tabTriggerClass}
							>
								<span className="lg:hidden">管理员</span>
								<span className="hidden lg:inline">
									{t("tabs.admins")}
								</span>
							</TabsTrigger>
						</TabsList>

						<TabsContent value="overview" className="mt-3 lg:mt-6">
							<EventOverviewTab
								eventId={event.id}
								event={event}
								confirmedCount={confirmedCount}
							/>
						</TabsContent>

						<TabsContent
							value="registrations"
							className="mt-3 lg:mt-6"
						>
							<EventRegistrationsTab
								registrations={filteredRegistrations}
								loading={registrationsLoading}
								statusFilter={statusFilter}
								requireProjectSubmission={
									event.requireProjectSubmission
								}
								maxAttendees={event.maxAttendees}
								occupyingCount={
									event._count?.registrations || 0
								}
								eventQuestions={event.questions ?? []}
								onStatusFilterChange={setStatusFilter}
								onUpdateRegistrationStatus={
									updateRegistrationStatus
								}
								onCancelRegistration={cancelRegistration}
								onExportRegistrations={exportRegistrations}
							/>
						</TabsContent>

						{hasHackathonTab && (
							<TabsContent
								value="hackathon"
								className="mt-3 lg:mt-6"
							>
								<HackathonManagement
									eventId={eventId}
									event={event}
								/>
							</TabsContent>
						)}

						{hasSubmissionTab && (
							<TabsContent
								value="submissions"
								className="mt-3 lg:mt-6"
							>
								<EventSubmissionsManager
									eventId={eventId}
									eventTitle={event.title}
									submissionFormConfig={
										event.submissionFormConfig
									}
								/>
								{/* DEF-EVENTS-018（B3）：颁奖管理——批量颁奖
									POST /api/events/:id/awards/batch、获奖记录
									GET /api/events/:id/awards、证书链接回填 PATCH
									/api/certificates/:id/url 的前端接通面；作品
									域关闭时随本 Tab 整体不渲染 */}
								<EventAwardsManager eventId={eventId} />
							</TabsContent>
						)}

						<TabsContent value="invites" className="mt-3 lg:mt-6">
							<EventInvitesTab eventId={eventId} />
						</TabsContent>

						<TabsContent
							value="volunteers"
							className="mt-3 lg:mt-6"
						>
							<VolunteerManagement
								eventId={eventId}
								volunteerRoles={event.volunteerRoles || []}
								isOrganizer={true}
								onRefresh={fetchEvent}
							/>
						</TabsContent>

						<TabsContent value="checkin" className="mt-3 lg:mt-6">
							<EventCheckIn
								eventId={eventId}
								eventStatus={event.status}
								startTime={event.startTime}
								endTime={event.endTime}
								registrationsCount={
									event._count?.registrations || 0
								}
							/>
						</TabsContent>

						<TabsContent value="feedback" className="mt-3 lg:mt-6">
							<EventFeedback
								eventId={eventId}
								eventStatus={event.status}
								userRegistration={undefined}
								isEventPast={
									new Date(event.endTime) < new Date() ||
									event.status === "COMPLETED"
								}
								adminView={true}
								isOrganizer={true}
							/>
						</TabsContent>

						<TabsContent value="reminders" className="mt-3 lg:mt-6">
							<EventCommunicationsPage embedded />
						</TabsContent>

						<TabsContent value="admins" className="mt-3 lg:mt-6">
							<EventAdminManager eventId={event.id} />
						</TabsContent>
					</Tabs>
				</div>

				<QRScanner
					isOpen={isQRScannerOpen}
					onClose={() => setIsQRScannerOpen(false)}
					onScanSuccess={handleQRScanSuccess}
					eventId={eventId}
				/>

				<EventQRGeneratorModal
					isOpen={isEventQRGeneratorOpen}
					onClose={() => setIsEventQRGeneratorOpen(false)}
					eventId={eventId}
				/>

				<EventShareModal
					isOpen={isShareModalOpen}
					onClose={() => setIsShareModalOpen(false)}
					eventId={eventId}
					eventTitle={event.title}
					event={{
						startTime: event.startTime,
						endTime: event.endTime,
						address: event.address,
						isOnline: event.isOnline,
						onlineUrl: event.onlineUrl,
						coverImage: event.coverImage,
						richContent: event.richContent,
					}}
				/>

				<SaveTemplateModal
					isOpen={isSaveTemplateOpen}
					onClose={() => setIsSaveTemplateOpen(false)}
					eventId={eventId}
				/>
			</div>
		</div>
	);
}

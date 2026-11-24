import { canManageEvent } from "@/features/permissions/events";
import { EventDetailsWrapper } from "@/modules/public/events/detail/EventDetailsWrapper";
import { demoEventDetailToEventData } from "@/modules/public/events/detail/demo-view";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { getSiteUrl } from "@/modules/public/shared/lib/og-metadata";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import type { DemoEventDetail } from "@/server/demo/types";
import {
	getEventMetadataById,
	getEventPublicById,
} from "@community/lib-server/database";
import type { Prisma } from "@prisma/client";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";

// 公共活动详情允许短期缓存，减少首屏等待；登录态数据在客户端补全
export const revalidate = 60;

interface EventDetailsPageProps {
	params: {
		eventId: string;
	};
}

type EventFeedbackItem = Prisma.EventFeedbackGetPayload<{
	include: {
		user: {
			select: {
				id: true;
				name: true;
				image: true;
				username: true;
			};
		};
	};
}>;

export async function generateMetadata({
	params,
}: EventDetailsPageProps): Promise<Metadata> {
	const { eventId } = await params;
	const locale = await getLocale();

	// DEMO_JSON 开启时元数据与页面共用同一 demo 投影（首屏与数据面一致）
	// 场景读取故障 → 回落默认元数据，不让 metadata 生成 500
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		demoReader = null;
	}
	if (demoReader) {
		let demoEvent: DemoEventDetail | null = null;
		try {
			demoEvent = demoReader.getEvent(eventId);
		} catch {
			demoEvent = null;
		}
		if (!demoEvent) {
			return {
				title: "Event Not Found",
				description: "The requested event could not be found.",
			};
		}
		const title = locale?.startsWith("zh")
			? demoEvent.isEnded
				? `活动回顾：${demoEvent.title}`
				: `社区活动：${demoEvent.title}`
			: `${demoEvent.title} | Zhihui Events`;
		const description =
			demoEvent.shortDescription?.slice(0, 160) ||
			"No description available";
		return {
			title,
			description,
			// SEOP-5（SEO-04）：canonical 收敛到规范 id 形态（demo 投影同口径）
			alternates: {
				canonical: `${getSiteUrl()}/events/${demoEvent.id}`,
			},
			openGraph: {
				title,
				description,
				type: "article",
				images: demoEvent.coverImage
					? [demoEvent.coverImage]
					: undefined,
			},
			twitter: {
				card: "summary_large_image",
				title,
				description,
				images: demoEvent.coverImage
					? [demoEvent.coverImage]
					: undefined,
			},
		};
	}

	const event = await getEventMetadataById(eventId);

	if (!event) {
		return {
			title: "Event Not Found",
			description: "The requested event could not be found.",
		};
	}

	// PV-ORG-010：草稿活动元数据同样仅管理者可见，避免标题/摘要经 OG 标签泄漏
	if (event.status === "DRAFT") {
		const session = await getSession();
		const canPreview = session?.user?.id
			? await canManageEvent(event.id, session.user.id)
			: false;
		if (!canPreview) {
			return {
				title: "Event Not Found",
				description: "The requested event could not be found.",
			};
		}
	}

	// 检查活动是否结束（双重判断）
	const isEventEnded =
		new Date() >= new Date(event.endTime) || event.status === "COMPLETED";
	const isZh = locale?.startsWith("zh");

	// 根据活动状态动态调整标题
	const getTitle = () => {
		if (isZh) {
			return isEventEnded
				? `活动回顾：${event.title}`
				: `社区活动：${event.title}`;
		}
		return `${event.title} | Zhihui Events`;
	};

	const title = getTitle();
	const ogTitle = isZh
		? isEventEnded
			? `活动回顾：${event.title}`
			: `${event.title}`
		: event.title;

	return {
		title,
		description:
			event.shortDescription?.slice(0, 160) || "No description available",
		// SEOP-5（SEO-04）：canonical 收敛到规范 id 形态
		alternates: {
			canonical: `${getSiteUrl()}/events/${event.id}`,
		},
		openGraph: {
			title: ogTitle,
			description:
				event.shortDescription?.slice(0, 160) ||
				"No description available",
			type: "article",
			images: event.coverImage ? [event.coverImage] : undefined,
		},
		twitter: {
			card: "summary_large_image",
			title: ogTitle,
			description:
				event.shortDescription?.slice(0, 160) ||
				"No description available",
			images: event.coverImage ? [event.coverImage] : undefined,
		},
	};
}

export default async function EventDetailsPage({
	params,
}: EventDetailsPageProps) {
	const { eventId } = await params;
	const locale = await getLocale();

	// DEMO_JSON 开启 → demo 投影（ev-lab 场景）；关闭 → 真实直查库路径保持原样
	// 场景读取故障（read-fail）→ 统一状态组件（可重试），不折叠成 404
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		return (
			<SubmissionReadFail
				eventId={eventId}
				title="活动详情暂时读不到"
				description="数据服务没有响应。可以稍后重试，或先回活动列表。"
				backHref="/events"
				backLabel="返回活动列表"
			/>
		);
	}
	if (demoReader) {
		let demoEvent: DemoEventDetail | null = null;
		try {
			demoEvent = demoReader.getEvent(eventId);
		} catch {
			demoEvent = null;
		}
		if (!demoEvent) {
			notFound();
		}
		return (
			<EventDetailsWrapper
				initialEvent={demoEventDetailToEventData(demoEvent)}
				locale={locale}
				dataSource="demo"
			/>
		);
	}

	const event = await getEventPublicById(eventId);

	if (!event) {
		notFound();
	}

	// PV-ORG-010（T-ORG-V32-03 OR-4）：草稿活动不进公开列表，直链也不可绕过——
	// 仅活动管理员（创建者/活动管理员/组织 owner·admin）可预览，其余一律 404
	if (event.status === "DRAFT") {
		const session = await getSession();
		const canPreview = session?.user?.id
			? await canManageEvent(event.id, session.user.id)
			: false;
		if (!canPreview) {
			notFound();
		}
	}

	const feedbacks =
		(event as { feedbacks?: EventFeedbackItem[] }).feedbacks ?? [];

	// Convert Date objects to strings for client component
	const serializedEvent = {
		...event,
		isEventAdmin: false,
		richContent: event.richContent || undefined,
		startTime: event.startTime.toISOString(),
		endTime: event.endTime.toISOString(),
		address: event.address || undefined,
		onlineUrl: event.onlineUrl || undefined,
		externalUrl: event.externalUrl || undefined,
		volunteerContactInfo: event.volunteerContactInfo || undefined,
		volunteerWechatQrCode: event.volunteerWechatQrCode || undefined,
		organizerContact: event.organizerContact || undefined,
		registrationSuccessInfo: event.registrationSuccessInfo || undefined,
		registrationSuccessImage: event.registrationSuccessImage || undefined,
		registrationPendingInfo: event.registrationPendingInfo || undefined,
		registrationPendingImage: event.registrationPendingImage || undefined,
		coverImage: event.coverImage || undefined,
		maxAttendees: event.maxAttendees || undefined,
		registrationDeadline: event.registrationDeadline?.toISOString(),
		// DEF-EVENTS-021（B4）：投稿截止时间进首屏投影（前端感知口径）
		projectSubmissionDeadline:
			event.projectSubmissionDeadline?.toISOString() ?? null,
		createdAt: event.createdAt.toISOString(),
		organizer: {
			...event.organizer,
			image: event.organizer.image || undefined,
			username: event.organizer.username || undefined,
			bio: event.organizer.bio || undefined,
			region: event.organizer.region || undefined,
			userRoleString: event.organizer.userRoleString || undefined,
		},
		organization: event.organization
			? {
					...event.organization,
					slug: event.organization.slug || undefined,
					logo: event.organization.logo || undefined,
					summary: event.organization.summary || undefined,
				}
			: undefined,
		series: event.series
			? {
					...event.series,
					description: event.series.description || undefined,
					coverImage: event.series.coverImage || undefined,
					logoImage: event.series.logoImage || undefined,
				}
			: undefined,
		registrations: event.registrations.map((reg) => ({
			...reg,
			registeredAt: reg.registeredAt.toISOString(),
			user: {
				...reg.user,
				image: reg.user.image || undefined,
				username: reg.user.username || undefined,
				userRoleString: reg.user.userRoleString || undefined,
				currentWorkOn: reg.user.currentWorkOn || undefined,
				bio: reg.user.bio || undefined,
			},
		})),
		feedbacks: feedbacks.map((feedback) => ({
			...feedback,
			createdAt: feedback.createdAt.toISOString(),
			comment: feedback.comment || undefined,
			suggestions: feedback.suggestions || undefined,
			user: {
				...feedback.user,
				image: feedback.user.image || undefined,
				username: feedback.user.username || undefined,
			},
		})),
		ticketTypes: event.ticketTypes.map((ticketType) => ({
			...ticketType,
			description: ticketType.description || undefined,
			price: ticketType.price || undefined,
			maxQuantity: ticketType.maxQuantity || undefined,
			currentQuantity: ticketType._count?.registrations || 0,
		})),
		volunteerRoles: event.volunteerRoles?.map((eventVolunteerRole) => ({
			...eventVolunteerRole,
			isRequired: false, // Default to false since we removed this field
			sopUrl: undefined, // Removed field, set to undefined
			wechatQrCode: undefined, // Moved to global level, set to undefined
			description: eventVolunteerRole.description || undefined,
			volunteerRole: {
				...eventVolunteerRole.volunteerRole,
				detailDescription:
					eventVolunteerRole.volunteerRole.detailDescription ||
					undefined,
				iconUrl: eventVolunteerRole.volunteerRole.iconUrl || undefined,
			},
			registrations: eventVolunteerRole.registrations.map(
				(registration) => ({
					status: registration.status,
					user: {
						id: registration.user.id,
					},
				}),
			),
		})),
	};

	return (
		<EventDetailsWrapper
			initialEvent={serializedEvent}
			locale={locale}
			dataSource="live"
		/>
	);
}

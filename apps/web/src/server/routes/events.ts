import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import {
	EventsTokenRateLimitError,
	enforceEventsTokenRateLimit,
} from "@/features/events-token/rate-limit";
import { getRequestClientMetadata } from "@/features/events-token/request-metadata";
import {
	findActiveEventsTokenByValue,
	recordEventsTokenUsage,
} from "@/features/events-token/service";
import { getEventCreationEligibility } from "@/features/events/creation-eligibility";
import {
	HackathonConfigSchema,
	withHackathonConfigDefaults,
} from "@/features/hackathon/config";
import { NotificationService } from "@/features/notifications/service";
import { RestrictedAction, canUserDoAction } from "@/features/permissions";
import { getRandomTemplate } from "@community/config/image-templates";
import { auth } from "@community/lib-server/auth";
import {
	ContentType,
	createContentValidator,
	ensureImageSafe,
} from "@community/lib-server/content-moderation";
import {
	createEvent,
	deleteEvent,
	findEventByIdOrShortId,
	getActiveEventHostSubscribers,
	getEventById,
	getEventPublicById,
	getEventSeriesForEventAssociation,
	getEventSeriesSubscribers,
	getEvents,
	getOrganizationMembership,
	incrementEventViewCount,
	updateEvent,
} from "@community/lib-server/database";
import { db } from "@community/lib-server/database/prisma";
import { isSendableEmail } from "@community/lib-server/mail/address";
import {
	sendEventHostNewEventAnnouncement,
	sendEventSeriesNewEventAnnouncement,
	sendEventUpdate,
} from "@community/lib-server/mail/events";
import { getPublicStorageUrl } from "@community/lib-server/storage";
import { getVisitorRestrictionsConfig } from "@community/lib-server/system-config/visitor-restrictions";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import {
	type RegistrationFieldConfig,
	resolveRegistrationFieldConfig,
} from "@community/lib-shared/events/registration-fields";
import type { Locale } from "@community/lib-shared/i18n";
import { zValidator } from "@hono/zod-validator";
import type { Event, Prisma, RegistrationStatus } from "@prisma/client";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import { eventAdminRouter } from "./events/admins";
import checkinRouter from "./events/checkin";
import feedbackRouter from "./events/feedback";
import { eventInvitesRouter } from "./events/invites";
import { eventLikesRouter } from "./events/likes";
import eventOrdersRouter from "./events/orders";
import participantInterestsRouter from "./events/participant-interests";
import participantsRouter from "./events/participants";
import { eventPhotosRouter } from "./events/photos";
import {
	optionalRegistrationDeadlineSchema,
	registrationDeadlineSchema,
} from "./events/registration-deadline";
import registrationsRouter from "./events/registrations";
import statusRouter from "./events/status";
import { eventTicketTypesRouter } from "./events/ticket-types";
import volunteerAdminRouter from "./events/volunteer-admin";
import volunteersRouter from "./events/volunteers";

type AuthSessionResult = NonNullable<
	Awaited<ReturnType<typeof auth.api.getSession>>
>;
type EventFindManyArgs = Parameters<typeof db.event.findMany>[0];
type EventWhereInput = NonNullable<EventFindManyArgs>["where"];

type EventCreatorAuth =
	| {
			type: "session";
			userId: string;
			session: AuthSessionResult;
	  }
	| {
			type: "token";
			userId: string;
			tokenId: string;
			rawToken: string;
	  };

type ResolvedEventCreatorAuth = EventCreatorAuth | "invalid-token" | null;

function extractEventsTokenFromAuthorizationHeader(header?: string | null) {
	if (!header) {
		return null;
	}

	const [scheme, ...rest] = header.trim().split(/\s+/);
	if (!scheme || scheme.toLowerCase() !== "eventstoken") {
		return null;
	}

	const token = rest.join(" ").trim();
	return token.length > 0 ? token : null;
}

async function resolveEventCreatorAuth(
	headers: Headers,
): Promise<ResolvedEventCreatorAuth> {
	const tokenValue = extractEventsTokenFromAuthorizationHeader(
		headers.get("authorization"),
	);

	if (tokenValue) {
		const tokenRecord = await findActiveEventsTokenByValue(tokenValue);
		if (!tokenRecord) {
			return "invalid-token";
		}

		return {
			type: "token",
			userId: tokenRecord.userId,
			tokenId: tokenRecord.id,
			rawToken: tokenValue,
		};
	}

	const session = await auth.api.getSession({
		headers,
	});

	if (!session) {
		return null;
	}

	return {
		type: "session",
		userId: session.user.id,
		session,
	};
}

const registrationFieldSwitchSchema = z.object({
	enabled: z.boolean().optional(),
	required: z.boolean().optional(),
});

const registrationFieldConfigSchema = z
	.object({
		template: z.enum(["FULL", "MINIMAL", "CUSTOM"]).optional(),
		participationAgreementMarkdown: z.string().optional(),
		fields: z
			.object({
				name: registrationFieldSwitchSchema.optional(),
				userRoleString: registrationFieldSwitchSchema.optional(),
				currentWorkOn: registrationFieldSwitchSchema.optional(),
				lifeStatus: registrationFieldSwitchSchema.optional(),
				bio: registrationFieldSwitchSchema.optional(),
				phoneNumber: registrationFieldSwitchSchema.optional(),
				email: registrationFieldSwitchSchema.optional(),
				wechatId: registrationFieldSwitchSchema.optional(),
				shippingAddress: registrationFieldSwitchSchema.optional(),
			})
			.optional(),
	})
	.optional()
	.transform((val) =>
		resolveRegistrationFieldConfig(
			val as Partial<RegistrationFieldConfig> | null | undefined,
		),
	);

const registrationFieldConfigUpdateSchema = z
	.object({
		template: z.enum(["FULL", "MINIMAL", "CUSTOM"]).optional(),
		participationAgreementMarkdown: z.string().optional(),
		fields: z
			.object({
				name: registrationFieldSwitchSchema.optional(),
				userRoleString: registrationFieldSwitchSchema.optional(),
				currentWorkOn: registrationFieldSwitchSchema.optional(),
				lifeStatus: registrationFieldSwitchSchema.optional(),
				bio: registrationFieldSwitchSchema.optional(),
				phoneNumber: registrationFieldSwitchSchema.optional(),
				email: registrationFieldSwitchSchema.optional(),
				wechatId: registrationFieldSwitchSchema.optional(),
				shippingAddress: registrationFieldSwitchSchema.optional(),
			})
			.optional(),
	})
	.optional()
	.transform((val) =>
		val
			? resolveRegistrationFieldConfig(
					val as Partial<RegistrationFieldConfig> | null | undefined,
				)
			: undefined,
	);

const submissionFormFieldSchema = z.object({
	key: z.string(),
	label: z.string(),
	type: z.enum([
		"text",
		"textarea",
		"url",
		"phone",
		"email",
		"image",
		"file",
		"select",
		"radio",
		"checkbox",
	]),
	required: z.boolean(),
	enabled: z.boolean().default(true),
	publicVisible: z.boolean().default(true),
	placeholder: z.string().optional(),
	description: z.string().optional(),
	options: z.array(z.string()).optional(),
	order: z.number(),
});

const submissionFormSettingsSchema = z
	.object({
		attachmentsEnabled: z.boolean().optional(),
		communityUseAuthorizationEnabled: z.boolean().optional(),
		workAuthorizationAgreementMarkdown: z.string().optional(),
	})
	.optional();

const submissionBaseFieldSchema = z
	.object({
		label: z.string().optional(),
		description: z.string().optional(),
		placeholder: z.string().optional(),
		required: z.boolean().optional(),
		enabled: z.boolean().optional(),
	})
	.optional();

const submissionBaseFieldsSchema = z
	.object({
		tagline: submissionBaseFieldSchema,
		demoUrl: submissionBaseFieldSchema,
		attachments: submissionBaseFieldSchema,
	})
	.optional();

const submissionFormConfigSchema = z
	.object({
		fields: z.array(submissionFormFieldSchema).optional(),
		baseFields: submissionBaseFieldsSchema,
		settings: submissionFormSettingsSchema,
	})
	.nullable()
	.optional();

const validateEventContent = createContentValidator({
	title: { type: ContentType.EVENT_TITLE, skipIfEmpty: false },
	shortDescription: { type: ContentType.EVENT_SHORT_DESCRIPTION },
	richContent: { type: ContentType.EVENT_RICH_CONTENT, skipIfEmpty: false },
});

type EventEmailRecipient = {
	email: string;
	name: string;
	locale?: string | null;
};

type LocalizedMessage = {
	zh: string;
	en: string;
};

const DEFAULT_UPDATE_STATUSES: RegistrationStatus[] = [
	"APPROVED",
	"WAITLISTED",
	"PENDING",
];

const EVENT_DATE_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
	weekday: "long",
	year: "numeric",
	month: "long",
	day: "numeric",
	hour: "numeric",
	minute: "2-digit",
};

function inferLocaleCode(locale?: string | null): Locale | undefined {
	if (!locale) {
		return undefined;
	}
	const normalized = locale.toLowerCase();
	if (normalized.startsWith("zh")) {
		return "zh";
	}
	if (normalized.startsWith("en")) {
		return "en";
	}
	return undefined;
}

// Helper function to generate proper absolute URLs for emails
const generateEventUrl = (eventId: string, locale?: string) => {
	const getBaseUrlForEmail = () => {
		// Try multiple environment variables in order of preference
		const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
		const appUrl = process.env.NEXT_PUBLIC_APP_URL;
		const vercelUrl = process.env.VERCEL_URL;
		const nodeEnv = process.env.NODE_ENV;

		if (siteUrl && siteUrl.trim() !== "") {
			return siteUrl.trim().replace(/\/$/, ""); // Remove trailing slash
		}

		if (appUrl && appUrl.trim() !== "") {
			return appUrl.trim().replace(/\/$/, ""); // Remove trailing slash
		}

		if (vercelUrl && vercelUrl.trim() !== "") {
			return `https://${vercelUrl.trim().replace(/\/$/, "")}`;
		}

		// Development fallback
		if (nodeEnv === "development") {
			return "http://localhost:8999";
		}

		// Production fallback - always return a valid URL in production
		// Default to a production URL or throw error if not configured
		console.error(
			"ERROR: No base URL configured for email links. Please set NEXT_PUBLIC_SITE_URL or NEXT_PUBLIC_APP_URL environment variable. Using fallback.",
		);
		// Provide a reasonable default instead of empty string to prevent broken links
		return "https://community.hackathonwe.ink";
	};

	const baseUrl = getBaseUrlForEmail();
	// Always return an absolute URL to avoid relative URL issues in emails
	return `${baseUrl}/events/${eventId}`;
};

function formatEventDateForLocale(date: Date, locale?: Locale | string | null) {
	const lang = locale?.toString().toLowerCase().startsWith("en")
		? "en-US"
		: "zh-CN";
	return new Intl.DateTimeFormat(lang, EVENT_DATE_FORMAT_OPTIONS).format(
		date,
	);
}

function formatEventLocationDisplay(event: {
	isOnline: boolean;
	onlineUrl?: string | null;
	address?: string | null;
}) {
	const onlineFallback = {
		zh: "线上活动",
		en: "Online Event",
	};
	const offlineFallback = {
		zh: "地点待定",
		en: "Location TBD",
	};

	if (event.isOnline) {
		const url = event.onlineUrl?.trim();
		if (url) {
			return { zh: url, en: url };
		}
		return onlineFallback;
	}

	const address = event.address?.trim();
	if (address) {
		return { zh: address, en: address };
	}
	return offlineFallback;
}

async function resolveEventHostContext(event: Event) {
	if (event.organizationId) {
		const organization = await db.organization.findUnique({
			where: { id: event.organizationId },
			select: { name: true },
		});

		return {
			hostName: organization?.name ?? "活动主办方",
			organizationId: event.organizationId,
			hostUserId: undefined as string | undefined,
		};
	}

	const organizer = await db.user.findUnique({
		where: { id: event.organizerId },
		select: { name: true },
	});

	return {
		hostName: organizer?.name ?? "活动主办方",
		organizationId: undefined as string | undefined,
		hostUserId: event.organizerId,
	};
}

async function notifyHostSubscribersOfNewEvent(params: {
	event: Event;
	hostName: string;
	organizationId?: string;
	hostUserId?: string;
	excludeUserIds?: string[];
}) {
	const { event, hostName, organizationId, hostUserId, excludeUserIds } =
		params;

	try {
		const subscribers = await getActiveEventHostSubscribers({
			organizationId,
			hostUserId,
			excludeUserIds,
		});

		if (subscribers.length === 0) {
			return;
		}

		const eventLocationDisplay = formatEventLocationDisplay(event);

		const emailPromises = subscribers.map((subscriber) => {
			const locale = inferLocaleCode(subscriber.locale);
			const eventDate = formatEventDateForLocale(event.startTime, locale);
			const eventLocation =
				locale === "en"
					? eventLocationDisplay.en
					: eventLocationDisplay.zh;

			// Generate proper event URL for email
			const eventUrl = generateEventUrl(
				event.shortId || event.id,
				locale,
			);

			return sendEventHostNewEventAnnouncement({
				eventTitle: event.title,
				eventDate,
				eventLocation,
				eventUrl,
				hostName,
				userEmail: subscriber.email,
				locale,
			});
		});

		const results = await Promise.allSettled(emailPromises);
	} catch (error) {
		console.error("Failed to notify subscribers about new event:", error);
	}
}

function generateEventSeriesUrl(seriesSlug: string) {
	const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
	const appUrl = process.env.NEXT_PUBLIC_APP_URL;
	const vercelUrl = process.env.VERCEL_URL;

	if (siteUrl && siteUrl.trim() !== "") {
		return `${siteUrl.trim().replace(/\/$/, "")}/events/series/${seriesSlug}`;
	}
	if (appUrl && appUrl.trim() !== "") {
		return `${appUrl.trim().replace(/\/$/, "")}/events/series/${seriesSlug}`;
	}
	if (vercelUrl && vercelUrl.trim() !== "") {
		return `https://${vercelUrl.trim().replace(/\/$/, "")}/events/series/${seriesSlug}`;
	}

	return `/events/series/${seriesSlug}`;
}

async function validateSeriesAssociationForEvent(params: {
	seriesId?: string | null;
	organizerId: string;
	organizationId?: string | null;
}) {
	const normalizedSeriesId = params.seriesId?.trim();
	if (!normalizedSeriesId) {
		return {
			ok: true as const,
			series: null,
		};
	}

	const series = await getEventSeriesForEventAssociation(normalizedSeriesId);
	if (!series) {
		return {
			ok: false as const,
			error: "Series not found",
		};
	}

	if (!series.isActive) {
		return {
			ok: false as const,
			error: "Series is archived and cannot be linked",
		};
	}

	const organizationId = params.organizationId ?? null;
	if (organizationId) {
		if (series.organizationId !== organizationId) {
			return {
				ok: false as const,
				error: "Series host mismatch: organization events can only link to series owned by the same organization",
			};
		}
	} else {
		if (series.organizationId) {
			return {
				ok: false as const,
				error: "Series host mismatch: personal events cannot link to organization-owned series",
			};
		}
		if (series.organizerId !== params.organizerId) {
			return {
				ok: false as const,
				error: "Series host mismatch: personal events can only link to series owned by the same organizer",
			};
		}
	}

	return {
		ok: true as const,
		series,
	};
}

async function notifySeriesSubscribersOfNewEvent(params: {
	event: Event;
	seriesId?: string | null;
	excludeUserIds?: string[];
}) {
	try {
		const normalizedSeriesId = params.seriesId?.trim();
		if (!normalizedSeriesId) {
			return;
		}

		const series =
			await getEventSeriesForEventAssociation(normalizedSeriesId);
		if (!series || !series.slug) {
			return;
		}

		const subscribers = await getEventSeriesSubscribers(normalizedSeriesId);
		if (subscribers.length === 0) {
			return;
		}

		const excludedIds = new Set(params.excludeUserIds ?? []);
		const filteredSubscribers = subscribers.filter(
			(subscriber) => !excludedIds.has(subscriber.userId),
		);
		if (filteredSubscribers.length === 0) {
			return;
		}

		const eventLocationDisplay = formatEventLocationDisplay(params.event);
		const seriesUrl = generateEventSeriesUrl(series.slug);

		const inAppTargets = filteredSubscribers.filter(
			(subscriber) => subscriber.notifyInApp,
		);
		if (inAppTargets.length > 0) {
			await NotificationService.createBulkNotifications(
				inAppTargets.map((subscriber) => ({
					userId: subscriber.userId,
					type: "EVENT_REMINDER",
					title: `系列活动更新：${series.title}`,
					content: `${params.event.title} 已发布，点击查看系列活动详情`,
					actionUrl: `/events/${params.event.shortId || params.event.id}`,
					metadata: {
						seriesId: series.id,
						seriesSlug: series.slug,
						eventId: params.event.id,
					},
				})),
			);
		}

		const emailTargets = filteredSubscribers.filter(
			(subscriber) =>
				subscriber.notifyEmail &&
				subscriber.canReceiveEmail &&
				isSendableEmail(subscriber.email),
		);
		if (emailTargets.length === 0) {
			return;
		}

		await Promise.allSettled(
			emailTargets.map((subscriber) => {
				const locale = inferLocaleCode(subscriber.locale);
				const eventDate = formatEventDateForLocale(
					params.event.startTime,
					locale,
				);
				const eventLocation =
					locale === "en"
						? eventLocationDisplay.en
						: eventLocationDisplay.zh;
				const eventUrl = generateEventUrl(
					params.event.shortId || params.event.id,
					locale,
				);

				return sendEventSeriesNewEventAnnouncement({
					eventTitle: params.event.title,
					eventDate,
					eventLocation,
					eventUrl,
					seriesName: series.title,
					seriesUrl,
					userEmail: subscriber.email!,
					locale,
				});
			}),
		);
	} catch (error) {
		console.error(
			"Failed to notify event series subscribers about new event:",
			error,
		);
	}
}

function buildBilingualMessage(
	zhText: string,
	enText: string,
): LocalizedMessage {
	return { zh: zhText, en: enText };
}

function formatLocalizedMessages(
	locale: Locale | undefined,
	messages: LocalizedMessage[],
): string {
	const isEnglish = locale === "en";
	return messages
		.map((message) => (isEnglish ? message.en : message.zh))
		.join("\n\n");
}

async function getEventEmailRecipients(
	eventId: string,
	statuses: RegistrationStatus[] = DEFAULT_UPDATE_STATUSES,
): Promise<{ recipients: EventEmailRecipient[]; skipped: number }> {
	const registrations = await db.eventRegistration.findMany({
		where: {
			eventId,
			status: { in: statuses },
		},
		select: {
			user: {
				select: {
					id: true,
					name: true,
					email: true,
					locale: true,
				},
			},
		},
	});

	const recipients = new Map<string, EventEmailRecipient>();
	let skipped = 0;

	for (const registration of registrations) {
		const user = registration.user;
		if (!user) {
			continue;
		}
		if (!isSendableEmail(user.email)) {
			skipped++;
			continue;
		}
		const email = user.email!.trim();
		const key = email.toLowerCase();
		if (recipients.has(key)) {
			continue;
		}

		recipients.set(key, {
			email,
			name: user.name?.trim() || email,
			locale: user.locale,
		});
	}

	return { recipients: Array.from(recipients.values()), skipped };
}

/**
 * HH-ITER-R1-A2：create 链投稿截止兜底——「endTime 当日 23:59:59」。
 *
 * event 时间列为 timestamp 无时区、Prisma 按 UTC 读写（库里 endTime 的
 * 字面值即 UTC 日历时间），默认值必须与 endTime 的存取口径一致：
 * 取 endTime 的 UTC 字面日历日构造（勿用本地时区 setHours，上轮坑登记
 * 直接 now()±interval 会偏 8h）。
 */
export function resolveDefaultProjectSubmissionDeadline(endTime: Date): Date {
	return new Date(
		Date.UTC(
			endTime.getUTCFullYear(),
			endTime.getUTCMonth(),
			endTime.getUTCDate(),
			23,
			59,
			59,
			0,
		),
	);
}

export const eventSchema = z
	.object({
		title: z
			.string()
			.min(1, "Title is required")
			.max(200, "Title must be at most 200 characters"),
		// T-EV2-03: richContent 对 DRAFT 放宽（发布时在 superRefine 强制必填）
		richContent: z.string().optional(),
		shortDescription: z
			.string()
			.max(200, "Short description must be at most 200 characters")
			.optional()
			.transform((val) => {
				if (val === undefined) {
					return undefined;
				}
				const trimmed = val.trim();
				return trimmed === "" ? undefined : trimmed;
			}),
		type: z.enum(["MEETUP", "HACKATHON"]),
		// T-EV2-03: 时间对 DRAFT 允许缺省（发布时在 superRefine 强制必填）；
		// 落库前由路由组装处对 DRAFT 兜底默认值（DB 列 NOT NULL）
		startTime: z
			.string()
			.optional()
			.transform((val) => (val ? new Date(val) : undefined)),
		endTime: z
			.string()
			.optional()
			.transform((val) => (val ? new Date(val) : undefined)),
		// T-EV2-03b: 保持原必填口径——前端 buildSubmissionPayload 在发布/草稿
		// 两路径恒传计算出的 boolean isOnline，无需 default 兜底
		isOnline: z.boolean(),
		address: z.string().optional(),
		organizationId: z.string().optional().nullable(),
		seriesId: z.string().optional().nullable(),
		onlineUrl: z
			.string()
			.optional()
			.transform((val) => val || undefined),
		isExternalEvent: z.boolean().default(false),
		externalUrl: z
			.string()
			.optional()
			.transform((val) => val || undefined),
		maxAttendees: z.number().positive().optional(),
		registrationDeadline: optionalRegistrationDeadlineSchema,
		requireApproval: z.boolean().default(false),
		registrationSuccessInfo: z.string().optional(),
		registrationSuccessImage: z.string().optional(),
		registrationPendingInfo: z.string().optional(),
		registrationPendingImage: z.string().optional(),
		requireProjectSubmission: z.boolean().default(false), // 作品关联设置
		submissionsEnabled: z.boolean().optional(), // 活动插件：作品提交
		// HH-ITER-R1-A2：报名/提交时间解耦——create 链收录投稿截止时间
		//（原被 zod 静默剥离，投稿闸永远读到 null）。未传时由路由组装处
		// 按 endTime 当日 23:59:59 兜底；显式 null 清除期限。
		projectSubmissionDeadline: z
			.union([z.string(), z.null()])
			.transform((val) =>
				val === null || val === "" ? null : new Date(val),
			)
			.optional(),
		askDigitalCardConsent: z.boolean().default(false), // 数字名片公开确认
		coverImage: z
			.string()
			.optional()
			.transform((val) => (val && val.trim() !== "" ? val : undefined)),
		contentImages: z.array(z.string()).default([]),
		tags: z.array(z.string()).default([]),
		featured: z.boolean().default(false),
		status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"), // 新增status字段
		questions: z
			.array(
				z.object({
					question: z.string().min(1, "Question is required"),
					description: z.string().optional(),
					type: z.enum([
						"TEXT",
						"TEXTAREA",
						"SELECT",
						"CHECKBOX",
						"RADIO",
					]),
					required: z.boolean(),
					options: z.array(z.string()).optional(),
					order: z.number().int().min(0).optional(),
				}),
			)
			.default([]),
		ticketTypes: z
			.array(
				z.object({
					name: z.string().min(1, "Ticket type name is required"),
					description: z.string().optional(),
					price: z.number().min(0).optional().nullable(),
					maxQuantity: z.number().min(1).optional().nullable(),
					isActive: z.boolean().default(true),
					sortOrder: z.number().default(0),
				}),
			)
			.default([]),
		volunteerRoles: z
			.array(
				z.object({
					volunteerRoleId: z.string(),
					recruitCount: z.number().min(1),
					description: z.string().optional(),
					requireApproval: z.boolean().default(true),
				}),
			)
			.default([]),
		volunteerContactInfo: z.string().optional(),
		volunteerWechatQrCode: z.string().optional(),
		organizerContact: z.string().optional(),
		hackathonConfig: HackathonConfigSchema.optional(),
		registrationFieldConfig: registrationFieldConfigSchema,
		submissionFormConfig: submissionFormConfigSchema,
	})
	.superRefine((data, ctx) => {
		// T-EV2-03: DRAFT 只保留 title 必填（schema 层已强制），
		// 「发布专属」约束（描述/时间/线下地址/外链/截止时间）仅在
		// status !== "DRAFT" 时强制，草稿保存不再被全量校验卡住
		const isDraft = data.status === "DRAFT";

		const isValidDate = (value: Date | undefined): value is Date =>
			value !== undefined && !Number.isNaN(value.getTime());

		if (!isDraft) {
			if (!data.richContent || data.richContent.trim() === "") {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "Description is required",
					path: ["richContent"],
				});
			}
			if (!isValidDate(data.startTime)) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "Start time is required",
					path: ["startTime"],
				});
			}
			if (!isValidDate(data.endTime)) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "End time is required",
					path: ["endTime"],
				});
			}
			// End time must be after start time
			if (isValidDate(data.startTime) && isValidDate(data.endTime)) {
				if (data.endTime <= data.startTime) {
					ctx.addIssue({
						code: z.ZodIssueCode.custom,
						message: "End time must be after start time",
						path: ["endTime"],
					});
				}
			}
			// For offline events, address is required
			if (
				!data.isOnline &&
				!(data.address && data.address.trim() !== "")
			) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "Address is required for offline events",
					path: ["address"],
				});
			}
			// For external events, external URL is required
			if (data.isExternalEvent && !data.externalUrl) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "External URL is required for external events",
					path: ["externalUrl"],
				});
			}
			// 报名截止时间可以晚于活动开始或结束（现场报名后签到），
			// 只要求是合法日期，不再要求早于开始时间
		}

		// URL 格式校验对两种状态都生效（仅在字段给出时触发）
		if (data.onlineUrl) {
			try {
				new URL(data.onlineUrl);
			} catch {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "Online URL must be a valid URL",
					path: ["onlineUrl"],
				});
			}
		}
		if (data.externalUrl) {
			try {
				new URL(data.externalUrl);
			} catch {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "External URL must be a valid URL",
					path: ["externalUrl"],
				});
			}
		}
	});

// DEF-EVENTS-006（B2）：活动生命周期合法迁移矩阵。E2E ND2-3 实证通用 PUT
// 置 COMPLETED 200 无守卫（COMPLETED↔PUBLISHED 可逆跳变）。合法迁移：
// - DRAFT → PUBLISHED（发布，编辑页横幅/主提交）
// - PUBLISHED ↔ REGISTRATION_CLOSED（停止/开启报名通道，status/registration 端点）
// - PUBLISHED / REGISTRATION_CLOSED → ONGOING（开始活动）
// - ONGOING → COMPLETED（结束活动）
// - PUBLISHED / REGISTRATION_CLOSED / ONGOING → CANCELLED（取消活动，带确认）
// - COMPLETED / CANCELLED 为终态，除原值外不再放行
const ALLOWED_EVENT_STATUS_TRANSITIONS: Record<string, string[]> = {
	DRAFT: ["DRAFT", "PUBLISHED"],
	PUBLISHED: ["PUBLISHED", "REGISTRATION_CLOSED", "ONGOING", "CANCELLED"],
	REGISTRATION_CLOSED: [
		"REGISTRATION_CLOSED",
		"PUBLISHED",
		"ONGOING",
		"CANCELLED",
	],
	ONGOING: ["ONGOING", "COMPLETED", "CANCELLED"],
	COMPLETED: ["COMPLETED"],
	CANCELLED: ["CANCELLED"],
};

const updateEventSchema = z
	.object({
		title: z.string().min(1, "Title is required").optional(),
		// T-EV2-03: richContent 允许空串（status === "DRAFT" 时；非 DRAFT 在 superRefine 拒绝空串）
		richContent: z.string().optional(),
		shortDescription: z.string().max(200).optional(),
		type: z.enum(["MEETUP", "HACKATHON"]).optional(),
		status: z
			.enum([
				"DRAFT",
				"PUBLISHED",
				"REGISTRATION_CLOSED",
				"ONGOING",
				"COMPLETED",
				"CANCELLED",
			])
			.optional(),
		startTime: z
			.string()
			.transform((val) => new Date(val))
			.optional(),
		endTime: z
			.string()
			.transform((val) => new Date(val))
			.optional(),
		isOnline: z.boolean().optional(),
		address: z.string().optional(),
		organizationId: z.string().optional().nullable(),
		seriesId: z.string().optional().nullable(),
		onlineUrl: z
			.string()
			.optional()
			.transform((val) => val?.trim() || undefined)
			.refine((val) => {
				if (val && val !== "") {
					try {
						new URL(val);
						return true;
					} catch {
						return false;
					}
				}
				return true;
			}, "Online URL must be a valid URL"),
		isExternalEvent: z.boolean().optional(),
		externalUrl: z
			.string()
			.optional()
			.transform((val) => val?.trim() || undefined)
			.refine((val) => {
				if (val && val !== "") {
					try {
						new URL(val);
						return true;
					} catch {
						return false;
					}
				}
				return true;
			}, "External URL must be a valid URL"),
		maxAttendees: z.number().positive().optional(),
		registrationDeadline: registrationDeadlineSchema,
		// DEF-EVENTS-037（G05）：投稿截止时间原被 zod 静默剥离——投稿闸
		// （event-projects.ts projectSubmissionDeadline 过期拦截）永远读
		// 到 null，组织者无法配置投稿期限。收录进 PUT schema；显式 null
		// 清除期限，string 转 Date。
		projectSubmissionDeadline: z
			.union([z.string(), z.null()])
			.transform((val) =>
				val === null || val === "" ? null : new Date(val),
			)
			.optional(),
		requireApproval: z.boolean().optional(),
		registrationSuccessInfo: z.string().optional(),
		registrationSuccessImage: z.string().optional(),
		registrationPendingInfo: z.string().optional(),
		registrationPendingImage: z.string().optional(),
		requireProjectSubmission: z.boolean().optional(), // 作品关联设置
		submissionsEnabled: z.boolean().optional(), // 活动插件：作品提交
		// DEF-EVENTS-004（B2）：三闸字段收录进通用 PUT（原被 zod 静默剥离，
		// 非 HACKATHON 组织者经通用通道关/开投稿投票均 0 生效）；/controls
		// 类型通用化后本通道与专用通道等效
		registrationOpen: z.boolean().optional(),
		submissionsOpen: z.boolean().optional(),
		votingOpen: z.boolean().optional(),
		askDigitalCardConsent: z.boolean().optional(), // 数字名片公开确认
		coverImage: z
			.string()
			.optional()
			.transform((val) => (val?.trim() === "" ? undefined : val)),
		contentImages: z.array(z.string()).optional(),
		tags: z.array(z.string()).optional(),
		featured: z.boolean().optional(),
		ticketTypes: z
			.array(
				z.object({
					id: z.string().optional(), // 用于更新现有票种
					name: z.string().min(1, "Ticket type name is required"),
					description: z.string().optional(),
					price: z.number().min(0).optional().nullable(),
					maxQuantity: z.number().min(1).optional().nullable(),
					isActive: z.boolean().default(true),
					sortOrder: z.number().default(0),
				}),
			)
			.optional(),
		volunteerRoles: z
			.array(
				z.object({
					volunteerRoleId: z.string(),
					recruitCount: z.number().min(1),
					description: z.string().optional(),
					requireApproval: z.boolean().default(true),
				}),
			)
			.optional(),
		volunteerContactInfo: z.string().optional(),
		volunteerWechatQrCode: z.string().optional(),
		organizerContact: z.string().optional(),
		hackathonConfig: HackathonConfigSchema.optional(),
		questions: z
			.array(
				z.object({
					id: z.string().optional(),
					question: z.string().min(1, "Question is required"),
					description: z.string().optional(),
					type: z.enum([
						"TEXT",
						"TEXTAREA",
						"SELECT",
						"CHECKBOX",
						"RADIO",
					]),
					required: z.boolean().optional().default(false),
					options: z.array(z.string()).optional(),
					order: z.number().int().min(0).optional(),
				}),
			)
			.optional(),
		registrationFieldConfig: registrationFieldConfigUpdateSchema,
		submissionFormConfig: submissionFormConfigSchema,
	})
	.superRefine((data, ctx) => {
		// T-EV2-03: DRAFT 跳过「同时给出时的成对校验」与空描述拒绝，
		// 草稿保存不再被发布专属约束卡住
		const isDraft = data.status === "DRAFT";

		if (!isDraft) {
			if (
				data.richContent !== undefined &&
				data.richContent.trim() === ""
			) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: "Description is required",
					path: ["richContent"],
				});
			}
			// Keep the same time integrity rule as create for partial updates
			// where both fields are present in the payload (VFY-EVENTS-03)
			if (data.startTime && data.endTime) {
				if (data.endTime <= data.startTime) {
					ctx.addIssue({
						code: z.ZodIssueCode.custom,
						message: "End time must be after start time",
						path: ["endTime"],
					});
				}
			}
			// 报名截止时间可以晚于活动开始或结束（现场报名后签到），
			// 只要求是合法日期，不再要求早于开始时间
		}
	});

const getEventsSchema = z.object({
	page: z
		.string()
		.transform((val) => Number.parseInt(val) || 1)
		.optional(),
	limit: z
		.string()
		.transform((val) => Number.parseInt(val) || 20)
		.optional(),
	type: z.enum(["MEETUP", "HACKATHON"]).optional(),
	organizationId: z.string().optional().nullable(),
	isOnline: z
		.string()
		.transform((val) => val === "true")
		.optional(),
	isExternalEvent: z
		.string()
		.transform((val) => val === "true")
		.optional(),
	status: z
		.enum([
			"DRAFT",
			"PUBLISHED",
			"REGISTRATION_CLOSED",
			"ONGOING",
			"COMPLETED",
			"CANCELLED",
		])
		.optional(),
	search: z.string().optional(),
	featured: z
		.string()
		.transform((val) => val === "true")
		.optional(),
	startDate: z
		.string()
		.transform((val) => (val ? new Date(val) : undefined))
		.optional(),
	endDate: z
		.string()
		.transform((val) => (val ? new Date(val) : undefined))
		.optional(),
	tags: z
		.string()
		.transform((val) => (val ? val.split(",") : undefined))
		.optional(),
	seriesId: z.string().optional(),
	seriesSlug: z.string().optional(),
	showExpired: z
		.string()
		.transform((val) => val === "true")
		.optional(),
	hostType: z.enum(["organization", "individual", "all"]).optional(),
	// GAP-41：管理场景可见性标记。仅当调用方为该组织管理员/站点管理员时生效，
	// 用于组织管理页获取本组织全部状态（含 DRAFT/CANCELLED/已结束）活动；
	// 游客与默认列表路径完全不传此参数，语义不变。
	adminScope: z.enum(["organization"]).optional(),
});

const copySourcesQuerySchema = z.object({
	limit: z.coerce.number().int().positive().max(50).optional(),
	search: z.string().optional(),
});

const app = new Hono()
	.route("/", registrationsRouter)
	.route("/", eventPhotosRouter)
	.route("/", eventTicketTypesRouter)
	.route("/", eventOrdersRouter)
	.route("/", eventAdminRouter)
	.route("/", eventInvitesRouter)
	.route("/", eventLikesRouter)
	.route("/:eventId/checkin", checkinRouter)
	.route("/:eventId/feedback", feedbackRouter)
	.route("/:eventId/participants", participantsRouter)
	.route("/:eventId/volunteers", volunteersRouter)
	.route("/:eventId/volunteer-admin", volunteerAdminRouter)
	.route("/:eventId/participant-interests", participantInterestsRouter)
	.route("/status", statusRouter);

// Helper function to get event with admin check
async function getEventWithAdminCheck(eventId: string, headers: Headers) {
	// Check if current user is admin of this event
	let isEventAdmin = false;
	try {
		const session = await auth.api.getSession({ headers });

		if (session?.user?.id) {
			const { canManageEvent } = await import("@/features/permissions");
			isEventAdmin = await canManageEvent(eventId, session.user.id);
		}
	} catch (adminCheckError) {
		// Log error but don't fail the request
		console.error("Error checking admin status:", adminCheckError);
	}

	const event = isEventAdmin
		? await getEventById(eventId, { includeAdminData: true })
		: await getEventPublicById(eventId);

	if (!event) {
		return null;
	}

	// PV-ORG-010（T-ORG-V32-03 OR-4）：草稿仅管理者可见——非管理员走 404，
	// 堵住直链/详情接口绕过公开列表 DRAFT 过滤的口子
	if (!isEventAdmin && event.status === "DRAFT") {
		return null;
	}

	return {
		...event,
		isEventAdmin,
	};
}

// GET /api/events/:eventId/my-feedback - Get current user's feedback for an event
app.get("/:eventId/my-feedback", async (c) => {
	try {
		const session = await auth.api.getSession({
			headers: c.req.raw.headers,
		});

		if (!session) {
			return c.json({
				success: true,
				data: null,
			});
		}

		const eventId = c.req.param("eventId");
		const event = await getEventById(eventId, { includeAdminData: false });

		if (!event) {
			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}

		// Get user's feedback for this event
		const feedback = await db.eventFeedback.findUnique({
			where: {
				eventId_userId: {
					eventId: event.id,
					userId: session.user.id,
				},
			},
			include: {
				user: {
					select: {
						id: true,
						name: true,
						image: true,
						username: true,
					},
				},
			},
		});

		return c.json({
			success: true,
			data: feedback,
		});
	} catch (error) {
		console.error("Error fetching user feedback:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch user feedback",
			},
			500,
		);
	}
});

// GET /api/events - Get events list
app.get("/", zValidator("query", getEventsSchema), async (c) => {
	try {
		const params = c.req.valid("query");

		// GAP-41（T-EVENTS-V31-01）：组织管理场景可见性分支。
		// 仅当显式携带 adminScope=organization 且请求者具备该组织管理权限
		// （org owner/admin 或站点 admin/super_admin）时，绕过默认的
		// 「仅 PUBLISHED 未结束」语义，返回本组织全部状态活动（含
		// DRAFT/CANCELLED/已结束），供组织管理页 tabs 使用。
		// 未携带该参数、未登录或无权限时一律走下方原有查询，游客语义零变化。
		if (params.adminScope === "organization" && params.organizationId) {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});
			const membership = session?.user?.id
				? await getOrganizationMembership(
						params.organizationId,
						session.user.id,
					)
				: null;
			const isOrgManager =
				membership?.role === "admin" ||
				membership?.role === "owner" ||
				session?.user?.role === "admin" ||
				session?.user?.role === "super_admin";

			if (isOrgManager) {
				const safeLimit = Math.min(params.limit ?? 100, 200);
				const where = { organizationId: params.organizationId };
				// 返回 shape 与 lib-server getEvents 对齐（events/total/page/limit），
				// include 与排序沿用其「混合显示」策略（featured 优先，按开始时间倒序）。
				const [events, total] = await Promise.all([
					db.event.findMany({
						where,
						include: {
							organizer: {
								select: {
									id: true,
									name: true,
									image: true,
									username: true,
								},
							},
							organization: {
								select: {
									id: true,
									name: true,
									slug: true,
									logo: true,
								},
							},
							series: {
								select: {
									id: true,
									slug: true,
									title: true,
									description: true,
									coverImage: true,
									logoImage: true,
								},
							},
							photos: {
								select: {
									id: true,
									imageUrl: true,
									caption: true,
								},
								orderBy: {
									createdAt: "asc",
								},
							},
							_count: {
								select: {
									registrations: {
										where: {
											status: {
												in: ["APPROVED", "PENDING"],
											},
										},
									},
								},
							},
						},
						orderBy: [{ featured: "desc" }, { startTime: "desc" }],
						skip: ((params.page ?? 1) - 1) * safeLimit,
						take: safeLimit,
					}),
					db.event.count({ where }),
				]);

				c.header(
					"Cache-Control",
					"no-cache, no-store, must-revalidate, private, max-age=0",
				);
				c.header("Pragma", "no-cache");
				c.header("Expires", "0");
				c.header("Surrogate-Control", "no-store");

				return c.json({
					success: true,
					data: {
						events,
						total,
						page: params.page ?? 1,
						limit: safeLimit,
					},
				});
			}
			// 无权限：不返回管理数据，继续走下方默认查询（游客语义），不泄露草稿/取消数据。
		}

		// GAP-41（T-ORG-V31-01 BE-4/9，合并保留）：组织 owner/admin 未显式指定
		// status 时，路由层直查本组织全状态活动（含 DRAFT/CANCELLED/已结束）。
		// 与上方 adminScope 显式分支并存：显式参数走 adminScope 语义；本分支
		// 兼容组织管理页历史调用方式（仅带 organizationId、无 status）。
		// 游客与无权限者不进任何分支，默认语义零变化。
		{
			const organizationId =
				params.organizationId === null
					? undefined
					: params.organizationId;

			if (organizationId && !params.status) {
				const session = await auth.api.getSession({
					headers: c.req.raw.headers,
				});

				if (session) {
					const adminMember = await db.member.findFirst({
						where: {
							organizationId,
							userId: session.user.id,
							role: { in: ["owner", "admin"] },
						},
						select: { id: true },
					});

					if (adminMember) {
						const page = params.page ?? 1;
						const limit = params.limit ?? 20;
						const where = { organizationId };
						const [events, total] = await Promise.all([
							db.event.findMany({
								where,
								include: {
									organization: {
										select: {
											id: true,
											name: true,
											slug: true,
											logo: true,
										},
									},
									_count: {
										select: {
											registrations: {
												where: {
													status: {
														in: [
															"APPROVED",
															"PENDING",
														],
													},
												},
											},
										},
									},
								},
								orderBy: [{ startTime: "desc" }],
								skip: (page - 1) * limit,
								take: limit,
							}),
							db.event.count({ where }),
						]);

						return c.json({
							success: true,
							data: {
								events: events.map((event) => ({
									...event,
									organization: event.organization
										? {
												...event.organization,
												logo: getPublicStorageUrl(
													event.organization.logo,
												),
											}
										: null,
								})),
								pagination: {
									page,
									limit,
									total,
									totalPages: Math.ceil(total / limit),
								},
							},
						});
					}
				}
			}
		}

		// PV-ORG-012（T-ORG-V32-03 OR-4）：组织公开活动 tab「显示所有活动」补
		// COMPLETED。lib getEvents 把 status=COMPLETED 翻译成 where.status=
		// "PUBLISHED"（packages 禁改），DB status=COMPLETED 的已完结活动经
		// 默认路径永远查不到。路由层直查：organizationId + showExpired=true
		// 且未显式要求其他状态时，公开语义 = PUBLISHED + COMPLETED（草稿/
		// 取消仍不可见），include 与上方管理分支同口径，返回 shape 与组织页
		// 组件读取的 events/total 对齐。
		{
			const organizationId =
				params.organizationId === null
					? undefined
					: params.organizationId;

			if (
				organizationId &&
				params.showExpired === true &&
				(!params.status || params.status === "PUBLISHED")
			) {
				const page = params.page ?? 1;
				const safeLimit = Math.min(params.limit ?? 20, 200);
				const where: Prisma.EventWhereInput = {
					organizationId,
					status: { in: ["PUBLISHED", "COMPLETED"] },
				};
				const [events, total] = await Promise.all([
					db.event.findMany({
						where,
						include: {
							organizer: {
								select: {
									id: true,
									name: true,
									image: true,
									username: true,
								},
							},
							organization: {
								select: {
									id: true,
									name: true,
									slug: true,
									logo: true,
								},
							},
							_count: {
								select: {
									registrations: {
										where: {
											status: {
												in: ["APPROVED", "PENDING"],
											},
										},
									},
								},
							},
						},
						orderBy: [{ featured: "desc" }, { startTime: "desc" }],
						skip: (page - 1) * safeLimit,
						take: safeLimit,
					}),
					db.event.count({ where }),
				]);

				return c.json({
					success: true,
					data: {
						events: events.map((event) => ({
							...event,
							organization: event.organization
								? {
										...event.organization,
										logo: getPublicStorageUrl(
											event.organization.logo,
										),
									}
								: null,
						})),
						total,
						page,
						limit: safeLimit,
					},
				});
			}
		}

		// EVT-VIS-R1（B 票）：公开主列表「进行中/已完结」活动消失修复。
		// 背景：活动在管理端状态机里流转为 ONGOING/COMPLETED/REGISTRATION_CLOSED
		// 之后，公开主列表（前端恒传 status=PUBLISHED&showExpired=true&limit=100）
		// 立即查不到它们。根因在 lib getEvents 的 status 翻译层
		// （packages/lib-server/src/database/prisma/queries/events.ts）把任何传入
		// status 恒译成 where.status="PUBLISHED"，packages/** 禁改，故仿
		// PV-ORG-012（上方组织页分支）先例在路由层直查绕行。
		// 触发条件刻意收窄为「无 organizationId + showExpired=true + status 缺省
		// 或 PUBLISHED」，只命中公开主列表的调用形状：组织页分支（带
		// organizationId）与上方管理分支（adminScope / 仅 organizationId）不受
		// 影响；不带 showExpired 的其他调用点仍走下方 lib 默认路径。
		// 查询口径放行 PUBLISHED/REGISTRATION_CLOSED/ONGOING/COMPLETED：
		// EventStatus 全集为 DRAFT/PUBLISHED/REGISTRATION_CLOSED/ONGOING/
		// COMPLETED/CANCELLED，DRAFT（未发布）与 CANCELLED（已取消）继续排除；
		// REGISTRATION_CLOSED 一并放行的裁决依据是它只收口报名口径，活动本身
		// 仍对公众可见，与 ONGOING 同属「公开可见生命周期」。
		// showExpired 语义保持：本分支不做时间窗过滤，未流转但已过期的
		// PUBLISHED 依旧返回，由前端自行派生「已结束」。
		{
			const organizationId =
				params.organizationId === null
					? undefined
					: params.organizationId;

			if (
				!organizationId &&
				params.showExpired === true &&
				(!params.status || params.status === "PUBLISHED")
			) {
				const page = params.page ?? 1;
				const safeLimit = Math.min(params.limit ?? 20, 200);
				// 附加 filter 构造方式与 lib getEvents 对齐（type / search 的
				// insensitive contains OR / tags hasSome / hostType 归属过滤），
				// 当前公开主列表只传 limit，其余 undefined 不改变行为。
				const where: Prisma.EventWhereInput = {
					status: {
						in: [
							"PUBLISHED",
							"REGISTRATION_CLOSED",
							"ONGOING",
							"COMPLETED",
						],
					},
					...(params.type && { type: params.type }),
					...(params.search && {
						OR: [
							{
								title: {
									contains: params.search,
									mode: "insensitive",
								},
							},
							{
								shortDescription: {
									contains: params.search,
									mode: "insensitive",
								},
							},
							{
								address: {
									contains: params.search,
									mode: "insensitive",
								},
							},
						],
					}),
					...(params.tags &&
						params.tags.length > 0 && {
							tags: {
								hasSome: params.tags,
							},
						}),
					...(params.hostType === "organization" && {
						organizationId: { not: null },
					}),
					...(params.hostType === "individual" && {
						organizationId: null,
					}),
				};
				const [events, total] = await Promise.all([
					db.event.findMany({
						where,
						include: {
							organizer: {
								select: {
									id: true,
									name: true,
									image: true,
									username: true,
								},
							},
							organization: {
								select: {
									id: true,
									name: true,
									slug: true,
									logo: true,
								},
							},
							photos: {
								select: {
									id: true,
									imageUrl: true,
									caption: true,
								},
								orderBy: {
									createdAt: "asc",
								},
							},
							_count: {
								select: {
									registrations: {
										where: {
											status: {
												in: ["APPROVED", "PENDING"],
											},
										},
									},
								},
							},
						},
						// 排序与 PV-ORG-012 一致（featured 优先，按开始时间倒序），
						// 前端有自己的客户端排序派生。
						orderBy: [{ featured: "desc" }, { startTime: "desc" }],
						skip: (page - 1) * safeLimit,
						take: safeLimit,
					}),
					db.event.count({ where }),
				]);

				// 设置强制不缓存的响应头，防止 CDN 缓存
				c.header(
					"Cache-Control",
					"no-cache, no-store, must-revalidate, private, max-age=0",
				);
				c.header("Pragma", "no-cache");
				c.header("Expires", "0");
				c.header("Surrogate-Control", "no-store"); // 用于 EdgeOne 等 CDN

				return c.json({
					success: true,
					data: {
						events: events.map((event) => ({
							...event,
							organization: event.organization
								? {
										...event.organization,
										logo: getPublicStorageUrl(
											event.organization.logo,
										),
									}
								: null,
						})),
						total,
						page,
						limit: safeLimit,
					},
				});
			}
		}

		// Convert null to undefined for organizationId
		const result = await getEvents({
			...params,
			organizationId:
				params.organizationId === null
					? undefined
					: params.organizationId,
			hostType: params.hostType === "all" ? undefined : params.hostType,
		});

		// 设置强制不缓存的响应头，防止 CDN 缓存
		c.header(
			"Cache-Control",
			"no-cache, no-store, must-revalidate, private, max-age=0",
		);
		c.header("Pragma", "no-cache");
		c.header("Expires", "0");
		c.header("Surrogate-Control", "no-store"); // 用于 EdgeOne 等 CDN

		return c.json({
			success: true,
			data: result,
		});
	} catch (error) {
		console.error("Error fetching events:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch events",
			},
			500,
		);
	}
});

// GET /api/events/copy-sources - Get historical events for copying
app.get(
	"/copy-sources",
	zValidator("query", copySourcesQuerySchema),
	async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session) {
				return c.json(
					{
						success: false,
						error: "Authentication required",
					},
					401,
				);
			}

			const user = await db.user.findUnique({
				where: { id: session.user.id },
				select: { membershipLevel: true, role: true },
			});

			if (!user) {
				return c.json(
					{
						success: false,
						error: "User not found",
					},
					404,
				);
			}

			const restrictions = await getVisitorRestrictionsConfig();
			const { allowed, reason } = canUserDoAction(
				{ membershipLevel: user.membershipLevel, role: user.role },
				RestrictedAction.CREATE_EVENT,
				restrictions,
			);

			if (!allowed) {
				return c.json(
					{
						success: false,
						error:
							reason ??
							"创建活动需要成为社区成员，请联系社区负责人！",
					},
					403,
				);
			}

			const { limit, search } = c.req.valid("query");
			const now = new Date();
			const safeLimit = limit ?? 12;

			const where: EventWhereInput = {
				status: { in: ["PUBLISHED", "COMPLETED"] },
				endTime: { lt: now },
				...(search && {
					OR: [
						{ title: { contains: search, mode: "insensitive" } },
						{
							shortDescription: {
								contains: search,
								mode: "insensitive",
							},
						},
					],
				}),
			};

			const events = await db.event.findMany({
				where,
				orderBy: { endTime: "desc" },
				take: Math.min(safeLimit, 50),
				select: {
					id: true,
					title: true,
					shortDescription: true,
					type: true,
					startTime: true,
					endTime: true,
					coverImage: true,
					organizer: {
						select: {
							id: true,
							name: true,
							image: true,
							username: true,
						},
					},
					organization: {
						select: {
							id: true,
							name: true,
							slug: true,
							logo: true,
						},
					},
				},
			});

			return c.json({
				success: true,
				data: events,
			});
		} catch (error) {
			console.error("Error fetching copy sources:", error);
			return c.json(
				{
					success: false,
					error: "Failed to fetch copy sources",
				},
				500,
			);
		}
	},
);

// GET /api/events/copy-sources/:id - Get a historical event for copying
app.get("/copy-sources/:id", async (c) => {
	try {
		const session = await auth.api.getSession({
			headers: c.req.raw.headers,
		});

		if (!session) {
			return c.json(
				{
					success: false,
					error: "Authentication required",
				},
				401,
			);
		}

		const user = await db.user.findUnique({
			where: { id: session.user.id },
			select: { membershipLevel: true, role: true },
		});

		if (!user) {
			return c.json(
				{
					success: false,
					error: "User not found",
				},
				404,
			);
		}

		const restrictions = await getVisitorRestrictionsConfig();
		const { allowed, reason } = canUserDoAction(
			{ membershipLevel: user.membershipLevel, role: user.role },
			RestrictedAction.CREATE_EVENT,
			restrictions,
		);

		if (!allowed) {
			return c.json(
				{
					success: false,
					error:
						reason ??
						"创建活动需要成为社区成员，请联系社区负责人！",
				},
				403,
			);
		}

		const eventId = c.req.param("id");
		const now = new Date();

		const event = await db.event.findUnique({
			where: { id: eventId },
			select: {
				id: true,
				title: true,
				richContent: true,
				shortDescription: true,
				contentImages: true,
				type: true,
				status: true,
				startTime: true,
				endTime: true,
				isOnline: true,
				address: true,
				onlineUrl: true,
				isExternalEvent: true,
				externalUrl: true,
				maxAttendees: true,
				registrationDeadline: true,
				requireApproval: true,
				registrationSuccessInfo: true,
				registrationSuccessImage: true,
				registrationPendingInfo: true,
				registrationPendingImage: true,
				coverImage: true,
				tags: true,
				organizationId: true,
				seriesId: true,
				requireProjectSubmission: true,
				submissionsEnabled: true,
				askDigitalCardConsent: true,
				registrationFieldConfig: true,
				submissionFormConfig: true,
				hackathonConfig: true,
				questions: {
					orderBy: { order: "asc" },
					select: {
						id: true,
						question: true,
						description: true,
						type: true,
						options: true,
						required: true,
						order: true,
					},
				},
				ticketTypes: {
					where: { isActive: true },
					orderBy: { sortOrder: "asc" },
					select: {
						name: true,
						description: true,
						price: true,
						maxQuantity: true,
						sortOrder: true,
					},
				},
				volunteerRoles: {
					orderBy: { createdAt: "asc" },
					select: {
						volunteerRoleId: true,
						recruitCount: true,
						description: true,
						requireApproval: true,
						volunteerRole: {
							select: {
								id: true,
								name: true,
								description: true,
							},
						},
					},
				},
			},
		});

		if (!event) {
			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}

		if (
			!["PUBLISHED", "COMPLETED"].includes(event.status) ||
			event.endTime >= now
		) {
			return c.json(
				{
					success: false,
					error: "Event is not eligible for copying",
				},
				403,
			);
		}

		const { status, ...copyEvent } = event;

		return c.json({
			success: true,
			data: copyEvent,
		});
	} catch (error) {
		console.error("Error fetching copy source:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch copy source",
			},
			500,
		);
	}
});

// POST /api/events - Create new event (requires authentication)
app.post("/", async (c) => {
	try {
		// T-EV3-A11N-01：鉴权先于 body 解析。原先先 safeParse 后鉴权，匿名带
		// 残缺 payload 会得到 400 Validation failed，鉴权语义被校验错误遮蔽
		//（集成 QV d511b8c「顺序问题」）；对齐本文件其他 handler，匿名一律 401。
		const authContext = await resolveEventCreatorAuth(c.req.raw.headers);

		if (authContext === "invalid-token") {
			return c.json(
				{
					success: false,
					error: "Invalid or expired events token",
				},
				401,
			);
		}

		if (!authContext) {
			return c.json(
				{
					success: false,
					error: "Authentication required",
				},
				401,
			);
		}

		// Manual validation with better error handling
		const body = await c.req.json();

		const validationResult = eventSchema.safeParse(body);

		if (!validationResult.success) {
			console.error("Validation failed:", validationResult.error);
			return c.json(
				{
					success: false,
					error: "Validation failed",
					details: validationResult.error.issues,
				},
				400,
			);
		}

		if (authContext.type === "token") {
			try {
				enforceEventsTokenRateLimit(authContext.tokenId);
			} catch (error) {
				if (error instanceof EventsTokenRateLimitError) {
					return c.json(
						{
							success: false,
							error: "Events token rate limit exceeded",
						},
						429,
						{
							"Retry-After": error.retryAfter.toString(),
						},
					);
				}
				throw error;
			}
		}

		const eligibility = await getEventCreationEligibility(
			authContext.userId,
		);

		if (!eligibility.allowed) {
			return c.json(
				{
					success: false,
					error:
						eligibility.reason ??
						"创建活动需要成为社区成员，请联系社区负责人！",
				},
				eligibility.status as ContentfulStatusCode,
			);
		}

		const actingUserId = authContext.userId;

		const data = validationResult.data;

		// T-EV2-03: DRAFT 允许缺省富文本与时间。DB 列 startTime/endTime 为
		// NOT NULL，缺失/非法时兜底「下个整点起 2 小时」（与前端
		// getDefaultEventTimes 口径一致）；richContent 空串落库为空串。
		// PUBLISHED 路径 superRefine 已保证字段齐全，兜底值不会被用到。
		const draftFallbackStart = (() => {
			const start = new Date();
			start.setHours(start.getHours() + 1, 0, 0, 0);
			return start;
		})();
		const draftFallbackEnd = (() => {
			const end = new Date(draftFallbackStart);
			end.setHours(draftFallbackStart.getHours() + 2);
			return end;
		})();
		const asValidDateOr = (
			value: Date | undefined,
			fallback: Date,
		): Date =>
			value !== undefined && !Number.isNaN(value.getTime())
				? value
				: fallback;

		const normalizedData = {
			...data,
			richContent: data.richContent ?? "",
			startTime: asValidDateOr(data.startTime, draftFallbackStart),
			endTime: asValidDateOr(data.endTime, draftFallbackEnd),
		};
		const creatorUser =
			authContext.type === "session"
				? authContext.session.user
				: undefined;
		if (!isAdmin(creatorUser)) {
			normalizedData.featured = false;
		}

		// 内容安全审核（DRAFT 空描述以 undefined 传入，审核侧跳过空内容）
		const moderationResult = await validateEventContent({
			title: normalizedData.title,
			shortDescription: normalizedData.shortDescription,
			richContent: normalizedData.richContent || undefined,
		});

		if (!moderationResult.isValid) {
			console.warn("Event creation content moderation failed:", {
				eventData: {
					title: data.title,
				},
				errors: moderationResult.errors,
				userId: actingUserId,
			});
			return c.json(
				{
					success: false,
					error: "内容审核未通过",
					details: moderationResult.errors,
				},
				400,
			);
		}

		const imageFieldsForCreate: Array<{
			value?: string;
			name: string;
		}> = [
			{ value: data.coverImage, name: "event_cover_image" },
			{
				value: data.registrationSuccessImage,
				name: "event_registration_success_image",
			},
			{
				value: data.registrationPendingImage,
				name: "event_registration_pending_image",
			},
			{
				value: data.volunteerWechatQrCode,
				name: "event_volunteer_wechat_qrcode",
			},
		];

		for (const field of imageFieldsForCreate) {
			if (!field.value) continue;
			const moderation = await ensureImageSafe(field.value, "content", {
				skipIfEmpty: true,
			});
			if (!moderation.isApproved) {
				console.warn("Event creation image moderation failed", {
					userId: actingUserId,
					field: field.name,
					value: field.value,
					result: moderation.result,
				});
				return c.json(
					{
						success: false,
						error: moderation.reason ?? "活动图片未通过审核",
					},
					400,
				);
			}
		}

		// Normalize organizationId: collapse null/empty values so Prisma sees undefined
		const cleanedData = {
			...normalizedData,
			organizationId:
				normalizedData.organizationId === null ||
				normalizedData.organizationId === ""
					? undefined
					: normalizedData.organizationId,
			seriesId:
				normalizedData.seriesId === null ||
				normalizedData.seriesId === ""
					? undefined
					: normalizedData.seriesId,
		};

		// HH-ITER-R1-A2：投稿截止兜底——create 未显式配置时默认
		// 「endTime 当日 23:59:59」（报名截止不再兼任投稿截止；
		// endTime 在上方已做 DRAFT 兜底，此处必为有效 Date）
		if (
			cleanedData.projectSubmissionDeadline === undefined &&
			cleanedData.endTime instanceof Date &&
			!Number.isNaN(cleanedData.endTime.getTime())
		) {
			cleanedData.projectSubmissionDeadline =
				resolveDefaultProjectSubmissionDeadline(cleanedData.endTime);
		}

		const {
			hackathonConfig,
			submissionFormConfig,
			registrationFieldConfig,
			...restEventData
		} = cleanedData;

		if (!restEventData.coverImage) {
			const fallbackTemplate = getRandomTemplate(
				restEventData.type?.toLowerCase(),
			);
			restEventData.coverImage = fallbackTemplate.url;
		}

		// If organizationId is provided, verify context
		if (restEventData.organizationId) {
			if (authContext.type === "token") {
				return c.json(
					{
						success: false,
						error: "Events tokens can only create personal events. Remove organizationId from the payload.",
					},
					400,
				);
			}

			const membership = await getOrganizationMembership(
				restEventData.organizationId,
				actingUserId,
			);
			if (!membership) {
				return c.json(
					{
						success: false,
						error: "You don't have permission to create events for this organization",
					},
					403,
				);
			}
		}

		const seriesValidation = await validateSeriesAssociationForEvent({
			seriesId: restEventData.seriesId,
			organizerId: actingUserId,
			organizationId: restEventData.organizationId,
		});
		if (!seriesValidation.ok) {
			return c.json(
				{
					success: false,
					error: seriesValidation.error,
				},
				400,
			);
		}

		const normalizedHackathonConfig =
			restEventData.type === "HACKATHON"
				? withHackathonConfigDefaults(hackathonConfig, {
						changedBy: actingUserId,
					})
				: undefined;
		const normalizedSubmissionFormConfig =
			submissionFormConfig !== undefined
				? (submissionFormConfig as any)
				: undefined;

		const requestedSubmissionsEnabled = restEventData.submissionsEnabled;
		const submissionsEnabled = restEventData.requireProjectSubmission
			? true
			: (requestedSubmissionsEnabled ??
				(restEventData.type === "HACKATHON" ? true : undefined));

		const { submissionsEnabled: _ignored, ...restEventDataWithoutPlugin } =
			restEventData;

		const event = await createEvent({
			...restEventDataWithoutPlugin,
			submissionsEnabled,
			organizerId: actingUserId,
			registrationFieldConfig: registrationFieldConfig as any,
			submissionFormConfig: normalizedSubmissionFormConfig,
			hackathonConfig:
				restEventData.type === "HACKATHON" && normalizedHackathonConfig
					? (normalizedHackathonConfig as any)
					: undefined,
		});

		if (event.status === "PUBLISHED") {
			const hostContext = await resolveEventHostContext(event);
			const excludeUserIds = Array.from(
				new Set([actingUserId, event.organizerId].filter(Boolean)),
			);

			// EVT-CREATE-R1：通知改后台执行——原 await 同步等全部订阅者邮件
			// （notifyHost 内部 Promise.allSettled），生产邮件 provider 走境外
			// Plunk 且 fetch 无超时，订阅者邮件慢/不通时创建响应被拖到网关
			// 超时，用户侧表现为「无法创建活动」（活动实际已落库，重复提交
			// 产生重复活动）。落库成功即返回；通知失败只记日志不影响主流程。
			void notifyHostSubscribersOfNewEvent({
				event,
				hostName: hostContext.hostName,
				organizationId: hostContext.organizationId,
				hostUserId: hostContext.hostUserId,
				excludeUserIds,
			}).catch((error) => {
				console.error(
					"Background notify host subscribers failed:",
					error,
				);
			});

			void notifySeriesSubscribersOfNewEvent({
				event,
				seriesId: event.seriesId,
				excludeUserIds,
			}).catch((error) => {
				console.error(
					"Background notify series subscribers failed:",
					error,
				);
			});
		}

		if (authContext.type === "token") {
			const metadata = getRequestClientMetadata(c.req.raw);
			await recordEventsTokenUsage({
				tokenId: authContext.tokenId,
				ipAddress: metadata.ipAddress,
				userAgent: metadata.userAgent,
			});
		}

		const eventUrl = generateEventUrl(event.shortId || event.id);
		return c.json({
			success: true,
			data: {
				...event,
				eventUrl,
			},
		});
	} catch (error) {
		console.error("Error creating event:", error);

		// Better error handling for Zod validation errors
		if (error instanceof Error) {
			return c.json(
				{
					success: false,
					error: error.message,
				},
				500,
			);
		}

		// Handle unknown errors
		return c.json(
			{
				success: false,
				error: "Failed to create event",
			},
			500,
		);
	}
});

// GET /api/events/organizations - Get organizations for events filtering
app.get("/organizations", async (c) => {
	try {
		const organizations = await db.organization.findMany({
			where: {
				isPublic: true,
				events: {
					some: {
						status: "PUBLISHED",
					},
				},
			},
			select: {
				id: true,
				name: true,
				slug: true,
				logo: true,
			},
			orderBy: {
				name: "asc",
			},
		});

		return c.json({
			success: true,
			data: {
				organizations,
			},
		});
	} catch (error) {
		console.error("Error fetching organizations:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch organizations",
			},
			500,
		);
	}
});

// GET /api/events/:id - Get event by ID
app.get("/:id", async (c) => {
	try {
		const id = c.req.param("id");
		const eventWithAdminCheck = await getEventWithAdminCheck(
			id,
			c.req.raw.headers,
		);

		if (!eventWithAdminCheck) {
			// Check if this is a browser request (not an API call)
			const acceptHeader = c.req.header("Accept") || "";
			const userAgent = c.req.header("User-Agent") || "";
			const isBrowserRequest =
				acceptHeader.includes("text/html") ||
				userAgent.includes("Mozilla");

			if (isBrowserRequest) {
				// Redirect to the correct page route which will show proper 404 page
				const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
				const redirectUrl = appUrl
					? `${appUrl}/events/${id}`
					: `/events/${id}`;
				return c.redirect(redirectUrl, 302);
			}

			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}

		// T-EV2-04: 详情响应强制不缓存，防止编辑后 HTTP/CDN 层回旧值（与列表 GET / 对齐）
		c.header(
			"Cache-Control",
			"no-cache, no-store, must-revalidate, private, max-age=0",
		);
		c.header("Pragma", "no-cache");
		c.header("Expires", "0");
		c.header("Surrogate-Control", "no-store"); // 用于 EdgeOne 等 CDN

		return c.json({
			success: true,
			data: eventWithAdminCheck,
		});
	} catch (error) {
		console.error("Error fetching event:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch event",
			},
			500,
		);
	}
});

// GET /api/events/:id/detail - Alias for event by ID (for backward compatibility)
app.get("/:id/detail", async (c) => {
	try {
		const id = c.req.param("id");
		const eventWithAdminCheck = await getEventWithAdminCheck(
			id,
			c.req.raw.headers,
		);

		if (!eventWithAdminCheck) {
			// Check if this is a browser request (not an API call)
			const acceptHeader = c.req.header("Accept") || "";
			const userAgent = c.req.header("User-Agent") || "";
			const isBrowserRequest =
				acceptHeader.includes("text/html") ||
				userAgent.includes("Mozilla");

			if (isBrowserRequest) {
				// Redirect to the correct page route which will show proper 404 page
				const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
				const redirectUrl = appUrl
					? `${appUrl}/events/${id}`
					: `/events/${id}`;
				return c.redirect(redirectUrl, 302);
			}

			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}

		// T-EV2-04: 详情别名响应同样强制不缓存（与 GET /:id 对齐）
		c.header(
			"Cache-Control",
			"no-cache, no-store, must-revalidate, private, max-age=0",
		);
		c.header("Pragma", "no-cache");
		c.header("Expires", "0");
		c.header("Surrogate-Control", "no-store"); // 用于 EdgeOne 等 CDN

		return c.json({
			success: true,
			data: eventWithAdminCheck,
		});
	} catch (error) {
		console.error("Error fetching event:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch event",
			},
			500,
		);
	}
});

// POST /api/events/:id/view - Increment event view count (without returning full payload)
app.post("/:id/view", async (c) => {
	try {
		const id = c.req.param("id");
		const event = await getEventById(id);

		if (!event) {
			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}
		const updatedEvent = await incrementEventViewCount(id);

		return c.json({
			success: true,
			data: {
				viewCount: updatedEvent.viewCount,
			},
		});
	} catch (error) {
		console.error("Error incrementing event view count:", error);
		return c.json(
			{
				success: false,
				error: "Failed to increment view count",
			},
			500,
		);
	}
});

// PUT /api/events/:id - Update event (requires authentication and ownership)
app.put("/:id", zValidator("json", updateEventSchema), async (c) => {
	try {
		const session = await auth.api.getSession({
			headers: c.req.raw.headers,
		});

		if (!session) {
			return c.json(
				{
					success: false,
					error: "Authentication required",
				},
				401,
			);
		}

		const id = c.req.param("id");
		const data = c.req.valid("json");

		// 内容安全审核（DRAFT 空描述以 undefined 传入，审核侧跳过空内容）
		const moderationResult = await validateEventContent({
			title: data.title,
			richContent: data.richContent || undefined,
			shortDescription: data.shortDescription,
		});

		if (!moderationResult.isValid) {
			console.warn("Event update content moderation failed:", {
				eventId: id,
				eventData: {
					title: data.title,
				},
				errors: moderationResult.errors,
				userId: session.user.id,
			});
			return c.json(
				{
					success: false,
					error: "内容审核未通过",
					details: moderationResult.errors,
				},
				400,
			);
		}

		// Normalize organizationId: keep explicit nulls so hosts can be cleared, but drop empty strings
		const cleanedData = {
			...data,
			organizationId:
				data.organizationId === "" ? null : data.organizationId,
			seriesId: data.seriesId === "" ? null : data.seriesId,
		};

		const {
			hackathonConfig,
			submissionFormConfig,
			registrationFieldConfig,
			...restUpdateData
		} = cleanedData;

		const imageFieldsForUpdate: Array<{
			value?: string;
			name: string;
		}> = [
			{ value: cleanedData.coverImage, name: "event_cover_image" },
			{
				value: cleanedData.registrationSuccessImage,
				name: "event_registration_success_image",
			},
			{
				value: cleanedData.registrationPendingImage,
				name: "event_registration_pending_image",
			},
			{
				value: cleanedData.volunteerWechatQrCode,
				name: "event_volunteer_wechat_qrcode",
			},
		];

		for (const field of imageFieldsForUpdate) {
			if (field.value === undefined) continue;
			const moderation = await ensureImageSafe(field.value, "content", {
				skipIfEmpty: true,
			});
			if (!moderation.isApproved) {
				console.warn("Event update image moderation failed", {
					userId: session.user.id,
					eventId: id,
					field: field.name,
					value: field.value,
					result: moderation.result,
				});
				return c.json(
					{
						success: false,
						error: moderation.reason ?? "活动图片未通过审核",
					},
					400,
				);
			}
		}

		// Check if user owns the event
		const existingEvent = await getEventById(id);
		if (!existingEvent) {
			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}

		// Time integrity across partial updates: merge payload times with the
		// persisted values so one-sided updates cannot persist an inverted
		// range (VFY-EVENTS-03).
		// T-EV2-03: 生效状态为 DRAFT（payload status 优先，缺省沿用库内状态）
		// 时跳过成对校验，草稿保存不被时间完整性卡住。
		const effectiveStatus = data.status ?? existingEvent.status;
		if (effectiveStatus !== "DRAFT") {
			const nextStartTime = data.startTime ?? existingEvent.startTime;
			const nextEndTime = data.endTime ?? existingEvent.endTime;
			if (nextStartTime && nextEndTime && nextEndTime <= nextStartTime) {
				return c.json(
					{
						success: false,
						error: "End time must be after start time",
						code: "INVALID_EVENT_TIME_RANGE",
					},
					400,
				);
			}
			// EVT-CHECKIN-R1-A2：报名截止不与活动开始/结束比较（fa793f0f 口径：
			// deadline 可晚于活动开始或结束，创建侧已放行，更新侧对齐）；
			// 设为过去时刻 = 立即关闭报名，属合法运营操作，勿当 bug 加回比较闸。
		}

		// Check if user has permission to update this event
		// Use canManageEvent function which checks all permission types:
		// 1. Event creator
		// 2. Event admins with canEditEvent permission
		// 3. Organization owners/admins
		const { canManageEvent } = await import("@/features/permissions");
		const hasPermission = await canManageEvent(id, session.user.id);

		if (!hasPermission) {
			return c.json(
				{
					success: false,
					error: "Not authorized to update this event",
				},
				403,
			);
		}

		// DEF-EVENTS-006（B2）：状态迁移守卫——非法迁移一律 400（终态不可再生效）
		if (
			restUpdateData.status !== undefined &&
			restUpdateData.status !== existingEvent.status &&
			!(
				ALLOWED_EVENT_STATUS_TRANSITIONS[existingEvent.status] ?? []
			).includes(restUpdateData.status)
		) {
			return c.json(
				{
					success: false,
					error: `不允许的活动状态迁移：${existingEvent.status} → ${restUpdateData.status}`,
					code: "INVALID_STATUS_TRANSITION",
				},
				400,
			);
		}

		if (!isAdmin(session.user) && restUpdateData.featured !== undefined) {
			restUpdateData.featured = false;
		}

		// If updating organizationId, verify user has access to the new organization
		if (
			restUpdateData.organizationId &&
			restUpdateData.organizationId !== existingEvent.organizationId
		) {
			const membership = await getOrganizationMembership(
				restUpdateData.organizationId,
				session.user.id,
			);
			if (!membership) {
				return c.json(
					{
						success: false,
						error: "You don't have permission to move this event to the specified organization",
					},
					403,
				);
			}
		}

		const nextOrganizationId =
			restUpdateData.organizationId !== undefined
				? restUpdateData.organizationId
				: existingEvent.organizationId;
		const nextSeriesId =
			restUpdateData.seriesId !== undefined
				? restUpdateData.seriesId
				: existingEvent.seriesId;

		const seriesValidation = await validateSeriesAssociationForEvent({
			seriesId: nextSeriesId,
			organizerId: existingEvent.organizerId,
			organizationId: nextOrganizationId,
		});
		if (!seriesValidation.ok) {
			return c.json(
				{
					success: false,
					error: seriesValidation.error,
				},
				400,
			);
		}

		const targetType = restUpdateData.type ?? existingEvent.type;
		const typeChangedToHackathon =
			existingEvent.type !== "HACKATHON" && targetType === "HACKATHON";
		const hackathonControlDefaults = typeChangedToHackathon
			? {
					// When switching an existing event into hackathon mode, default submissions/voting to open
					submissionsOpen: true,
					votingOpen: true,
				}
			: undefined;
		const normalizedHackathonConfig =
			hackathonConfig !== undefined
				? targetType === "HACKATHON"
					? withHackathonConfigDefaults(hackathonConfig, {
							changedBy: session.user.id,
						})
					: null
				: undefined;
		const normalizedSubmissionFormConfig =
			submissionFormConfig !== undefined
				? (submissionFormConfig as any)
				: undefined;

		const nextRequireProjectSubmission =
			restUpdateData.requireProjectSubmission ??
			existingEvent.requireProjectSubmission;
		const requestedSubmissionsEnabled = restUpdateData.submissionsEnabled;
		const submissionsEnabled = nextRequireProjectSubmission
			? true
			: (requestedSubmissionsEnabled ??
				(typeChangedToHackathon ? true : undefined));
		// 存量非 HACKATHON 活动唯一可达开闸路径：组织者显式开启作品提交时同步打开投稿闸门
		// （DEF-EVENTS-004 后 submissionsOpen 已可直接显式传，显式值优先于该隐式联动）
		const submissionsGateDefaults =
			requestedSubmissionsEnabled === true &&
			restUpdateData.submissionsOpen === undefined
				? { submissionsOpen: true }
				: undefined;

		const { submissionsEnabled: _ignored, ...restUpdateDataWithoutPlugin } =
			restUpdateData;

		const updatedEvent = await updateEvent(id, {
			...restUpdateDataWithoutPlugin,
			...(submissionsEnabled !== undefined && { submissionsEnabled }),
			...(registrationFieldConfig !== undefined && {
				registrationFieldConfig: registrationFieldConfig as any,
			}),
			...(hackathonControlDefaults ?? {}),
			...(submissionsGateDefaults ?? {}),
			...(normalizedHackathonConfig !== undefined && {
				hackathonConfig:
					normalizedHackathonConfig === null
						? null
						: (normalizedHackathonConfig as any),
			}),
			...(normalizedSubmissionFormConfig !== undefined && {
				submissionFormConfig: normalizedSubmissionFormConfig,
			}),
		});

		const updatedStartTime =
			restUpdateData.startTime ?? existingEvent.startTime;
		const startTimeChanged =
			restUpdateData.startTime !== undefined &&
			existingEvent.startTime.getTime() !==
				restUpdateData.startTime.getTime();
		const isOnlineChanged =
			restUpdateData.isOnline !== undefined &&
			restUpdateData.isOnline !== existingEvent.isOnline;
		const addressChanged =
			restUpdateData.address !== undefined &&
			restUpdateData.address !== existingEvent.address;
		const onlineUrlChanged =
			restUpdateData.onlineUrl !== undefined &&
			restUpdateData.onlineUrl !== existingEvent.onlineUrl;
		const locationChanged =
			isOnlineChanged || addressChanged || onlineUrlChanged;
		const statusChangedToCancelled =
			restUpdateData.status === "CANCELLED" &&
			existingEvent.status !== "CANCELLED";
		const statusChangedToPublished =
			restUpdateData.status === "PUBLISHED" &&
			existingEvent.status !== "PUBLISHED";

		// 检查是否有时间变更，如果有则通知已报名用户
		if (startTimeChanged) {
			try {
				// 获取已报名的用户列表
				const registrations = await db.eventRegistration.findMany({
					where: {
						eventId: id,
						status: { in: ["APPROVED", "WAITLISTED"] },
					},
					select: { userId: true },
				});

				if (registrations.length > 0) {
					const userIds = registrations.map((reg) => reg.userId);
					await NotificationService.notifyEventTimeChange(
						userIds,
						id,
						updatedEvent.title,
						updatedStartTime,
					);
				}
			} catch (notificationError) {
				console.error(
					"Error sending event time change notification:",
					notificationError,
				);
				// 通知发送失败不影响活动更新
			}
		}

		const shouldSendUpdateEmail =
			startTimeChanged || locationChanged || statusChangedToCancelled;

		if (shouldSendUpdateEmail) {
			try {
				const { recipients } = await getEventEmailRecipients(id);
				if (recipients.length > 0) {
					const updateMessageParts: LocalizedMessage[] = [];

					if (statusChangedToCancelled) {
						updateMessageParts.push(
							buildBilingualMessage(
								"活动已取消，请留意后续通知。",
								"The event has been cancelled. Please stay tuned for updates.",
							),
						);
					} else {
						if (startTimeChanged) {
							const newTimeZh = formatEventDateForLocale(
								new Date(updatedStartTime),
								"zh",
							);
							const newTimeEn = formatEventDateForLocale(
								new Date(updatedStartTime),
								"en",
							);
							const oldTimeZh = formatEventDateForLocale(
								existingEvent.startTime,
								"zh",
							);
							const oldTimeEn = formatEventDateForLocale(
								existingEvent.startTime,
								"en",
							);
							updateMessageParts.push(
								buildBilingualMessage(
									`活动时间更新为 ${newTimeZh}（原时间：${oldTimeZh}）`,
									`The event time has been updated to ${newTimeEn} (previously ${oldTimeEn}).`,
								),
							);
						}

						if (locationChanged) {
							const newLocation =
								formatEventLocationDisplay(updatedEvent);
							const oldLocation =
								formatEventLocationDisplay(existingEvent);
							updateMessageParts.push(
								buildBilingualMessage(
									`活动地点更新为 ${newLocation.zh}（原地点：${oldLocation.zh}）`,
									`The event location has been updated to ${newLocation.en} (previously ${oldLocation.en}).`,
								),
							);
						}
					}

					if (updateMessageParts.length > 0) {
						const updateType = statusChangedToCancelled
							? "CANCELLED"
							: startTimeChanged && !locationChanged
								? "TIME_CHANGE"
								: locationChanged && !startTimeChanged
									? "LOCATION_CHANGE"
									: "GENERAL_UPDATE";
						const eventLocationDisplay =
							formatEventLocationDisplay(updatedEvent);

						await Promise.all(
							recipients.map((recipient) => {
								const locale = inferLocaleCode(
									recipient.locale,
								);
								const eventUrl = generateEventUrl(
									updatedEvent.shortId || updatedEvent.id,
									locale,
								);
								const updateDetails = formatLocalizedMessages(
									locale,
									updateMessageParts,
								);
								return sendEventUpdate({
									eventTitle: updatedEvent.title,
									eventDate: formatEventDateForLocale(
										new Date(updatedStartTime),
										locale,
									),
									eventLocation:
										locale === "en"
											? eventLocationDisplay.en
											: eventLocationDisplay.zh,
									eventUrl,
									userName: recipient.name,
									userEmail: recipient.email,
									updateType,
									updateDetails,
									locale,
								});
							}),
						);
					}
				}
			} catch (emailError) {
				console.error("Error sending event update emails:", emailError);
			}
		}

		if (statusChangedToPublished) {
			const hostContext = await resolveEventHostContext(updatedEvent);
			const excludeUserIds = Array.from(
				new Set(
					[session.user.id, updatedEvent.organizerId].filter(Boolean),
				),
			);
			await notifyHostSubscribersOfNewEvent({
				event: updatedEvent,
				hostName: hostContext.hostName,
				organizationId: hostContext.organizationId,
				hostUserId: hostContext.hostUserId,
				excludeUserIds,
			});
			await notifySeriesSubscribersOfNewEvent({
				event: updatedEvent,
				seriesId: updatedEvent.seriesId,
				excludeUserIds,
			});
		}

		return c.json({
			success: true,
			data: updatedEvent,
		});
	} catch (error) {
		console.error("Error updating event:", error);

		if (error instanceof z.ZodError) {
			return c.json(
				{
					success: false,
					error: `Validation failed: ${error.message}`,
				},
				400,
			);
		}

		const { Prisma } = await import("@prisma/client");
		if (error instanceof Prisma.PrismaClientValidationError) {
			return c.json(
				{
					success: false,
					error: "Invalid data: please check your input fields",
				},
				400,
			);
		}
		if (error instanceof Prisma.PrismaClientKnownRequestError) {
			if (error.code === "P2002") {
				return c.json(
					{
						success: false,
						error: "A record with this value already exists",
					},
					409,
				);
			}
			if (error.code === "P2025") {
				return c.json(
					{
						success: false,
						error: "Event not found or already deleted",
					},
					404,
				);
			}
		}

		return c.json(
			{
				success: false,
				error:
					error instanceof Error
						? error.message
						: "Failed to update event",
			},
			500,
		);
	}
});

// DELETE /api/events/:id - Delete event (requires authentication and ownership)
app.delete("/:id", async (c) => {
	try {
		const session = await auth.api.getSession({
			headers: c.req.raw.headers,
		});

		if (!session) {
			return c.json(
				{
					success: false,
					error: "Authentication required",
				},
				401,
			);
		}

		const id = c.req.param("id");

		// Check if user owns the event
		const existingEvent = await getEventById(id);
		if (!existingEvent) {
			return c.json(
				{
					success: false,
					error: "Event not found",
				},
				404,
			);
		}

		// Check if user has permission to delete this event
		// Use canManageEvent function which checks all permission types:
		// 1. Event creator
		// 2. Event admins with canEditEvent permission
		// 3. Organization owners/admins
		const { canManageEvent } = await import("@/features/permissions");
		const hasPermission = await canManageEvent(id, session.user.id);

		if (!hasPermission) {
			return c.json(
				{
					success: false,
					error: "Not authorized to delete this event",
				},
				403,
			);
		}

		// 在删除活动之前通知已报名用户
		try {
			// 获取已报名的用户列表
			const registrations = await db.eventRegistration.findMany({
				where: {
					eventId: id,
					status: { in: ["APPROVED", "WAITLISTED", "PENDING"] },
				},
				select: { userId: true },
			});

			if (registrations.length > 0) {
				const userIds = registrations.map((reg) => reg.userId);
				// 使用 EVENT_CANCELLED 通知类型
				await NotificationService.createBulkNotifications(
					userIds.map((userId) => ({
						userId,
						type: "EVENT_CANCELLED",
						title: "活动已取消",
						content: `很抱歉，活动 "${existingEvent.title}" 已被取消`,
						metadata: {
							eventId: id,
							eventTitle: existingEvent.title,
						},
						priority: "HIGH",
					})),
				);

				try {
					const { recipients } = await getEventEmailRecipients(id, [
						"APPROVED",
						"WAITLISTED",
						"PENDING",
					]);

					if (recipients.length > 0) {
						const eventLocationDisplay =
							formatEventLocationDisplay(existingEvent);
						const updateMessage = buildBilingualMessage(
							"活动已取消，请留意后续通知。",
							"The event has been cancelled. Please stay tuned for updates.",
						);

						await Promise.all(
							recipients.map((recipient) => {
								const locale = inferLocaleCode(
									recipient.locale,
								);
								const eventUrl = generateEventUrl(
									existingEvent.shortId || existingEvent.id,
									locale,
								);
								const updateDetails = formatLocalizedMessages(
									locale,
									[updateMessage],
								);
								return sendEventUpdate({
									eventTitle: existingEvent.title,
									eventDate: formatEventDateForLocale(
										new Date(existingEvent.startTime),
										locale,
									),
									eventLocation:
										locale === "en"
											? eventLocationDisplay.en
											: eventLocationDisplay.zh,
									eventUrl,
									userName: recipient.name,
									userEmail: recipient.email,
									updateType: "CANCELLED",
									updateDetails,
									locale,
								});
							}),
						);
					}
				} catch (emailError) {
					console.error(
						"Error sending event cancellation emails:",
						emailError,
					);
				}
			}
		} catch (notificationError) {
			console.error(
				"Error sending event cancellation notification:",
				notificationError,
			);
			// 通知发送失败不影响活动删除
		}

		await deleteEvent(id);

		return c.json({
			success: true,
			message: "Event deleted successfully",
		});
	} catch (error) {
		console.error("Error deleting event:", error);
		return c.json(
			{
				success: false,
				error: "Failed to delete event",
			},
			500,
		);
	}
}).post(
	"/:id/save-as-template",
	zValidator(
		"json",
		z.object({
			name: z.string().min(1).max(255),
			description: z.string().min(1),
			organizationId: z.string().optional(),
		}),
	),
	async (c) => {
		const session = await auth.api.getSession({
			headers: c.req.raw.headers,
		});
		if (!session) {
			return c.json(
				{
					success: false,
					error: "Not authenticated",
				},
				401,
			);
		}

		const eventIdentifier = c.req.param("id");
		const { name, description, organizationId } = c.req.valid("json");

		try {
			// 获取活动详情
			const event = await findEventByIdOrShortId(eventIdentifier, {
				include: {
					ticketTypes: true,
					volunteerRoles: {
						include: {
							volunteerRole: true,
						},
					},
					questions: true,
				},
			});

			if (!event) {
				return c.json(
					{
						success: false,
						error: "Event not found",
					},
					404,
				);
			}

			// 检查权限
			const membership = organizationId
				? await getOrganizationMembership(
						organizationId,
						session.user.id,
					)
				: null;

			const hasPermission =
				event.organizerId === session.user.id ||
				(organizationId && membership?.role === "admin");

			if (!hasPermission) {
				return c.json(
					{
						success: false,
						error: "Not authorized to save this event as template",
					},
					403,
				);
			}

			// 创建模板
			const template = await db.eventTemplate.create({
				data: {
					name,
					type: "CUSTOM",
					description,
					title: event.title,
					defaultDescription: event.richContent || "",
					shortDescription: event.shortDescription || "",
					duration:
						event.endTime && event.startTime
							? Math.round(
									(event.endTime.getTime() -
										event.startTime.getTime()) /
										(1000 * 60),
								)
							: null,
					maxAttendees: event.maxAttendees,
					requireApproval: event.requireApproval,
					createdBy: session.user.id,
					organizationId,
					isSystemTemplate: false,
					isActive: true,
					ticketTypes: {
						create: event.ticketTypes.map((ticketType) => ({
							name: ticketType.name,
							description: ticketType.description,
							price: ticketType.price,
							maxQuantity: ticketType.maxQuantity,
							sortOrder: ticketType.sortOrder,
						})),
					},
					volunteerRoles: {
						create: event.volunteerRoles.map((role) => ({
							volunteerRoleId: role.volunteerRoleId,
							recruitCount: role.recruitCount,
							description: role.description,
							requireApproval: role.requireApproval,
							cpReward: 0, // 默认CP奖励为0，可以后续调整
						})),
					},
					questions: {
						create: event.questions.map((question) => ({
							question: question.question,
							type: question.type,
							options: question.options,
							required: question.required,
							order: question.order,
						})),
					},
				},
				include: {
					ticketTypes: true,
					volunteerRoles: {
						include: {
							volunteerRole: true,
						},
					},
					questions: true,
				},
			});

			return c.json({
				success: true,
				data: template,
				message: "Event saved as template successfully",
			});
		} catch (error) {
			console.error("Error saving event as template:", error);
			return c.json(
				{
					success: false,
					error: "Failed to save event as template",
				},
				500,
			);
		}
	},
);

// GET /api/events/:eventId/project-submissions - Get project submissions for an event
app.get("/:eventId/project-submissions", async (c) => {
	try {
		const eventIdentifier = c.req.param("eventId");

		// Prefer reading `submissionsEnabled` when the Prisma Client supports it,
		// but gracefully fall back for environments with a stale generated client.
		let event: {
			id: string;
			type: string | null;
			requireProjectSubmission: boolean;
			submissionsEnabled?: boolean | null;
		} | null = null;

		try {
			event = await findEventByIdOrShortId(eventIdentifier, {
				select: {
					id: true,
					type: true,
					requireProjectSubmission: true,
					submissionsEnabled: true,
				},
			});
		} catch (error) {
			const isUnknownSubmissionsEnabledField =
				error &&
				typeof error === "object" &&
				"name" in error &&
				(error as { name?: string }).name ===
					"PrismaClientValidationError" &&
				"message" in error &&
				typeof (error as { message?: unknown }).message === "string" &&
				(error as { message: string }).message.includes(
					"Unknown field `submissionsEnabled`",
				);

			if (!isUnknownSubmissionsEnabledField) throw error;

			event = await findEventByIdOrShortId(eventIdentifier, {
				select: {
					id: true,
					type: true,
					requireProjectSubmission: true,
				},
			});
		}

		if (!event || !isEventSubmissionsEnabled(event)) {
			return c.json(
				{
					success: false,
					error: "Project submissions are disabled for this event",
				},
				404,
			);
		}

		// Import the database query function
		const { getEventProjectSubmissions } = await import(
			"@community/lib-server/database/prisma/queries/events"
		);

		const projectSubmissions = await getEventProjectSubmissions(event.id);

		return c.json({
			success: true,
			data: projectSubmissions,
		});
	} catch (error) {
		console.error("Error fetching event project submissions:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch project submissions",
			},
			500,
		);
	}
});

export default app;

import { config } from "@community/config";
import { auth } from "@community/lib-server/auth";
import { getBaseUrl } from "@community/lib-shared/utils";
import { Scalar } from "@scalar/hono-api-reference";
import { Hono } from "hono";
import { openAPISpecs } from "hono-openapi";
import { mergeOpenApiSchemas } from "./lib/openapi-schema";
import { corsMiddleware } from "./middleware/cors";
import { errorHandler } from "./middleware/error-handler";
import { apiRateLimit } from "./middleware/rate-limit";
import adminCommentsRouter from "./routes/admin/comments";
import { adminRouter } from "./routes/admin/router";
import { aiRouter } from "./routes/ai";
import { authRouter } from "./routes/auth"; // 🔧 添加缺失的authRouter导入
import badgesRouter from "./routes/badges";
import certificatesRouter from "./routes/certificates";
import { clientLogsRouter } from "./routes/client-logs";
import commentsRouter from "./routes/comments";
import { communityStatsRouter } from "./routes/community-stats";
import { contactRouter } from "./routes/contact/router";
import contributionAdminRouter from "./routes/contribution-admin";
import contributionsRouter from "./routes/contributions";
import { cronRouter } from "./routes/cron";
import { demoRouter } from "./routes/demo";
import { devAuthRouter } from "./routes/dev-auth";
import { devSeedRouter } from "./routes/dev-seed";
import eventCommunicationsRouter from "./routes/event-communications";
import { eventHostSubscriptionsRouter } from "./routes/event-host-subscriptions";
import eventProjectsRouter from "./routes/event-projects";
import { eventRecommendationsApp } from "./routes/event-recommendations";
import { eventSeriesRouter } from "./routes/event-series";
import eventTemplatesRouter from "./routes/event-templates";
import eventsRouter from "./routes/events";
import { eventsTokenRouter } from "./routes/events-token";
import eventsRegistrationsRouter from "./routes/events/registrations";
import { functionalRolesRouter } from "./routes/functional-roles";
import hackathonRouter from "./routes/hackathon";
import { healthRouter } from "./routes/health";
import leaderboardRouter from "./routes/leaderboard";
import { newsletterRouter } from "./routes/newsletter";
import notificationsRouter from "./routes/notifications";
import { organizationAdminRouter } from "./routes/organizations/admin";
import { organizationsRouterExtended as organizationsRouter } from "./routes/organizations/router";
import { paymentsRouter } from "./routes/payments/router";
import { permissionsRouter } from "./routes/permissions";
import { postsRouter } from "./routes/posts";
import { profileRouter } from "./routes/profile";
import { projectsRouter } from "./routes/projects";
import superAdminRouter from "./routes/super-admin";
import systemConfigRouter from "./routes/system-config";
import tasksRouter from "./routes/tasks";
import { uploadsRouter } from "./routes/uploads";
import { userRouter } from "./routes/user/router";
import { usersRouter } from "./routes/users";
import { versionRouter } from "./routes/version";
import volunteerRolesRouter from "./routes/volunteer-roles";
import { webhooksRouter } from "./routes/webhooks";
import { websitesRouter } from "./routes/websites";
import worksRouter from "./routes/works";

export const app = new Hono().basePath("/api");

// Global middleware
app.use(errorHandler);
app.use(corsMiddleware);
app.use(apiRateLimit);

// 挂载所有路由器 - 先挂载无认证的路由器
app.route("/", authRouter) // 🔧 Better Auth处理 /auth/* 路径
	.route("/", webhooksRouter)
	.route("/", cronRouter)
	.route("/", healthRouter)
	.route("/", versionRouter)
	.route("/", clientLogsRouter)
	.route("/", communityStatsRouter)
	.route("/", demoRouter) // /api/demo/* 仅在 DEMO_JSON 设置时响应，关闭时整组 404（ISOLATE）
	// ⚠️ dev-auth 必须挂在「无认证组」内：后面的 aiRouter 等带 `.use(authMiddleware)`
	//（= use("*")）且挂在 "/"，若 dev-auth 排在其后会被该中间件整体拦截 401。
	.route("/dev-auth", devAuthRouter)
	// dev-seed 同理必须挂在无认证组（生产整组 404）
	.route("/dev-seed", devSeedRouter)
	.route("/leaderboard", leaderboardRouter)
	.route("/tasks", tasksRouter)
	.route("/", contactRouter)
	.route("/", projectsRouter)
	.route("/", newsletterRouter)
	.route("/events-token", eventsTokenRouter)
	.route("/contributions", contributionsRouter)
	.route("/badges", badgesRouter)
	.route("/volunteer-roles", volunteerRolesRouter)
	.route("/", functionalRolesRouter)
	.route("/events", eventsRouter)
	.route("/events", eventsRegistrationsRouter)
	.route("/", eventCommunicationsRouter)
	.route("/", eventRecommendationsApp)
	.route("/event-host-subscriptions", eventHostSubscriptionsRouter)
	.route("/websites", websitesRouter)
	.route("/event-templates", eventTemplatesRouter)
	.route("/event-series", eventSeriesRouter)
	.route("/", eventProjectsRouter)
	.route("/", worksRouter)
	.route("/", hackathonRouter)
	.route("/", certificatesRouter)
	.route("/comments", commentsRouter)
	.route("/posts", postsRouter)
	// 有认证中间件的路由器放在最后
	.route("/", aiRouter)
	.route("/", uploadsRouter)
	.route("/", paymentsRouter)
	.route("/", organizationsRouter)
	.route("/", organizationAdminRouter)
	.route("/user", userRouter)
	.route("/users", usersRouter)
	.route("/notifications", notificationsRouter)
	.route("/", adminRouter)
	.route("/", profileRouter)
	.route("/", permissionsRouter)
	.route("/super-admin", superAdminRouter)
	.route("/admin", contributionAdminRouter)
	.route("/admin", systemConfigRouter)
	.route("/admin/comments", adminCommentsRouter);

app.get(
	"/app-openapi",
	openAPISpecs(app, {
		documentation: {
			info: {
				title: `${config.appName} API`,
				version: "1.0.0",
			},
			servers: [
				{
					url: getBaseUrl(),
					description: "API server",
				},
			],
		},
	}),
);

app.get("/openapi", async (c) => {
	const authSchema = await (auth.api as any).generateOpenAPISchema();
	const appSchema = await (
		app.request("/api/app-openapi") as Promise<Response>
	).then((res) => res.json());

	const mergedSchema = mergeOpenApiSchemas({
		appSchema,
		authSchema: authSchema as any,
	});

	return c.json(mergedSchema);
});

app.get(
	"/docs",
	Scalar({
		theme: "saturn",
		url: "/api/openapi",
	}),
);

export type AppRouter = typeof app;

import {
	createAIClient,
	getAIConfig,
	getModelName,
} from "@community/lib-server/ai";
import {
	createAiChat,
	deleteAiChat,
	getAiChatById,
	getAiChatsByOrganizationId,
	getAiChatsByUserId,
	updateAiChat,
} from "@community/lib-server/database";
import { AiChatSchema } from "@community/lib-server/database/prisma/zod";
import { logger } from "@community/lib-server/logs";
import { streamText } from "ai";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import { resolver, validator } from "hono-openapi/zod";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import {
	buildMockAiReply,
	isAIMockEnabled,
	mockTextStreamResponse,
} from "./lib/ai-mock";
import { verifyOrganizationMembership } from "./organizations/lib/membership";

const MessageSchema = z.object({
	role: z.enum(["user", "assistant"]),
	content: z.string(),
});

const ChatSchema = AiChatSchema.extend({
	messages: z.array(MessageSchema),
});

export const aiRouter = new Hono()
	.basePath("/ai")
	.use(authMiddleware)
	.get(
		"/chats",
		describeRoute({
			tags: ["AI"],
			summary: "Get chats",
			description: "Get all chats for current user or organization",
			responses: {
				200: {
					description: "Chats",
					content: {
						"application/json": {
							schema: resolver(
								z.object({ chats: z.array(ChatSchema) }),
							),
						},
					},
				},
			},
		}),
		validator(
			"query",
			z
				.object({
					organizationId: z.string().optional(),
					limit: z.coerce.number().int().min(1).max(100).default(20),
				})
				.optional(),
		),
		async (c) => {
			const query = c.req.valid("query");
			const user = c.get("user");
			const organizationId = query?.organizationId;
			const limit = query?.limit ?? 20;

			logger.info("Fetching AI chats", {
				userId: user.id,
				organizationId,
				limit,
			});

			// 组织维度列表与 /:id 分支同款成员校验，防止任意登录用户读他人组织会话
			if (organizationId) {
				await verifyOrganizationMembership(organizationId, user.id);
			}

			const chats = await (organizationId
				? getAiChatsByOrganizationId({
						limit,
						offset: 0,
						organizationId,
					})
				: getAiChatsByUserId({
						limit,
						offset: 0,
						userId: user.id,
					}));

			return c.json({ chats });
		},
	)
	.get(
		"/chats/:id",
		describeRoute({
			tags: ["AI"],
			summary: "Get chat",
			description: "Get a chat by id",
			responses: {
				200: {
					description: "Chat",
					content: {
						"application/json": {
							schema: resolver(z.object({ chat: ChatSchema })),
						},
					},
				},
			},
		}),
		async (c) => {
			const { id } = c.req.param();
			const user = c.get("user");

			const chat = await getAiChatById(id);

			if (!chat) {
				return c.json({ error: "Chat not found" }, 404);
			}

			if (chat.organizationId) {
				await verifyOrganizationMembership(
					chat.organizationId,
					user.id,
				);
			} else if (chat.userId !== user.id) {
				return c.json(
					{ error: "You don't have access to this chat" },
					403,
				);
			}

			logger.info("Chat retrieved", {
				chatId: id,
				userId: user.id,
			});

			return c.json({ chat });
		},
	)
	.post(
		"/chats",
		describeRoute({
			tags: ["AI"],
			summary: "Create chat",
			description: "Create a new chat",
			responses: {
				200: {
					description: "Chat",
					content: {
						"application/json": {
							schema: resolver(z.object({ chat: ChatSchema })),
						},
					},
				},
			},
		}),
		validator(
			"json",
			z.object({
				title: z.string().max(200).optional(),
				organizationId: z.string().optional(),
			}),
		),
		async (c) => {
			const { title, organizationId } = c.req.valid("json");
			const user = c.get("user");

			if (organizationId) {
				await verifyOrganizationMembership(organizationId, user.id);
			}

			const chat = await createAiChat({
				title: title,
				organizationId,
				userId: user.id,
			});

			if (!chat) {
				return c.json({ error: "Failed to create chat" }, 500);
			}

			logger.info("Chat created", {
				chatId: chat.id,
				userId: user.id,
				organizationId,
			});

			return c.json({ chat });
		},
	)
	.put(
		"/chats/:id",
		describeRoute({
			tags: ["AI"],
			summary: "Update chat",
			description: "Update a chat by id",
			responses: {
				200: {
					description: "Chat",
					content: {
						"application/json": {
							schema: resolver(z.object({ chat: ChatSchema })),
						},
					},
				},
			},
		}),
		validator("json", z.object({ title: z.string().max(200).optional() })),
		async (c) => {
			const { id } = c.req.param();
			const { title } = c.req.valid("json");
			const user = c.get("user");

			const chat = await getAiChatById(id);

			if (!chat) {
				return c.json({ error: "Chat not found" }, 404);
			}

			if (chat.organizationId) {
				await verifyOrganizationMembership(
					chat.organizationId,
					user.id,
				);
			} else if (chat.userId !== user.id) {
				return c.json(
					{ error: "You don't have access to this chat" },
					403,
				);
			}

			const updatedChat = await updateAiChat({
				id,
				title,
			});

			logger.info("Chat updated", {
				chatId: id,
				userId: user.id,
			});

			return c.json({ chat: updatedChat });
		},
	)
	.delete(
		"/chats/:id",
		describeRoute({
			tags: ["AI"],
			summary: "Delete chat",
			description: "Delete a chat by id",
			responses: {
				204: {
					description: "Chat deleted",
				},
			},
		}),
		async (c) => {
			const { id } = c.req.param();
			const user = c.get("user");
			const chat = await getAiChatById(id);

			if (!chat) {
				return c.json({ error: "Chat not found" }, 404);
			}

			if (chat.organizationId) {
				await verifyOrganizationMembership(
					chat.organizationId,
					user.id,
				);
			} else if (chat.userId !== user.id) {
				return c.json(
					{ error: "You don't have access to this chat" },
					403,
				);
			}

			await deleteAiChat(id);

			logger.info("Chat deleted", {
				chatId: id,
				userId: user.id,
			});

			return c.body(null, 204);
		},
	)
	.post(
		"/chats/:id/messages",
		describeRoute({
			tags: ["AI"],
			summary: "Add message to chat",
			description:
				"Send all messages of the chat to the AI model to get a response",
			responses: {
				200: {
					description:
						"Returns a stream of the response from the AI model",
				},
			},
		}),
		validator(
			"json",
			z.object({
				messages: z.array(
					z.object({
						role: z.enum(["user", "assistant"]),
						content: z.string(),
					}),
				),
			}),
		),
		async (c) => {
			const { id } = c.req.param();
			const { messages } = c.req.valid("json");
			const user = c.get("user");

			const chat = await getAiChatById(id);

			if (!chat) {
				return c.json({ error: "Chat not found" }, 404);
			}

			if (chat.organizationId) {
				await verifyOrganizationMembership(
					chat.organizationId,
					user.id,
				);
			} else if (chat.userId !== user.id) {
				return c.json(
					{ error: "You don't have access to this chat" },
					403,
				);
			}

			logger.info("AI message processing started", {
				chatId: id,
				userId: user.id,
				messageCount: messages.length,
			});

			// 用户消息请求时即落库，不等流结束，避免上游失败时输入静默丢失
			await updateAiChat({ id, messages });

			// AI 配置缺失前置检查（只读 env，不写入）：无 key/model 时——
			// dev/非生产走 mock provider（不外呼，模板化回复文本流，消息照常
			// 落库，T-SHELL-V32-01 SH-3）；生产环境保持 503。
			const aiConfig = getAIConfig();
			if (!aiConfig.apiKey || !aiConfig.model) {
				if (isAIMockEnabled()) {
					logger.info("AI mock provider responding", {
						chatId: id,
						userId: user.id,
						hasApiKey: Boolean(aiConfig.apiKey),
						hasModel: Boolean(aiConfig.model),
					});
					const mockReply = buildMockAiReply(messages);
					await updateAiChat({
						id,
						messages: [
							...messages,
							{ role: "assistant", content: mockReply },
						],
					});
					return mockTextStreamResponse(mockReply);
				}

				logger.warn("AI service not configured", {
					chatId: id,
					userId: user.id,
					hasApiKey: Boolean(aiConfig.apiKey),
					hasModel: Boolean(aiConfig.model),
				});
				return c.json({ error: "AI service not configured" }, 503);
			}

			const client = createAIClient();
			const model = getModelName();

			const response = streamText({
				model: client.chat(model),
				prompt: messages.map((m) => m.content).join("\n"),
				onFinish: async (event) => {
					await updateAiChat({
						id,
						messages: [
							...messages,
							{
								role: "assistant",
								content: event.text,
							},
						],
					});

					logger.info("AI response completed", {
						chatId: id,
						userId: user.id,
						responseLength: event.text.length,
					});
				},
				onError: ({ error }) => {
					logger.error("AI response stream failed", {
						chatId: id,
						userId: user.id,
						error:
							error instanceof Error
								? error.message
								: String(error),
					});
				},
			});

			return response.toTextStreamResponse();
		},
	);

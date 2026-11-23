"use client";

import {
	aiChatListQueryKey,
	useAiChatListQuery,
	useAiChatQuery,
	useCreateAiChatMutation,
} from "@account/ai/lib/api";
import { SidebarContentLayout } from "@account/shared/components/SidebarContentLayout";
import { type UIMessage, useChat } from "@ai-sdk/react";
import type { AiChatSchema } from "@community/lib-server/database/prisma/zod";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Textarea } from "@community/ui/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { TextStreamChatTransport } from "ai";
import { PlusIcon, SendIcon } from "lucide-react";
import { useFormatter } from "next-intl";
import { useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { z } from "zod";

/**
 * P030 对话工具 · 花火化（工单 IMPL-R1-08，取值 docs/design-system/rules/huahuo-derived-v1.md）
 *
 * - 会话列表：顶栏当前项语言（§1.3 hover/当前 = 底 --fill、字 --ink），项 14px 圆角；
 *   空会话列表走 §10.2 `.card.dashed` 空态容器。
 * - 「New chat」/发送按钮：§10.1 `.btn-primary` 橙胶囊 40px（hover 投影加深、底色不变、
 *   active scale .97 由共享 spring-press 保留）；disabled 用值表 opacity .4（§12 过渡修正）。
 * - 消息气泡：用户 = `.vote.on` 橙底白字语言、助手 = `.card.soft` fill 底，20px 圆角、
 *   正文 15px/1.6（§2.2 body）。
 * - 输入区：§10.3 `.input/.textarea` 语言（1px line、圆角 14px、底 --bg；focus 换橙边 +
 *   `0 0 0 3px rgba(217,119,87,.15)` 环 + 底 #fff）。
 * - 错误回执失败重试区：§10.3 `.notice` + D-7 错误橙口径（边 #D97757 / 底 #FBEFE9 /
 *   文字 #B95E40），重试消费 useChat 既有 `error`/`regenerate`（发送口径零变化，
 *   不新增真实 AI 调用能力）。
 */

/** 值表 §10.3 `.notice` + D-7：错误回执容器（橙边 + 橙浅底 + 橙深字） */
const HH_ERROR_RECEIPT =
	"flex items-center justify-between gap-3 rounded-[14px] border border-hh-orange bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §10.1 `.btn-primary` 32px（btn-sm）：橙胶囊小按钮（错误回执「重试」） */
const HH_BTN_RETRY =
	"h-8 shrink-0 gap-1.5 rounded-full border-0 bg-hh-orange px-3.5 text-[13px] font-semibold text-hh-white shadow-hh-primary transition-all hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)] disabled:pointer-events-none disabled:opacity-40";

/** 值表 §10.1 `.btn-primary`：40px 橙胶囊（New chat 主操作） */
const HH_BTN_PRIMARY_PILL =
	"mb-4 flex w-full items-center gap-2 rounded-full border-0 bg-hh-orange px-[18px] text-sm font-semibold text-hh-white shadow-hh-primary transition-all hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)] disabled:pointer-events-none disabled:opacity-40";

/** 值表 §1.3 顶栏项 hover/当前：底 --fill、字 --ink（会话列表项，10px 圆角语言） */
const HH_CHAT_ITEM =
	"block h-auto w-full rounded-[10px] px-3 py-2 text-left no-underline transition-colors duration-200 hover:bg-hh-fill hover:no-underline";

/** 值表 §10.3 输入面：1px line、圆角 14px、底 --bg；focus 橙边 + 橙环 + 白底 */
const HH_INPUT_SHELL =
	"relative shrink-0 rounded-[14px] border border-hh-line bg-hh-bg p-3 pr-14 transition-[border-color,box-shadow] duration-150 focus-within:border-hh-orange focus-within:bg-hh-surface focus-within:shadow-[0_0_0_3px_rgba(217,119,87,0.15)]";

/** 值表 §2.2 正文 15px/1.6 + §10.2 20px 圆角（消息气泡基座） */
const HH_BUBBLE =
	"max-w-2xl whitespace-pre-wrap rounded-[20px] px-4 py-2.5 text-[15px] leading-[1.6]";

type AiChat = z.infer<typeof AiChatSchema>;

// Type for AI chat as returned from API (dates are strings)
type AiChatFromApi = {
	id: string;
	organizationId: string | null;
	userId: string | null;
	title: string | null;
	messages: any;
	createdAt: string;
	updatedAt: string;
};

function getMessageText(message: UIMessage): string {
	return message.parts
		.filter(
			(part): part is { type: "text"; text: string } =>
				part.type === "text",
		)
		.map((part) => part.text)
		.join("");
}

/**
 * 服务端 POST /api/ai/chats/:id/messages 契约为 `{ role, content }`（DB 落库同构），
 * useChat 数据模型为 UIMessage（parts）——格式差异在本组件两侧归一，API 契约零变化。
 * 发送侧：transport 层把 UIMessage parts 折叠回 content（否则 zod 拒收 400）。
 */
function toServerMessage(message: UIMessage): {
	role: string;
	content: string;
} {
	return {
		role: message.role,
		content: getMessageText(message),
	};
}

/** 回读侧：DB content 格式消息补全为 UIMessage（text parts），供 getMessageText 渲染 */
function toUIMessage(
	message: { role?: unknown; content?: unknown; parts?: unknown },
	index: number,
): UIMessage {
	if (Array.isArray(message.parts)) {
		return message as UIMessage;
	}
	return {
		id: `${typeof message.role === "string" ? message.role : "user"}-${index}`,
		role: message.role === "assistant" ? "assistant" : "user",
		parts: [
			{
				type: "text",
				text:
					typeof message.content === "string" ? message.content : "",
			},
		],
	};
}

export function AiChat({ organizationId }: { organizationId?: string }) {
	const formatter = useFormatter();
	const queryClient = useQueryClient();
	const { data: chats, status: chatsStatus } =
		useAiChatListQuery(organizationId);
	const [chatId, setChatId] = useQueryState("chatId");
	const { data: currentChat } = useAiChatQuery(chatId ?? "new");
	const createChatMutation = useCreateAiChatMutation();
	const [input, setInput] = useState("");
	const { messages, sendMessage, status, setMessages, error, regenerate } =
		useChat({
			transport: new TextStreamChatTransport({
				api: `/api/ai/chats/${chatId}/messages`,
				credentials: "include",
				prepareSendMessagesRequest: ({ messages }) => ({
					body: { messages: messages.map(toServerMessage) },
				}),
			}),
			messages: [],
		});

	const isLoading = status === "streaming" || status === "submitted";

	useEffect(() => {
		if (currentChat?.messages?.length) {
			setMessages(currentChat.messages.map(toUIMessage));
		}
	}, [currentChat]);

	const createNewChat = useCallback(async () => {
		const newChat = await createChatMutation.mutateAsync({
			organizationId,
		});
		await queryClient.invalidateQueries({
			queryKey: aiChatListQueryKey(organizationId),
		});
		setChatId(newChat.id);
	}, [createChatMutation]);

	useEffect(() => {
		(async () => {
			if (chatId || chatsStatus !== "success") {
				return;
			}

			if (chats?.length) {
				setChatId(chats[0].id);
			} else {
				await createNewChat();
				setMessages([]);
			}
		})();
	}, [chatsStatus]);

	const hasChat =
		chatsStatus === "success" && !!chats?.length && !!currentChat?.id;

	const sortedChats = useMemo(() => {
		return (
			chats?.sort(
				(a: AiChatFromApi, b: AiChatFromApi) =>
					new Date(b.createdAt).getTime() -
					new Date(a.createdAt).getTime(),
			) ?? []
		);
	}, [chats]);

	const handleSubmit = useCallback(
		(e?: { preventDefault?: () => void }) => {
			e?.preventDefault?.();
			if (!input.trim()) return;
			sendMessage({ text: input });
			setInput("");
		},
		[input, sendMessage],
	);

	return (
		<SidebarContentLayout
			sidebarOnTopMobile
			sidebarWidth={300}
			wrapSidebar={false}
			sidebarClassName="lg:pr-2"
			sidebar={
				<div>
					<Button
						variant="ghost"
						size="default"
						className={HH_BTN_PRIMARY_PILL}
						disabled={createChatMutation.isPending}
						onClick={createNewChat}
					>
						<PlusIcon className="size-4" />
						新对话
					</Button>

					{sortedChats.length === 0 ? (
						<div className="mt-2 rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-4 py-8 text-center text-[13px] leading-[1.6] text-hh-muted">
							暂无会话
						</div>
					) : (
						sortedChats.map((chat: AiChatFromApi) => (
							<div className="relative" key={chat.id}>
								<Button
									variant="link"
									onClick={() => setChatId(chat.id)}
									className={cn(
										HH_CHAT_ITEM,
										chat.id === chatId && "bg-hh-fill",
									)}
								>
									<span className="w-full overflow-hidden">
										<span className="block truncate text-sm font-semibold text-hh-ink">
											{chat.title ??
												(chat.messages?.at(0) as any)
													?.content ??
												"Untitled chat"}
										</span>
										<small className="mt-0.5 block font-brand text-xs font-normal text-hh-muted">
											{formatter.dateTime(
												new Date(chat.createdAt),
												{
													dateStyle: "short",
													timeStyle: "short",
												},
											)}
										</small>
									</span>
								</Button>
							</div>
						))
					)}
				</div>
			}
		>
			<div className="flex h-[calc(100vh-12rem)] flex-col">
				<div className="flex flex-1 flex-col gap-2 overflow-y-auto py-6">
					{messages.map((message, index) => (
						<div
							key={index}
							className={cn(
								"flex flex-col gap-2",
								message.role === "user"
									? "items-end"
									: "items-start",
							)}
						>
							<div
								className={cn(
									HH_BUBBLE,
									message.role === "user"
										? "bg-hh-orange text-hh-white"
										: "bg-hh-fill text-hh-ink",
								)}
							>
								{getMessageText(message)}
							</div>
						</div>
					))}

					{isLoading && (
						<div className="flex justify-start">
							<div
								className={cn(
									HH_BUBBLE,
									"items-center gap-1 bg-hh-fill text-hh-muted",
								)}
							>
								<span className="flex items-center gap-1">
									{[0, 1, 2].map((dot) => (
										<span
											key={dot}
											className="size-1.5 animate-pulse rounded-full bg-hh-muted"
											style={{
												animationDelay: `${dot * 150}ms`,
											}}
										/>
									))}
								</span>
							</div>
						</div>
					)}

					{error && !isLoading && (
						<div className={HH_ERROR_RECEIPT} role="alert">
							<span className="min-w-0 break-words">
								发送失败：
								{error.message || "网络异常，请稍后重试"}
							</span>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className={HH_BTN_RETRY}
								onClick={() => regenerate()}
							>
								重试
							</Button>
						</div>
					)}
				</div>

				<form onSubmit={handleSubmit} className={HH_INPUT_SHELL}>
					<Textarea
						value={input}
						onChange={(e) => setInput(e.target.value)}
						disabled={!hasChat}
						placeholder="Chat with your AI..."
						className="min-h-8 rounded-none border-none bg-transparent p-0 text-[15px] shadow-none focus-visible:ring-0 focus-visible:shadow-none"
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey) {
								e.preventDefault();
								handleSubmit(e);
							}
						}}
					/>

					<Button
						type="submit"
						size="icon"
						variant="ghost"
						className="absolute right-2.5 bottom-2.5 rounded-full border-0 bg-hh-orange text-hh-white shadow-hh-primary transition-all hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)] disabled:pointer-events-none disabled:opacity-40"
						disabled={!hasChat}
					>
						<SendIcon className="size-4" />
					</Button>
				</form>
			</div>
		</SidebarContentLayout>
	);
}

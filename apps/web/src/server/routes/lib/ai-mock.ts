/**
 * AI dev mock · T-SHELL-V32-01 SH-3
 *
 * LLM env 未配置且非生产时启用（isAIMockEnabled）：不外呼任何模型服务，
 * 返回模板化回复文本流（与 streamText().toTextStreamResponse() 同形的
 * text/plain 流，前端 TextStreamChatTransport 直接消费），消息照常落库。
 * 有 key/model 时走真实分支，行为不变；生产环境保持 503 语义。
 */

export interface AiMockMessage {
	role: "user" | "assistant";
	content: string;
}

export const isAIMockEnabled = (): boolean =>
	process.env.NODE_ENV !== "production";

const MOCK_REPLY_TEMPLATE = [
	"（dev mock 回复 · LLM env 未配置，未外呼模型服务）",
	"",
	"已收到你的消息：{{lastMessage}}",
	"",
	"这是本地模板化回复。配置 AI_API_KEY 与 AI_MODEL 后将接入真实模型服务。",
].join("\n");

export const buildMockAiReply = (messages: AiMockMessage[]): string => {
	const lastUserMessage = [...messages]
		.reverse()
		.find((m) => m.role === "user");
	const lastContent = lastUserMessage?.content?.trim() || "（空消息）";
	const excerpt =
		lastContent.length > 120
			? `${lastContent.slice(0, 120)}…`
			: lastContent;
	return MOCK_REPLY_TEMPLATE.replace("{{lastMessage}}", excerpt);
};

export const mockTextStreamResponse = (text: string): Response => {
	const encoder = new TextEncoder();
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(encoder.encode(text));
			controller.close();
		},
	});
	return new Response(stream, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "no-store",
		},
	});
};

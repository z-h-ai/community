import { AiChat } from "@account/ai/components/AiChat";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@account/events/components/huahuo-events";
import { aiChatListQueryKey, aiChatQueryKey } from "@account/ai/lib/api";
import {
	getServerApiClient,
	getServerQueryClient,
} from "@community/lib-server/server";

/**
 * P030 /chatbot · 花火化（工单 IMPL-R1-08）
 * - 页头改值表 `.page-head` 语言（HH_PAGE_TITLE 30px/800 + HH_PAGE_SUB 14px muted、
 *   容器下距 24px），画布 HH_CANVAS（bg-hh-bg）+ 版心 HH_PAGE_SHELL（1040px 居中）。
 *   不再消费共享 PageHeader（modules/shared 域非本单白名单，禁碰）。
 * - 取数/prefetch 逻辑零改动（ai.chats.$get + queryClient.prefetchQuery 原样保留，
 *   发送仍走既有 `/api/ai/chats/:chatId/messages` 口径，无新增真实 AI 能力）。
 */
export default async function AiDemoPage() {
	const queryClient = getServerQueryClient();
	const apiClient = await getServerApiClient();

	const chats = await (async () => {
		const response = await apiClient.ai.chats.$get({});

		if (!response.ok) {
			throw new Error("Failed to fetch chats");
		}

		return response.json().then((data: any) => data.chats);
	})();

	await queryClient.prefetchQuery({
		queryKey: aiChatListQueryKey(),
		queryFn: async () => chats,
	});

	if (chats.length > 0) {
		await queryClient.prefetchQuery({
			queryKey: aiChatQueryKey(chats[0].id),
			queryFn: async () => {
				const response = await apiClient.ai.chats[":id"].$get({
					param: {
						id: chats[0].id,
					},
				});

				if (!response.ok) {
					throw new Error("Failed to fetch chat");
				}

				return response.json();
			},
		});
	}

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mb-6">
					<h1 className={HH_PAGE_TITLE}>AI Chatbot</h1>
					<p className={HH_PAGE_SUB}>
						This is an example chatbot built with the OpenAI API
					</p>
				</div>

				<AiChat />
			</div>
		</div>
	);
}

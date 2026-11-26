import { AiChat } from "@account/ai/components/AiChat";
import { aiChatListQueryKey, aiChatQueryKey } from "@account/ai/lib/api";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@account/events/components/huahuo-events";
import {
	getServerApiClient,
	getServerQueryClient,
} from "@community/lib-server/server";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

/**
 * P030 /chatbot · 花火化（工单 IMPL-R1-08）
 * - 页头改值表 `.page-head` 语言（HH_PAGE_TITLE 30px/800 + HH_PAGE_SUB 14px muted、
 *   容器下距 24px），画布 HH_CANVAS（bg-hh-bg）+ 版心 HH_PAGE_SHELL（1040px 居中）。
 *   不再消费共享 PageHeader（modules/shared 域非本单白名单，禁碰）。
 * - 取数/prefetch 逻辑零改动（ai.chats.$get + queryClient.prefetchQuery 原样保留，
 *   发送仍走既有 `/api/ai/chats/:chatId/messages` 口径，无新增真实 AI 能力）。
 *
 * DEF-ACCOUNT-005（B4）：补服务端会话门。该页是 (account) 组内唯一既无
 * middleware 覆盖也无页内会话门的登录态页——AI chats API 挂 authMiddleware，
 * 匿名直访此前直接抛「Failed to fetch chats」错误页而非导流登录。
 * middleware 保护表同票补 `/chatbot` 条目；这里补页内门与 ACCOUNT-001
 * （/projects/:id/edit）同手法，两道闸对称。权限只收紧：匿名 → redirect
 * 登录（redirectTo 回跳），登录用户流程不变。
 */
export default async function AiDemoPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login?redirectTo=%2Fchatbot");
	}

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

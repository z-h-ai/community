"use client";

import { useConfirmationAlert } from "@/modules/shared/components/ConfirmationAlertProvider";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// W7（P1 删除死路）：owner 删除作品走既有 DELETE /api/projects/:id
// （routes/projects.ts：按 userId 过滤，非 owner/不存在均 404，服务端不回 error 语义文案）
async function requestDeleteProject(projectId: string): Promise<void> {
	const response = await fetch(`/api/projects/${projectId}`, {
		method: "DELETE",
	});

	if (response.ok) {
		return;
	}

	// 会话过期：明确提示登录
	if (response.status === 401) {
		throw new Error("请先登录后再删除作品");
	}

	// 其余失败透传服务端 error 字段（404 Project not found / 500 Internal server error 等），
	// 非 JSON 响应体退兜底文案
	let message = "";
	try {
		const data = await response.json();
		if (data?.error) {
			message = data.error;
		}
	} catch {
		// 响应体非 JSON，走兜底文案
	}
	throw new Error(message || "删除失败，请重试");
}

/**
 * W7 owner 删除入口（P1）：确认弹窗（全局 ConfirmationAlertProvider，(main) layout 已挂）
 * → DELETE → 失效列表缓存（["projects"] 列表页 / ["my-projects"] 我的作品，staleTime 5min）
 * 并移除详情缓存（["project", projectId]）→ 跳作品列表页；失败 toast 服务端 error。
 */
export function useProjectDelete(projectId: string) {
	const queryClient = useQueryClient();
	const router = useRouter();
	const { confirm } = useConfirmationAlert();

	const mutation = useMutation({
		mutationFn: () => requestDeleteProject(projectId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["projects"] });
			queryClient.invalidateQueries({ queryKey: ["my-projects"] });
			queryClient.removeQueries({ queryKey: ["project", projectId] });
		},
	});

	const confirmDelete = () => {
		confirm({
			title: "删除作品",
			message:
				"删除后无法恢复，作品的点赞、评论与收藏会一并删除，确定要删除这个作品吗？",
			confirmLabel: "删除",
			destructive: true,
			onConfirm: async () => {
				try {
					await mutation.mutateAsync();
					toast.success("作品已删除");
					router.push("/projects");
				} catch (error) {
					toast.error(
						error instanceof Error && error.message
							? error.message
							: "删除失败，请重试",
					);
				}
			},
		});
	};

	return { confirmDelete, isDeleting: mutation.isPending };
}

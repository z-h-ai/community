"use client";

/**
 * P028 封禁用户弹窗花火迁移（IMPL-R1-15）。
 * 视觉层：HH 对话框/表单语言；危险动作按 §11.4 = ghost 壳 + 橙深文字（D-7 零红），
 * 必填星号同橙深字。
 * 写动作红线：「确认封禁」零点击；弹窗开→取消可取证。逻辑/数据流零变化。
 */

import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { Textarea } from "@community/ui/ui/textarea";
import { Ban } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_ERROR_TEXT,
	HH_FIELD,
	HH_INPUT,
	HH_META,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface UserBanDialogProps {
	userId: string;
	userName: string;
	trigger?: React.ReactNode;
	onSuccess?: () => void;
}

export function UserBanDialog({
	userId,
	userName,
	trigger,
	onSuccess,
}: UserBanDialogProps) {
	const [isOpen, setIsOpen] = useState(false);
	const [reason, setReason] = useState("");
	const [expiresAt, setExpiresAt] = useState("");
	const [loading, setLoading] = useState(false);

	const handleSubmit = async () => {
		if (!reason.trim()) {
			toast.error("请填写封禁原因");
			return;
		}

		setLoading(true);
		try {
			const response = await fetch(
				`/api/super-admin/users/${userId}/ban`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						reason: reason.trim(),
						expiresAt: expiresAt || undefined,
					}),
				},
			);

			if (response.ok) {
				toast.success("用户封禁成功！");
				setIsOpen(false);
				setReason("");
				setExpiresAt("");
				onSuccess?.();
			} else {
				const error = await response.json();
				toast.error(error.error || "封禁失败");
			}
		} catch (error) {
			console.error("Ban user error:", error);
			toast.error("封禁失败");
		} finally {
			setLoading(false);
		}
	};

	// 危险动作：ghost 壳 + 橙深文字（§11.4，D-7 零红）
	const dangerBtn = `${HH_BTN_GHOST} ${HH_BTN_DANGER_TEXT}`;

	return (
		<Dialog open={isOpen} onOpenChange={setIsOpen}>
			<DialogTrigger asChild>
				{trigger || (
					<Button size="sm" className={dangerBtn}>
						<Ban className="mr-1 h-4 w-4" />
						封禁
					</Button>
				)}
			</DialogTrigger>
			{/* MODAL-FIT-R1：表单类定档 2xl，覆盖 token 内 sm:max-w-lg */}
			<DialogContent className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}>
				<DialogHeader>
					<DialogTitle className={HH_DIALOG_TITLE}>
						封禁用户 {userName}
					</DialogTitle>
					<DialogDescription className={HH_DIALOG_DESC}>
						封禁后用户将无法登录和使用系统功能
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					{/* 封禁原因 */}
					<div>
						<Label className={HH_FIELD} htmlFor="reason">
							封禁原因
							<span className={`ml-1 ${HH_ERROR_TEXT}`}>*</span>
						</Label>
						<Textarea
							id="reason"
							className={`mt-2 ${HH_TEXTAREA}`}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder="请详细说明封禁原因..."
							rows={3}
						/>
					</div>

					{/* 到期时间 */}
					<div>
						<Label className={HH_FIELD} htmlFor="expiresAt">
							到期时间 (可选)
						</Label>
						<Input
							id="expiresAt"
							type="datetime-local"
							className={`mt-2 ${HH_INPUT}`}
							value={expiresAt}
							onChange={(e) => setExpiresAt(e.target.value)}
							min={new Date().toISOString().slice(0, 16)}
						/>
						<p className={`mt-1 ${HH_META}`}>留空为永久封禁</p>
					</div>

					{/* 操作按钮（确认封禁 = 写动作，零点击） */}
					<div className="flex justify-end space-x-2 pt-4">
						<Button
							className={HH_DIALOG_CANCEL}
							variant="outline"
							onClick={() => {
								setIsOpen(false);
								setReason("");
								setExpiresAt("");
							}}
							disabled={loading}
						>
							取消
						</Button>
						<Button
							className={dangerBtn}
							onClick={handleSubmit}
							disabled={loading || !reason.trim()}
						>
							{loading ? "处理中..." : "确认封禁"}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

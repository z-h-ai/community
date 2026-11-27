"use client";

/**
 * P028 积分调整弹窗花火迁移（IMPL-R1-15）。
 * 视觉层：HH 对话框/表单语言；增减方向色派生为花火双色（增 = 橙深 #B95E40，
 * 减 = muted #71706B）——D-7 零红零绿彩虹；减量为危险动作 = ghost 壳 + 橙深字。
 * 写动作红线：「确认调整」零点击；弹窗开→取消可取证。逻辑/数据流零变化。
 */

import { cn } from "@community/lib-shared/utils";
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
import { TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_FIELD,
	HH_INPUT,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface UserCpAdjustProps {
	userId: string;
	userName: string;
	currentCp: number;
	trigger?: React.ReactNode;
	onSuccess?: () => void;
}

export function UserCpAdjust({
	userId,
	userName,
	currentCp,
	trigger,
	onSuccess,
}: UserCpAdjustProps) {
	const [isOpen, setIsOpen] = useState(false);
	const [cpChange, setCpChange] = useState<number>(0);
	const [reason, setReason] = useState("");
	const [loading, setLoading] = useState(false);

	const handleSubmit = async () => {
		if (cpChange === 0) {
			toast.error("CP变动值不能为0");
			return;
		}

		if (!reason.trim()) {
			toast.error("请填写调整原因");
			return;
		}

		setLoading(true);
		try {
			const response = await fetch(
				`/api/super-admin/users/${userId}/adjust-cp`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						cpChange,
						reason: reason.trim(),
					}),
				},
			);

			if (response.ok) {
				toast.success("CP调整成功！");
				setIsOpen(false);
				setCpChange(0);
				setReason("");
				onSuccess?.();
			} else {
				const error = await response.json();
				toast.error(error.error || "调整失败");
			}
		} catch (error) {
			console.error("Adjust积分 error:", error);
			toast.error("调整失败");
		} finally {
			setLoading(false);
		}
	};

	const newCpValue = currentCp + cpChange;
	const isDecrease = cpChange < 0;
	const isIncrease = cpChange > 0;

	// 危险动作（减少积分）：ghost 壳 + 橙深文字（§11.4，D-7 零红）
	const confirmBtn = isDecrease
		? `${HH_BTN_GHOST} ${HH_BTN_DANGER_TEXT}`
		: HH_DIALOG_ACTION;

	return (
		<Dialog open={isOpen} onOpenChange={setIsOpen}>
			<DialogTrigger asChild>
				{trigger || (
					<Button
						size="sm"
						className={`${HH_BTN_GHOST} ${HH_BTN_DANGER_TEXT}`}
					>
						<TrendingUp className="mr-1 h-4 w-4" />
						调整CP
					</Button>
				)}
			</DialogTrigger>
			{/* MODAL-FIT-R1：表单类定档 2xl，覆盖 token 内 sm:max-w-lg（与 UserBanDialog 同口径） */}
			<DialogContent className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}>
				<DialogHeader>
					<DialogTitle className={HH_DIALOG_TITLE}>
						调整 {userName} 的积分
					</DialogTitle>
					<DialogDescription className={HH_DIALOG_DESC}>
						当前积分: {currentCp}
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					{/* CP变动输入 */}
					<div>
						<Label className={HH_FIELD} htmlFor="cpChange">
							CP变动值 (范围: -1000 到 +1000)
						</Label>
						<div className="mt-2 flex items-center space-x-2">
							<Input
								id="cpChange"
								type="number"
								className={HH_INPUT}
								value={cpChange || ""}
								onChange={(e) => {
									const value =
										Number.parseInt(e.target.value) || 0;
									if (value >= -1000 && value <= 1000) {
										setCpChange(value);
									}
								}}
								placeholder="输入变动值，如 +50 或 -20"
								min={-1000}
								max={1000}
							/>
							{isIncrease && (
								<TrendingUp className="h-5 w-5 text-hh-orange-d" />
							)}
							{isDecrease && (
								<TrendingDown className="h-5 w-5 text-hh-muted" />
							)}
						</div>
						{cpChange !== 0 && (
							<p
								className={cn(
									"mt-1 text-sm font-medium",
									isIncrease
										? "text-hh-orange-d"
										: "text-hh-muted",
								)}
							>
								调整后积分: {newCpValue}
								{isIncrease && ` (+${cpChange})`}
								{isDecrease && ` (${cpChange})`}
							</p>
						)}
					</div>

					{/* 调整原因 */}
					<div>
						<Label className={HH_FIELD} htmlFor="reason">
							调整原因
						</Label>
						<Textarea
							id="reason"
							className={`mt-2 ${HH_TEXTAREA}`}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder="请详细描述调整CP的原因..."
							rows={3}
						/>
					</div>

					{/* 操作按钮（确认调整 = 写动作，零点击） */}
					<div className="flex justify-end space-x-2 pt-4">
						<Button
							className={HH_DIALOG_CANCEL}
							variant="outline"
							onClick={() => {
								setIsOpen(false);
								setCpChange(0);
								setReason("");
							}}
							disabled={loading}
						>
							取消
						</Button>
						<Button
							className={confirmBtn}
							onClick={handleSubmit}
							disabled={
								loading || cpChange === 0 || !reason.trim()
							}
						>
							{loading ? "处理中..." : "确认调整"}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

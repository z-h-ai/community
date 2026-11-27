"use client";

import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Label } from "@community/ui/ui/label";
import { Textarea } from "@community/ui/ui/textarea";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { parseRegistrationError } from "./registrationErrorUtils";

interface VolunteerRole {
	id: string;
	name: string;
	description: string;
	detailDescription?: string;
	cpPoints: number;
}

interface EventVolunteerRole {
	id: string;
	recruitCount: number;
	description?: string;
	volunteerRole: VolunteerRole;
}

interface VolunteerApplicationModalProps {
	isOpen: boolean;
	onClose: () => void;
	eventId: string;
	eventVolunteerRole: EventVolunteerRole;
	onSuccess?: () => void;
	eventContactInfo?: string;
	eventWechatQrCode?: string;
}

// 根据角色名称获取对应的emoji图标
const getIconForRole = (roleName: string): string => {
	const iconMap: Record<string, string> = {
		主持人: "🎤",
		签到接待: "👋",
		签到接待组: "👋",
		技术支持: "🔧",
		技术支持组: "🔧",
		记录摄影: "📸",
		记录摄影组: "📸",
		计时员: "⏰",
		物料管理: "📦",
		物料管理员: "📦",
	};

	return iconMap[roleName] || "👤";
};

export function VolunteerApplicationModal({
	isOpen,
	onClose,
	eventId,
	eventVolunteerRole,
	onSuccess,
	eventContactInfo,
	eventWechatQrCode,
}: VolunteerApplicationModalProps) {
	const [note, setNote] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSubmitted, setIsSubmitted] = useState(false);
	const t = useTranslations("events.volunteer.application");

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!note.trim()) {
			toast.error(t("noteRequired"));
			return;
		}

		setIsSubmitting(true);

		try {
			const response = await fetch(
				`/api/events/${eventId}/volunteers/apply`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						eventVolunteerRoleId: eventVolunteerRole.id,
						note: note.trim(),
					}),
				},
			);

			if (!response.ok) {
				const message = await parseRegistrationError(
					response,
					t("applyError"),
				);
				throw new Error(message);
			}

			const result = await response.json();
			toast.success(result.message || t("applySuccess"));
			setIsSubmitted(true);
			onSuccess?.();
		} catch (error) {
			console.error("Error applying for volunteer role:", error);
			toast.error(
				error instanceof Error ? error.message : t("applyError"),
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleClose = () => {
		setNote("");
		setIsSubmitting(false);
		setIsSubmitted(false);
		onClose();
	};

	if (!isOpen) {
		return null;
	}

	return (
		<Dialog open={isOpen} onOpenChange={handleClose}>
			{/* MODAL-FIT-R1-C1：表单类维持 sm:max-w-2xl 档；角色卡+二维码内容可超一屏
			    → Dialog 基类是 grid，显式 flex flex-col 让正文滚动、按钮区常驻 */}
			<DialogContent className="max-w-[calc(100vw-2rem)] max-h-[90vh] flex flex-col overflow-hidden sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>申请志愿者角色</DialogTitle>
					<DialogDescription>
						请填写您的申请信息，组织者将会审核您的申请。
					</DialogDescription>
				</DialogHeader>

				{!isSubmitted ? (
					<form
						onSubmit={handleSubmit}
						className="flex min-h-0 flex-1 flex-col space-y-6"
					>
						{/* MODAL-FIT-R1-C1：form 变纵向 flex（基类 grid 下必须显式 flex）；
						    D 口径修正：space-y 保持原 6 不压缩（用户要呼吸感） */}
						{/* 角色信息 */}
						<Card className="shrink-0">
							<CardHeader>
								<CardTitle className="flex items-center gap-3">
									<div className="w-8 h-8 flex items-center justify-center text-lg">
										{getIconForRole(
											eventVolunteerRole.volunteerRole
												.name,
										)}
									</div>
									<div>
										<div className="flex items-center gap-2">
											<span>
												{
													eventVolunteerRole
														.volunteerRole.name
												}
											</span>
											<Badge
												variant="outline"
												className="text-xs"
											>
												{
													eventVolunteerRole
														.volunteerRole.cpPoints
												}{" "}
												积分
											</Badge>
										</div>
									</div>
								</CardTitle>
							</CardHeader>
							<CardContent className="space-y-3">
								<div>
									<Label className="text-sm font-medium">
										角色描述
									</Label>
									<p className="text-sm text-muted-foreground mt-1">
										{
											eventVolunteerRole.volunteerRole
												.description
										}
									</p>
								</div>

								{eventVolunteerRole.volunteerRole
									.detailDescription && (
									<div>
										<Label className="text-sm font-medium">
											详细说明
										</Label>
										<div className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">
											{
												eventVolunteerRole.volunteerRole
													.detailDescription
											}
										</div>
									</div>
								)}

								{eventVolunteerRole.description && (
									<div>
										<Label className="text-sm font-medium">
											本次活动特殊要求
										</Label>
										<p className="text-xs text-hh-orange-d bg-hh-orange-soft p-2 rounded mt-1">
											📝 {eventVolunteerRole.description}
										</p>
									</div>
								)}

								<div>
									<Label className="text-sm font-medium">
										招募人数
									</Label>
									<p className="text-sm text-muted-foreground mt-1">
										需要 {eventVolunteerRole.recruitCount}{" "}
										人
									</p>
								</div>
							</CardContent>
						</Card>

						{/* 申请表单 */}
						{/* MODAL-FIT-R1-C1：申请说明区成为滚动主体 */}
						<div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
							<div>
								<Label
									htmlFor="note"
									className="text-sm font-medium"
								>
									申请说明{" "}
									<span className="text-hh-orange-d">*</span>
								</Label>
								<Textarea
									id="note"
									placeholder="请介绍您的相关经验、技能或申请这个志愿者角色的原因..."
									value={note}
									onChange={(e) => setNote(e.target.value)}
									className="mt-1"
									rows={4}
									required
								/>
								<p className="text-xs text-muted-foreground mt-1">
									请详细说明您申请这个角色的原因和相关经验，这将帮助组织者更好地了解您。
								</p>
							</div>
						</div>

						{/* 提交按钮 */}
						{/* MODAL-FIT-R1-C1：按钮区常驻，不随正文滚动 */}
						<div className="flex shrink-0 gap-3 justify-end">
							<Button
								type="button"
								variant="outline"
								onClick={handleClose}
							>
								取消
							</Button>
							<Button
								type="submit"
								disabled={isSubmitting || !note.trim()}
							>
								{isSubmitting ? "申请中..." : "提交申请"}
							</Button>
						</div>
					</form>
				) : (
					<div className="flex min-h-0 flex-1 flex-col space-y-6">
						{/* MODAL-FIT-R1-C1：成功态同走长弹窗结构，联系卡滚动、关闭按钮常驻 */}
						{/* 申请成功提示 */}
						<div className="shrink-0 text-center space-y-3 py-6">
							<div className="text-6xl">✅</div>
							<div>
								<h3 className="text-lg font-medium text-hh-orange-d">
									申请已提交
								</h3>
								<p className="text-sm text-muted-foreground mt-1">
									您的志愿者申请已成功提交，请等待活动组织者审核。
								</p>
							</div>
						</div>

						{/* 联系信息 */}
						{(eventContactInfo || eventWechatQrCode) && (
							// MODAL-FIT-R1-C1：联系卡（含二维码）成为滚动区
							<Card className="min-h-0 flex-1 overflow-y-auto">
								<CardHeader>
									<CardTitle className="text-base">
										活动联系方式
									</CardTitle>
									<p className="text-sm text-muted-foreground">
										申请期间如有疑问，可通过以下方式联系活动组织者：
									</p>
								</CardHeader>
								<CardContent className="space-y-4">
									{eventContactInfo && (
										<div>
											<Label className="text-sm font-medium">
												联系方式
											</Label>
											<p className="text-sm text-muted-foreground mt-1">
												{eventContactInfo}
											</p>
										</div>
									)}

									{eventWechatQrCode && (
										<div>
											<Label className="text-sm font-medium">
												志愿者微信群
											</Label>
											<div className="mt-2">
												<img
													src={eventWechatQrCode}
													alt="志愿者微信群二维码"
													className="w-32 h-32 border rounded"
												/>
												<p className="text-xs text-muted-foreground mt-1">
													扫码加入志愿者微信群
												</p>
											</div>
										</div>
									)}
								</CardContent>
							</Card>
						)}

						{/* MODAL-FIT-R1-C1：关闭按钮常驻 */}
						<div className="flex shrink-0 justify-end">
							<Button onClick={handleClose}>关闭</Button>
						</div>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

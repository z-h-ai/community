"use client";

import {
	HH_BTN,
	HH_BTN_GHOST,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_CARD,
	HH_H3,
	HH_NOTICE,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_WARN,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { Label } from "@community/ui/ui/label";
import { Textarea } from "@community/ui/ui/textarea";
import {
	CheckIcon,
	ClockIcon,
	EllipsisVerticalIcon,
	StarIcon,
	UserGroupIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline";
import { useState } from "react";
import { toast } from "sonner";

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

interface VolunteerRegistration {
	id: string;
	status: "APPLIED" | "APPROVED" | "REJECTED" | "CANCELLED";
	appliedAt: string;
	approvedAt?: string;
	note?: string;
	completed: boolean;
	completedAt?: string;
	cpAwarded: boolean;
	user: {
		id: string;
		name: string;
		image?: string;
		username?: string;
		userRoleString?: string;
		currentWorkOn?: string;
	};
}

interface EventVolunteerRole {
	id: string;
	recruitCount: number;
	requireApproval?: boolean; // Make optional to handle both cases
	isRequired?: boolean; // Legacy field for backward compatibility
	description?: string;
	volunteerRole: {
		id: string;
		name: string;
		description: string;
		iconUrl?: string;
		cpPoints: number;
	};
	registrations: VolunteerRegistration[];
}

interface VolunteerManagementProps {
	eventId: string;
	volunteerRoles: EventVolunteerRole[];
	isOrganizer?: boolean;
	onRefresh?: () => void;
}

export function VolunteerManagement({
	eventId,
	volunteerRoles,
	isOrganizer = false,
	onRefresh,
}: VolunteerManagementProps) {
	const [isApprovalDialogOpen, setIsApprovalDialogOpen] = useState(false);
	const [selectedRegistration, setSelectedRegistration] =
		useState<VolunteerRegistration | null>(null);
	const [approvalNote, setApprovalNote] = useState("");
	const [isLoading, setIsLoading] = useState(false);

	const handleApproval = async (
		registration: VolunteerRegistration,
		approved: boolean,
	) => {
		setSelectedRegistration(registration);
		setApprovalNote("");
		if (!approved) {
			setIsApprovalDialogOpen(true);
		} else {
			await submitApproval(registration.id, approved, "");
		}
	};

	const submitApproval = async (
		registrationId: string,
		approved: boolean,
		note: string,
	) => {
		setIsLoading(true);
		try {
			const response = await fetch(
				`/api/events/${eventId}/volunteer-admin/approve`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						volunteerRegistrationId: registrationId,
						approved,
						note,
					}),
				},
			);

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "操作失败");
			}

			const result = await response.json();
			toast.success(result.message);
			onRefresh?.();
		} catch (error) {
			console.error("审核失败:", error);
			toast.error(error instanceof Error ? error.message : "审核失败");
		} finally {
			setIsLoading(false);
			setIsApprovalDialogOpen(false);
			setSelectedRegistration(null);
		}
	};

	const handleCompleteWork = async (
		registration: VolunteerRegistration,
		completed: boolean,
	) => {
		setIsLoading(true);
		try {
			const response = await fetch(
				`/api/events/${eventId}/volunteer-admin/complete`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						volunteerRegistrationId: registration.id,
						completed,
					}),
				},
			);

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "操作失败");
			}

			const result = await response.json();
			toast.success(result.message);
			onRefresh?.();
		} catch (error) {
			console.error("标记完成状态失败:", error);
			toast.error(error instanceof Error ? error.message : "操作失败");
		} finally {
			setIsLoading(false);
		}
	};

	const getStatusBadge = (
		status: string,
		completed: boolean,
		cpAwarded: boolean,
	) => {
		if (status === "APPROVED" && completed) {
			return (
				<span className={hhStatusTagClass("APPROVED")}>
					已完成 {cpAwarded && "✨"}
				</span>
			);
		}

		switch (status) {
			case "APPLIED":
				return (
					<span className={hhStatusTagClass("PENDING")}>待审核</span>
				);
			case "APPROVED":
				return (
					<span className={hhStatusTagClass("APPROVED")}>已通过</span>
				);
			case "REJECTED":
				return (
					<span className={hhStatusTagClass("REJECTED")}>已拒绝</span>
				);
			case "CANCELLED":
				return (
					<span className={hhStatusTagClass("CANCELLED")}>
						已取消
					</span>
				);
			default:
				return <span className={HH_TAG_MUTED}>{status}</span>;
		}
	};

	const getPendingCount = (registrations: VolunteerRegistration[]) => {
		return registrations.filter((r) => r.status === "APPLIED").length;
	};

	const getApprovedCount = (registrations: VolunteerRegistration[]) => {
		return registrations.filter((r) => r.status === "APPROVED").length;
	};

	const getCompletedCount = (registrations: VolunteerRegistration[]) => {
		return registrations.filter(
			(r) => r.status === "APPROVED" && r.completed,
		).length;
	};

	if (!isOrganizer) {
		return (
			<Card className={HH_CARD}>
				<CardHeader className="p-0 pb-4">
					<CardTitle className={cn(HH_H3, "flex items-center gap-2")}>
						<UserGroupIcon className="size-5 text-hh-muted" />
						志愿者管理
					</CardTitle>
				</CardHeader>
				<CardContent className="p-0">
					<p className="text-[13px] leading-[1.6] text-hh-muted">
						只有活动组织者才能管理志愿者申请。
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-6">
			<Card className={HH_CARD}>
				<CardHeader className="p-0 pb-6">
					<CardTitle className={cn(HH_H3, "flex items-center gap-2")}>
						<UserGroupIcon className="size-5 text-hh-muted" />
						志愿者管理 ({volunteerRoles.length} 个角色)
					</CardTitle>
					<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
						审核志愿者申请并管理工作完成情况
					</CardDescription>
				</CardHeader>
				<CardContent className="p-0">
					{volunteerRoles.length === 0 ? (
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							此活动暂无志愿者角色招募。
						</p>
					) : (
						<div className="space-y-6">
							{volunteerRoles.map((eventVolunteerRole) => {
								const {
									volunteerRole,
									registrations,
									recruitCount,
									requireApproval,
									isRequired,
								} = eventVolunteerRole;
								const approvalRequired =
									requireApproval ?? isRequired ?? true;
								const pendingCount =
									getPendingCount(registrations);
								const approvedCount =
									getApprovedCount(registrations);
								const completedCount =
									getCompletedCount(registrations);

								return (
									<Card
										key={eventVolunteerRole.id}
										className="rounded-[14px] border border-hh-line bg-hh-bg p-0 shadow-none"
									>
										<CardHeader className="p-4 pb-3 md:p-5 md:pb-3">
											<div className="flex items-start justify-between">
												<div className="flex items-start gap-3">
													<div className="mt-1 flex size-8 items-center justify-center rounded-[12px] bg-hh-fill text-lg">
														{getIconForRole(
															volunteerRole.name,
														)}
													</div>
													<div>
														<div className="mb-1 flex items-center gap-2">
															<h4 className="text-[15px] font-semibold text-hh-ink">
																{
																	volunteerRole.name
																}
															</h4>
															{approvalRequired && (
																<span
																	className={
																		HH_TAG_INK
																	}
																>
																	需审批
																</span>
															)}
															{!approvalRequired && (
																<span
																	className={
																		HH_TAG_MUTED
																	}
																>
																	免审批
																</span>
															)}
															<span
																className={
																	HH_TAG_MUTED
																}
															>
																{
																	volunteerRole.cpPoints
																}{" "}
																积分
															</span>
														</div>
														<p className="text-[13px] leading-[1.6] text-hh-muted">
															{
																volunteerRole.description
															}
														</p>
														{eventVolunteerRole.description && (
															<p
																className={cn(
																	HH_NOTICE,
																	"mt-1",
																)}
															>
																📝{" "}
																{
																	eventVolunteerRole.description
																}
															</p>
														)}
													</div>
												</div>
												<div className="text-right">
													<div className="text-[13px] font-semibold leading-[1.6] text-hh-ink">
														{approvedCount} /{" "}
														{recruitCount} 已确认
													</div>
													<div className="text-xs leading-[1.6] text-hh-muted">
														{completedCount} 已完成
													</div>
													{pendingCount > 0 && (
														<span
															className={cn(
																HH_TAG_WARN,
																"mt-1",
															)}
														>
															{pendingCount}{" "}
															待审核
														</span>
													)}
												</div>
											</div>
										</CardHeader>

										{registrations.length > 0 && (
											<CardContent className="p-4 pt-0 md:p-5 md:pt-0">
												<div className="space-y-3">
													{registrations.map(
														(registration) => (
															<div
																key={
																	registration.id
																}
																className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-hh-line bg-hh-surface p-3"
															>
																<div className="flex items-center gap-3">
																	<Avatar className="size-10">
																		<AvatarImage
																			src={
																				registration
																					.user
																					.image
																			}
																		/>
																		<AvatarFallback>
																			{registration.user.name.charAt(
																				0,
																			)}
																		</AvatarFallback>
																	</Avatar>
																	<div>
																		<div className="text-[15px] font-semibold text-hh-ink">
																			{
																				registration
																					.user
																					.name
																			}
																		</div>
																		{registration
																			.user
																			.userRoleString && (
																			<div className="text-[13px] leading-[1.6] text-hh-muted">
																				{
																					registration
																						.user
																						.userRoleString
																				}
																			</div>
																		)}
																		<div className="mt-1 flex items-center gap-2">
																			{getStatusBadge(
																				registration.status,
																				registration.completed,
																				registration.cpAwarded,
																			)}
																			<span className="text-xs text-hh-muted">
																				申请时间：
																				{new Date(
																					registration.appliedAt,
																				).toLocaleDateString()}
																			</span>
																		</div>
																		{registration.note && (
																			<div className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
																				申请备注：
																				{
																					registration.note
																				}
																			</div>
																		)}
																	</div>
																</div>

																<DropdownMenu>
																	<DropdownMenuTrigger
																		asChild
																	>
																		<Button
																			variant="ghost"
																			size="sm"
																			disabled={
																				isLoading
																			}
																			className="text-hh-muted"
																		>
																			<EllipsisVerticalIcon className="size-4" />
																		</Button>
																	</DropdownMenuTrigger>
																	<DropdownMenuContent align="end">
																		{registration.status ===
																			"APPLIED" && (
																			<>
																				<DropdownMenuItem
																					onClick={() =>
																						handleApproval(
																							registration,
																							true,
																						)
																					}
																					className="text-hh-orange-d"
																				>
																					<CheckIcon className="mr-2 size-4" />
																					通过申请
																				</DropdownMenuItem>
																				<DropdownMenuItem
																					onClick={() =>
																						handleApproval(
																							registration,
																							false,
																						)
																					}
																					className="text-hh-orange-d"
																				>
																					<XMarkIcon className="mr-2 size-4" />
																					拒绝申请
																				</DropdownMenuItem>
																			</>
																		)}
																		{registration.status ===
																			"APPROVED" && (
																			<DropdownMenuItem
																				onClick={() =>
																					handleCompleteWork(
																						registration,
																						!registration.completed,
																					)
																				}
																				className={
																					registration.completed
																						? "text-hh-orange-d"
																						: "text-hh-orange-d"
																				}
																			>
																				{registration.completed ? (
																					<>
																						<ClockIcon className="mr-2 size-4" />
																						取消完成
																					</>
																				) : (
																					<>
																						<StarIcon className="mr-2 size-4" />
																						标记完成
																					</>
																				)}
																			</DropdownMenuItem>
																		)}
																	</DropdownMenuContent>
																</DropdownMenu>
															</div>
														),
													)}
												</div>
											</CardContent>
										)}
									</Card>
								);
							})}
						</div>
					)}
				</CardContent>
			</Card>

			{/* 拒绝申请对话框 */}
			<Dialog
				open={isApprovalDialogOpen}
				onOpenChange={setIsApprovalDialogOpen}
			>
				{/* MODAL-FIT-R1：拒绝原因轻表单 md 档（显式覆盖共享默认，避免随 SHELL 基线漂移） */}
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-md">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							拒绝志愿者申请
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							您确定要拒绝 {selectedRegistration?.user.name}{" "}
							的志愿者申请吗？
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-4">
						<div>
							<Label htmlFor="note">拒绝原因（可选）</Label>
							<Textarea
								id="note"
								placeholder="请输入拒绝原因，这将发送给申请者..."
								value={approvalNote}
								onChange={(e) =>
									setApprovalNote(e.target.value)
								}
							/>
						</div>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							className={cn(HH_BTN_GHOST)}
							onClick={() => setIsApprovalDialogOpen(false)}
							disabled={isLoading}
						>
							取消
						</Button>
						<Button
							variant="destructive"
							className={cn(HH_BTN, HH_BTN_DANGER)}
							onClick={() =>
								selectedRegistration &&
								submitApproval(
									selectedRegistration.id,
									false,
									approvalNote,
								)
							}
							disabled={isLoading}
						>
							{isLoading ? "处理中..." : "确认拒绝"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}

"use client";

import {
	HH_BTN,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_HEAD,
	HH_DANGER_TEXT,
	HH_H3,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Checkbox } from "@community/ui/ui/checkbox";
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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import {
	MemberSearchInput,
	type MemberSearchUser,
} from "@shared/components/MemberSearchInput";
import {
	AlertCircle,
	CheckCircle,
	Clock,
	Mail,
	Trash2,
	UserPlus,
	XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface EventAdmin {
	id: string;
	eventId: string;
	userId?: string;
	email: string;
	role: "ADMIN" | "SUPER_ADMIN";
	status: "PENDING" | "ACCEPTED" | "REJECTED" | "REMOVED";
	canEditEvent: boolean;
	canManageRegistrations: boolean;
	canManageAdmins: boolean;
	invitedAt: string;
	acceptedAt?: string;
	user?: {
		id: string;
		name: string;
		email: string;
		image?: string;
		username?: string;
	};
	inviter: {
		id: string;
		name: string;
		username?: string;
	};
}

interface EventAdminManagerProps {
	eventId: string;
}

export function EventAdminManager({ eventId }: EventAdminManagerProps) {
	const [admins, setAdmins] = useState<EventAdmin[]>([]);
	const [loading, setLoading] = useState(true);
	const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
	const [inviteForm, setInviteForm] = useState({
		userId: "",
		role: "ADMIN" as "ADMIN" | "SUPER_ADMIN",
		canEditEvent: true,
		canManageRegistrations: true,
		canManageAdmins: false,
	});
	// DEF-EVENTS-019（B3）：邀请方式双轨——站内直加（userId，即 ACCEPTED
	// 生效，原有行为零变化）与邮箱邀请（email，走既有 PENDING 审批链：
	// 被邀请人在「我的任务 · 邀请」Tab 接受/拒绝，列表呈现 待接受/已拒绝
	// 徽标）。此前 UI 只能直加，审批链三态（PENDING/REJECTED）无 UI 生产
	// 入口，邮箱路径只能靠 API 直调。
	const [inviteMode, setInviteMode] = useState<"user" | "email">("user");
	const [inviteEmail, setInviteEmail] = useState("");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedUser, setSelectedUser] = useState<MemberSearchUser | null>(
		null,
	);
	const [submitting, setSubmitting] = useState(false);
	const [adminToRemove, setAdminToRemove] = useState<EventAdmin | null>(null);
	const toastsT = useTranslations("dashboard.events.adminManager.toasts");

	// 处理用户选择
	const handleUserSelect = (user: MemberSearchUser) => {
		setSelectedUser(user);
		setInviteForm((current) => ({ ...current, userId: user.id }));
		setSearchQuery(user.name);
	};

	const clearSelectedUser = () => {
		setSelectedUser(null);
		setInviteForm((current) => ({ ...current, userId: "" }));
	};

	// 清除选择
	const clearSelection = () => {
		clearSelectedUser();
		setSearchQuery("");
	};

	useEffect(() => {
		fetchAdmins();
	}, [eventId]);

	const fetchAdmins = async () => {
		try {
			const response = await fetch(`/api/events/${eventId}/admins`);
			if (response.ok) {
				const data = await response.json();
				setAdmins(data.data || []);
			} else {
				toast.error(toastsT("fetchFailed"));
			}
		} catch (error) {
			console.error("Failed to fetch admins:", error);
			toast.error(toastsT("fetchFailed"));
		} finally {
			setLoading(false);
		}
	};

	const handleInviteSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setSubmitting(true);

		const normalizedEmail = inviteEmail.trim().toLowerCase();
		if (
			inviteMode === "email" &&
			!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
		) {
			toast.error("请输入合法的邮箱地址");
			setSubmitting(false);
			return;
		}

		try {
			const response = await fetch(
				`/api/events/${eventId}/admins/invite`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(
						inviteMode === "email"
							? {
									email: normalizedEmail,
									role: inviteForm.role,
									canEditEvent: inviteForm.canEditEvent,
									canManageRegistrations:
										inviteForm.canManageRegistrations,
									canManageAdmins: inviteForm.canManageAdmins,
								}
							: inviteForm,
					),
				},
			);

			if (response.ok) {
				toast.success(
					inviteMode === "email"
						? "邀请已发送，等待对方在「我的任务 · 邀请」中确认"
						: toastsT("addSuccess"),
				);
				setInviteDialogOpen(false);
				setInviteForm({
					userId: "",
					role: "ADMIN",
					canEditEvent: true,
					canManageRegistrations: true,
					canManageAdmins: false,
				});
				setInviteEmail("");
				clearSelection();
				fetchAdmins();
			} else {
				const errorData = await response.json();
				toast.error(errorData.error || toastsT("addFailed"));
			}
		} catch (error) {
			console.error("Error adding admin:", error);
			toast.error(toastsT("addFailed"));
		} finally {
			setSubmitting(false);
		}
	};

	const handleRemoveAdmin = async (admin: EventAdmin) => {
		if (!admin.id) {
			return;
		}

		try {
			const response = await fetch(
				`/api/events/${eventId}/admins/${admin.id}`,
				{
					method: "DELETE",
				},
			);

			if (response.ok) {
				toast.success(toastsT("removeSuccess"));
				fetchAdmins();
			} else {
				const errorData = await response.json();
				toast.error(errorData.error || toastsT("removeFailed"));
			}
		} catch (error) {
			console.error("Error removing admin:", error);
			toast.error(toastsT("removeFailed"));
		}
		setAdminToRemove(null);
	};

	const getStatusBadge = (status: EventAdmin["status"]) => {
		const statusConfig = {
			PENDING: {
				variant: "outline" as const,
				text: "待接受",
				icon: Clock,
				color: "text-hh-orange-d",
				tag: HH_TAG_WARN,
			},
			ACCEPTED: {
				variant: "default" as const,
				text: "已接受",
				icon: CheckCircle,
				color: "text-hh-orange-d",
				tag: HH_TAG_HOT,
			},
			REJECTED: {
				variant: "destructive" as const,
				text: "已拒绝",
				icon: XCircle,
				color: "text-hh-orange-d",
				tag: HH_TAG_MUTED,
			},
			REMOVED: {
				variant: "secondary" as const,
				text: "已移除",
				icon: AlertCircle,
				color: "text-hh-muted",
				tag: HH_TAG_MUTED,
			},
		};
		return (
			statusConfig[status] || {
				variant: "outline" as const,
				text: status,
				icon: Clock,
				color: "",
			}
		);
	};

	const getRoleBadge = (role: EventAdmin["role"]) => {
		return role === "SUPER_ADMIN"
			? {
					variant: "secondary" as const,
					text: "超级管理员",
					tag: HH_TAG_HOT,
				}
			: {
					variant: "outline" as const,
					text: "管理员",
					tag: HH_TAG_MUTED,
				};
	};

	if (loading) {
		return (
			<Card className={HH_CARD}>
				<CardHeader>
					<div className="animate-pulse space-y-3">
						<div className="h-6 bg-hh-fill rounded w-32" />
						<div className="h-4 bg-hh-fill rounded w-64" />
					</div>
				</CardHeader>
				<CardContent>
					<div className="animate-pulse space-y-3">
						<div className="h-10 bg-hh-fill rounded" />
						<div className="h-32 bg-hh-fill rounded" />
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className={HH_CARD}>
			<CardHeader className={HH_CARD_HEAD}>
				<div className="flex items-start justify-between gap-3">
					<div className="min-w-0">
						<CardTitle className={HH_H3}>活动管理员</CardTitle>
						<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
							管理可以编辑活动和处理报名的管理员
						</CardDescription>
					</div>
					<Dialog
						open={inviteDialogOpen}
						onOpenChange={setInviteDialogOpen}
					>
						<DialogTrigger asChild>
							<Button
								className={cn(
									HH_BTN_PRIMARY,
									HH_BTN_SM,
									"shrink-0",
								)}
							>
								<UserPlus className="w-4 h-4 sm:mr-2" />
								<span className="hidden sm:inline">
									添加管理员
								</span>
							</Button>
						</DialogTrigger>
						{/* MODAL-FIT-R1：邀请表单 2xl 档 + 桌面 88vh 内兜底滚动 */}
						<DialogContent className="flex max-h-[85vh] flex-col rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-2xl lg:max-h-[88vh]">
							<DialogHeader>
								<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
									添加活动管理员
								</DialogTitle>
								<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
									{inviteMode === "email"
										? "向邮箱发送管理员邀请，对方确认后生效"
										: "搜索并选择用户添加为活动管理员"}
								</DialogDescription>
							</DialogHeader>
							<form
								onSubmit={handleInviteSubmit}
								className="min-h-0 flex-1 space-y-4 overflow-y-auto"
							>
								{/* DEF-EVENTS-019（B3）：邀请方式切换 */}
								<div className="flex items-center gap-1 rounded-full border border-hh-line bg-hh-fill p-1">
									<button
										type="button"
										onClick={() => setInviteMode("user")}
										className={cn(
											"flex-1 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors",
											inviteMode === "user"
												? "bg-hh-selected text-hh-white"
												: "text-hh-muted hover:text-hh-ink",
										)}
									>
										站内用户
									</button>
									<button
										type="button"
										onClick={() => setInviteMode("email")}
										className={cn(
											"flex-1 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors",
											inviteMode === "email"
												? "bg-hh-selected text-hh-white"
												: "text-hh-muted hover:text-hh-ink",
										)}
									>
										邮箱邀请
									</button>
								</div>

								{inviteMode === "email" ? (
									<div className="space-y-2">
										<Label htmlFor="inviteEmail">
											对方邮箱
										</Label>
										<Input
											id="inviteEmail"
											type="email"
											value={inviteEmail}
											onChange={(event) =>
												setInviteEmail(
													event.target.value,
												)
											}
											placeholder="name@example.com"
											autoComplete="email"
										/>
										<p className="text-xs leading-[1.6] text-hh-muted">
											对方接受邀请后成为管理员；可随时在
											「我的任务 · 邀请」中处理
										</p>
									</div>
								) : (
									<div className="space-y-2">
										<Label htmlFor="userSearch">
											搜索用户
										</Label>
										<MemberSearchInput
											id="userSearch"
											value={searchQuery}
											onValueChange={(query) => {
												setSearchQuery(query);
												if (selectedUser) {
													clearSelectedUser();
												}
											}}
											onSelect={handleUserSelect}
											placeholder="输入姓名、用户名或手机号搜索..."
										/>
										{selectedUser && (
											<div className="mt-2 flex items-center justify-between rounded-[14px] border border-hh-line bg-hh-bg p-3">
												<div className="flex items-center space-x-3">
													<Avatar className="h-8 w-8">
														<AvatarImage
															src={
																selectedUser.image
															}
														/>
														<AvatarFallback>
															{selectedUser.name[0]?.toUpperCase()}
														</AvatarFallback>
													</Avatar>
													<div>
														<div className="text-sm font-semibold text-hh-ink">
															{selectedUser.name}
														</div>
														<div className="text-xs text-hh-muted">
															{selectedUser.username &&
																`@${selectedUser.username}`}
															{selectedUser.userRoleString && (
																<span
																	className={
																		selectedUser.username
																			? " • "
																			: ""
																	}
																>
																	{
																		selectedUser.userRoleString
																	}
																</span>
															)}
														</div>
													</div>
												</div>
												<Button
													type="button"
													variant="ghost"
													size="sm"
													onClick={clearSelection}
													className={cn(
														HH_BTN_GHOST,
														HH_BTN_SM,
													)}
												>
													×
												</Button>
											</div>
										)}
									</div>
								)}

								<div className="space-y-2">
									<Label htmlFor="role">角色</Label>
									<Select
										value={inviteForm.role}
										onValueChange={(value) =>
											setInviteForm({
												...inviteForm,
												role: value as
													| "ADMIN"
													| "SUPER_ADMIN",
												canManageAdmins:
													value === "SUPER_ADMIN",
											})
										}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="ADMIN">
												管理员
											</SelectItem>
											<SelectItem value="SUPER_ADMIN">
												超级管理员
											</SelectItem>
										</SelectContent>
									</Select>
								</div>

								<div className="space-y-3">
									<Label>权限设置</Label>
									<div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
										<div className="flex items-center space-x-2">
											<Checkbox
												id="canEditEvent"
												className="data-[state=checked]:bg-hh-primary data-[state=checked]:border-hh-primary data-[state=checked]:text-hh-white"
												checked={
													inviteForm.canEditEvent
												}
												onCheckedChange={(checked) =>
													setInviteForm({
														...inviteForm,
														canEditEvent: !!checked,
													})
												}
											/>
											<Label htmlFor="canEditEvent">
												可以编辑活动信息
											</Label>
										</div>
										<div className="flex items-center space-x-2">
											<Checkbox
												id="canManageRegistrations"
												className="data-[state=checked]:bg-hh-primary data-[state=checked]:border-hh-primary data-[state=checked]:text-hh-white"
												checked={
													inviteForm.canManageRegistrations
												}
												onCheckedChange={(checked) =>
													setInviteForm({
														...inviteForm,
														canManageRegistrations:
															!!checked,
													})
												}
											/>
											<Label htmlFor="canManageRegistrations">
												可以管理活动报名
											</Label>
										</div>
										<div className="flex items-center space-x-2">
											<Checkbox
												id="canManageAdmins"
												className="data-[state=checked]:bg-hh-primary data-[state=checked]:border-hh-primary data-[state=checked]:text-hh-white"
												checked={
													inviteForm.canManageAdmins
												}
												onCheckedChange={(checked) =>
													setInviteForm({
														...inviteForm,
														canManageAdmins:
															!!checked,
													})
												}
												disabled={
													inviteForm.role !==
													"SUPER_ADMIN"
												}
											/>
											<Label
												htmlFor="canManageAdmins"
												className={
													inviteForm.role !==
													"SUPER_ADMIN"
														? "text-hh-muted"
														: ""
												}
											>
												可以管理其他管理员{" "}
												{inviteForm.role !==
													"SUPER_ADMIN" &&
													"(仅超级管理员)"}
											</Label>
										</div>
									</div>
								</div>

								<div className="flex justify-end space-x-2">
									<Button
										type="button"
										onClick={() =>
											setInviteDialogOpen(false)
										}
										className={cn(HH_BTN_GHOST)}
									>
										取消
									</Button>
									<Button
										type="submit"
										disabled={
											submitting ||
											(inviteMode === "user"
												? !selectedUser
												: inviteEmail.trim().length ===
													0)
										}
										className={cn(HH_BTN_PRIMARY)}
									>
										{submitting
											? "处理中..."
											: inviteMode === "email"
												? "发送邀请"
												: "添加管理员"}
									</Button>
								</div>
							</form>
						</DialogContent>
					</Dialog>
				</div>
			</CardHeader>
			<CardContent>
				{admins.length === 0 ? (
					<div
						className={cn(
							HH_CARD_DASHED,
							"text-[13px] leading-[1.6] text-hh-muted",
						)}
					>
						暂无活动管理员
						<div className="mt-2">
							<Button
								onClick={() => setInviteDialogOpen(true)}
								className={cn(HH_BTN_GHOST)}
							>
								添加第一个管理员
							</Button>
						</div>
					</div>
				) : (
					<>
						{/* Mobile card view */}
						<div className="space-y-3 md:hidden">
							{admins.map((admin) => {
								const statusConfig = getStatusBadge(
									admin.status,
								);
								const roleConfig = getRoleBadge(admin.role);
								const StatusIcon = statusConfig.icon;

								return (
									<div
										key={admin.id}
										className="space-y-3 rounded-[14px] border border-hh-line bg-hh-bg p-4"
									>
										<div className="flex items-start justify-between gap-3">
											<div className="flex items-center gap-3 min-w-0">
												<Avatar className="h-10 w-10 shrink-0">
													<AvatarImage
														src={admin.user?.image}
													/>
													<AvatarFallback>
														{admin.user
															?.name?.[0] ||
															admin.email[0].toUpperCase()}
													</AvatarFallback>
												</Avatar>
												<div className="min-w-0">
													<div className="truncate text-[15px] font-semibold text-hh-ink">
														{admin.user?.name ||
															"未注册用户"}
													</div>
													<div className="flex items-center text-xs text-hh-muted">
														<Mail className="w-3 h-3 mr-1 shrink-0" />
														<span className="truncate">
															{admin.email}
														</span>
													</div>
												</div>
											</div>
											{admin.status === "ACCEPTED" && (
												<Button
													size="sm"
													variant="outline"
													onClick={() =>
														setAdminToRemove(admin)
													}
													className={cn(
														HH_BTN_GHOST,
														HH_DANGER_TEXT,
														HH_BTN_SM,
														"shrink-0",
													)}
												>
													<Trash2 className="w-4 h-4" />
												</Button>
											)}
										</div>
										<div className="flex flex-wrap items-center gap-2">
											<Badge
												variant={roleConfig.variant}
												className={roleConfig.tag}
											>
												{roleConfig.text}
											</Badge>
											<div className="flex items-center gap-1">
												<StatusIcon
													className={`w-3.5 h-3.5 ${statusConfig.color}`}
												/>
												<Badge
													variant={
														statusConfig.variant
													}
													className={statusConfig.tag}
												>
													{statusConfig.text}
												</Badge>
											</div>
										</div>
										<div className="flex flex-wrap gap-1">
											{admin.canEditEvent && (
												<span className={HH_TAG_MUTED}>
													可编辑活动
												</span>
											)}
											{admin.canManageRegistrations && (
												<span className={HH_TAG_MUTED}>
													可管理报名
												</span>
											)}
											{admin.canManageAdmins && (
												<span className={HH_TAG_MUTED}>
													可管理管理员
												</span>
											)}
										</div>
										<div className="text-xs leading-[1.6] text-hh-muted">
											{new Date(
												admin.invitedAt,
											).toLocaleDateString()}{" "}
											由 {admin.inviter.name} 邀请
										</div>
									</div>
								);
							})}
						</div>

						{/* Desktop table view */}
						<div className="hidden md:block">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>用户</TableHead>
										<TableHead>角色</TableHead>
										<TableHead>权限</TableHead>
										<TableHead>状态</TableHead>
										<TableHead>邀请时间</TableHead>
										<TableHead>操作</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{admins.map((admin) => {
										const statusConfig = getStatusBadge(
											admin.status,
										);
										const roleConfig = getRoleBadge(
											admin.role,
										);
										const StatusIcon = statusConfig.icon;

										return (
											<TableRow key={admin.id}>
												<TableCell>
													<div className="flex items-center space-x-3">
														<Avatar className="h-8 w-8">
															<AvatarImage
																src={
																	admin.user
																		?.image
																}
															/>
															<AvatarFallback>
																{admin.user
																	?.name?.[0] ||
																	admin.email[0].toUpperCase()}
															</AvatarFallback>
														</Avatar>
														<div>
															<div className="text-[15px] font-semibold text-hh-ink">
																{admin.user
																	?.name ||
																	"未注册用户"}
															</div>
															<div className="flex items-center text-[13px] leading-[1.6] text-hh-muted">
																<Mail className="w-3 h-3 mr-1" />
																{admin.email}
															</div>
														</div>
													</div>
												</TableCell>
												<TableCell>
													<Badge
														variant={
															roleConfig.variant
														}
														className={
															roleConfig.tag
														}
													>
														{roleConfig.text}
													</Badge>
												</TableCell>
												<TableCell>
													<div className="space-y-1">
														{admin.canEditEvent && (
															<div
																className={
																	HH_TAG_MUTED
																}
															>
																可编辑活动
															</div>
														)}
														{admin.canManageRegistrations && (
															<div
																className={
																	HH_TAG_MUTED
																}
															>
																可管理报名
															</div>
														)}
														{admin.canManageAdmins && (
															<div
																className={
																	HH_TAG_MUTED
																}
															>
																可管理管理员
															</div>
														)}
													</div>
												</TableCell>
												<TableCell>
													<div className="flex items-center space-x-2">
														<StatusIcon
															className={`w-4 h-4 ${statusConfig.color}`}
														/>
														<Badge
															variant={
																statusConfig.variant
															}
															className={
																statusConfig.tag
															}
														>
															{statusConfig.text}
														</Badge>
													</div>
												</TableCell>
												<TableCell>
													<div className="text-[13px] leading-[1.6] text-hh-muted">
														{new Date(
															admin.invitedAt,
														).toLocaleDateString()}
													</div>
													<div className="text-xs leading-[1.6] text-hh-muted">
														由 {admin.inviter.name}{" "}
														邀请
													</div>
												</TableCell>
												<TableCell>
													{admin.status ===
														"ACCEPTED" && (
														<Button
															size="sm"
															variant="outline"
															onClick={() =>
																setAdminToRemove(
																	admin,
																)
															}
															className={cn(
																HH_BTN_GHOST,
																HH_DANGER_TEXT,
																HH_BTN_SM,
															)}
														>
															<Trash2 className="w-4 h-4" />
														</Button>
													)}
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</div>
					</>
				)}
			</CardContent>

			<AlertDialog
				open={!!adminToRemove}
				onOpenChange={() => setAdminToRemove(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>确认移除管理员</AlertDialogTitle>
						<AlertDialogDescription>
							确定要移除 {adminToRemove?.email}{" "}
							的活动管理员权限吗？ 此操作无法撤销。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>取消</AlertDialogCancel>
						<AlertDialogAction
							onClick={() =>
								adminToRemove &&
								handleRemoveAdmin(adminToRemove)
							}
							className={cn(HH_BTN, HH_BTN_DANGER)}
						>
							移除
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</Card>
	);
}

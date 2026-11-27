"use client";

/**
 * P022 /admin/functional-roles 花火迁移（IMPL-R1-15）。
 * 视觉层：画布 #FAFAF8 + 卡族 24px/line/surface（角色行 = fill 底软卡）+
 * 标签四族（启用热橙 / 停用弱）+ 主 CTA 橙 + D-7 错误文案橙深字 + 空态虚线卡。
 * 写动作红线：创建角色 / 保存修改改为 AlertDialog 二次确认（T-ADMIN-V31-01 FE-5，
 * 先校验后弹窗，确认回调执行原提交）；停用·启用（直发 PATCH）保持零点击；
 * 编辑弹窗开→取消可取证。403 失败明确提示「无权限」（FE-4），其余数据流零变化。
 */

import { createFunctionalRoleDisplayNameResolver } from "@/features/functional-roles/display-name";
import { useToast } from "@/hooks/use-toast";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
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
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { Switch } from "@community/ui/ui/switch";
import { Textarea } from "@community/ui/ui/textarea";
import { useOptionalSession } from "@shared/auth/hooks/use-session";
import {
	Loader2,
	Pencil,
	Plus,
	RefreshCcw,
	ShieldCheck,
	ShieldOff,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED_SM,
	HH_CARD_SOFT,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_EMPTY_ICON,
	HH_ERROR_TEXT,
	HH_FIELD,
	HH_H3,
	HH_INPUT,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SWITCH,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface FunctionalRoleItem {
	id: string;
	name: string;
	description: string;
	applicableScope: string | null;
	isActive: boolean;
	createdAt?: string;
	updatedAt?: string;
}

export function SystemFunctionalRolesManagement() {
	const { toast } = useToast();
	const { user } = useOptionalSession();
	const systemRoleMessages = useTranslations("profile.systemRoles");

	// AD-07（工单 T-ADMIN-IMPL-03，断点 D-5）：读/写分离门。
	// 列表读 GET /api/admin/functional-roles 要求 VIEW_FUNCTIONAL_ROLES
	//（operation_admin 持有 → 页面保留可见）；创建/编辑/停用启用写端点要求
	// MANAGE_FUNCTIONAL_ROLES（operation_admin 不持有）→ 写入口按权限条件渲染，
	// 不再渲染必 403 的按钮。MANAGE_FUNCTIONAL_ROLES 仅 super_admin 持有。
	const canManageFunctionalRoles = hasPermission(
		user,
		AdminPermission.MANAGE_FUNCTIONAL_ROLES,
	);
	const resolveRoleDisplayName = useMemo(
		() =>
			createFunctionalRoleDisplayNameResolver((key) =>
				systemRoleMessages(
					key as Parameters<typeof systemRoleMessages>[0],
				),
			),
		[systemRoleMessages],
	);

	const [roles, setRoles] = useState<FunctionalRoleItem[]>([]);
	const [rolesLoading, setRolesLoading] = useState(false);
	const [rolesError, setRolesError] = useState<string | null>(null);

	const [createName, setCreateName] = useState("");
	const [createDescription, setCreateDescription] = useState("");
	const [createScope, setCreateScope] = useState("");
	const [createLoading, setCreateLoading] = useState(false);

	const [editingRole, setEditingRole] = useState<FunctionalRoleItem | null>(
		null,
	);
	const [editDescription, setEditDescription] = useState("");
	const [editScope, setEditScope] = useState("");
	const [editActive, setEditActive] = useState(true);
	const [editLoading, setEditLoading] = useState(false);
	// FE-5：新增/保存修改前的二次确认（受控 open，先校验后弹窗）
	const [isCreateConfirmOpen, setIsCreateConfirmOpen] = useState(false);
	const [isEditConfirmOpen, setIsEditConfirmOpen] = useState(false);

	useEffect(() => {
		void fetchRoles();
	}, []);

	async function fetchRoles() {
		try {
			setRolesLoading(true);
			setRolesError(null);
			const params = new URLSearchParams({
				roleType: "system",
				includeInactive: "true",
			});
			const response = await fetch(
				`/api/admin/functional-roles?${params.toString()}`,
			);

			if (!response.ok) {
				const errorText = await response.text();
				throw new Error(errorText || "加载系统职能角色失败");
			}

			const data = await response.json();
			setRoles(data.roles || []);
		} catch (error) {
			setRolesError(
				error instanceof Error ? error.message : "加载系统职能角色失败",
			);
		} finally {
			setRolesLoading(false);
		}
	}

	// 表单校验（FE-5：先校验后弹窗——校验失败不进二次确认）
	function validateCreateForm() {
		const trimmedName = createName.trim();
		const trimmedDescription = createDescription.trim();

		if (!trimmedName || !trimmedDescription) {
			toast({
				title: "请填写完整信息",
				description: "角色名称和描述不能为空",
				variant: "destructive",
			});
			return false;
		}

		const keyPattern = /^[a-zA-Z][a-zA-Z0-9_]*$/;
		if (!keyPattern.test(trimmedName)) {
			toast({
				title: "名称格式不正确",
				description:
					"翻译 key 仅支持字母、数字和下划线，且必须以字母开头",
				variant: "destructive",
			});
			return false;
		}

		return true;
	}

	async function handleCreateRole() {
		const trimmedName = createName.trim();
		const trimmedDescription = createDescription.trim();

		if (!validateCreateForm()) {
			return;
		}

		try {
			setCreateLoading(true);
			const response = await fetch("/api/admin/functional-roles", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					name: trimmedName,
					description: trimmedDescription,
					applicableScope: createScope.trim() || undefined,
				}),
			});

			if (!response.ok) {
				// FE-4：403 不再吞成泛化失败，明确无权限反馈
				if (response.status === 403) {
					throw new Error(
						"无权限执行此操作，仅超级管理员可管理系统职能角色",
					);
				}
				const errorData = await response.json().catch(() => null);
				throw new Error(errorData?.error || "创建系统职能角色失败");
			}

			toast({
				title: "创建成功",
				description: "系统职能角色已创建，记得更新各语言的翻译显示",
			});

			setCreateName("");
			setCreateDescription("");
			setCreateScope("");
			void fetchRoles();
		} catch (error) {
			toast({
				title: "创建失败",
				description:
					error instanceof Error
						? error.message
						: "创建系统职能角色失败",
				variant: "destructive",
			});
		} finally {
			setCreateLoading(false);
		}
	}

	function openEditDialog(role: FunctionalRoleItem) {
		setEditingRole(role);
		setEditDescription(role.description);
		setEditScope(role.applicableScope ?? "");
		setEditActive(role.isActive);
	}

	function closeEditDialog() {
		setEditingRole(null);
		setEditDescription("");
		setEditScope("");
		setEditActive(true);
		setIsEditConfirmOpen(false);
	}

	async function handleUpdateRole() {
		if (!editingRole) {
			return;
		}

		try {
			setEditLoading(true);
			const response = await fetch(
				`/api/admin/functional-roles/${editingRole.id}`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						description: editDescription.trim(),
						applicableScope: editScope.trim() || null,
						isActive: editActive,
					}),
				},
			);

			if (!response.ok) {
				// FE-4：403 不再吞成泛化失败，明确无权限反馈
				if (response.status === 403) {
					throw new Error(
						"无权限执行此操作，仅超级管理员可管理系统职能角色",
					);
				}
				const errorData = await response.json().catch(() => null);
				throw new Error(errorData?.error || "更新系统职能角色失败");
			}

			toast({
				title: "更新成功",
				description: "系统职能角色信息已更新",
			});

			closeEditDialog();
			void fetchRoles();
		} catch (error) {
			toast({
				title: "更新失败",
				description:
					error instanceof Error
						? error.message
						: "更新系统职能角色失败",
				variant: "destructive",
			});
		} finally {
			setEditLoading(false);
		}
	}

	async function handleToggleRole(role: FunctionalRoleItem) {
		try {
			const response = await fetch(
				`/api/admin/functional-roles/${role.id}`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ isActive: !role.isActive }),
				},
			);

			if (!response.ok) {
				// FE-4：403 不再吞成泛化失败，明确无权限反馈
				if (response.status === 403) {
					throw new Error(
						"无权限执行此操作，仅超级管理员可管理系统职能角色",
					);
				}
				const errorData = await response.json().catch(() => null);
				throw new Error(errorData?.error || "更新角色状态失败");
			}

			toast({
				title: role.isActive ? "已停用" : "已启用",
				description: `${resolveRoleDisplayName(role)} 已${
					role.isActive ? "停用" : "启用"
				}`,
			});

			void fetchRoles();
		} catch (error) {
			toast({
				title: "操作失败",
				description:
					error instanceof Error ? error.message : "更新角色状态失败",
				variant: "destructive",
			});
		}
	}

	return (
		<div className={`${HH_CANVAS} space-y-6 p-4 sm:p-6`}>
			<div className="space-y-2">
				<h2 className={HH_PAGE_TITLE}>系统职能角色管理</h2>
				<p className={HH_PAGE_SUB}>
					这里管理所有系统预设的职能角色。角色名称会作为翻译 key
					使用， 如需调整各语言显示，请同步更新
					<code className="mx-1 rounded-[6px] bg-hh-fill px-1 py-0.5 font-mono text-xs text-hh-muted">
						src/lib/i18n/translations/*
					</code>
					文件中的对应文案。
				</p>
			</div>

			<div className={HH_CARD}>
				<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className={HH_H3}>系统职能角色列表</h2>
						<p className={`mt-1 ${HH_MUTED_TEXT}`}>
							默认角色无法删除，但可以停用或更新描述
						</p>
					</div>
					<Button
						className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
						size="sm"
						variant="outline"
						onClick={() => void fetchRoles()}
						disabled={rolesLoading}
					>
						{rolesLoading ? (
							<Loader2 className="h-4 w-4 animate-spin" />
						) : (
							<RefreshCcw className="h-4 w-4" />
						)}
						<span>刷新</span>
					</Button>
				</div>
				<div className="mt-4">
					{rolesError ? (
						<p className={HH_ERROR_TEXT}>{rolesError}</p>
					) : rolesLoading ? (
						<div className="flex items-center justify-center py-12">
							<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
						</div>
					) : roles.length === 0 ? (
						<div className={HH_CARD_DASHED_SM}>
							<span className={HH_EMPTY_ICON}>
								<ShieldCheck className="h-5 w-5" />
							</span>
							<p className={`mt-3 ${HH_MUTED_TEXT}`}>
								暂无系统职能角色
							</p>
						</div>
					) : (
						/* 票3（DARK-R1-ADMIN）桌面平铺：角色卡单列窄条改 ≥sm 两列网格，
						    单卡内部布局零改动；min-w-0 防长翻译 key 撑破网格列。 */
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							{roles.map((role) => {
								const displayName =
									resolveRoleDisplayName(role);
								return (
									<div
										key={role.id}
										className={`${HH_CARD_SOFT} min-w-0`}
									>
										<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
											<div>
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="text-[15px] font-semibold text-hh-ink">
														{displayName}
													</h3>
													<span
														className={
															role.isActive
																? HH_TAG_HOT
																: HH_TAG_MUTED
														}
													>
														{role.isActive
															? "启用"
															: "停用"}
													</span>
												</div>
												<p
													className={`mt-1 ${HH_META}`}
												>
													翻译 key：{role.name}
												</p>
											</div>
											<div className="flex flex-wrap items-center gap-2">
												{canManageFunctionalRoles && (
													<>
														<Button
															className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
															variant="outline"
															size="sm"
															onClick={() =>
																openEditDialog(
																	role,
																)
															}
														>
															<Pencil className="h-4 w-4" />
															编辑
														</Button>
														<Button
															className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
															variant={
																role.isActive
																	? "secondary"
																	: "default"
															}
															size="sm"
															onClick={() =>
																void handleToggleRole(
																	role,
																)
															}
														>
															{role.isActive ? (
																<ShieldOff className="h-4 w-4" />
															) : (
																<ShieldCheck className="h-4 w-4" />
															)}
															{role.isActive
																? "停用"
																: "启用"}
														</Button>
													</>
												)}
											</div>
										</div>

										<div className="mt-3 space-y-1 text-sm">
											<p>
												<span className="font-semibold text-hh-ink">
													职责描述：
												</span>
												<span className="text-hh-muted">
													{role.description}
												</span>
											</p>
											<p>
												<span className="font-semibold text-hh-ink">
													适用范围：
												</span>
												<span className="text-hh-muted">
													{role.applicableScope ||
														"社区通用"}
												</span>
											</p>
										</div>
									</div>
								);
							})}
						</div>
					)}
				</div>
			</div>

			{canManageFunctionalRoles ? (
				<div className={HH_CARD}>
					<div>
						<h2 className={HH_H3}>新增系统职能角色</h2>
						<p className={`mt-1 ${HH_MUTED_TEXT}`}>
							在此创建新的系统级职能角色，创建后可在上方列表管理
						</p>
					</div>
					<div className="mt-4 space-y-3">
						{/* MODAL-FIT-R1-E：字段栅格 gap-4 呼吸感 */}
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label className={HH_FIELD} htmlFor="roleName">
									角色翻译 key（英文）
								</Label>
								<Input
									id="roleName"
									className={HH_INPUT}
									placeholder="例如 founder"
									value={createName}
									onChange={(event) =>
										setCreateName(event.target.value)
									}
								/>
								<p className={HH_META}>
									仅允许字母、下划线，作为 i18n key。
								</p>
							</div>
							<div className="space-y-2">
								<Label className={HH_FIELD} htmlFor="roleScope">
									适用范围（可选）
								</Label>
								<Input
									id="roleScope"
									className={HH_INPUT}
									placeholder="例如 community / campus / chapter"
									value={createScope}
									onChange={(event) =>
										setCreateScope(event.target.value)
									}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label
								className={HH_FIELD}
								htmlFor="roleDescription"
							>
								职责描述
							</Label>
							<Textarea
								id="roleDescription"
								className={HH_TEXTAREA}
								placeholder="简要描述角色的核心职责"
								rows={3}
								value={createDescription}
								onChange={(event) =>
									setCreateDescription(event.target.value)
								}
							/>
						</div>
						<div className="flex justify-end">
							<Button
								className={HH_BTN_PRIMARY}
								// FE-5：先校验，通过后才弹二次确认
								onClick={() => {
									if (validateCreateForm()) {
										setIsCreateConfirmOpen(true);
									}
								}}
								disabled={createLoading}
							>
								{createLoading ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<Plus className="h-4 w-4" />
								)}
								创建角色
							</Button>
						</div>
					</div>
				</div>
			) : (
				<div className={HH_CARD}>
					<h2 className={HH_H3}>新增系统职能角色</h2>
					<p className={`mt-1 ${HH_MUTED_TEXT}`}>
						创建/编辑系统职能角色需要 manage_functional_roles
						权限（仅平台超管），当前账号仅可查看角色列表
					</p>
				</div>
			)}

			<Dialog
				open={!!editingRole}
				onOpenChange={(open) => !open && closeEditDialog()}
			>
				{/* MODAL-FIT-R1：表单类定档 2xl，覆盖 token 内 sm:max-w-lg */}
				<DialogContent className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}>
					<DialogHeader>
						<DialogTitle className={HH_DIALOG_TITLE}>
							编辑系统职能角色
						</DialogTitle>
						<p className={HH_DIALOG_DESC}>
							角色翻译 key：{editingRole?.name}
						</p>
					</DialogHeader>
					<div className="space-y-3 py-2">
						<div className="space-y-1">
							<Label className={HH_FIELD}>当前显示名称</Label>
							<p className="text-sm font-medium text-hh-ink">
								{editingRole
									? resolveRoleDisplayName(editingRole)
									: ""}
							</p>
							<p className={HH_META}>
								若需修改各语言显示，仍需同步改动翻译文件。
							</p>
						</div>
						<div className="space-y-2">
							<Label
								className={HH_FIELD}
								htmlFor="editDescription"
							>
								职责描述
							</Label>
							<Textarea
								id="editDescription"
								className={HH_TEXTAREA}
								value={editDescription}
								onChange={(event) =>
									setEditDescription(event.target.value)
								}
								rows={3}
							/>
						</div>
						<div className="space-y-2">
							<Label className={HH_FIELD} htmlFor="editScope">
								适用范围（可选）
							</Label>
							<Input
								id="editScope"
								className={HH_INPUT}
								value={editScope}
								onChange={(event) =>
									setEditScope(event.target.value)
								}
							/>
						</div>
						<div className="flex items-center gap-2">
							<Switch
								className={HH_SWITCH}
								checked={editActive}
								onCheckedChange={setEditActive}
							/>
							<span className="text-sm text-hh-ink">
								启用该角色
							</span>
						</div>
					</div>
					<DialogFooter className="gap-2">
						<Button
							className={HH_DIALOG_CANCEL}
							variant="ghost"
							onClick={closeEditDialog}
							disabled={editLoading}
						>
							取消
						</Button>
						<Button
							className={HH_DIALOG_ACTION}
							// FE-5：保存修改前二次确认
							onClick={() => setIsEditConfirmOpen(true)}
							disabled={editLoading}
						>
							{editLoading ? (
								<Loader2 className="h-4 w-4 animate-spin" />
							) : (
								<Pencil className="h-4 w-4" />
							)}
							保存修改
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* FE-5 新建角色二次确认（受控 open，确认后才执行原提交） */}
			<AlertDialog
				open={isCreateConfirmOpen}
				onOpenChange={setIsCreateConfirmOpen}
			>
				{/* MODAL-FIT-R1：确认类定档 md，覆盖 token 内 sm:max-w-lg */}
				<AlertDialogContent
					className={`${HH_DIALOG_CONTENT} sm:max-w-md`}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							确认新建系统职能角色？
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_DIALOG_DESC}>
							创建后立即对全站生效，角色翻译 key
							创建后需同步更新各语言翻译文件。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter className="gap-2">
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							className={HH_DIALOG_ACTION}
							onClick={() => void handleCreateRole()}
						>
							确认创建
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* FE-5 保存修改二次确认（受控 open，确认后才执行原提交） */}
			<AlertDialog
				open={isEditConfirmOpen}
				onOpenChange={setIsEditConfirmOpen}
			>
				{/* MODAL-FIT-R1：确认类定档 md，覆盖 token 内 sm:max-w-lg */}
				<AlertDialogContent
					className={`${HH_DIALOG_CONTENT} sm:max-w-md`}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							确认保存职能角色？
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_DIALOG_DESC}>
							将保存「{editingRole?.name}
							」的修改并立即对全站生效。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter className="gap-2">
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							className={HH_DIALOG_ACTION}
							onClick={() => void handleUpdateRole()}
						>
							确认保存
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

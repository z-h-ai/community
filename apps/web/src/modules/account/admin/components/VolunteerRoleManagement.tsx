"use client";

/**
 * P029 /admin/volunteer-roles 花火迁移（IMPL-R1-15）。
 * 视觉层：画布 #FAFAF8 + 卡族 24px/line/surface + 表格（§11.1 表头 fill 底）+
 * 标签四族（启用热橙 / 禁用弱 / 积分 fill）+ 主 CTA 橙 + 空态虚线卡。
 * D-7：删除项橙深字（原 text-red-600）。
 * 写动作红线：创建/更新提交、初始化默认角色（直发 POST batch）、删除（confirm
 * 闸门）全部零点击；添加角色弹窗开→取消可取证。
 * 语义分离核对：表格只含角色字段（角色信息/职责描述/积分/状态），无活动字段。
 * 逻辑/数据流零变化。
 */

import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import { Textarea } from "@community/ui/ui/textarea";
import {
	EllipsisVerticalIcon,
	PencilIcon,
	PlusIcon,
	TrashIcon,
	UserGroupIcon,
} from "@heroicons/react/24/outline";
import { zodResolver } from "@hookform/resolvers/zod";
import { useOptionalSession } from "@shared/auth/hooks/use-session";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_EMPTY_ICON,
	HH_FIELD,
	HH_H3,
	HH_INPUT,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TABLE_ROW_HOVER,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

const volunteerRoleSchema = z.object({
	name: z.string().min(1, "角色名称必填"),
	description: z.string().min(1, "职责描述必填"),
	detailDescription: z.string().optional(),
	cpPoints: z.number().min(0, "积分不能为负数"),
});

type VolunteerRoleFormData = z.infer<typeof volunteerRoleSchema>;

interface VolunteerRole {
	id: string;
	name: string;
	description: string;
	detailDescription?: string;
	cpPoints: number;
	isActive: boolean;
	sortOrder: number;
	createdAt: string;
	updatedAt: string;
}

// 默认志愿者角色配置
const DEFAULT_ROLES = [
	{
		name: "主持人",
		description: "活动流程主持",
		detailDescription:
			"负责活动全程主持，包括开场、介绍嘉宾、时间控制和结束致辞等。",
		cpPoints: 50,
	},
	{
		name: "签到接待组",
		description: "负责签到和引导",
		detailDescription: "负责参与者签到、引导入场、发放物料和回答基本问题。",
		cpPoints: 30,
	},
	{
		name: "技术支持组",
		description: "设备调试和场地布置",
		detailDescription:
			"负责音响、投影、网络等技术设备的调试和维护，以及场地布置。",
		cpPoints: 40,
	},
	{
		name: "记录摄影组",
		description: "活动记录和拍照",
		detailDescription:
			"负责活动全程拍照、录像、直播等记录工作，制作活动回顾材料。",
		cpPoints: 35,
	},
	{
		name: "计时员",
		description: "控制时间进度",
		detailDescription:
			"负责活动时间把控，提醒演讲者时间，确保活动按计划进行。",
		cpPoints: 25,
	},
	{
		name: "物料管理员",
		description: "物料准备和管理",
		detailDescription:
			"负责活动物料的准备、分发、回收和管理，确保物料充足。",
		cpPoints: 30,
	},
];

export function VolunteerRoleManagement() {
	const { user } = useOptionalSession();
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editingRole, setEditingRole] = useState<VolunteerRole | null>(null);
	const [roles, setRoles] = useState<VolunteerRole[]>([]);
	const [isLoading, setIsLoading] = useState(false);
	const [isInitialLoading, setIsInitialLoading] = useState(true);

	// AD-07（工单 T-ADMIN-IMPL-03，断点 D-6）：读/写分离门。
	// 列表读 GET /api/volunteer-roles 是登录即可读端点（任何角色都能读 → 页面
	// 保留可见）；创建/更新/批量初始化/删除写端点要求 MANAGE_SYSTEM
	//（volunteer-roles.ts POST/PUT/DELETE，仅 super_admin 持有）→ 写入口按权限
	// 条件渲染，不再渲染必 403 的按钮。
	const canManageVolunteerRoles = hasPermission(
		user,
		AdminPermission.MANAGE_SYSTEM,
	);

	const form = useForm<VolunteerRoleFormData>({
		resolver: zodResolver(volunteerRoleSchema),
		defaultValues: {
			name: "",
			description: "",
			detailDescription: "",
			cpPoints: 0,
		},
	});

	// 获取志愿者角色列表
	const fetchRoles = async () => {
		try {
			const response = await fetch("/api/volunteer-roles");
			if (response.ok) {
				const data = await response.json();
				setRoles(data.data || []);
			}
		} catch (error) {
			console.error("Error fetching volunteer roles:", error);
		} finally {
			setIsInitialLoading(false);
		}
	};

	useEffect(() => {
		fetchRoles();
	}, []);

	const handleSubmit = async (data: VolunteerRoleFormData) => {
		setIsLoading(true);
		try {
			const url = editingRole
				? `/api/volunteer-roles/${editingRole.id}`
				: "/api/volunteer-roles";

			const method = editingRole ? "PUT" : "POST";

			const response = await fetch(url, {
				method,
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(data),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "操作失败");
			}

			const result = await response.json();
			toast.success(editingRole ? "角色更新成功" : "角色创建成功");

			setIsDialogOpen(false);
			form.reset();
			setEditingRole(null);
			await fetchRoles(); // 刷新列表
		} catch (error) {
			console.error("保存失败:", error);
			toast.error(error instanceof Error ? error.message : "保存失败");
		} finally {
			setIsLoading(false);
		}
	};

	const handleEdit = (role: VolunteerRole) => {
		setEditingRole(role);
		form.setValue("name", role.name);
		form.setValue("description", role.description);
		form.setValue("detailDescription", role.detailDescription || "");
		form.setValue("cpPoints", role.cpPoints);
		setIsDialogOpen(true);
	};

	const handleDelete = async (id: string) => {
		if (!confirm("确定要删除这个志愿者角色吗？")) {
			return;
		}

		try {
			const response = await fetch(`/api/volunteer-roles/${id}`, {
				method: "DELETE",
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "删除失败");
			}

			toast.success("角色删除成功");
			await fetchRoles(); // 刷新列表
		} catch (error) {
			console.error("删除失败:", error);
			toast.error(error instanceof Error ? error.message : "删除失败");
		}
	};

	const initializeDefaultRoles = async () => {
		setIsLoading(true);
		try {
			const response = await fetch("/api/volunteer-roles/batch", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					roles: DEFAULT_ROLES,
				}),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "初始化失败");
			}

			const result = await response.json();
			await fetchRoles(); // 刷新列表
			toast.success(`成功初始化 ${result.data.length} 个默认志愿者角色`);
		} catch (error) {
			console.error("初始化失败:", error);
			toast.error(error instanceof Error ? error.message : "初始化失败");
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className={`${HH_CANVAS} space-y-6 p-4 sm:p-6`}>
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h2 className={HH_PAGE_TITLE}>志愿者角色管理</h2>
					<p className={`mt-1 ${HH_PAGE_SUB}`}>
						管理活动志愿者角色类型和积分设置
					</p>
				</div>
				<div className="flex gap-2">
					{canManageVolunteerRoles && roles.length === 0 && (
						<Button
							className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
							variant="outline"
							onClick={initializeDefaultRoles}
							disabled={isLoading}
						>
							<UserGroupIcon className="h-4 w-4" />
							初始化默认角色
						</Button>
					)}
					{canManageVolunteerRoles && (
						<Dialog
							open={isDialogOpen}
							onOpenChange={setIsDialogOpen}
						>
							<DialogTrigger asChild>
								<Button className={HH_BTN_PRIMARY}>
									<PlusIcon className="h-4 w-4" />
									添加角色
								</Button>
							</DialogTrigger>
							{/* MODAL-FIT-R1：表单类定档 2xl（已合规保留），间距压缩+两列提前到 sm 降滚动 */}
							<DialogContent
								className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}
							>
								<DialogHeader>
									<DialogTitle className={HH_DIALOG_TITLE}>
										{editingRole
											? "编辑志愿者角色"
											: "添加志愿者角色"}
									</DialogTitle>
									<DialogDescription
										className={HH_DIALOG_DESC}
									>
										配置志愿者角色的基本信息和积分奖励
									</DialogDescription>
								</DialogHeader>
								<Form {...form}>
									<form
										onSubmit={form.handleSubmit(
											handleSubmit,
										)}
										className="space-y-6 py-2"
									>
										<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
											<FormField
												control={form.control}
												name="name"
												render={({ field }) => (
													<FormItem>
														<FormLabel
															className={HH_FIELD}
														>
															角色名称 *
														</FormLabel>
														<FormControl>
															<Input
																className={
																	HH_INPUT
																}
																placeholder="如：主持人"
																{...field}
															/>
														</FormControl>
														<FormMessage className="text-hh-orange-d" />
													</FormItem>
												)}
											/>
											<FormField
												control={form.control}
												name="cpPoints"
												render={({ field }) => (
													<FormItem>
														<FormLabel
															className={HH_FIELD}
														>
															积分奖励 *
														</FormLabel>
														<FormControl>
															<Input
																className={
																	HH_INPUT
																}
																type="number"
																min="0"
																placeholder="30"
																{...field}
																onChange={(e) =>
																	field.onChange(
																		Number.parseInt(
																			e
																				.target
																				.value,
																		) || 0,
																	)
																}
															/>
														</FormControl>
														<FormDescription className="text-hh-muted">
															每次担任该角色可获得的积分
														</FormDescription>
														<FormMessage className="text-hh-orange-d" />
													</FormItem>
												)}
											/>
										</div>

										<FormField
											control={form.control}
											name="description"
											render={({ field }) => (
												<FormItem>
													<FormLabel
														className={HH_FIELD}
													>
														职责描述 *
													</FormLabel>
													<FormControl>
														<Input
															className={HH_INPUT}
															placeholder="一句话描述该角色的主要职责"
															{...field}
														/>
													</FormControl>
													<FormMessage className="text-hh-orange-d" />
												</FormItem>
											)}
										/>

										<FormField
											control={form.control}
											name="detailDescription"
											render={({ field }) => (
												<FormItem>
													<FormLabel
														className={HH_FIELD}
													>
														详细描述
													</FormLabel>
													<FormControl>
														<Textarea
															className={`${HH_TEXTAREA} min-h-20`}
															placeholder="详细描述该角色的工作内容和要求，支持Markdown格式"
															{...field}
														/>
													</FormControl>
													<FormDescription className="text-hh-muted">
														可选，为志愿者提供更详细的工作说明
													</FormDescription>
													<FormMessage className="text-hh-orange-d" />
												</FormItem>
											)}
										/>

										<DialogFooter className="gap-2">
											<Button
												type="button"
												className={HH_DIALOG_CANCEL}
												variant="outline"
												onClick={() => {
													setIsDialogOpen(false);
													form.reset();
													setEditingRole(null);
												}}
											>
												取消
											</Button>
											<Button
												type="submit"
												className={HH_DIALOG_ACTION}
												disabled={isLoading}
											>
												{isLoading
													? "保存中..."
													: editingRole
														? "更新"
														: "创建"}
											</Button>
										</DialogFooter>
									</form>
								</Form>
							</DialogContent>
						</Dialog>
					)}
				</div>
			</div>

			<div className={HH_CARD}>
				<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className={HH_H3}>志愿者角色列表</h2>
						<p className={`mt-1 ${HH_MUTED_TEXT}`}>
							管理活动中可用的志愿者角色类型
						</p>
					</div>
					{!canManageVolunteerRoles && (
						<p className={`text-[13px] ${HH_MUTED_TEXT}`}>
							新增/编辑/删除志愿者角色需要 manage_system
							权限（仅平台超管），当前账号仅可查看
						</p>
					)}
				</div>
				<div className="mt-4">
					{roles.length === 0 ? (
						<div className={HH_CARD_DASHED}>
							<span className={HH_EMPTY_ICON}>
								<UserGroupIcon className="h-5 w-5" />
							</span>
							<h3 className={"mt-4 font-semibold text-hh-ink"}>
								暂无志愿者角色
							</h3>
							<p className={`mt-1 mb-4 ${HH_MUTED_TEXT}`}>
								创建志愿者角色来为活动招募不同类型的志愿者
							</p>
							{canManageVolunteerRoles && (
								<Button
									className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
									variant="outline"
									onClick={initializeDefaultRoles}
									disabled={isLoading}
								>
									<UserGroupIcon className="h-4 w-4" />
									初始化默认角色
								</Button>
							)}
						</div>
					) : (
						<div className={HH_TABLE_CONTAINER}>
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead className={HH_TABLE_HEAD}>
											角色信息
										</TableHead>
										<TableHead className={HH_TABLE_HEAD}>
											职责描述
										</TableHead>
										<TableHead className={HH_TABLE_HEAD}>
											积分
										</TableHead>
										<TableHead className={HH_TABLE_HEAD}>
											状态
										</TableHead>
										<TableHead
											className={`${HH_TABLE_HEAD} w-[50px]`}
										>
											操作
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{roles.map((role) => (
										<TableRow
											key={role.id}
											className={HH_TABLE_ROW_HOVER}
										>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<div className="font-medium">
													{role.name}
												</div>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<div className="max-w-xs">
													<div className="truncate">
														{role.description}
													</div>
													{role.detailDescription && (
														<div
															className={`truncate ${HH_MUTED_TEXT}`}
														>
															{
																role.detailDescription
															}
														</div>
													)}
												</div>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<span className={HH_TAG_SOFT}>
													{role.cpPoints}积分
												</span>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<span
													className={
														role.isActive
															? HH_TAG_HOT
															: HH_TAG_MUTED
													}
												>
													{role.isActive
														? "启用"
														: "禁用"}
												</span>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												{canManageVolunteerRoles ? (
													<DropdownMenu>
														<DropdownMenuTrigger
															asChild
														>
															<Button
																className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
																variant="ghost"
																size="sm"
															>
																<EllipsisVerticalIcon className="h-4 w-4" />
															</Button>
														</DropdownMenuTrigger>
														<DropdownMenuContent align="end">
															<DropdownMenuItem
																onClick={() =>
																	handleEdit(
																		role,
																	)
																}
															>
																<PencilIcon className="mr-2 h-4 w-4" />
																编辑
															</DropdownMenuItem>
															<DropdownMenuItem
																onClick={() =>
																	handleDelete(
																		role.id,
																	)
																}
																className={
																	HH_BTN_DANGER_TEXT
																}
															>
																<TrashIcon className="mr-2 h-4 w-4" />
																删除
															</DropdownMenuItem>
														</DropdownMenuContent>
													</DropdownMenu>
												) : (
													<span
														className={
															HH_MUTED_TEXT
														}
													>
														仅可查看
													</span>
												)}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

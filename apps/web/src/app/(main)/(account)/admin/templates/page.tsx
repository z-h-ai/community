"use client";

import { Button } from "@community/ui/ui/button";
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
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@community/ui/ui/tabs";
import {
	CogIcon,
	EllipsisHorizontalIcon,
	EyeIcon,
	EyeSlashIcon,
	PencilSquareIcon,
	StarIcon,
	UserIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolid } from "@heroicons/react/24/solid";
import { useSession } from "@shared/auth/hooks/use-session";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_DANGER_TEXT,
	HH_DIALOG_ACTION,
	HH_DIALOG_ACTION_DANGER,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_PANEL,
	HH_DIALOG_TITLE,
	HH_MUTED_TEXT,
	HH_PAGE_HEAD,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SEC_TITLE,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_STAT_NUM,
	HH_TABLE_CELL,
	HH_TABLE_HEAD,
	HH_TABLE_HEAD_ROW,
	HH_TABLE_NUM,
	HH_TABLE_ROW,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
	HH_TAG_HOT,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "./huahuo-admin";

interface EventTemplate {
	id: string;
	name: string;
	type: string;
	description: string;
	title: string;
	defaultDescription: string;
	duration?: number;
	maxAttendees?: number;
	requireApproval: boolean;
	isSystemTemplate: boolean;
	isFeatured: boolean;
	isPublic: boolean;
	isActive: boolean;
	usageCount: number;
	createdAt: string;
	updatedAt: string;
	creator?: {
		id: string;
		name: string;
		image?: string;
	};
	organization?: {
		id: string;
		name: string;
		logo?: string;
	};
}

/**
 * P027 /admin/templates · 花火化（工单 IMPL-R2-14，B25）
 * - 画布 HH_CANVAS + 版心 HH_PAGE_SHELL；页头 .page-head（h1 30/800 + kicker 橙图标 +
 *   「超级管理员」.tag.ink + HH_PAGE_SUB），弃用旧 red-50 徽章与 text-primary 图标
 *   （D-7 全批零红、C-05 选中≠primary）。
 * - 统计四卡 §10.2 .card（24px/1px line/--shadow）+ §2.2 .num 大数字。
 * - 模板列表 §11.1 管理表格语言：.gcard 卡壳（HH_CARD_FLUSH）+ 表头 12px/600 muted +
 *   表体 14px 下边线 hover fill + 数值/日期列 var(--en)；分类页签选中 ink（HH_TABS_*）；
 *   状态标签走 §10.5 四族（精选 hot / 公开 muted / 已停用 warn / 系统 ink / 个人 muted）；
 *   空态 §10.2 .card.dashed（切换分类即可恢复）。
 * - 行内动作弹窗 §10.6 .box（HH_DIALOG_*）；确认钮 orange 底白字、停用确认橙深底
 *   （destructive 红退出，D-7）。
 * - 行为零变化：super_admin 守卫、/api/admin/event-templates 拉取、PATCH
 *   `/api/admin/event-templates/${selectedTemplate.id}`（templateId 指向正确性）、
 *   精选/停用/激活四类动作文案与 toast、分类过滤逻辑逐字零改动；全部写动作零点击取证。
 */
export default function AdminTemplatesPage() {
	const router = useRouter();
	const { user } = useSession();
	const [templates, setTemplates] = useState<EventTemplate[]>([]);
	const [loading, setLoading] = useState(true);
	const [activeTab, setActiveTab] = useState("all");
	const [selectedTemplate, setSelectedTemplate] =
		useState<EventTemplate | null>(null);
	const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);
	const [actionType, setActionType] = useState<
		"feature" | "unfeature" | "activate" | "deactivate"
	>("feature");
	const [isProcessing, setIsProcessing] = useState(false);

	// 检查是否为超级管理员
	useEffect(() => {
		if (!user || user.role !== "super_admin") {
			router.push("/");
			return;
		}
	}, [user, router]);

	const fetchAllTemplates = async () => {
		try {
			// 这里需要一个超级管理员专用的 API 来获取所有模板
			const response = await fetch("/api/admin/event-templates");
			if (response.ok) {
				const data = await response.json();
				setTemplates(data.data || []);
			} else {
				toast.error("获取模板列表失败");
			}
		} catch (error) {
			console.error("Error fetching templates:", error);
			toast.error("获取模板列表时发生错误");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (user?.role === "super_admin") {
			fetchAllTemplates();
		}
	}, [user]);

	const handleAction = async () => {
		if (!selectedTemplate) {
			return;
		}

		setIsProcessing(true);
		try {
			// AD11-01（票F）：body 按 actionType 拆分，四类动作各只写自己的字段。
			// 原实现 `isActive: actionType === "activate" || actionType !== "deactivate"`
			// 恒真 → feature/unfeature 也会写 isActive:true，静默复活停用模板。
			// PATCH 端点两字段均 optional，未传字段零改动。
			const patchBody: Record<string, boolean> = {};
			if (actionType === "feature") {
				patchBody.isFeatured = true;
			} else if (actionType === "unfeature") {
				patchBody.isFeatured = false;
			} else if (actionType === "activate") {
				patchBody.isActive = true;
			} else {
				patchBody.isActive = false;
			}

			const response = await fetch(
				`/api/admin/event-templates/${selectedTemplate.id}`,
				{
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(patchBody),
				},
			);

			if (response.ok) {
				const actionMessages = {
					feature: "模板已设为精选",
					unfeature: "模板已取消精选",
					activate: "模板已激活",
					deactivate: "模板已停用",
				};
				toast.success(actionMessages[actionType]);
				setIsActionDialogOpen(false);
				fetchAllTemplates();
			} else {
				const error = await response.json();
				toast.error(error.message || "操作失败");
			}
		} catch (error) {
			console.error("Error updating template:", error);
			toast.error("操作时发生错误");
		} finally {
			setIsProcessing(false);
		}
	};

	const openActionDialog = (
		template: EventTemplate,
		action: typeof actionType,
	) => {
		setSelectedTemplate(template);
		setActionType(action);
		setIsActionDialogOpen(true);
	};

	const getTypeLabel = (type: string) => {
		const labels: Record<string, string> = {
			HACKATHON_LEARNING: "迷你黑客松",
			MEETUP: "常规活动",
			CUSTOM: "自定义",
		};
		return labels[type] || type;
	};

	const getActionTitle = () => {
		const titles = {
			feature: "设为精选模板",
			unfeature: "取消精选模板",
			activate: "激活模板",
			deactivate: "停用模板",
		};
		return titles[actionType];
	};

	const getActionDescription = () => {
		const descriptions = {
			feature: "将此模板设为精选，会在模板选择页面优先显示",
			unfeature: "取消此模板的精选状态",
			activate: "激活此模板，用户将能看到并使用它",
			deactivate: "停用此模板，用户将无法看到和使用它",
		};
		return descriptions[actionType];
	};

	// 根据选项卡过滤模板
	const filteredTemplates = templates.filter((template) => {
		switch (activeTab) {
			case "featured":
				return template.isFeatured;
			case "system":
				return template.isSystemTemplate;
			case "personal":
				return !template.isSystemTemplate;
			default:
				return true;
		}
	});

	if (!user || user.role !== "super_admin") {
		return null;
	}

	if (loading) {
		return (
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<div className={HH_PAGE_HEAD}>
						<h2 className={HH_PAGE_TITLE}>模板管理 - 超级管理员</h2>
						<p className={HH_PAGE_SUB}>
							管理所有模板的状态和精选设置...
						</p>
					</div>
					<div className="grid grid-cols-1 gap-4 md:grid-cols-4">
						{[0, 1, 2, 3].map((i) => (
							<div key={i} className={HH_SKELETON_CARD}>
								<div
									className={`${HH_SKELETON_BAR} mb-3 w-1/2`}
								/>
								<div className={`${HH_SKELETON_BAR} w-1/3`} />
							</div>
						))}
					</div>
					<div className="mt-6 text-center">
						<span className={HH_MUTED_TEXT}>加载中...</span>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				{/* Header */}
				<div className={HH_PAGE_HEAD}>
					<div className="flex flex-wrap items-center gap-2.5">
						<CogIcon className="size-5 text-hh-orange" />
						<h2 className={HH_PAGE_TITLE}>模板管理</h2>
						<span className={HH_TAG_INK}>超级管理员</span>
					</div>
					<p className={HH_PAGE_SUB}>
						管理所有活动模板的状态、精选设置和可见性
					</p>
				</div>

				{/* Statistics */}
				<div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4">
					<div className={HH_CARD}>
						<div className={HH_STAT_NUM}>{templates.length}</div>
						<div className="mt-1 text-sm text-hh-muted">
							总模板数
						</div>
					</div>
					<div className={HH_CARD}>
						<div className={HH_STAT_NUM}>
							{templates.filter((t) => t.isFeatured).length}
						</div>
						<div className="mt-1 text-sm text-hh-muted">
							精选模板
						</div>
					</div>
					<div className={HH_CARD}>
						<div className={HH_STAT_NUM}>
							{templates.filter((t) => t.isSystemTemplate).length}
						</div>
						<div className="mt-1 text-sm text-hh-muted">
							系统模板
						</div>
					</div>
					<div className={HH_CARD}>
						<div className={HH_STAT_NUM}>
							{
								templates.filter((t) => !t.isSystemTemplate)
									.length
							}
						</div>
						<div className="mt-1 text-sm text-hh-muted">
							个人模板
						</div>
					</div>
				</div>

				{/* Templates List */}
				<div className={HH_CARD_FLUSH}>
					<div className="flex items-start justify-between px-6 pt-6 pb-4">
						<div>
							<h2 className={HH_SEC_TITLE}>模板列表</h2>
							<p className={`mt-1 ${HH_MUTED_TEXT}`}>
								查看和管理所有活动模板
							</p>
						</div>
					</div>
					<div className="border-hh-line border-b" />
					<div className="px-6 pt-4 pb-6">
						<Tabs
							value={activeTab}
							onValueChange={setActiveTab}
							className="mb-4"
						>
							<TabsList className={HH_TABS_LIST}>
								<TabsTrigger
									value="all"
									className={HH_TABS_TRIGGER}
								>
									全部 ({templates.length})
								</TabsTrigger>
								<TabsTrigger
									value="featured"
									className={HH_TABS_TRIGGER}
								>
									精选 (
									{
										templates.filter((t) => t.isFeatured)
											.length
									}
									)
								</TabsTrigger>
								<TabsTrigger
									value="system"
									className={HH_TABS_TRIGGER}
								>
									系统 (
									{
										templates.filter(
											(t) => t.isSystemTemplate,
										).length
									}
									)
								</TabsTrigger>
								<TabsTrigger
									value="personal"
									className={HH_TABS_TRIGGER}
								>
									个人 (
									{
										templates.filter(
											(t) => !t.isSystemTemplate,
										).length
									}
									)
								</TabsTrigger>
							</TabsList>
						</Tabs>

						<Table>
							<TableHeader>
								<TableRow className={HH_TABLE_HEAD_ROW}>
									<TableHead className={HH_TABLE_HEAD}>
										模板信息
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										创建者
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										类型
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										状态
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										使用次数
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										创建时间
									</TableHead>
									<TableHead
										className={`${HH_TABLE_HEAD} w-20`}
									>
										操作
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{filteredTemplates.map((template) => (
									<TableRow
										key={template.id}
										className={HH_TABLE_ROW}
									>
										<TableCell className={HH_TABLE_CELL}>
											<div>
												<div className="flex items-center gap-2">
													{template.isFeatured && (
														<StarIconSolid className="size-4 text-hh-primary" />
													)}
													<div className="text-sm font-bold text-hh-ink">
														{template.name}
													</div>
												</div>
												<div className="line-clamp-1 text-[13px] leading-[1.6] text-hh-muted">
													{template.description}
												</div>
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="flex items-center gap-2">
												<UserIcon className="size-4 text-hh-muted" />
												<span className="text-sm text-hh-ink">
													{template.creator?.name ||
														"系统"}
												</span>
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="flex gap-1">
												<span className={HH_TAG_MUTED}>
													{getTypeLabel(
														template.type,
													)}
												</span>
												{template.isSystemTemplate && (
													<span
														className={HH_TAG_INK}
													>
														系统
													</span>
												)}
												{!template.isSystemTemplate && (
													<span
														className={HH_TAG_MUTED}
													>
														个人
													</span>
												)}
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="flex gap-1">
												{template.isFeatured && (
													<span
														className={HH_TAG_HOT}
													>
														精选
													</span>
												)}
												{template.isPublic && (
													<span
														className={HH_TAG_MUTED}
													>
														公开
													</span>
												)}
												{!template.isActive && (
													<span
														className={HH_TAG_WARN}
													>
														已停用
													</span>
												)}
											</div>
										</TableCell>
										<TableCell
											className={`${HH_TABLE_CELL} ${HH_TABLE_NUM}`}
										>
											{template.usageCount}
										</TableCell>
										<TableCell
											className={`${HH_TABLE_CELL} ${HH_TABLE_NUM}`}
										>
											{format(
												new Date(template.createdAt),
												"yyyy-MM-dd",
											)}
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<DropdownMenu>
												<DropdownMenuTrigger asChild>
													<Button
														variant="ghost"
														size="sm"
														className="h-8 w-8 border-0 bg-hh-surface px-0 text-hh-ink shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh"
													>
														<EllipsisHorizontalIcon className="size-4" />
													</Button>
												</DropdownMenuTrigger>
												<DropdownMenuContent
													align="end"
													className="rounded-[16px] border-hh-line bg-hh-surface p-1.5 shadow-hh-lg"
												>
													{/* DEF-EVENTS-017（B3）：模板编辑页此前为硬孤儿
														（全站 0 入站，本列表页无编辑跳转）——行内菜单补
														「编辑模板」入口；编辑页自身校验 createdBy/
														super_admin，越权由页内守卫回落 */}
													<DropdownMenuItem
														onClick={() =>
															router.push(
																`/templates/${template.id}/edit`,
															)
														}
														className="rounded-[10px] text-[13px] text-hh-ink focus:bg-hh-fill focus:text-hh-ink"
													>
														<PencilSquareIcon className="mr-2 size-4" />
														编辑模板
													</DropdownMenuItem>
													{!template.isFeatured ? (
														<DropdownMenuItem
															onClick={() =>
																openActionDialog(
																	template,
																	"feature",
																)
															}
															className="rounded-[10px] text-[13px] text-hh-ink focus:bg-hh-fill focus:text-hh-ink"
														>
															<StarIcon className="mr-2 size-4" />
															设为精选
														</DropdownMenuItem>
													) : (
														<DropdownMenuItem
															onClick={() =>
																openActionDialog(
																	template,
																	"unfeature",
																)
															}
															className="rounded-[10px] text-[13px] text-hh-ink focus:bg-hh-fill focus:text-hh-ink"
														>
															<StarIcon className="mr-2 size-4" />
															取消精选
														</DropdownMenuItem>
													)}
													{template.isActive ? (
														<DropdownMenuItem
															onClick={() =>
																openActionDialog(
																	template,
																	"deactivate",
																)
															}
															className={`rounded-[10px] text-[13px] focus:bg-hh-fill focus:text-hh-orange-d ${HH_DANGER_TEXT}`}
														>
															<EyeSlashIcon className="mr-2 size-4" />
															停用模板
														</DropdownMenuItem>
													) : (
														<DropdownMenuItem
															onClick={() =>
																openActionDialog(
																	template,
																	"activate",
																)
															}
															className="rounded-[10px] text-[13px] text-hh-ink focus:bg-hh-fill focus:text-hh-ink"
														>
															<EyeIcon className="mr-2 size-4" />
															激活模板
														</DropdownMenuItem>
													)}
												</DropdownMenuContent>
											</DropdownMenu>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>

						{filteredTemplates.length === 0 && (
							<div className={HH_CARD_DASHED}>
								<p className={HH_MUTED_TEXT}>
									当前分类下没有模板
								</p>
							</div>
						)}
					</div>
				</div>

				{/* Action Confirmation Dialog */}
				<Dialog
					open={isActionDialogOpen}
					onOpenChange={setIsActionDialogOpen}
				>
					<DialogContent className={HH_DIALOG_CONTENT}>
						<DialogHeader>
							<DialogTitle className={HH_DIALOG_TITLE}>
								{getActionTitle()}
							</DialogTitle>
							<DialogDescription className={HH_DIALOG_DESC}>
								{getActionDescription()}
								{selectedTemplate && (
									<div className={`${HH_DIALOG_PANEL} mt-2`}>
										<strong>{selectedTemplate.name}</strong>
										<br />
										{selectedTemplate.description}
									</div>
								)}
							</DialogDescription>
						</DialogHeader>
						<DialogFooter>
							<Button
								variant="outline"
								onClick={() => setIsActionDialogOpen(false)}
								disabled={isProcessing}
								className={HH_DIALOG_CANCEL}
							>
								取消
							</Button>
							<Button
								onClick={handleAction}
								disabled={isProcessing}
								variant={
									actionType === "deactivate"
										? "destructive"
										: "default"
								}
								className={
									actionType === "deactivate"
										? HH_DIALOG_ACTION_DANGER
										: HH_DIALOG_ACTION
								}
							>
								{isProcessing ? "处理中..." : "确认"}
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>
		</div>
	);
}

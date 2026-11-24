"use client";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { cn } from "@community/lib-shared/utils";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	AlertCircle,
	Building,
	Clock,
	Coins,
	Search,
	Star,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_MUTED_TEXT,
	HH_PILL,
	HH_PILL_SELECTED,
	HH_SEARCH_INPUT,
	HH_SEC_TITLE,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TASK_PRIORITY_TAG,
} from "./huahuo-tasks";

interface Task {
	id: string;
	title: string;
	description: string;
	category: string;
	cpReward: number;
	status: string;
	deadline?: string;
	priority: string;
	featured: boolean;
	tags: string[];
	createdAt: string;
	publisher: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	organization?: {
		id: string;
		name: string;
		slug: string;
	};
}

const TASK_CATEGORIES: Record<string, string> = {
	COMMUNITY_SERVICE: "社区服务",
	CONTENT_CREATION: "内容创作",
	PRODUCT_TECH: "产品技术",
	OPERATION_PROMOTION: "运营推广",
	OTHER: "其他",
};

const TASK_PRIORITY: Record<string, string> = {
	LOW: "低",
	NORMAL: "普通",
	HIGH: "高",
	URGENT: "紧急",
};

/** 优先级标签展示口径（与原实现一致：仅 HIGH/URGENT 出标签，NORMAL 不出） */
function showPriorityTag(priority: string): boolean {
	return priority === "HIGH" || priority === "URGENT";
}

function TaskCard({ task }: { task: Task }) {
	const categoryLabel = TASK_CATEGORIES[task.category] || task.category;
	const priorityTag = HH_TASK_PRIORITY_TAG[task.priority];
	const priorityLabel = TASK_PRIORITY[task.priority];
	const isExpiringSoon =
		task.deadline &&
		new Date(task.deadline) <
			new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

	return (
		<Link
			href={`/tasks/${task.id}`}
			className={cn(
				HH_CARD_FLUSH,
				HH_CARD_INTERACTIVE,
				"group flex min-h-[44px] flex-col",
			)}
		>
			{/* Header with badges */}
			<div className="flex flex-wrap items-center gap-1.5 border-b border-hh-line px-3 pt-3 pb-2">
				{task.featured && <span className={HH_TAG_INK}>精选</span>}
				<span className={HH_TAG_MUTED}>{categoryLabel}</span>
				{showPriorityTag(task.priority) && (
					<span className={priorityTag}>{priorityLabel}</span>
				)}
				<span className="ml-auto flex items-center gap-1 font-brand text-xs font-bold tabular-nums text-hh-orange-d">
					<Coins className="h-3 w-3" />
					{task.cpReward}积分
				</span>
			</div>

			{/* Content */}
			<div className="flex flex-1 flex-col p-3">
				{/* Title */}
				<h3
					className={cn(
						HH_H3,
						"mb-1 line-clamp-1 transition-colors duration-200 group-hover:text-hh-ink/70",
					)}
				>
					{task.title}
				</h3>

				{/* Description（.work .body p：13px muted 两行截断） */}
				<p className="mb-2 line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
					{task.description}
				</p>

				{/* Tags（§10.5 .tag 默认） */}
				{task.tags?.length > 0 && (
					<div className="mb-2 flex flex-wrap gap-1">
						{task.tags.slice(0, 3).map((tag) => (
							<span key={tag} className={HH_TAG_MUTED}>
								{tag}
							</span>
						))}
						{task.tags.length > 3 && (
							<span className={HH_TAG_MUTED}>
								+{task.tags.length - 3}
							</span>
						)}
					</div>
				)}

				{/* Deadline（临期 = orange-d，D-7 零红） */}
				{task.deadline && (
					<div
						className={cn(
							"mb-2 flex items-center gap-1 font-brand text-xs tabular-nums",
							isExpiringSoon
								? "text-hh-orange-d"
								: "text-hh-muted",
						)}
					>
						<Clock className="h-3 w-3" />
						<span>
							{isExpiringSoon ? "即将截止" : "截止"}：
							{formatDistanceToNow(new Date(task.deadline), {
								addSuffix: true,
								locale: zhCN,
							})}
						</span>
					</div>
				)}

				{/* Footer */}
				<div className="mt-auto flex items-center justify-between border-t border-hh-line pt-2">
					<div className="flex items-center gap-2 truncate">
						<UserAvatar
							name={task.publisher.name}
							avatarUrl={task.publisher.image}
							userId={task.publisher.id}
							className="h-5 w-5"
						/>
						<span className="truncate text-xs font-medium text-hh-muted">
							{task.organization?.name || task.publisher.name}
						</span>
					</div>
					<span className="font-brand text-xs tabular-nums text-hh-muted">
						{formatDistanceToNow(new Date(task.createdAt), {
							addSuffix: true,
							locale: zhCN,
						})}
					</span>
				</div>
			</div>
		</Link>
	);
}

function TaskCardCompact({ task }: { task: Task }) {
	const categoryLabel = TASK_CATEGORIES[task.category] || task.category;
	const priorityTag = HH_TASK_PRIORITY_TAG[task.priority];
	const priorityLabel = TASK_PRIORITY[task.priority];
	const isExpiringSoon =
		task.deadline &&
		new Date(task.deadline) <
			new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

	return (
		<Link
			href={`/tasks/${task.id}`}
			className={cn(HH_CARD_FLUSH, "group block min-h-[44px]")}
		>
			<div className="flex items-start gap-3 p-3">
				{/* 积分 reward badge as visual anchor（fill 底 + orange-d 数字） */}
				<div className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-[12px] bg-hh-fill">
					<Coins className="mb-0.5 h-3.5 w-3.5 text-hh-orange-d" />
					<span className="font-brand text-xs font-bold tabular-nums text-hh-orange-d">
						{task.cpReward}
					</span>
				</div>

				<div className="min-w-0 flex-1 space-y-1">
					{/* Badges row */}
					<div className="flex flex-wrap items-center gap-1">
						{task.featured && (
							<span className={HH_TAG_INK}>精选</span>
						)}
						<span className={HH_TAG_MUTED}>{categoryLabel}</span>
						{showPriorityTag(task.priority) && (
							<span className={priorityTag}>{priorityLabel}</span>
						)}
					</div>

					{/* Title */}
					<h3 className={cn(HH_H3, "line-clamp-1 text-sm")}>
						{task.title}
					</h3>

					{/* Meta */}
					<div className="flex items-center gap-3 font-brand text-xs tabular-nums text-hh-muted">
						{task.deadline && (
							<span
								className={cn(
									"flex items-center gap-1",
									isExpiringSoon ? "text-hh-orange-d" : "",
								)}
							>
								<Clock className="h-3 w-3" />
								<span className="truncate">
									{formatDistanceToNow(
										new Date(task.deadline),
										{
											addSuffix: true,
											locale: zhCN,
										},
									)}
								</span>
							</span>
						)}
						<span className="flex items-center gap-1">
							<Building className="h-3 w-3" />
							<span className="max-w-[120px] truncate">
								{task.organization?.name || task.publisher.name}
							</span>
						</span>
					</div>
				</div>
			</div>
		</Link>
	);
}

export function TaskHall() {
	const [tasks, setTasks] = useState<Task[]>([]);
	const [featuredTasks, setFeaturedTasks] = useState<Task[]>([]);
	const [loading, setLoading] = useState(true);
	// 列表加载失败态（接口失败 ≠ 没有任务，不再静默置空）
	const [loadError, setLoadError] = useState(false);
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedCategory, setSelectedCategory] = useState<string>("all");
	const [selectedStatus, setSelectedStatus] = useState<string>("open");

	const fetchTasks = async () => {
		try {
			setLoading(true);
			setLoadError(false);
			const params = new URLSearchParams({
				// 「已完成」tab 只取 COMPLETED（原值混入 PUBLISHED 会把可认领任务列进已完成）
				status:
					selectedStatus === "completed" ? "COMPLETED" : "PUBLISHED",
				organizationId: "null",
				limit: "20",
			});

			if (searchTerm) {
				params.append("search", searchTerm);
			}
			if (selectedCategory !== "all") {
				params.append("category", selectedCategory);
			}

			const response = await fetch(`/api/tasks?${params}`);
			if (response.ok) {
				const data = await response.json();
				setTasks(data.tasks || []);
			} else {
				setLoadError(true);
			}
		} catch (error) {
			console.error("获取任务失败:", error);
			setLoadError(true);
		} finally {
			setLoading(false);
		}
	};

	const fetchFeaturedTasks = async () => {
		try {
			const response = await fetch(
				"/api/tasks/featured?organizationId=null",
			);
			if (response.ok) {
				const data = await response.json();
				setFeaturedTasks(data.tasks || []);
			}
		} catch (error) {
			console.error("获取精选任务失败:", error);
		}
	};

	useEffect(() => {
		fetchTasks();
		fetchFeaturedTasks();
	}, [searchTerm, selectedCategory, selectedStatus]);

	const statusOptions = [
		{ value: "open", label: "进行中" },
		{ value: "completed", label: "已完成" },
	];

	const categoryOptions = [
		{ value: "all", label: "全部" },
		...Object.entries(TASK_CATEGORIES).map(([key, label]) => ({
			value: key,
			label,
		})),
	];

	return (
		<div className="space-y-4">
			{/* Status / category filter pills（值表 §10.4 `.pills`：筛选 pill 直排在版心 flex-wrap 换行（GAP-15），选中 ink 底白字 C-05；原 glass-panel 白玻璃容器退出） */}
			<div className="flex flex-wrap items-center gap-2">
				{statusOptions.map((option) => (
					<button
						key={option.value}
						type="button"
						onClick={() => setSelectedStatus(option.value)}
						className={cn(
							HH_PILL,
							selectedStatus === option.value && HH_PILL_SELECTED,
						)}
					>
						{option.label}
					</button>
				))}

				{/* Divider */}
				<div className="mx-1 h-4 w-px bg-hh-line" />

				{/* Category pills */}
				{categoryOptions.map((option) => (
					<button
						key={option.value}
						type="button"
						onClick={() => setSelectedCategory(option.value)}
						className={cn(
							HH_PILL,
							selectedCategory === option.value &&
								HH_PILL_SELECTED,
						)}
					>
						{option.label}
					</button>
				))}
			</div>

			{/* Search（值表 §10.3 `.search`：44px/圆角 16/surface/--shadow，focus 橙边+橙环；原 glass-panel 输入退出） */}
			<div className="relative">
				<Search className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-hh-muted" />
				<input
					placeholder="搜索任务标题或描述..."
					value={searchTerm}
					onChange={(e) => setSearchTerm(e.target.value)}
					className={HH_SEARCH_INPUT}
				/>
			</div>

			{/* Featured tasks（区块标题 = §2.2 `.sec-title h3` 20/800 + 1px line） */}
			{featuredTasks.length > 0 && (
				<div>
					<div className="mb-3 flex items-center gap-3">
						<h3
							className={cn(
								HH_SEC_TITLE,
								"flex items-center gap-1.5",
							)}
						>
							<Star className="h-4 w-4 text-hh-orange" />
							精选任务
						</h3>
						<div className="h-px flex-1 bg-hh-line" />
					</div>
					{/* Desktop grid */}
					<div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
						{featuredTasks.map((task) => (
							<TaskCard key={task.id} task={task} />
						))}
					</div>
					{/* Mobile compact list */}
					<div className="flex flex-col gap-3 sm:hidden">
						{featuredTasks.map((task) => (
							<TaskCardCompact key={task.id} task={task} />
						))}
					</div>
				</div>
			)}

			{/* All tasks */}
			<div>
				<div className="mb-3 flex items-center justify-between">
					<div className="flex flex-1 items-center gap-3">
						<h3 className={HH_SEC_TITLE}>所有任务</h3>
						<div className="h-px flex-1 bg-hh-line" />
					</div>
					<Link
						href="/tasks/create"
						className={cn(
							HH_BTN_PRIMARY,
							HH_BTN_SM,
							"ml-3 hidden sm:inline-flex",
						)}
					>
						发布任务
					</Link>
				</div>

				{loading ? (
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{[0, 1, 2, 3, 4, 5].map((i) => (
							<div key={i} className={HH_SKELETON_CARD}>
								<div className="mb-3 space-y-2">
									<div
										className={cn(
											HH_SKELETON_BAR,
											"h-5 w-2/3",
										)}
									/>
									<div className={HH_SKELETON_BAR} />
									<div
										className={cn(HH_SKELETON_BAR, "w-3/5")}
									/>
								</div>
								<div className="flex items-center justify-between">
									<div
										className={cn(HH_SKELETON_BAR, "w-1/4")}
									/>
									<div
										className={cn(
											HH_SKELETON_BAR,
											"h-8 w-20",
										)}
									/>
								</div>
							</div>
						))}
					</div>
				) : loadError ? (
					/* 错误态与空态区分：接口失败 ≠ 没有任务，明确提示 + 重试 */
					<div className={HH_CARD_DASHED}>
						<AlertCircle className="mx-auto mb-4 h-10 w-10 text-hh-muted" />
						<h3 className={cn(HH_H3, "mb-2")}>任务加载失败</h3>
						<p className={cn(HH_MUTED_TEXT, "mb-6")}>
							网络异常或服务暂不可用，请稍后重试
						</p>
						<button
							type="button"
							onClick={() => fetchTasks()}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							重试
						</button>
					</div>
				) : tasks.length > 0 ? (
					<>
						{/* Desktop grid */}
						<div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
							{tasks.map((task) => (
								<TaskCard key={task.id} task={task} />
							))}
						</div>
						{/* Mobile compact list */}
						<div className="flex flex-col gap-3 sm:hidden">
							{tasks.map((task) => (
								<TaskCardCompact key={task.id} task={task} />
							))}
						</div>
					</>
				) : (
					/* 无匹配空态 = §10.2 `.card.dashed`（工单指定 HH_CARD_DASHED） */
					<div className={HH_CARD_DASHED}>
						<h3 className={cn(HH_H3, "mb-2")}>暂无任务</h3>
						<p
							className={cn(
								HH_MUTED_TEXT,
								"mx-auto mb-6 max-w-md",
							)}
						>
							{searchTerm || selectedCategory !== "all"
								? "没有找到符合条件的任务"
								: "还没有发布的任务"}
						</p>
						<Link
							href="/tasks/create"
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
						>
							发布第一个任务
						</Link>
					</div>
				)}
			</div>
		</div>
	);
}

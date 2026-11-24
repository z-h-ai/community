"use client";

/**
 * AD15-01（票H）：审计日志读取面板。AdminLog 此前只写不读（getAdminLogs 零调用方、
 * 无读取端点无 UI），本组件接通 GET /api/super-admin/admin-logs：
 * - 表格：时间 / admin / action / targetType / targetId / details（Collapsible JSON 折叠）
 * - action / targetType 下拉筛选（选项取自首屏全量拉取的去重值）+ 分页 + 手动刷新
 * - 失败 toast 透传后端 error 文案（FE-4 静默治理同口径）
 * 视觉对齐 admin 组件既有 huahuo-* 风格（huahuo-admin-people 常量族）。
 */

import { Button } from "@community/ui/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@community/ui/ui/collapsible";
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
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { ChevronDown, ChevronRight, FileClock, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_EMPTY_ICON,
	HH_H3,
	HH_ICON_BOX_INK,
	HH_MUTED_TEXT,
	HH_SELECT_TRIGGER,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TABLE_ROW_HOVER,
	HH_TAG_MUTED,
} from "./huahuo-admin-people";

interface AuditLog {
	id: string;
	action: string;
	targetType: string;
	targetId: string;
	details: unknown;
	createdAt: string;
	admin: {
		id: string;
		name: string | null;
		username: string | null;
		email: string;
	};
}

interface AuditLogPagination {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
}

const ALL_VALUE = "__all__";
const PAGE_SIZE = 20;

export function AuditLogPanel() {
	const [logs, setLogs] = useState<AuditLog[]>([]);
	const [pagination, setPagination] = useState<AuditLogPagination>({
		page: 1,
		limit: PAGE_SIZE,
		total: 0,
		totalPages: 0,
	});
	const [loading, setLoading] = useState(true);
	const [page, setPage] = useState(1);
	const [actionFilter, setActionFilter] = useState<string>(ALL_VALUE);
	const [targetTypeFilter, setTargetTypeFilter] = useState<string>(ALL_VALUE);
	// 下拉选项：首屏全量拉取（limit=100）时收集去重值
	const [actionOptions, setActionOptions] = useState<string[]>([]);
	const [targetTypeOptions, setTargetTypeOptions] = useState<string[]>([]);

	const fetchLogs = useCallback(
		async (targetPage: number, opts?: { collectOptions?: boolean }) => {
			setLoading(true);
			try {
				const params = new URLSearchParams({
					page: String(targetPage),
					limit: String(PAGE_SIZE),
				});
				if (actionFilter !== ALL_VALUE) {
					params.set("action", actionFilter);
				}
				if (targetTypeFilter !== ALL_VALUE) {
					params.set("targetType", targetTypeFilter);
				}

				const response = await fetch(
					`/api/super-admin/admin-logs?${params.toString()}`,
				);

				if (!response.ok) {
					// 失败透传后端 error 文案（FE-4 静默治理）
					let message = "审计日志加载失败";
					try {
						const error = await response.json();
						if (error?.error) {
							message = error.error;
						}
					} catch {
						// 非 JSON 响应体时保持默认文案
					}
					toast.error(message);
					return;
				}

				const data = await response.json();
				setLogs(data.data || []);
				setPagination(data.pagination);
				setPage(targetPage);

				if (opts?.collectOptions) {
					const rows: AuditLog[] = data.data || [];
					setActionOptions(
						[...new Set(rows.map((row) => row.action))].sort(),
					);
					setTargetTypeOptions(
						[...new Set(rows.map((row) => row.targetType))].sort(),
					);
				}
			} catch (error) {
				console.error("Failed to fetch admin logs:", error);
				toast.error("审计日志加载失败，请检查网络后重试");
			} finally {
				setLoading(false);
			}
		},
		[actionFilter, targetTypeFilter],
	);

	// N2（票J）：筛选 state 为唯一请求参数源——effect 在 setState 重渲染后才运行，
	// fetchLogs 闭包必然持有最新 actionFilter/targetTypeFilter。原实现 onValueChange
	// 同步调 handleFilterChange()，useCallback 闭包捕获旧 filter，首次请求不带新值，
	// 需再点一次刷新才生效。手动刷新按钮保留（handleRefresh 用当前页码）。
	const optionsCollectedRef = useRef(false);
	useEffect(() => {
		// 首屏 limit 放大拉一屏收集筛选选项（端点 limit 上限 100）；
		// 其后每次筛选变更立即回第 1 页以新值拉取
		if (!optionsCollectedRef.current) {
			optionsCollectedRef.current = true;
			fetchLogs(1, { collectOptions: true });
			return;
		}
		fetchLogs(1);
	}, [fetchLogs]);

	const handleRefresh = () => {
		fetchLogs(page);
	};

	return (
		<div className={`${HH_CANVAS} space-y-4`}>
			<div className={HH_CARD}>
				<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
					<div className="flex items-center space-x-2">
						<span className={HH_ICON_BOX_INK}>
							<FileClock className="h-5 w-5" />
						</span>
						<h2 className={HH_H3}>审计日志</h2>
					</div>
					<p className={HH_MUTED_TEXT}>
						共 {pagination.total} 条后台操作记录（只读）
					</p>
				</div>

				<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
					<Select
						value={actionFilter}
						onValueChange={setActionFilter}
					>
						<SelectTrigger
							className={`${HH_SELECT_TRIGGER} h-11 w-[220px]`}
						>
							<SelectValue placeholder="操作类型" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL_VALUE}>全部操作</SelectItem>
							{actionOptions.map((action) => (
								<SelectItem key={action} value={action}>
									{action}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Select
						value={targetTypeFilter}
						onValueChange={setTargetTypeFilter}
					>
						<SelectTrigger
							className={`${HH_SELECT_TRIGGER} h-11 w-[220px]`}
						>
							<SelectValue placeholder="对象类型" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL_VALUE}>全部对象</SelectItem>
							{targetTypeOptions.map((targetType) => (
								<SelectItem key={targetType} value={targetType}>
									{targetType}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Button
						className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
						onClick={handleRefresh}
					>
						<RefreshCw className="h-4 w-4" />
						刷新
					</Button>
				</div>

				<div className="mt-4 space-y-4">
					{loading ? (
						<div className="space-y-3">
							<div className={`${HH_SKELETON_BAR} h-8 w-56`} />
							<div className={HH_SKELETON_CARD}>
								<div
									className={`${HH_SKELETON_BAR} h-6 w-full`}
								/>
							</div>
						</div>
					) : (
						<>
							<div className={HH_TABLE_CONTAINER}>
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												时间
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												操作者
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												操作
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												对象类型
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												对象 ID
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												详情
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{logs.map((log) => (
											<TableRow
												key={log.id}
												className={HH_TABLE_ROW_HOVER}
											>
												<TableCell
													className={HH_TABLE_CELL}
												>
													{format(
														new Date(log.createdAt),
														"yyyy-MM-dd HH:mm",
														{ locale: zhCN },
													)}
												</TableCell>
												<TableCell
													className={HH_TABLE_CELL}
												>
													<div className="space-y-0.5">
														<div className="font-medium">
															{log.admin.name ||
																log.admin
																	.username ||
																log.admin.email}
														</div>
														<div
															className={
																HH_MUTED_TEXT
															}
														>
															{log.admin.email}
														</div>
													</div>
												</TableCell>
												<TableCell
													className={HH_TABLE_CELL}
												>
													<span className="font-mono text-[13px]">
														{log.action}
													</span>
												</TableCell>
												<TableCell
													className={HH_TABLE_CELL}
												>
													<span
														className={HH_TAG_MUTED}
													>
														{log.targetType}
													</span>
												</TableCell>
												<TableCell
													className={HH_TABLE_CELL}
												>
													<span className="font-mono text-[12px] break-all">
														{log.targetId}
													</span>
												</TableCell>
												<TableCell
													className={HH_TABLE_CELL}
												>
													<AuditLogDetailsCell
														details={log.details}
													/>
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>

							{logs.length === 0 && (
								<div className="rounded-[14px] border border-dashed border-hh-line p-6 text-center">
									<span className={HH_EMPTY_ICON}>
										<FileClock className="h-5 w-5" />
									</span>
									<p className={`mt-3 ${HH_MUTED_TEXT}`}>
										没有符合条件的审计日志
									</p>
								</div>
							)}

							{pagination.totalPages > 1 && (
								<div className="flex items-center justify-between">
									<p className={HH_MUTED_TEXT}>
										第 {pagination.page} /{" "}
										{pagination.totalPages} 页，共{" "}
										{pagination.total} 条
									</p>
									<div className="flex gap-2">
										<Button
											className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
											disabled={page <= 1 || loading}
											onClick={() => fetchLogs(page - 1)}
										>
											上一页
										</Button>
										<Button
											className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
											disabled={
												page >= pagination.totalPages ||
												loading
											}
											onClick={() => fetchLogs(page + 1)}
										>
											下一页
										</Button>
									</div>
								</div>
							)}
						</>
					)}
				</div>
			</div>
		</div>
	);
}

/** details JSON 折叠展示（受控 Collapsible，chevron 随开合转向） */
function AuditLogDetailsCell({ details }: { details: unknown }) {
	const [open, setOpen] = useState(false);

	return (
		<Collapsible open={open} onOpenChange={setOpen}>
			<CollapsibleTrigger className="flex items-center gap-1 text-[13px] text-hh-muted hover:text-hh-ink">
				{open ? (
					<ChevronDown className="h-4 w-4" />
				) : (
					<ChevronRight className="h-4 w-4" />
				)}
				详情
			</CollapsibleTrigger>
			<CollapsibleContent>
				<pre className="mt-2 max-h-48 overflow-auto rounded-[10px] bg-hh-fill p-2 font-mono text-[12px] text-hh-ink">
					{JSON.stringify(details, null, 2)}
				</pre>
			</CollapsibleContent>
		</Collapsible>
	);
}

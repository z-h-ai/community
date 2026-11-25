"use client";

import { createFunctionalRoleDisplayNameResolver } from "@/features/functional-roles/display-name";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { cn } from "@community/lib-shared/utils";
import { Input } from "@community/ui/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_ERROR_TEXT,
	HH_GROUP_TITLE,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_ROLE_ITEM,
	HH_SEARCH_INPUT,
	HH_SELECT_TRIGGER,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
} from "./huahuo-roles";

interface RoleAssignmentItem {
	id: string;
	user: {
		id: string;
		name?: string | null;
		email?: string | null;
		username?: string | null;
		image?: string | null;
	};
	organization?: {
		id: string;
		name: string;
		slug: string;
	};
	functionalRole: {
		id: string;
		name: string;
		description: string;
		applicableScope: string | null;
		organizationId: string | null;
	};
	roleType: "system" | "custom";
	startDate: string;
	endDate: string | null;
	status: "ACTIVE" | "UPCOMING" | "HISTORICAL" | "INACTIVE";
}

interface FunctionalRolesResponse {
	assignments: RoleAssignmentItem[];
	pagination?: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

interface OrganizationOption {
	id: string;
	name: string;
}

const ROLE_TYPE_OPTIONS: {
	label: string;
	value: "all" | "system" | "custom";
}[] = [
	{ value: "all", label: "全部类型" },
	{ value: "system", label: "系统预设" },
	{ value: "custom", label: "组织自定义" },
];

function resolveMemberDisplayName(
	...values: Array<string | null | undefined>
): string {
	for (const value of values) {
		if (typeof value === "string" && value.trim().length > 0) {
			return value;
		}
	}
	return "匿名成员";
}

export function FunctionalRolesDirectory() {
	const systemRoleMessages = useTranslations("profile.systemRoles");
	const resolveRoleDisplayName = useMemo(
		() =>
			createFunctionalRoleDisplayNameResolver((key) =>
				systemRoleMessages(
					key as Parameters<typeof systemRoleMessages>[0],
				),
			),
		[systemRoleMessages],
	);
	const [searchInput, setSearchInput] = useState("");
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedOrganizationId, setSelectedOrganizationId] = useState<
		"all" | string
	>("all");
	const [selectedRoleType, setSelectedRoleType] = useState<
		"all" | "system" | "custom"
	>("all");
	const [page, setPage] = useState(1);
	const limit = 20;

	useEffect(() => {
		const timeout = setTimeout(() => {
			setSearchTerm(searchInput.trim());
		}, 300);
		return () => clearTimeout(timeout);
	}, [searchInput]);

	useEffect(() => {
		setPage(1);
	}, [searchTerm, selectedOrganizationId, selectedRoleType]);

	const { data: organizationOptions = [] } = useQuery<OrganizationOption[]>({
		queryKey: ["functional-roles", "organizations"],
		queryFn: async () => {
			// PV-ORG-003（T-ORG-V32-02 · P104）：API schema 上限 50
			//（OrganizationQuerySchema max(50)），limit=100 恒 400 →
			//「所属组织」下拉只剩全部组织；对齐上限
			const response = await fetch("/api/organizations?limit=50");
			if (!response.ok) {
				throw new Error("加载组织列表失败");
			}
			const data = await response.json();
			return (data.organizations || []).map((organization: any) => ({
				id: organization.id,
				name: organization.name,
			}));
		},
		staleTime: 1000 * 60 * 10,
	});

	const { data, isLoading, error, isFetching } =
		useQuery<FunctionalRolesResponse>({
			queryKey: [
				"functional-roles-directory",
				page,
				limit,
				searchTerm,
				selectedOrganizationId,
				selectedRoleType,
			],
			queryFn: async (): Promise<FunctionalRolesResponse> => {
				const params = new URLSearchParams({
					page: String(page),
					limit: String(limit),
					status: "active",
				});

				if (searchTerm) {
					params.set("search", searchTerm);
				}

				if (selectedOrganizationId !== "all") {
					params.set("organizationId", selectedOrganizationId);
				}

				if (selectedRoleType !== "all") {
					params.set("roleType", selectedRoleType);
				}

				const response = await fetch(
					`/api/functional-roles/assignments?${params.toString()}`,
				);

				if (!response.ok) {
					const errorText = await response.text();
					throw new Error(errorText || "加载职能角色失败");
				}

				return (await response.json()) as FunctionalRolesResponse;
			},
			placeholderData: (previousData) => previousData,
		});

	const assignments: RoleAssignmentItem[] = data?.assignments ?? [];
	const pagination = data?.pagination ?? {
		page,
		limit,
		total: assignments.length,
		totalPages: page,
	};

	const errorMessage = useMemo(() => {
		if (!error) {
			return null;
		}
		if (error instanceof Error) {
			return error.message;
		}
		return "加载职能角色失败";
	}, [error]);

	const handlePrevPage = () => {
		setPage((prev) => Math.max(1, prev - 1));
	};

	const handleNextPage = () => {
		if (pagination.totalPages && page < pagination.totalPages) {
			setPage((prev) => prev + 1);
		}
	};

	return (
		// 值表 §1.1/§3：画布 #FAFAF8 + 版心 1040px（原 container max-w-6xl pt-16/24/28 玻璃壳退出）
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-6 pb-4">
					{/* 值表 §2.2 `.page-head`（HH_PAGE_TITLE/SUB，原 text-3xl 居中退出） */}
					<div>
						<h1 className={HH_PAGE_TITLE}>职能角色对接</h1>
						<p className={HH_PAGE_SUB}>
							浏览所有社区组织的在任职能角色，快速找到合适的对接人
						</p>
					</div>

					{/* 筛选卡：值表 §10.2 `.card`（HH_CARD，原共享 Card glass 容器退出）+ §10.3 `.field label` 13px/700 */}
					<div className={HH_CARD}>
						<h2 className={cn(HH_H3, "mb-4")}>筛选条件</h2>
						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							<div className="space-y-2 sm:col-span-2">
								<label
									htmlFor="functional-roles-search"
									className={HH_GROUP_TITLE}
								>
									关键词搜索
								</label>
								{/* 值表 §10.3 `.search`：44px/圆角 16/surface/--shadow（HH_SEARCH_INPUT） */}
								<div className="relative">
									<Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-hh-muted" />
									<Input
										id="functional-roles-search"
										value={searchInput}
										onChange={(event) =>
											setSearchInput(event.target.value)
										}
										placeholder="搜索组织、职能角色或成员"
										className={HH_SEARCH_INPUT}
									/>
								</div>
							</div>

							<div className="space-y-2">
								<label className={HH_GROUP_TITLE}>
									所属组织
								</label>
								<Select
									value={selectedOrganizationId}
									onValueChange={setSelectedOrganizationId}
								>
									{/* 值表 §10.3 `.select` token 档：44px/圆角 14/带边/底 bg */}
									<SelectTrigger
										className={HH_SELECT_TRIGGER}
									>
										<SelectValue placeholder="全部组织" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">
											全部组织
										</SelectItem>
										{organizationOptions.map(
											(organization) => (
												<SelectItem
													key={organization.id}
													value={organization.id}
												>
													{organization.name}
												</SelectItem>
											),
										)}
									</SelectContent>
								</Select>
							</div>

							<div className="space-y-2">
								<label className={HH_GROUP_TITLE}>
									角色类型
								</label>
								<Select
									value={selectedRoleType}
									onValueChange={(
										value: "all" | "system" | "custom",
									) => setSelectedRoleType(value)}
								>
									<SelectTrigger
										className={HH_SELECT_TRIGGER}
									>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{ROLE_TYPE_OPTIONS.map((option) => (
											<SelectItem
												key={option.value}
												value={option.value}
											>
												{option.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						</div>
					</div>

					{/* 目录卡：值表 §10.2 `.card`（HH_CARD） */}
					<div className={HH_CARD}>
						<div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
							<h2 className={HH_H3}>职能角色列表</h2>
							{isFetching && (
								<div
									className={cn(
										HH_MUTED_TEXT,
										"flex items-center gap-2",
									)}
								>
									<Loader2 className="h-4 w-4 animate-spin" />
									<span>数据更新中</span>
								</div>
							)}
						</div>
						<div className="space-y-4">
							{isLoading ? (
								<div className="flex items-center justify-center py-12">
									<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
								</div>
							) : errorMessage ? (
								// 错误态 = D-7 orange-d（原 text-destructive 红退出）
								<p className={HH_ERROR_TEXT}>{errorMessage}</p>
							) : assignments.length === 0 ? (
								// 空态 = §10.2 `.card.dashed` 空态标准容器
								<div className={HH_CARD_DASHED}>
									<div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-hh-fill text-hh-muted">
										<Search className="h-5 w-5" />
									</div>
									<p className={HH_MUTED_TEXT}>
										暂无符合条件的职能角色
									</p>
								</div>
							) : (
								<div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
									{assignments.map(
										(assignment: RoleAssignmentItem) => {
											const memberName =
												resolveMemberDisplayName(
													assignment.user.name,
													assignment.user.username,
													assignment.user.email,
												);
											const userLink = assignment.user
												.username
												? `/u/${assignment.user.username}`
												: undefined;

											const cardContent = (
												// 条目 = §10.5 `.sp-item` 行卡（HH_ROLE_ITEM：hover 底 fill + 升影）
												<div
													className={cn(
														HH_ROLE_ITEM,
														"flex h-full flex-col gap-3",
													)}
												>
													<div className="flex items-center gap-3">
														<UserAvatar
															name={memberName}
															avatarUrl={
																assignment.user
																	.image
															}
															className="h-12 w-12 flex-shrink-0"
														/>
														<div className="flex-1 min-w-0">
															<div className="flex flex-wrap items-center gap-2">
																<span className="truncate text-sm font-medium text-hh-ink">
																	{memberName}
																</span>
																{/* 角色名 = §10.5 `.tag` ink 派生档；类型 = 默认档（原 Badge secondary/outline 退出） */}
																<span
																	className={
																		HH_TAG_SOFT
																	}
																>
																	{resolveRoleDisplayName(
																		assignment.functionalRole,
																	)}
																</span>
																<span
																	className={
																		HH_TAG_MUTED
																	}
																>
																	{assignment.roleType ===
																	"custom"
																		? "组织自定义"
																		: "系统预设"}
																</span>
															</div>
															<div
																className={cn(
																	HH_META,
																	"mt-1",
																)}
															>
																任期：
																{formatDateDisplay(
																	assignment.startDate,
																)}{" "}
																~{" "}
																{formatDateDisplay(
																	assignment.endDate,
																)}
															</div>
															{assignment
																.functionalRole
																.description && (
																<p
																	className={cn(
																		HH_META,
																		"mt-1 line-clamp-2",
																	)}
																>
																	{
																		assignment
																			.functionalRole
																			.description
																	}
																</p>
															)}
														</div>
													</div>

													<div
														className={cn(
															HH_META,
															"flex flex-wrap items-center gap-2",
														)}
													>
														{assignment.organization && (
															<Link
																href={`/orgs/${assignment.organization.slug}`}
																className="text-hh-orange-d hover:underline"
															>
																组织：
																{
																	assignment
																		.organization
																		.name
																}
															</Link>
														)}
														<span>
															角色编号：
															{
																assignment
																	.functionalRole
																	.id
															}
														</span>
													</div>
												</div>
											);

											return (
												<Fragment key={assignment.id}>
													{userLink ? (
														<Link
															href={userLink}
															className="block"
														>
															{cardContent}
														</Link>
													) : (
														cardContent
													)}
												</Fragment>
											);
										},
									)}
								</div>
							)}

							{/* 分页：§10.1 `.btn-ghost .btn-sm`（原 outline 玻璃钮退出；分页逻辑零改动） */}
							<div className="flex items-center justify-between border-t border-hh-line pt-4">
								<div className={HH_META}>
									{pagination.total ?? assignments.length}{" "}
									条结果
									{pagination.totalPages &&
										pagination.totalPages > 1 && (
											<span className="ml-2">
												第 {pagination.page} /{" "}
												{pagination.totalPages} 页
											</span>
										)}
								</div>
								<div className="flex items-center gap-2">
									<button
										type="button"
										onClick={handlePrevPage}
										disabled={page === 1}
										className={cn(HH_BTN_GHOST, HH_BTN_SM)}
									>
										上一页
									</button>
									<button
										type="button"
										onClick={handleNextPage}
										disabled={
											!pagination.totalPages ||
											page >= pagination.totalPages
										}
										className={cn(HH_BTN_GHOST, HH_BTN_SM)}
									>
										下一页
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

function formatDateDisplay(value: string | null) {
	if (!value) {
		return "长期";
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

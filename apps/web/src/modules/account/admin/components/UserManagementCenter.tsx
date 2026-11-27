"use client";

/**
 * P028 /admin/users 花火迁移（IMPL-R1-15）。
 * 视觉层：画布 #FAFAF8 + 卡族 24px/line/surface + 统计图标格四态（ink/热橙/
 * 警对/弱）+ 标签四族（管理员角色 ink 底、运营热橙、普通弱、封禁警对——D-7 零红）
 * + 表单/弹窗 HH 语言 + D-7 错误橙深字。
 * 域外消费缺口：MemberList（packages/ui）维持共享组件原样式，仅外层卡花火化。
 * 写动作红线：解封（直发 POST）、确认设置、确认封禁、确认颁发、确认调整、
 * 新增/保存任期全部零点击；各弹窗开→取消可取证。逻辑/数据流零变化。
 */

import { useToast } from "@/hooks/use-toast";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { cn } from "@community/lib-shared/utils";
import {
	type FilterOption,
	type MemberData,
	MemberList,
} from "@community/ui/shared/MemberList";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { Label } from "@community/ui/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Textarea } from "@community/ui/ui/textarea";
import {
	Award,
	Ban,
	Briefcase,
	IdCard,
	MoreVerticalIcon,
	Settings,
	ShieldCheck,
	TrendingUp,
	UnlockKeyhole,
	User,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserBadgeAward } from "./UserBadgeAward";
import { UserBanDialog } from "./UserBanDialog";
import { UserCpAdjust } from "./UserCpAdjust";
import { UserFunctionalRoleDialog } from "./UserFunctionalRoleDialog";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_LABEL,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_CONTENT_FIXED,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_ERROR_TEXT,
	HH_FIELD,
	HH_H3,
	HH_ICON_BOX_HOT,
	HH_ICON_BOX_INK,
	HH_ICON_BOX_SOFT,
	HH_ICON_BOX_WARN,
	HH_MUTED_TEXT,
	HH_NOTICE_WARN,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_PANEL,
	HH_SELECT_TRIGGER,
	HH_TAG_HOT,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
	HH_TAG_WARN,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface AdminUser extends MemberData {
	badgeCount: number;
	// AD-08：服务端 GET /api/super-admin/users 透出的封禁到期字段是 Prisma 原名
	// banExpires（MemberData 的 bannedUntil 是组织成员列表的字段名，端点不返回，
	// 读取恒 undefined）。null/undefined 表示无到期时间（未封禁或永久封禁）。
	banExpires?: string | null;
}

// 管理员角色选项配置
const ADMIN_ROLE_OPTIONS = [
	{ value: "user", label: "普通用户", description: "无管理权限" },
	{
		value: "operation_admin",
		label: "运营管理员",
		description: "可以管理用户、内容审核、贡献、勋章等运营相关权限",
	},
	{ value: "super_admin", label: "超级管理员", description: "拥有所有权限" },
];

interface RoleAssignDialogProps {
	user: AdminUser;
	onAssign: (userId: string, role: string, reason: string) => void;
	isLoading: boolean;
	trigger?: React.ReactNode;
}

// 角色标签映射（标签四族派生：超管/管理员 = ink 底最高强调，运营 = 热橙，普通 = 弱）
function getRoleTagClass(role: string) {
	switch (role) {
		case "super_admin":
		case "admin":
			return HH_TAG_INK;
		case "operation_admin":
			return HH_TAG_HOT;
		default:
			return HH_TAG_MUTED;
	}
}

const ROLE_LABELS: Record<string, string> = {
	super_admin: "超级管理员",
	admin: "管理员",
	operation_admin: "运营管理员",
	user: "普通用户",
};

function RoleAssignDialog({
	user,
	onAssign,
	isLoading,
	trigger,
}: RoleAssignDialogProps) {
	const [open, setOpen] = useState(false);
	const [selectedRole, setSelectedRole] = useState<string>(
		user.role || "user",
	);
	const [reason, setReason] = useState("");

	const handleSubmit = () => {
		if (!reason.trim()) {
			return;
		}

		onAssign(user.id, selectedRole, reason);
		setOpen(false);
		setReason("");
		setSelectedRole(user.role || "user");
	};

	const getCurrentRoleInfo = () => {
		return (
			ADMIN_ROLE_OPTIONS.find((option) => option.value === user.role) || {
				value: user.role || "user",
				label: user.role || "普通用户",
				description: "",
			}
		);
	};

	const getSelectedRoleInfo = () => {
		return ADMIN_ROLE_OPTIONS.find(
			(option) => option.value === selectedRole,
		);
	};

	const getRoleBadge = (role: string) => {
		return (
			<span className={getRoleTagClass(role)}>
				{ROLE_LABELS[role] || role}
			</span>
		);
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				{trigger || (
					<Button
						variant="outline"
						size="sm"
						className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
					>
						<ShieldCheck className="mr-1 h-4 w-4" />
						<span className="hidden sm:inline">设置角色</span>
						<span className="sm:hidden">角色</span>
					</Button>
				)}
			</DialogTrigger>
			<DialogContent className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}>
				<DialogHeader>
					<DialogTitle className={HH_DIALOG_TITLE}>
						设置管理员角色
					</DialogTitle>
					<DialogDescription className={HH_DIALOG_DESC}>
						为 {user.name} 设置管理员角色，请谨慎操作
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					{/* 用户信息 */}
					<div className={HH_PANEL}>
						{/* MODAL-FIT-R1-E：移动端单列起（原无断点强双列） */}
						<div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
							<div>
								<span className="font-semibold text-hh-ink">
									用户:
								</span>{" "}
								<span className="text-hh-muted">
									{user.name}
								</span>
							</div>
							<div>
								<span className="font-semibold text-hh-ink">
									邮箱:
								</span>{" "}
								<span className="break-all text-hh-muted">
									{user.email}
								</span>
							</div>
							{user.username && (
								<div>
									<span className="font-semibold text-hh-ink">
										用户名:
									</span>{" "}
									<span className="text-hh-muted">
										@{user.username}
									</span>
								</div>
							)}
						</div>
					</div>

					{/* 当前角色 */}
					<div>
						<Label className={HH_FIELD}>当前角色</Label>
						<div
							className={
								"mt-2 rounded-[14px] border border-hh-line bg-hh-bg p-3"
							}
						>
							<div className="flex items-center gap-2">
								{getRoleBadge(user.role || "user")}
								<span className={HH_MUTED_TEXT}>
									{getCurrentRoleInfo().description}
								</span>
							</div>
						</div>
					</div>

					{/* 角色选择 */}
					<div>
						<Label className={HH_FIELD} htmlFor="role">
							目标角色
						</Label>
						<Select
							value={selectedRole}
							onValueChange={setSelectedRole}
						>
							<SelectTrigger className={HH_SELECT_TRIGGER}>
								<SelectValue placeholder="选择目标角色" />
							</SelectTrigger>
							<SelectContent>
								{ADMIN_ROLE_OPTIONS.map((option) => (
									<SelectItem
										key={option.value}
										value={option.value}
									>
										<div className="flex flex-col">
											<div className="font-medium">
												{option.label}
											</div>
											<div className="text-xs text-hh-muted">
												{option.description}
											</div>
										</div>
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{getSelectedRoleInfo() && (
							<p className={`mt-2 ${HH_MUTED_TEXT}`}>
								{getSelectedRoleInfo()!.description}
							</p>
						)}
					</div>

					{/* 权限变化警告（§1.2 唯一警告色对；超管行橙深字，D-7 零红） */}
					{selectedRole !== user.role && (
						<div className={HH_NOTICE_WARN}>
							<div className="flex items-start gap-2">
								<Settings className="mt-0.5 h-4 w-4" />
								<div className="text-sm">
									<div className="font-semibold">
										角色变更警告
									</div>
									<div className="mt-1">
										用户角色将从{" "}
										<span className={HH_TAG_MUTED}>
											{getCurrentRoleInfo().label}
										</span>
										变更为{" "}
										<span className={HH_TAG_MUTED}>
											{getSelectedRoleInfo()?.label}
										</span>
									</div>
									{selectedRole === "super_admin" && (
										<div className="mt-2 font-semibold text-hh-orange-d">
											⚠️
											设置为超级管理员将授予该用户所有系统权限
										</div>
									)}
								</div>
							</div>
						</div>
					)}

					{/* 设置理由 */}
					<div>
						<Label className={HH_FIELD} htmlFor="reason">
							设置理由
							<span
								className={`ml-2 font-normal ${HH_MUTED_TEXT}`}
							>
								(至少5个字符)
							</span>
						</Label>
						<Textarea
							id="reason"
							className={HH_TEXTAREA}
							placeholder="请输入角色设置理由，至少5个字符..."
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							rows={3}
						/>
						{reason.length > 0 && reason.length < 5 && (
							<p className={`mt-1 ${HH_ERROR_TEXT}`}>
								设置理由至少需要5个字符，当前 {reason.length}{" "}
								个字符
							</p>
						)}
					</div>

					{/* 操作按钮（确认设置 = 写动作，零点击） */}
					<div className="flex gap-3 pt-4">
						<Button
							onClick={handleSubmit}
							disabled={
								isLoading ||
								reason.length < 5 ||
								selectedRole === user.role
							}
							className={`${HH_DIALOG_ACTION} flex-1`}
						>
							{isLoading ? "处理中..." : "确认设置"}
						</Button>
						<Button
							className={HH_DIALOG_CANCEL}
							variant="outline"
							onClick={() => setOpen(false)}
							disabled={isLoading}
						>
							取消
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

interface UserDetailsDialogProps {
	user: AdminUser;
	trigger: React.ReactNode;
}

function UserDetailsDialog({ user, trigger }: UserDetailsDialogProps) {
	const [open, setOpen] = useState(false);

	const accountStatusLabel = useMemo(() => {
		if (!user.status) {
			return "—";
		}
		switch (user.status) {
			case "active":
				return "正常";
			case "inactive":
				return "未激活";
			default:
				return user.status;
		}
	}, [user.status]);

	const detailSections = useMemo(
		() => [
			{
				title: "基础信息",
				items: [
					{ label: "用户ID", value: user.id },
					{ label: "姓名", value: formatNullableText(user.name) },
					{
						label: "用户名",
						value: user.username ? `@${user.username}` : "—",
					},
					{ label: "邮箱", value: user.email },
					{
						label: "手机号",
						value: formatNullableText(user.phoneNumber),
					},
				],
			},
			{
				title: "状态与权限",
				items: [
					{
						label: "管理员角色",
						value: renderAdminRoleBadge(user.role),
					},
					{
						label: "职能角色",
						value: formatNullableText(user.userRoleString),
					},
					{ label: "封禁状态", value: renderBanStatus(user) },
					{ label: "账号状态", value: accountStatusLabel },
				],
			},
			{
				title: "社区身份",
				items: [
					{
						label: "成员身份",
						value: formatNullableText(user.membershipLevel),
					},
				],
			},
			{
				title: "数据统计",
				items: [
					{ label: "积分", value: formatNumberValue(user.cpValue) },
					{
						label: "总贡献次数",
						value: formatNumberValue(user.totalContributions),
					},
					{
						label: "通过审核的贡献",
						value: formatNumberValue(user.approvedContributions),
					},
					{
						label: "勋章数量",
						value: formatNumberValue(user.badgeCount),
					},
					{
						label: "贡献值",
						value: formatNumberValue(user.contributionValue),
					},
				],
			},
			{
				title: "时间记录",
				items: [
					{
						label: "注册时间",
						value: formatDateTimeValue(user.createdAt),
					},
					{
						label: "加入组织时间",
						value: formatDateTimeValue(user.joinedAt),
					},
					{
						label: "最近活跃",
						value: formatDateTimeValue(user.lastActiveAt),
					},
					{
						label: "封禁到期",
						value: formatDateTimeValue(
							user.banExpires,
							// AD-08：封禁中且无到期时间 → 永久；未封禁 → 无信息
							user.isBanned ? "永久" : "—",
						),
					},
				],
			},
		],
		[user, accountStatusLabel],
	);

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>{trigger}</DialogTrigger>
			<DialogContent
				className={`${HH_DIALOG_CONTENT_FIXED} sm:max-w-3xl`}
			>
				<DialogHeader className="pr-1 sm:pr-2">
					<DialogTitle className={HH_DIALOG_TITLE}>
						用户详细资料
					</DialogTitle>
					<DialogDescription className={HH_DIALOG_DESC}>
						查看 {user.name || user.email || `ID: ${user.id}`}{" "}
						的完整信息
					</DialogDescription>
				</DialogHeader>
				<div className="overflow-y-auto pr-1 sm:pr-2">
					<div className="space-y-4 sm:space-y-6">
						<div
							className={cn(
								HH_PANEL,
								"flex flex-col items-start gap-3 sm:flex-row sm:items-center",
							)}
						>
							<UserAvatar
								name={user.name || user.email}
								avatarUrl={user.image ?? undefined}
								userId={user.id}
								className="h-16 w-16"
							/>
							<div className="space-y-1">
								<h3 className={HH_H3}>
									{user.name || user.email}
								</h3>
								<p className={`break-all ${HH_MUTED_TEXT}`}>
									{user.email}
								</p>
								{user.username && (
									<p className={HH_MUTED_TEXT}>
										@{user.username}
									</p>
								)}
								<div className="flex flex-wrap gap-2 pt-1">
									{renderAdminRoleBadge(user.role)}
									{user.userRoleString && (
										<span className={HH_TAG_SOFT}>
											{user.userRoleString}
										</span>
									)}
									{renderBanStatus(user)}
								</div>
							</div>
						</div>

						{detailSections.map((section) => (
							<section key={section.title} className={HH_PANEL}>
								<h4 className={HH_CARD_LABEL}>
									{section.title}
								</h4>
								{/* MODAL-FIT-R1-E：字段键值两列封顶（撤 lg 三列）+ gap-4 */}
								<dl className="mt-3 grid gap-4 sm:grid-cols-2">
									{section.items.map((item) => (
										<div
											key={item.label}
											className="space-y-0.5"
										>
											<dt className="text-xs uppercase tracking-wide text-hh-muted">
												{item.label}
											</dt>
											<dd className="break-words text-sm leading-snug text-hh-ink">
												{item.value}
											</dd>
										</div>
									))}
								</dl>
							</section>
						))}

						<section className={HH_PANEL}>
							<h4 className={HH_CARD_LABEL}>技能标签</h4>
							<div className="mt-3 min-h-[1.5rem]">
								{user.skills && user.skills.length > 0 ? (
									<div className="flex flex-wrap gap-2">
										{user.skills.map((skill) => (
											<span
												key={skill}
												className={HH_TAG_MUTED}
											>
												{skill}
											</span>
										))}
									</div>
								) : (
									<p className={HH_MUTED_TEXT}>
										暂无技能信息
									</p>
								)}
							</div>
						</section>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

function formatNullableText(value?: string | null) {
	if (!value) {
		return "—";
	}
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : "—";
}

function formatNumberValue(value?: number | null) {
	if (typeof value !== "number" || Number.isNaN(value)) {
		return "—";
	}
	return value.toLocaleString("zh-CN");
}

function formatDateTimeValue(value?: string | null, fallback = "—") {
	if (!value) {
		return fallback;
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return new Intl.DateTimeFormat("zh-CN", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	}).format(date);
}

function renderAdminRoleBadge(role?: string | null) {
	const resolvedLabel = role ? (ROLE_LABELS[role] ?? role) : ROLE_LABELS.user;
	return (
		<span className={getRoleTagClass(role || "user")}>{resolvedLabel}</span>
	);
}

function renderBanStatus(user: AdminUser) {
	if (user.isBanned) {
		// AD-08：到期字段对齐端点透出的 banExpires；无到期时间视为永久封禁
		const until = formatDateTimeValue(user.banExpires, "");
		return (
			<span className={HH_TAG_WARN}>
				已封禁
				{until ? ` · 至 ${until}` : " · 永久"}
			</span>
		);
	}
	return <span className={HH_TAG_MUTED}>正常</span>;
}

export function UserManagementCenter() {
	const { toast } = useToast();
	const [users, setUsers] = useState<AdminUser[]>([]);
	const [totalUserCount, setTotalUserCount] = useState<number>(0);
	const [loading, setLoading] = useState(true);
	const [actionLoading, setActionLoading] = useState<string | null>(null);
	const [roleAssignLoading, setRoleAssignLoading] = useState(false);
	// 分页相关状态
	const [currentPage, setCurrentPage] = useState(1);
	const [searchTerm, setSearchTerm] = useState("");
	const [itemsPerPage] = useState(20);
	const [totalPages, setTotalPages] = useState(1);

	useEffect(() => {
		fetchUsers();
	}, []);

	const fetchUsers = async (page = 1, searchTerm?: string) => {
		try {
			setLoading(true);
			const params = new URLSearchParams();
			params.append("limit", itemsPerPage.toString());
			params.append("offset", ((page - 1) * itemsPerPage).toString());
			if (searchTerm) {
				params.append("search", searchTerm);
			}

			const response = await fetch(`/api/super-admin/users?${params}`);
			if (response.ok) {
				const data = await response.json();
				// 转换数据格式以匹配 MemberData 接口
				const transformedUsers: AdminUser[] = data.users.map(
					(user: any) => ({
						id: user.id,
						name: user.name,
						email: user.email,
						username: user.username,
						image: user.image,
						cpValue: user.cpValue,
						role: user.role,
						isBanned: user.isBanned,
						banExpires: user.banExpires ?? null,
						createdAt: user.createdAt,
						totalContributions: user.totalContributions,
						approvedContributions: user.approvedContributions,
						badgeCount: user.badgeCount,
						phoneNumber: user.phoneNumber, // 添加手机号字段
						bio: user.bio,
						userRoleString: user.userRoleString,
						membershipLevel: user.membershipLevel,
					}),
				);
				setUsers(transformedUsers);
				setTotalUserCount(data.totalCount);
				// 计算总页数
				const calculatedTotalPages = Math.ceil(
					data.totalCount / itemsPerPage,
				);
				setTotalPages(calculatedTotalPages);
			}
		} catch (error) {
			console.error("Failed to fetch users:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleSearch = useCallback(async (searchTerm: string) => {
		// 搜索时重置到第一页
		setSearchTerm(searchTerm);
		setCurrentPage(1);
		await fetchUsers(1, searchTerm);
	}, []);

	// 防抖处理搜索
	const debouncedSearch = useCallback(
		((fn, delay) => {
			let timeoutId: NodeJS.Timeout;
			return (searchTerm: string) => {
				clearTimeout(timeoutId);
				timeoutId = setTimeout(() => fn(searchTerm), delay);
			};
		})(handleSearch, 500),
		[handleSearch],
	);

	// 分页处理函数
	const handlePageChange = async (page: number) => {
		setCurrentPage(page);
		await fetchUsers(page, searchTerm); // 保持当前搜索词
	};

	const handleUnbanUser = async (userId: string) => {
		setActionLoading(userId);
		try {
			const response = await fetch(
				`/api/super-admin/users/${userId}/unban`,
				{
					method: "POST",
				},
			);

			if (response.ok) {
				fetchUsers(currentPage);
				toast({
					title: "解封成功",
					description: "用户已成功解封",
				});
			} else if (response.status === 403) {
				// FE-4：403 失败不再静默，明确无权限反馈
				toast({
					title: "解封失败",
					description: "无权限执行此操作",
					variant: "destructive",
				});
			} else {
				toast({
					title: "解封失败",
					description: "操作失败，请稍后重试",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Failed to unban user:", error);
			toast({
				title: "解封失败",
				description: "操作失败，请稍后重试",
				variant: "destructive",
			});
		} finally {
			setActionLoading(null);
		}
	};

	const handleRoleAssign = async (
		userId: string,
		role: string,
		reason: string,
	) => {
		try {
			setRoleAssignLoading(true);

			const response = await fetch("/api/super-admin/users/assign-role", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					userId,
					role,
					reason,
				}),
			});

			const result = await response.json();

			if (response.ok && result.success) {
				toast({
					title: "角色设置成功",
					description: `用户角色已更新为 ${ADMIN_ROLE_OPTIONS.find((opt) => opt.value === role)?.label || role}`,
				});

				fetchUsers(currentPage);
			} else if (response.status === 403) {
				// FE-4：403 失败不再静默，明确无权限反馈
				throw new Error("无权限执行此操作");
			} else {
				throw new Error(result.error || "设置失败");
			}
		} catch (error) {
			console.error("设置用户角色失败:", error);

			let errorMessage = "请稍后重试";

			if (error instanceof Error) {
				errorMessage = error.message;
			}

			if (errorMessage.includes("Access denied")) {
				errorMessage =
					"权限不足，只有超级管理员可以设置其他用户为超级管理员";
			} else if (errorMessage.includes("User not found")) {
				errorMessage = "用户不存在";
			}

			toast({
				title: "角色设置失败",
				description: errorMessage,
				variant: "destructive",
			});
		} finally {
			setRoleAssignLoading(false);
		}
	};

	// 角色筛选选项
	const roleFilterOptions: FilterOption[] = [
		{ value: "user", label: "普通用户" },
		{ value: "operation_admin", label: "运营管理员" },
		{ value: "super_admin", label: "超级管理员" },
	];

	// 状态筛选选项
	const statusFilterOptions: FilterOption[] = [
		{ value: "active", label: "正常" },
		{ value: "banned", label: "已封禁" },
	];

	// 自定义操作列渲染函数 - 将所有操作合并到三个点菜单中
	const renderCustomActions = (member: MemberData) => {
		// 转换为 AdminUser 类型（添加缺失的 badgeCount 字段）
		const adminUser: AdminUser = {
			...member,
			badgeCount: (member as any).badgeCount || 0,
		};

		return (
			// DARK-R1 票2：操作列 min-w 托底——自动列宽分配此前把该列压到 45px，
			// 按钮（解封/操作下拉）溢出列框被裁。min-w 抬高该单元格 min-content，
			// 列宽不再低于按钮总宽；封禁行（解封+操作两钮）自然更宽。
			<div className="flex min-w-[150px] items-center gap-2">
				{/* 解封按钮 - 单独显示（写动作，零点击） */}
				{member.isBanned && (
					<Button
						size="sm"
						variant="outline"
						onClick={() => handleUnbanUser(member.id)}
						disabled={actionLoading === member.id}
						className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
					>
						<UnlockKeyhole className="mr-1 h-3 w-3" />
						{actionLoading === member.id ? "处理中..." : "解封"}
					</Button>
				)}
				{/* 操作下拉菜单 */}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button
							size="sm"
							variant="outline"
							className={`${HH_BTN_GHOST} ${HH_BTN_SM} px-2`}
						>
							操作
							<MoreVerticalIcon className="ml-1 h-3 w-3" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-52">
						<div className="p-1">
							<UserDetailsDialog
								user={adminUser}
								trigger={
									<Button
										variant="ghost"
										size="sm"
										className="h-auto w-full justify-start px-2 py-1.5 font-normal"
									>
										<IdCard className="mr-2 h-4 w-4" />
										查看用户资料
									</Button>
								}
							/>
						</div>
						<div className="p-1">
							<UserFunctionalRoleDialog
								user={{
									id: adminUser.id,
									name: adminUser.name,
									email: adminUser.email,
									username: adminUser.username,
								}}
								trigger={
									<Button
										variant="ghost"
										size="sm"
										className="h-auto w-full justify-start px-2 py-1.5 font-normal"
									>
										<Briefcase className="mr-2 h-4 w-4" />
										调整职能角色
									</Button>
								}
							/>
						</div>
						{/* 角色设置对话框 */}
						<div className="p-1">
							<RoleAssignDialog
								user={adminUser}
								onAssign={handleRoleAssign}
								isLoading={roleAssignLoading}
								trigger={
									<Button
										variant="ghost"
										size="sm"
										className="h-auto w-full justify-start px-2 py-1.5 font-normal"
									>
										<ShieldCheck className="mr-2 h-4 w-4" />
										设置角色
									</Button>
								}
							/>
						</div>
						{/* 封禁用户 */}
						{!member.isBanned && (
							<div className="p-1">
								<UserBanDialog
									userId={member.id}
									userName={member.name || member.email}
									onSuccess={() => {
										fetchUsers(currentPage);
									}}
									trigger={
										<Button
											variant="ghost"
											size="sm"
											className="h-auto w-full justify-start px-2 py-1.5 font-normal text-hh-orange-d hover:text-hh-orange-d"
										>
											<Ban className="mr-2 h-4 w-4" />
											封禁用户
										</Button>
									}
								/>
							</div>
						)}
						{/* 授予勋章 */}
						<div className="p-1">
							<UserBadgeAward
								userId={member.id}
								userName={member.name || member.email}
								trigger={
									<Button
										variant="ghost"
										size="sm"
										className="h-auto w-full justify-start px-2 py-1.5 font-normal"
									>
										<Award className="mr-2 h-4 w-4" />
										授予勋章
									</Button>
								}
							/>
						</div>
						{/* 调整CP */}
						<div className="p-1">
							<UserCpAdjust
								userId={member.id}
								userName={member.name || member.email}
								currentCp={member.cpValue || 0}
								onSuccess={() => {
									// 刷新用户列表
									fetchUsers(currentPage);
								}}
								trigger={
									<Button
										variant="ghost"
										size="sm"
										className="h-auto w-full justify-start px-2 py-1.5 font-normal"
									>
										<TrendingUp className="mr-2 h-4 w-4" />
										调整CP
									</Button>
								}
							/>
						</div>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
		);
	};

	const statCards = [
		{
			label: "总用户数",
			value: totalUserCount,
			icon: User,
			box: HH_ICON_BOX_INK,
		},
		{
			label: "管理员",
			value: users.filter((u) =>
				[
					"admin",
					"super_admin",
					"operation_admin",
					"reviewer",
				].includes(u.role || ""),
			).length,
			icon: ShieldCheck,
			box: HH_ICON_BOX_HOT,
		},
		{
			label: "被封禁",
			value: users.filter((u) => u.isBanned).length,
			icon: Ban,
			box: HH_ICON_BOX_WARN,
		},
		{
			label: "活跃用户",
			value: users.filter((u) => (u.cpValue || 0) >= 100).length,
			icon: TrendingUp,
			box: HH_ICON_BOX_SOFT,
		},
	];

	return (
		<div className={`${HH_CANVAS} space-y-6 p-4 sm:p-6`}>
			{/* 页面标题 */}
			<div>
				<h2 className={HH_PAGE_TITLE}>用户管理</h2>
				<p className={`mt-2 ${HH_PAGE_SUB}`}>管理社区用户和权限</p>
			</div>

			{/* 统计卡片 */}
			<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
				{statCards.map((stat) => {
					const Icon = stat.icon;
					return (
						<div key={stat.label} className={HH_CARD}>
							<div className="flex items-center space-x-3">
								<span className={stat.box}>
									<Icon className="h-5 w-5" />
								</span>
								<div className="min-w-0">
									<div className="text-xl font-extrabold tracking-[-0.02em] text-hh-ink lg:text-2xl">
										{stat.value}
									</div>
									<div
										className={`truncate text-xs lg:text-sm ${HH_MUTED_TEXT}`}
									>
										{stat.label}
									</div>
								</div>
							</div>
						</div>
					);
				})}
			</div>

			{/* 用户列表（MemberList 为 packages/ui 共享组件，域外只消费；red-50 徽章覆写为花火 hot 族，T-ADMIN-V31-02 AD-2，同 huahuo-emails.ts 覆写选择器模式）
			 * DARK-R1 票2 宽表平铺兜底：admin 内容列实测 724px（版心 1040 − 侧栏 220 −
			 * gap 32）放不下 6 列，操作列此前被压到 45px 且无可见滚动条，按钮不可达。
			 * MemberList 域外禁改，从本卡对内表下 min-w 让 6 列按内容自然展开，由共享
			 * Table 自带的 overflow-x-auto 容器（packages/ui/ui/table.tsx）横滚到达
			 * 最右操作列；单元格 whitespace-nowrap 已由共享 TableHead/TableCell 提供。
			 */}
			<div
				className={cn(
					HH_CARD,
					"[&_[class*='bg-red-50']]:bg-hh-orange-soft [&_[class*='text-red-700']]:text-hh-orange-d [&_[class*='border-red-200']]:border-hh-line [&_[class*='hover:bg-red-100']]:hover:bg-hh-fill",
					"[&_table]:min-w-[960px]",
				)}
			>
				<h2 className={HH_H3}>用户列表</h2>
				<div className="mt-4">
					<MemberList
						members={users}
						loading={loading}
						pagination={{
							currentPage,
							totalPages,
							totalItems: totalUserCount,
							itemsPerPage,
							onPageChange: handlePageChange,
						}}
						showAvatar={true}
						showEmailWithTruncation={false}
						showLevel={true}
						showRole={true}
						showSkills={false}
						showContributions={false}
						showCP={true}
						showBanStatus={true}
						showJoinDate={true}
						enableSearch={true}
						enableBatchSelect={false}
						enableFilters={true}
						searchPlaceholder="搜索姓名、用户名、邮箱、简介或个人角色..."
						roleFilterOptions={roleFilterOptions}
						statusFilterOptions={statusFilterOptions}
						primaryActions={[]}
						dropdownActions={[]}
						customActionsRenderer={renderCustomActions}
						onSearch={debouncedSearch}
					/>
				</div>
			</div>
		</div>
	);
}

"use client";

import { useRouter } from "@/hooks/router";
import { useSession } from "@account/auth/hooks/use-session";
import {
	fullOrganizationQueryKey,
	leaveOrganization,
	removeOrganizationMember,
	updateOrganizationMemberRole,
	useFullOrganizationQuery,
} from "@account/organizations/lib/api";
import type { OrganizationMemberRole } from "@community/lib-server/auth";
import {
	type FilterOption,
	type MemberAction,
	type MemberData,
	MemberList,
} from "@community/ui/shared/MemberList";
import { useConfirmationAlert } from "@shared/components/ConfirmationAlertProvider";
import { isOrganizationAdminByMembership } from "@shared/organizations/lib/organization-admin";
import { useQueryClient } from "@tanstack/react-query";
import { LogOutIcon, TrashIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

export function OrganizationCommunityMembersList({
	organizationId,
}: {
	organizationId: string;
}) {
	const t = useTranslations();
	const queryClient = useQueryClient();
	const router = useRouter();
	const { confirm } = useConfirmationAlert();
	const { user } = useSession();
	const { data: organization } = useFullOrganizationQuery(organizationId);

	// CROSS-07（B3）：只认组织成员角色，平台角色不再越权
	const userIsOrganizationAdmin = isOrganizationAdminByMembership(
		organization,
		user?.id,
	);

	// DEF-ORG-005：从成员表定位本人 Member 行（userId 匹配，而非 Member 行
	// id）；owner 是唯一所有者不提供自助退出，member/admin 可退。
	const selfMemberRow = (organization?.members ?? []).find(
		(member: { userId?: string | null }) => member.userId === user?.id,
	);
	const viewerRole = selfMemberRow?.role ?? null;
	const viewerIsOwner = viewerRole === "owner";

	// 转换组织成员数据为 MemberData 格式
	const transformedMembers: MemberData[] = (organization?.members ?? []).map(
		(member: any) => ({
			id: member.id,
			name: member.user?.name || null,
			email: member.user?.email || "",
			username: (member.user as any)?.username || null,
			image: member.user?.image || null,
			role: member.role,
			cpValue: (member.user as any)?.cpValue || 0,
			createdAt: member.createdAt.toISOString(),
			skills: (member.user as any)?.skills || [],
			userRoleString: (member.user as any)?.userRoleString || null,
			membershipLevel: (member.user as any)?.membershipLevel || null,
			inviter: member.inviter
				? {
						id: member.inviter.id,
						name: member.inviter.name || null,
						username: member.inviter.username || null,
					}
				: null,
		}),
	);

	// T-ORG-RUNTIME-04：成员角色/移除统一走 Hono 路由（:slug 定位组织），
	// 与 admin 分支（OrganizationMembersAdmin）同口径；不再经 better-auth
	// updateMemberRole / removeMember 绕过 GAP-13 与「保留≥1 管理者」保护。
	const updateMemberRole = async (
		memberId: string,
		role: OrganizationMemberRole,
	) => {
		const slug = organization?.slug;
		if (!slug) {
			toast.error("组织信息未加载，无法更新成员角色");
			return;
		}
		toast.promise(
			async () => {
				await updateOrganizationMemberRole({ slug, memberId, role });
			},
			{
				loading: "更新成员角色中...",
				success: () => {
					queryClient.invalidateQueries({
						queryKey: fullOrganizationQueryKey(organizationId),
					});
					return "成员角色更新成功";
				},
				error: (e: unknown) =>
					e instanceof Error ? e.message : "成员角色更新失败",
			},
		);
	};

	const removeMember = async (memberId: string) => {
		const slug = organization?.slug;
		if (!slug) {
			toast.error("组织信息未加载，无法移除成员");
			return;
		}
		toast.promise(
			async () => {
				await removeOrganizationMember({ slug, memberId });
			},
			{
				loading: "移除成员中...",
				success: () => {
					queryClient.invalidateQueries({
						queryKey: fullOrganizationQueryKey(organizationId),
					});
					return "成员移除成功";
				},
				error: (e: unknown) =>
					e instanceof Error ? e.message : "成员移除失败",
			},
		);
	};

	// 角色筛选选项
	const roleFilterOptions: FilterOption[] = [
		{ value: "member", label: "成员" },
		{ value: "admin", label: "管理员" },
		{ value: "owner", label: "负责人" },
		{ value: "viewer", label: "观众" },
	];

	// 主要操作按钮（对于非管理员，只显示角色选择）
	const primaryActions: MemberAction[] = userIsOrganizationAdmin
		? [
				{
					label: "角色设置",
					onClick: (member) => {
						// 这里需要实现角色设置逻辑
						// 由于 OrganizationRoleSelect 是一个特殊的组件，我们先保留原来的实现
					},
					hidden: (member) => member.role === "owner",
				},
			]
		: [];

	// DEF-ORG-005：自助退出（确认弹窗 → DELETE /members/self → 跳转 /orgs）
	const handleLeaveOrganization = () => {
		const slug = organization?.slug;
		if (!slug) {
			toast.error("组织信息未加载，无法退出组织");
			return;
		}
		const organizationName = organization?.name ?? "组织";
		confirm({
			title: "离开组织",
			message: userIsOrganizationAdmin
				? `确定要离开「${organizationName}」吗？离开后将放弃管理员权限，重新加入需重新申请。`
				: `确定要离开「${organizationName}」吗？离开后如需再加入，需重新申请并等待批准。`,
			destructive: true,
			confirmLabel: "离开组织",
			onConfirm: async () => {
				try {
					await leaveOrganization({ slug });
					toast.success(`已退出「${organizationName}」`);
					queryClient.invalidateQueries({
						queryKey: fullOrganizationQueryKey(organizationId),
					});
					router.replace("/orgs");
				} catch (error) {
					toast.error(
						error instanceof Error
							? error.message
							: "退出组织失败，请稍后重试",
					);
				}
			},
		});
	};

	// 下拉菜单操作（DEF-ORG-005：非 owner 成员即渲染——本人行「离开组织」，
	// admin 视角他人行「移除成员」原样保留；owner 不渲染任何动作）
	const dropdownActions: MemberAction[] = viewerIsOwner
		? []
		: [
				{
					label: (member: MemberData) =>
						member.id === selfMemberRow?.id
							? "离开组织"
							: "移除成员",
					icon: (member: MemberData) =>
						member.id === selfMemberRow?.id
							? LogOutIcon
							: TrashIcon,
					variant: "destructive",
					onClick: (member) => {
						if (member.id === selfMemberRow?.id) {
							handleLeaveOrganization();
						} else {
							removeMember(member.id);
						}
					},
					// 非 admin 视角只对自己的行显示「离开组织」，他人行不出动作
					hidden: (member: MemberData) =>
						!userIsOrganizationAdmin &&
						member.id !== selfMemberRow?.id,
					disabled: (member) => member.role === "owner",
				},
			];

	return (
		<div className="space-y-4">
			<MemberList
				members={transformedMembers}
				loading={false}
				showAvatar={true}
				showLevel={true}
				showRole={true}
				showInviter={true}
				showSkills={true}
				showCP={true}
				showJoinDate={true}
				enableSearch={true}
				enableBatchSelect={false}
				enableFilters={true}
				searchPlaceholder="搜索成员姓名、邮箱或个人介绍..."
				roleFilterOptions={roleFilterOptions}
				primaryActions={primaryActions}
				dropdownActions={dropdownActions}
			/>
		</div>
	);
}

"use client";

import { useAuthStatus } from "@/hooks/useAuthStatus";
import {
	SORT_OPTIONS,
	useOrganizationMembers,
} from "@account/organizations/hooks/use-organization-members";
import { cn } from "@community/lib-shared/utils";
import { MemberList } from "@community/ui/shared/MemberList";
import { Loader2, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import {
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD_DASHED,
	HH_H3,
	HH_MUTED_TEXT,
	HH_NOTICE,
	HH_PILL,
} from "./huahuo-organizations";

interface OrganizationMembersTabProps {
	slug: string;
	isMember: boolean;
	isMemberAdmin: boolean;
}

/**
 * P098 members tab · 工单 IMPL-R1-09（花火形态）
 *
 * 视觉：非成员门/加载失败 = §10.2 `.card.dashed` 空态标准容器与 §10.3
 * `.notice`；「登录后查看」「邀请成员」主操作 = §10.1 `.btn-primary .btn-sm`
 * 橙胶囊（C-05：主行动=orange）；「管理成员」= `.btn-ghost .btn-sm`。
 * 行为零变化红线：成员可见性门（isMember）、登录 redirect 参数、邀请/管理
 * 去向、useOrganizationMembers 取数全部保持。
 * 依赖登记：成员卡网格本体是 packages/ui/shared/MemberList.tsx（禁碰，
 * 1407 行共享件，me/followers 等多页消费），本批不动，旧视觉随依赖登记
 * 留待后续批次处理。
 */
export function OrganizationMembersTab({
	slug,
	isMember,
	isMemberAdmin,
}: OrganizationMembersTabProps) {
	const { user } = useAuthStatus();
	const {
		organization,
		sortedMembers,
		loading,
		error,
		setSearchTerm,
		setSortBy,
	} = useOrganizationMembers(slug);

	if (!isMember) {
		return (
			<div className={cn(HH_CARD_DASHED, "py-12")}>
				<Users className="mx-auto mb-3 h-10 w-10 text-hh-muted" />
				<h3 className={cn(HH_H3, "mb-2")}>加入组织后查看成员</h3>
				<p className={cn(HH_MUTED_TEXT, "mx-auto mb-6 max-w-lg")}>
					成员列表仅对组织成员开放。加入后可查看完整成员信息并参与协作。
				</p>
				{!user ? (
					<Link
						href={`/auth/login?redirectTo=/orgs/${slug}?tab=members`}
						className={cn(HH_BTN_PRIMARY, HH_BTN_SM, "mx-auto")}
					>
						登录后查看
					</Link>
				) : null}
			</div>
		);
	}

	if (loading) {
		return (
			<div className="flex items-center justify-center py-16">
				<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
			</div>
		);
	}

	if (error || !organization) {
		return <div className={HH_NOTICE}>成员数据加载失败，请稍后重试。</div>;
	}

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between gap-3">
				<div>
					<h3 className={HH_H3}>成员列表</h3>
					<p className={cn(HH_MUTED_TEXT, "mt-0.5")}>
						共 {sortedMembers.length} 位成员
					</p>
				</div>
				<div className="flex items-center gap-2">
					<Link
						href={`/orgs/${slug}/invite-member`}
						className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
					>
						<UserPlus className="h-3.5 w-3.5" />
						邀请成员
					</Link>
					{isMemberAdmin ? (
						<Link
							href={`/orgs/${slug}/settings/members`}
							className={cn(HH_PILL)}
						>
							管理成员
						</Link>
					) : null}
				</div>
			</div>

			<MemberList
				members={sortedMembers}
				loading={false}
				viewMode="grid"
				showViewModeToggle={false}
				defaultViewMode="grid"
				showAvatar={true}
				showLevel={true}
				showSkills={true}
				showRole={true}
				showInviter={isMemberAdmin}
				showBio={true}
				showRegion={true}
				showContactLinks={true}
				showJoinDate={false}
				enableSearch={true}
				enableSort={true}
				enableFilters={false}
				searchPlaceholder="搜索成员姓名、技能..."
				sortOptions={SORT_OPTIONS}
				onSearch={setSearchTerm}
				onSort={setSortBy}
			/>
		</div>
	);
}

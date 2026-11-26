"use client";

import { HH_CANVAS } from "@/modules/account/profile/components/huahuo-profile";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { UserCardList } from "@community/ui/shared/UserCardList";

/**
 * DEF-ACCOUNT-006（B4）：社区成员名录页——GET /api/profile/members 此前零
 * 前端调用（B2 §3.2 无入口端点簇）：公开资料成员名录能力整体闲置。本页用
 * UserCardList 直连该端点（同票端点补 search 检索 + page/limit 分页 +
 * data.users/data.pagination 兼容形态，`members` 键保留）；入站入口挂
 * 个人中心收藏分组「社区成员」。
 */
export default function MemberDirectoryPage() {
	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader title="社区成员" />
			<UserCardList
				title="社区成员"
				description="公开资料的社区成员名录，按最新加入时间排序"
				apiEndpoint="/api/profile/members"
				searchPlaceholder="搜索成员的姓名、自我介绍或技能..."
				emptyStateMessage="暂无公开资料的成员"
				showCommonEvents={false}
			/>
		</div>
	);
}

"use client";

import { HH_CANVAS } from "@/modules/account/profile/components/huahuo-profile";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { UserCardList } from "@community/ui/shared/UserCardList";

/**
 * DEF-ACCOUNT-006（B4）：点赞历史页——GET /api/user/likes 此前零前端调用
 * （B2 §3.2 无入口端点簇；点赞/取消点赞动作本身有消费面：/u 主页
 * UserLikeButton → POST·DELETE /api/user/:userId/like，唯历史列表闲置）。
 * 本页用 UserCardList 直连该端点（响应 data.users + data.pagination 已是
 * UserCardList 消费形态），入站入口挂个人中心收藏分组「我点赞的人」。
 */
export default function LikesPage() {
	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader title="我点赞的人" />
			<UserCardList
				title="我点赞的人"
				description="你点赞过的用户，按最新点赞时间排序"
				apiEndpoint="/api/user/likes"
				searchPlaceholder="搜索点赞过的用户的姓名、自我介绍或技能..."
				emptyStateMessage="还没有点赞过任何用户，去社区成员主页点点赞吧！"
				showCommonEvents={true}
			/>
		</div>
	);
}

"use client";

import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/account/profile/components/huahuo-profile";
import { FriendsTabSelector } from "@community/ui/ui/friends-tab-selector";
import {
	useMutualFriendsQuery,
	useInteractiveUsersQuery,
} from "@community/lib-client/api/api-hooks";

export default function InteractiveUsersPage() {
	const { data: mutualFriendsData, isLoading: mutualLoading } =
		useMutualFriendsQuery(1);
	const { data: interactiveData, isLoading: interactiveLoading } =
		useInteractiveUsersQuery(1);

	if (mutualLoading || interactiveLoading) {
		return (
			<div className={HH_CANVAS}>
				<MobilePageHeader title="我的朋友" />
				<div className={HH_PAGE_SHELL}>
					<div className="mb-6">
						<h1 className={HH_PAGE_TITLE}>我的朋友</h1>
						<p className={HH_PAGE_SUB}>
							管理你的社交网络，发现更多合作机会
						</p>
					</div>
					<div className="animate-pulse">
						<div className="mb-6 h-10 rounded-[14px] bg-hh-fill" />
						<div className="space-y-4">
							{[...Array(3)].map((_, i) => (
								<div
									key={i}
									className="h-32 rounded-[24px] bg-hh-fill"
								/>
							))}
						</div>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader title="我的朋友" />
			<FriendsTabSelector
				mutualFriendsCount={mutualFriendsData?.totalCount || 0}
				interactiveUsersCount={interactiveData?.totalCount || 0}
			/>
		</div>
	);
}

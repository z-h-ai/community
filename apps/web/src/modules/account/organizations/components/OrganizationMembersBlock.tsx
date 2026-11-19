"use client";
import { SettingsItem } from "@shared/components/SettingsItem";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
} from "@account/organizations/components/huahuo-org-settings";
import { useTranslations } from "next-intl";
import { cn } from "@community/lib-shared/utils";
import { useState } from "react";
import { OrganizationInvitationsList } from "./OrganizationInvitationsList";
import { OrganizationCommunityMembersList } from "./OrganizationCommunityMembersList";

export function OrganizationMembersBlock({
	organizationId,
}: {
	organizationId: string;
}) {
	const t = useTranslations();
	const [activeTab, setActiveTab] = useState("members");

	return (
		// SettingsItem 为共享件（禁碰本体），仅消费侧注入花火页签语言
		<SettingsItem
			title="成员管理"
			description="管理组织成员，查看成员角色与信息"
		>
			<Tabs value={activeTab} onValueChange={(tab) => setActiveTab(tab)}>
				<TabsList className={cn(HH_TABS_LIST, "mb-4")}>
					<TabsTrigger value="members" className={HH_TABS_TRIGGER}>
						活跃成员
					</TabsTrigger>
					<TabsTrigger
						value="invitations"
						className={HH_TABS_TRIGGER}
					>
						待处理邀请
					</TabsTrigger>
				</TabsList>
				<TabsContent value="members">
					<OrganizationCommunityMembersList
						organizationId={organizationId}
					/>
				</TabsContent>
				<TabsContent value="invitations">
					<OrganizationInvitationsList
						organizationId={organizationId}
					/>
				</TabsContent>
			</Tabs>
		</SettingsItem>
	);
}

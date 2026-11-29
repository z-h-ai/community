"use client";

import { Crown, QrCode, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";

import { MAX_TEAM_MEMBERS } from "@/features/event-submissions/constants";
import type { UserSearchResult } from "@/features/event-submissions/types";
import { cn } from "@community/lib-shared/utils";

import {
	HH_BTN_SM,
	HH_CARD_SOFT,
	HH_PILL,
	HH_PILLS,
	HH_PILL_ON,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";
import { HH_BTN_ICON_SM } from "@/modules/public/events/submissions/hh-style";
import { TeamInviteDialog } from "./TeamInviteDialog";
import { UserSearchCombobox } from "./UserSearchCombobox";

interface TeamSectionProps {
	eventId: string;
	leader: UserSearchResult | null;
	onLeaderChange: (user: UserSearchResult) => void;
	members: UserSearchResult[];
	onMembersChange: (members: UserSearchResult[]) => void;
	/** 队员名额（不含队长）= 活动容量 − 队长；默认 MAX_TEAM_MEMBERS − 1 */
	maxMembers?: number;
	leaderLocked?: boolean;
	currentUserId?: string;
	/**
	 * TEAM-QR-01：编辑已有作品时传入——出「二维码邀请」入口（令牌依赖已落库的
	 * 作品）；缺省（新建）只出一行提示。
	 */
	submissionId?: string;
	/** 作品名，传给邀请弹窗做下载文件名 */
	submissionName?: string;
}

// 队员名额 = 队伍容量 − 队长。未传 maxTeamSize 时取默认容量 MAX_TEAM_MEMBERS，
// 与服务端创建 / 保存校验、扫码入队同一口径（TEAM-QR-01 评审修正）。
const DEFAULT_MAX_MEMBERS = MAX_TEAM_MEMBERS - 1;

export function TeamSection({
	eventId,
	leader,
	onLeaderChange,
	members,
	onMembersChange,
	maxMembers = DEFAULT_MAX_MEMBERS,
	leaderLocked = false,
	currentUserId,
	submissionId,
	submissionName,
}: TeamSectionProps) {
	const [memberScope, setMemberScope] = useState<"event" | "global">(
		"global",
	);

	const handleAddMember = (user: UserSearchResult) => {
		if (members.find((member) => member.id === user.id)) {
			toast.info("该成员已在团队中");
			return;
		}
		if (user.id === leader?.id) {
			toast.info("队长无需重复添加");
			return;
		}
		if (members.length >= maxMembers) {
			toast.error(
				maxMembers > 0
					? `最多添加 ${maxMembers} 位队员（含队长共 ${maxMembers + 1} 人）`
					: "该活动队伍仅限队长一人，不能再添加队员",
			);
			return;
		}
		onMembersChange([...members, user]);
	};

	const handleRemoveMember = (userId: string) => {
		onMembersChange(members.filter((member) => member.id !== userId));
	};

	const leaderAvatarFallback = leader?.name?.slice(0, 2) ?? "?";

	return (
		<div className="space-y-4">
			<div
				className={cn(
					HH_CARD_SOFT,
					"flex flex-col gap-3 rounded-[16px] p-3 md:flex-row md:items-center md:justify-between",
				)}
			>
				<div className="flex items-center gap-3">
					<div className="rounded-full bg-hh-orange-soft p-2">
						<Crown className="size-4 text-hh-orange-d" />
					</div>
					<div>
						<p className="text-xs font-bold uppercase tracking-[0.12em] text-hh-muted">
							队长
						</p>
						<div className="mt-1 flex items-center gap-2">
							<Avatar className="h-8 w-8">
								<AvatarImage src={leader?.image ?? undefined} />
								<AvatarFallback>
									{leaderAvatarFallback}
								</AvatarFallback>
							</Avatar>
							<div>
								<p className="text-sm font-semibold text-hh-ink">
									{leader?.name ?? "未选择"}
								</p>
								{leader?.username && (
									<p className="text-xs text-hh-muted">
										@{leader.username}
									</p>
								)}
							</div>
						</div>
					</div>
				</div>
				<div className="flex gap-2">
					<UserSearchCombobox
						eventId={eventId}
						scope="event"
						excludeIds={[
							leader?.id ?? "",
							...members.map((m) => m.id),
						]}
						onSelect={onLeaderChange}
						triggerLabel={leaderLocked ? "队长已锁定" : "更换队长"}
						disabled={leaderLocked}
					/>
				</div>
			</div>

			<div className="space-y-3">
				{/*
					DARK-R1-19/20：390 视口下「团队成员」标签曾被右侧 scope pills
					挤成一字一行。容器放行换行（wrap + 行距），标签组 shrink-0 且
					不换行保完整；窄幅时 pills 整组落到下一行，不横向溢出。
				*/}
				<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
					<div className="flex shrink-0 items-center gap-2">
						<Users className="size-4 shrink-0 text-hh-muted" />
						<p className="whitespace-nowrap text-sm font-semibold text-hh-ink">
							团队成员
						</p>
						<Badge className={HH_TAG_MUTED}>
							{members.length} / {maxMembers}
						</Badge>
					</div>
					{/* 值表 §10.4 .pill：选中 ink 底白字（C-05，selected≠orange） */}
					<div className={HH_PILLS}>
						<Button
							variant="ghost"
							size="sm"
							className={cn(
								HH_PILL,
								HH_BTN_SM,
								memberScope === "event" && HH_PILL_ON,
							)}
							onClick={() => setMemberScope("event")}
						>
							活动报名者
						</Button>
						<Button
							variant="ghost"
							size="sm"
							className={cn(
								HH_PILL,
								HH_BTN_SM,
								memberScope === "global" && HH_PILL_ON,
							)}
							onClick={() => setMemberScope("global")}
						>
							全站用户
						</Button>
					</div>
				</div>
				<UserSearchCombobox
					eventId={eventId}
					scope={memberScope}
					excludeIds={[leader?.id ?? "", ...members.map((m) => m.id)]}
					onSelect={handleAddMember}
					triggerLabel="添加队员"
				/>

				<div className="flex flex-wrap gap-2">
					{members.length === 0 && (
						<p className="text-[13px] text-hh-muted">
							{maxMembers > 0
								? `尚未添加队员，最多可添加 ${maxMembers} 人（含队长共 ${maxMembers + 1} 人）`
								: "该活动队伍仅限队长一人"}
						</p>
					)}
					{members.map((member) => (
						<div
							key={member.id}
							className="flex items-center gap-2 rounded-full border border-hh-line bg-hh-surface py-1 pl-1 pr-1.5 shadow-hh"
						>
							<Avatar className="h-7 w-7">
								<AvatarImage src={member.image ?? undefined} />
								<AvatarFallback>
									{member.name?.slice(0, 2) ?? "?"}
								</AvatarFallback>
							</Avatar>
							<div className="text-sm">
								<p className="font-semibold leading-none text-hh-ink">
									{member.name}
								</p>
								{member.username && (
									<p className="mt-0.5 text-xs text-hh-muted">
										@{member.username}
									</p>
								)}
							</div>
							<Button
								variant="ghost"
								size="icon"
								className={cn(
									HH_BTN_ICON_SM,
									"!size-7 hover:!text-hh-orange-d",
								)}
								onClick={() => handleRemoveMember(member.id)}
								aria-label={`移除队员 ${member.name}`}
							>
								<X className="size-3.5" />
							</Button>
						</div>
					))}
				</div>

				{/* TEAM-QR-01：二维码邀请。令牌依赖已落库的作品——新建态只出提示，
					提交后再来编辑页生成；弹窗打开时才取数（见 TeamInviteDialog）。 */}
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-hh-fill px-3 py-2.5">
					<div className="flex min-w-0 items-center gap-2">
						<QrCode className="size-4 shrink-0 text-hh-orange-d" />
						{submissionId ? (
							<p className="text-[13px] leading-[1.6]">
								<span className="font-semibold text-hh-ink">
									二维码邀请
								</span>
								<span className="text-hh-muted">
									{" "}
									· 队友扫码即可加入队伍
								</span>
							</p>
						) : (
							<p className="text-[13px] leading-[1.6] text-hh-muted">
								作品创建后可生成邀请二维码，队友扫码即可加入队伍。
							</p>
						)}
					</div>
					{submissionId ? (
						<TeamInviteDialog
							eventId={eventId}
							submissionId={submissionId}
							submissionName={submissionName}
						/>
					) : null}
				</div>
			</div>
		</div>
	);
}

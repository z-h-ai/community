"use client";

import {
	HH_PSTATS,
	HH_STAT_LABEL,
	HH_STAT_NUM,
} from "@/modules/public/profile/components/huahuo-profile";
import type { ProfileUser } from "@/modules/public/shared/components/UserSlideDeckUtils";
import { ArrowLeft } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { UserProfile } from "../types";
import { ProfileActions } from "./ProfileActions";
import { ProfileCollaboration } from "./ProfileCollaboration";
import { ProfileContactCard } from "./ProfileContactCard";
import { ProfileIdentity } from "./ProfileIdentity";
import { ProfileQRDialog } from "./ProfileQRDialog";

interface ProfileHeaderProps {
	user: UserProfile;
	currentUserId?: string;
	translations: {
		editProfile: string;
		collaborationInfo: string;
		whatICanOffer: string;
		whatIAmLookingFor: string;
		statsViews: string;
		statsProjects: string;
		statsOrganizations: string;
		statsBadges: string;
	};
	profileUser: ProfileUser;
}

export function ProfileHeader({
	user,
	currentUserId,
	translations,
	profileUser,
}: ProfileHeaderProps) {
	const searchParams = useSearchParams();
	const [showQR, setShowQR] = useState(false);

	const returnTo = useMemo(() => {
		const raw = searchParams.get("returnTo");
		if (!raw) return null;
		const trimmed = raw.trim();
		if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
		for (let i = 0; i < trimmed.length; i += 1) {
			const code = trimmed.charCodeAt(i);
			if (code < 32 || code === 127) return null;
		}
		return trimmed;
	}, [searchParams]);

	const backLabel = returnTo?.includes("/events/") ? "返回活动" : "返回";

	return (
		<>
			{/* Floating nav buttons - mobile only（V31-04：top-4→top-[81px]——
			    壳层 sticky TopBar 玻璃层高 57px 且 z-40，原 top-4 使圆徽与玻璃
			    叠加、TopBar logo 笔画从钮后露出成「切平」观感；下移到 TopBar
			    与 hero 卡顶（57+12=69px）之下 12px，任何滚动位置零重叠） */}
			<div className="fixed top-[81px] left-4 z-50 flex items-center gap-2 lg:hidden">
				{returnTo && (
					<a
						href={returnTo}
						className="flex size-12 items-center justify-center rounded-full border border-transparent bg-hh-surface text-hh-ink shadow-hh transition-[background,box-shadow] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh-lg"
						aria-label={backLabel}
						title={backLabel}
					>
						<ArrowLeft className="h-5 w-5" />
						<span className="sr-only">{backLabel}</span>
					</a>
				)}
				<a
					href="/"
					className="flex size-12 items-center justify-center rounded-full border border-transparent bg-hh-surface text-hh-ink shadow-hh transition-[background,box-shadow] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh-lg"
					aria-label="返回首页"
					title="返回首页"
				>
					<img
						src="/images/logo-stack.png"
						alt="Logo"
						className="w-10 h-10"
					/>
				</a>
			</div>

			{/* Desktop back button */}
			{returnTo && (
				<a
					href={returnTo}
					className="mb-4 hidden items-center gap-1.5 text-sm text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink lg:inline-flex"
				>
					<ArrowLeft className="h-4 w-4" />
					{backLabel}
				</a>
			)}

			<div className="mb-8">
				<div className="space-y-6">
					<ProfileIdentity
						user={user}
						currentUserId={currentUserId}
						translations={{ editProfile: translations.editProfile }}
					/>

					<ProfileContactCard
						user={user}
						currentUserId={currentUserId}
					/>

					<ProfileCollaboration
						user={user}
						translations={{
							collaborationInfo: translations.collaborationInfo,
							whatICanOffer: translations.whatICanOffer,
							whatIAmLookingFor: translations.whatIAmLookingFor,
						}}
					/>

					<ProfileActions
						user={user}
						currentUserId={currentUserId}
						profileUser={profileUser}
						onShowQR={() => setShowQR(true)}
					/>

					{/* AC-11：值表 §10.2 `.pstats` 统计带（浏览/作品/组织/勋章），
					    `.num` 30px/800 font-brand + small 12px muted，上边 1px line 分隔 */}
					<div className={HH_PSTATS}>
						<div>
							<div className={HH_STAT_NUM}>
								{(user.profileViews ?? 0).toLocaleString()}
							</div>
							<small className={HH_STAT_LABEL}>
								{translations.statsViews}
							</small>
						</div>
						<div>
							<div className={HH_STAT_NUM}>
								{user.projects.length}
							</div>
							<small className={HH_STAT_LABEL}>
								{translations.statsProjects}
							</small>
						</div>
						<div>
							<div className={HH_STAT_NUM}>
								{user.members?.length ?? 0}
							</div>
							<small className={HH_STAT_LABEL}>
								{translations.statsOrganizations}
							</small>
						</div>
						<div>
							<div className={HH_STAT_NUM}>
								{user.userBadges?.length ?? 0}
							</div>
							<small className={HH_STAT_LABEL}>
								{translations.statsBadges}
							</small>
						</div>
					</div>

					<ProfileQRDialog
						username={user.username || ""}
						open={showQR}
						onClose={() => setShowQR(false)}
					/>
				</div>
			</div>
		</>
	);
}

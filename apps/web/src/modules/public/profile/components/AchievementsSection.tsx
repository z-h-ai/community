import {
	HH_BADGE_CARD,
	HH_BADGE_DESC,
	HH_BADGE_ICON,
	HH_BADGE_ICON_LOCK,
	HH_BADGE_TITLE,
	HH_CARD_DASHED,
	HH_SEC_TITLE,
	HH_TAG_MUTED,
	hhAwardTagClass,
	hhRarityTagClass,
} from "@/modules/public/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Award, Trophy } from "lucide-react";
import { useLocale } from "next-intl";
import type { UserProfile } from "../types";
import { getBadgeRarityLabel } from "../types";

interface AchievementsSectionProps {
	user: UserProfile;
	currentUserId?: string;
	t: any;
}

export function AchievementsSection({
	user,
	currentUserId,
	t,
}: AchievementsSectionProps) {
	const hasCertificates = user.certificates && user.certificates.length > 0;
	const hasBadges = user.userBadges && user.userBadges.length > 0;
	const isSelf = currentUserId === user.id;

	// zh/en 均未配置 userProfile.achievements key：缺 key 时 t() 直接返回裸 key
	// 字符串（truthy），`??` 回退无效；用 t.has 先判存在，缺失时按 locale 回退
	const locale = useLocale();
	const achievementsTitle = t.has("userProfile.achievements")
		? t("userProfile.achievements")
		: locale === "en"
			? "Achievements"
			: "成就";

	// Non-self visitors: hide entirely when empty
	if (!hasCertificates && !hasBadges && !isSelf) {
		return null;
	}

	// Self with nothing: show empty state
	if (!hasCertificates && !hasBadges) {
		return (
			<div id="achievements-section">
				<div className="mb-4 flex items-center gap-4">
					<h3 className={HH_SEC_TITLE}>{achievementsTitle}</h3>
					<span aria-hidden className="h-px flex-1 bg-hh-line" />
				</div>
				<div className={HH_CARD_DASHED}>
					<div className="mx-auto mb-4 flex size-10 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
						<Trophy className="size-[18px]" />
					</div>
					<p className="text-sm leading-[1.6] text-hh-muted">
						你还没有获得任何成就
					</p>
				</div>
			</div>
		);
	}

	const awardLevelLabels: Record<string, string> = {
		FIRST: "一等奖",
		SECOND: "二等奖",
		THIRD: "三等奖",
		EXCELLENCE: "优秀奖",
		PARTICIPATION: "参与奖",
		SPECIAL: "特殊奖",
	};

	// 值表 §10.5 三色口径：一等奖档 hot、三等奖档 warn、其余默认（无渐变）
	const awardIconClass = (level?: string) =>
		level === "FIRST" || level === "SECOND"
			? HH_BADGE_ICON
			: level === "THIRD"
				? cn(HH_BADGE_ICON, "bg-hh-warn-bg text-hh-warn-text")
				: cn(HH_BADGE_ICON, HH_BADGE_ICON_LOCK);

	const rarityIconClass = (rarity?: string) => {
		const tag = hhRarityTagClass(rarity);
		if (tag.includes("bg-hh-orange-soft")) return HH_BADGE_ICON;
		if (tag.includes("bg-hh-warn-bg"))
			return cn(HH_BADGE_ICON, "bg-hh-warn-bg text-hh-warn-text");
		return cn(HH_BADGE_ICON, HH_BADGE_ICON_LOCK);
	};

	return (
		<div id="achievements-section">
			{/* Section divider */}
			<div className="mb-4 flex items-center gap-4">
				<h3 className={HH_SEC_TITLE}>{achievementsTitle}</h3>
				<span aria-hidden className="h-px flex-1 bg-hh-line" />
			</div>

			{/* Certificates first - higher value */}
			{hasCertificates && (
				<div className="space-y-3 mb-4">
					{user.certificates.slice(0, 4).map((cert: any) => {
						return (
							<div
								key={cert.id}
								className={cn(HH_BADGE_CARD, "p-3")}
							>
								<div
									className={cn(
										awardIconClass(cert.award?.level),
										"mr-3",
									)}
								>
									<Award className="size-[18px]" />
								</div>
								<div className="flex-1 min-w-0">
									<h4
										className={cn(
											HH_BADGE_TITLE,
											"line-clamp-1 font-brand leading-tight",
										)}
									>
										{cert.award?.name}
									</h4>
									<div className="mt-0.5 font-brand text-xs text-hh-muted tabular-nums">
										{cert.project?.title}
										{cert.event && ` · ${cert.event.title}`}
									</div>
									<div className="flex items-center gap-1.5 mt-1">
										<span
											className={hhAwardTagClass(
												cert.award?.level,
											)}
										>
											{awardLevelLabels[
												cert.award?.level
											] || cert.award?.level}
										</span>
										{cert.score && (
											<span className="font-brand text-xs text-hh-muted tabular-nums">
												{cert.score.toFixed(1)} 分
											</span>
										)}
									</div>
								</div>
								<div className="ml-2 shrink-0 font-brand text-xs text-hh-muted tabular-nums">
									{new Date(
										cert.awardedAt,
									).toLocaleDateString("zh-CN")}
								</div>
							</div>
						);
					})}
				</div>
			)}

			{/* Badges - horizontal scroll */}
			{hasBadges && (
				<div className="overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
					<div className="flex gap-3 min-w-min">
						{user.userBadges.slice(0, 8).map((userBadge: any) => {
							const badge = userBadge.badge;
							return (
								<div
									key={userBadge.id}
									className={cn(
										HH_BADGE_CARD,
										"w-28 flex-col p-3",
									)}
								>
									<div
										className={cn(
											rarityIconClass(badge.rarity),
											"mb-2",
										)}
									>
										<Trophy className="size-[18px]" />
									</div>
									<h4 className="mb-1 line-clamp-1 text-center font-brand text-xs font-bold text-hh-ink">
										{badge.name}
									</h4>
									<p
										className={cn(
											HH_BADGE_DESC,
											"mb-1 line-clamp-2 text-center",
										)}
									>
										{badge.description}
									</p>
									<span className={HH_TAG_MUTED}>
										{getBadgeRarityLabel(
											badge.rarity,
											(key: string) => t(key),
										)}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}

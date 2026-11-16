import { CalendarIcon, FolderIcon, HeartIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { HhCard, HhTag } from "@community/ui/huahuo";

const communityData = {
	totalProjects: 100,
	totalEvents: 200,
	totalMembers: 6000,
};

const STATS = [
	{
		icon: FolderIcon,
		key: "projects" as const,
		count: communityData.totalProjects,
	},
	{
		icon: CalendarIcon,
		key: "events" as const,
		count: communityData.totalEvents,
	},
	{
		icon: UsersIcon,
		key: "members" as const,
		count: communityData.totalMembers,
	},
];

export function JoinCommunity() {
	const t = useTranslations("joinCommunity");

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="text-center">
				<div className="mb-3 flex justify-center">
					<HhTag variant="default">
						<HeartIcon className="size-3.5" />
						{t("badgeText")}
					</HhTag>
				</div>
				<p className="hh-kicker">join</p>
				<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
					{t("title.part1")}
					<span className="block text-hh-muted">
						{t("title.part2")}
					</span>
				</h2>
				<p className="mx-auto mt-3 max-w-2xl text-hh-body text-hh-muted">
					{t("subtitle")}
				</p>
			</div>

			<div className="mx-auto mt-10 max-w-4xl">
				<HhCard className="p-6 md:p-8">
					<div className="grid items-center gap-8 md:grid-cols-2">
						<div>
							<h3 className="mb-4 font-hh-display text-lg font-extrabold tracking-hh-tight text-hh-ink">
								{t("communityStats.title")}
							</h3>
							<div className="space-y-3">
								{STATS.map((stat) => (
									<div
										key={stat.key}
										className="flex items-center gap-3 rounded-hh-field bg-hh-fill px-3 py-2.5"
									>
										<div className="flex size-9 items-center justify-center rounded-hh-icon bg-hh-orange-soft text-hh-orange-d">
											<stat.icon className="size-4" />
										</div>
										<span className="text-sm text-hh-ink-2">
											{t(`communityStats.${stat.key}`, {
												count: stat.count,
											})}
										</span>
									</div>
								))}
							</div>
						</div>

						<div id="wechat" className="text-center">
							<h4 className="mb-3 font-hh-display font-extrabold tracking-hh-tight text-hh-ink">
								{t("wechatSection.title")}
							</h4>
							<div className="inline-block rounded-hh-input border border-hh-line bg-hh-fill p-3">
								<div className="relative size-28">
									<Image
										src="/images/wechat_official_qr.jpg"
										alt={t("wechatSection.qrAlt")}
										fill
										className="object-contain"
									/>
								</div>
							</div>
							<p className="mt-2 font-mono text-xs text-hh-muted">
								{t("wechatSection.accountName")}
							</p>
							<p className="mt-1 text-[10px] text-hh-muted">
								{t("wechatSection.description")}
							</p>
						</div>
					</div>
				</HhCard>
			</div>

			<div className="mx-auto mt-10 max-w-3xl text-center">
				<p className="text-hh-body text-hh-muted">
					{t("encouragement.text")}
					<br />
					<span className="font-bold text-hh-orange">
						{t("encouragement.callToAction")}
					</span>
				</p>
			</div>
		</section>
	);
}

import {
	ArrowRightIcon,
	CalendarDaysIcon,
	SparklesIcon,
	SproutIcon,
	UsersIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import { HhButton } from "@community/ui/huahuo";

export function WarmCommunity() {
	const t = useTranslations("warmCommunity");

	const features = [
		{
			icon: CalendarDaysIcon,
			title: t("features.home.title"),
			description: t("features.home.description"),
		},
		{
			icon: SproutIcon,
			title: t("features.support.title"),
			description: t("features.support.description"),
		},
		{
			icon: UsersIcon,
			title: t("features.partners.title"),
			description: t("features.partners.description"),
		},
		{
			icon: SparklesIcon,
			title: t("features.joy.title"),
			description: t("features.joy.description"),
		},
	];

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-stretch">
				<div className="overflow-hidden rounded-hh-card border border-hh-line bg-hh-surface p-5 shadow-hh sm:p-6 lg:p-8">
					<p className="hh-kicker">{t("tagline")}</p>
					<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
						{t("title")}
					</h2>
					<p className="mt-3 max-w-xl text-hh-body text-hh-muted">
						{t("subtitle")}
					</p>

					<div className="mt-6 grid gap-3 sm:grid-cols-2">
						{features.map((feature) => (
							<div
								key={feature.title}
								className="rounded-hh-field border border-hh-line bg-hh-fill p-4 text-center"
							>
								<div className="mx-auto mb-3 grid size-14 place-items-center rounded-hh-icon bg-hh-surface shadow-hh">
									<feature.icon
										className="size-6 text-hh-orange-d"
										aria-hidden
									/>
								</div>
								<h3 className="font-hh-display text-base font-extrabold tracking-hh-tight text-hh-ink">
									{feature.title}
								</h3>
								<p className="mt-2 text-sm leading-6 text-hh-muted">
									{feature.description}
								</p>
							</div>
						))}
					</div>

					<div className="mt-6 rounded-hh-field bg-hh-fill px-4 py-4">
						<p className="text-hh-body text-hh-muted">
							{t("activitiesTransition")}
						</p>
						<div className="mt-4">
							<HhButton asChild>
								<Link href="/events">
									{t("cta")}
									<ArrowRightIcon className="size-4" />
								</Link>
							</HhButton>
						</div>
					</div>
				</div>

				<div className="overflow-hidden rounded-hh-card border border-hh-line bg-hh-surface p-4 shadow-hh sm:p-5">
					<div className="relative h-full min-h-[20rem] overflow-hidden rounded-hh-work">
						<Image
							src="/images/events/gdc00007.webp"
							alt="温暖的社区聚会场景"
							fill
							className="object-cover"
							sizes="(max-width: 1024px) 100vw, 640px"
						/>
						<div className="absolute inset-0 bg-linear-to-t from-black/55 via-black/10 to-transparent" />
						<div className="absolute right-4 bottom-4 left-4 grid gap-3 sm:grid-cols-2">
							<div className="rounded-hh-field bg-black/45 px-4 py-4 backdrop-blur-md">
								<p className="hh-kicker text-white/70">
									Warm signals
								</p>
								<p className="mt-2 text-sm leading-6 text-white/90">
									以轻松但有目标的线下与线上活动，把开发者、产品人和共创伙伴真正连接起来。
								</p>
							</div>
							<div className="rounded-hh-field bg-black/35 px-4 py-4 backdrop-blur-md">
								<p className="hh-kicker text-white/70">
									Community rhythm
								</p>
								<p className="mt-2 text-sm leading-6 text-white/90">
									从初次见面到长期协作，给想法一个持续发生的空间，而不是一次性活动。
								</p>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

import {
	ArrowRightIcon,
	BookOpenIcon,
	HeartIcon,
	RocketIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { HhButton } from "@community/ui/huahuo";

const CARD_STYLES = [
	{
		icon: HeartIcon,
		href: "/events",
	},
	{
		icon: BookOpenIcon,
		href: "/orgs",
	},
	{
		icon: RocketIcon,
		href: "/projects",
	},
] as const;

export function CallToAction() {
	const t = useTranslations("callToActionV2");
	const cards = [
		{
			title: t("cards.love.title"),
			description: t("cards.love.description"),
			cta: t("cards.love.cta"),
		},
		{
			title: t("cards.freedom.title"),
			description: t("cards.freedom.description"),
			cta: t("cards.freedom.cta"),
		},
		{
			title: t("cards.creation.title"),
			description: t("cards.creation.description"),
			cta: t("cards.creation.cta"),
		},
	];

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="overflow-hidden rounded-hh-hero bg-hh-ink px-6 py-10 text-white sm:px-8 lg:px-12 lg:py-14">
				<div className="text-center">
					<p className="hh-kicker">cta</p>
					<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-white">
						{t("title")}
					</h2>
					<p className="mx-auto mt-3 max-w-2xl text-hh-body text-white/70">
						{t("subtitle")}
					</p>
					<p className="mt-2 text-sm text-white/50">{t("tagline")}</p>
				</div>

				<div className="mt-9 grid gap-4 md:grid-cols-3">
					{cards.map((card, index) => {
						const Icon = CARD_STYLES[index].icon;
						return (
							<div
								key={card.title}
								className="rounded-hh-card border border-white/10 bg-white/[0.06] p-5 text-center"
							>
								<div className="mb-4 flex justify-center">
									<div className="flex size-12 items-center justify-center rounded-hh-icon bg-hh-orange text-white">
										<Icon className="size-5" />
									</div>
								</div>
								<h3 className="font-hh-display text-lg font-extrabold tracking-hh-tight text-white">
									{card.title}
								</h3>
								<p className="mt-2 text-hh-body text-white/60">
									{card.description}
								</p>
								<HhButton asChild className="mt-5 w-full">
									<Link href={CARD_STYLES[index].href}>
										{card.cta}
										<ArrowRightIcon className="size-4" />
									</Link>
								</HhButton>
							</div>
						);
					})}
				</div>

				<div className="mt-9 text-center">
					<h3 className="font-hh-display text-xl font-extrabold tracking-hh-tight text-white">
						{t("bottomTitle")}
					</h3>
					<p className="mx-auto mt-2 max-w-2xl text-hh-body text-white/60">
						{t("bottomSubtitle")}
					</p>
				</div>
			</div>
		</section>
	);
}

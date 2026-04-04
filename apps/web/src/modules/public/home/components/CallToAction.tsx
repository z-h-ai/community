import {
	ArrowRightIcon,
	BookOpenIcon,
	HeartIcon,
	RocketIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

const CARD_STYLES = [
	{
		icon: HeartIcon,
		href: "/events",
		iconWrap: "bg-linear-to-br from-pink-500 to-orange-500 text-white",
		button: "bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] text-white",
	},
	{
		icon: BookOpenIcon,
		href: "/orgs",
		iconWrap: "bg-[var(--bg-elevated)] text-foreground",
		button: "glass-panel text-foreground",
	},
	{
		icon: RocketIcon,
		href: "/projects",
		iconWrap: "bg-linear-to-br from-cyan-500 to-blue-600 text-white",
		button: "bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] text-white",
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
		<section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
			<div className="page-shell">
				<div className="glass-panel rounded-[2rem] px-5 py-8 sm:px-7 lg:px-8 lg:py-10">
					<div className="text-center">
						<span className="section-kicker rounded-full bg-[var(--bg-elevated)] px-4 py-2 text-foreground/70 shadow-subtle">
							{t("tagline")}
						</span>
						<h2 className="mt-5 font-brand text-3xl font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl">
							{t("title")}
						</h2>
						<p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
							{t("subtitle")}
						</p>
					</div>

					<div className="mt-8 grid gap-4 md:grid-cols-3">
						{cards.map((card, index) => {
							const Icon = CARD_STYLES[index].icon;
							return (
								<div
									key={card.title}
									className="glass-panel glass-panel-hover rounded-[1.75rem] p-5 text-center"
								>
									<div className="mb-4 flex justify-center">
										<div
											className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-subtle ${CARD_STYLES[index].iconWrap}`}
										>
											<Icon className="h-6 w-6" />
										</div>
									</div>
									<h3 className="font-brand text-2xl font-bold text-foreground">
										{card.title}
									</h3>
									<p className="mt-3 text-sm leading-7 text-muted-foreground">
										{card.description}
									</p>
									<Link
										href={CARD_STYLES[index].href}
										className={`mt-5 inline-flex w-full items-center justify-center rounded-full px-4 py-2 text-xs font-bold shadow-subtle transition-all hover:shadow-lift ${CARD_STYLES[index].button}`}
									>
										{card.cta}
										<ArrowRightIcon className="ml-2 h-4 w-4" />
									</Link>
								</div>
							);
						})}
					</div>

					<div className="mt-8 text-center">
						<h3 className="font-brand text-xl font-bold text-foreground md:text-2xl">
							{t("bottomTitle")}
						</h3>
						<p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
							{t("bottomSubtitle")}
						</p>
					</div>
				</div>
			</div>
		</section>
	);
}

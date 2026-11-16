import { CalendarIcon, PresentationIcon, RocketIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import { HhButton, HhTag } from "@community/ui/huahuo";

export function Features() {
	const t = useTranslations("features");

	const features = [
		{
			icon: PresentationIcon,
			title: t("demoShow.title"),
			description: t("demoShow.description"),
			href: "/events?type=demo-inn",
			cta: t("demoShow.cta"),
			highlight: "获得反馈",
			stats: t("demoShow.stats"),
			image: "/images/events/demo00001.webp",
		},
		{
			icon: RocketIcon,
			title: t("hackathon.title"),
			description: t("hackathon.description"),
			href: "/events?type=hackathon",
			cta: t("hackathon.cta"),
			highlight: "快速学习",
			stats: t("hackathon.stats"),
			image: "/images/events/hack00003.webp",
		},
		{
			icon: CalendarIcon,
			title: t("cowork.title"),
			description: t("cowork.description"),
			href: "/events?type=cowork",
			cta: t("cowork.cta"),
			highlight: "持续创造",
			stats: t("cowork.stats"),
			image: "/images/events/meet00006.webp",
		},
	];

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="flex flex-col gap-3 text-center">
				<p className="hh-kicker">features</p>
				<h2 className="font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
					{t("title1")}
					<span className="mt-1 block text-hh-orange">
						{t("title2")}
					</span>
				</h2>
				<p className="mx-auto max-w-2xl text-hh-body text-hh-muted">
					{t("subtitle")}
				</p>
			</div>

			<div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
				{features.map((feature) => (
					<div
						key={feature.title}
						className="group flex flex-col overflow-hidden rounded-hh-card border border-hh-line bg-hh-surface shadow-hh transition ease-hh hover:-translate-y-0.5 hover:shadow-hh-lg active:scale-[.97]"
					>
						<div className="relative h-40 overflow-hidden rounded-hh-work">
							<Image
								src={feature.image}
								alt={feature.title}
								width={400}
								height={240}
								sizes="(max-width: 768px) 100vw, (max-width: 1280px) 33vw, 360px"
								className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
							/>
							<div className="absolute top-3 left-3">
								<HhTag variant="hot">{feature.highlight}</HhTag>
							</div>
							<div className="absolute right-3 bottom-3 rounded-hh-pill bg-black/40 px-3 py-1 font-mono text-[11px] text-white backdrop-blur-md">
								{feature.stats}
							</div>
						</div>
						<div className="flex flex-1 flex-col p-5">
							<div className="flex items-center gap-3">
								<div className="grid size-11 place-items-center rounded-hh-icon bg-hh-fill text-hh-ink-2">
									<feature.icon className="size-5" />
								</div>
								<h3 className="font-hh-display text-lg font-extrabold tracking-hh-tight text-hh-ink">
									{feature.title}
								</h3>
							</div>
							<p className="mt-4 flex-1 text-sm leading-6 text-hh-muted">
								{feature.description}
							</p>
							<div className="mt-5">
								<HhButton
									variant="ghost"
									asChild
									className="w-full"
								>
									<Link href={feature.href}>
										{feature.cta}
									</Link>
								</HhButton>
							</div>
						</div>
					</div>
				))}
			</div>

			<div className="mt-10 text-center">
				<h3 className="font-hh-display text-hh-h3 font-extrabold tracking-hh-tight text-hh-ink">
					{t("ctaTitle")}
				</h3>
				<p className="mx-auto mt-2 max-w-xl text-hh-body text-hh-muted">
					{t("ctaDescription")}
				</p>
				<div className="mt-5">
					<HhButton asChild>
						<Link href="/events">{t("ctaButton")}</Link>
					</HhButton>
				</div>
			</div>
		</section>
	);
}

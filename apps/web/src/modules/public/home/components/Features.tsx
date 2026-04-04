import { Button } from "@community/ui/ui/button";
import { CalendarIcon, PresentationIcon, RocketIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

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
		<section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
			<div className="page-shell">
				<div className="glass-panel rounded-[2rem] px-5 py-8 sm:px-7 lg:px-8 lg:py-10">
					<div className="flex flex-col gap-4 text-center">
						<div className="mx-auto inline-flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] px-4 py-2 shadow-subtle">
							<CalendarIcon className="h-4 w-4 text-[var(--brand-main)]" />
							<span className="section-kicker text-foreground/70">
								{t("tagline")}
							</span>
						</div>
						<h2 className="font-brand text-3xl font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl">
							{t("title1")}
							<span className="mt-2 block text-gradient-brand">
								{t("title2")}
							</span>
						</h2>
						<p className="mx-auto max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
							{t("subtitle")}
						</p>
					</div>

					<div className="mt-8 grid gap-4 lg:grid-cols-3">
						{features.map((feature) => (
							<div
								key={feature.title}
								className="glass-panel glass-panel-hover spotlight-panel flex flex-col overflow-hidden rounded-[1.75rem]"
							>
								<div className="relative h-40 overflow-hidden border-b border-border/60">
									<Image
										src={feature.image}
										alt={feature.title}
										width={400}
										height={240}
										sizes="(max-width: 768px) 100vw, (max-width: 1280px) 33vw, 360px"
										className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
									/>
									<div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/55 to-transparent" />
									<div className="absolute top-3 left-3 rounded-full bg-black/35 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white backdrop-blur-md">
										{feature.highlight}
									</div>
									<div className="absolute right-3 bottom-3 rounded-full bg-white/14 px-3 py-1 text-[11px] font-mono text-white backdrop-blur-md">
										{feature.stats}
									</div>
								</div>
								<div className="flex flex-1 flex-col p-5">
									<div className="flex items-center gap-3">
										<div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-foreground shadow-subtle">
											<feature.icon className="h-5 w-5" />
										</div>
										<h3 className="font-brand text-xl font-bold text-foreground">
											{feature.title}
										</h3>
									</div>
									<p className="mt-4 flex-1 text-sm leading-7 text-muted-foreground">
										{feature.description}
									</p>
									<div className="mt-5">
										<Button
											variant="outline"
											className="w-full"
											asChild
										>
											<Link href={feature.href}>
												{feature.cta}
											</Link>
										</Button>
									</div>
								</div>
							</div>
						))}
					</div>

					<div className="mt-8 text-center">
						<h3 className="font-brand text-xl font-bold text-foreground">
							{t("ctaTitle")}
						</h3>
						<p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
							{t("ctaDescription")}
						</p>
						<div className="mt-5">
							<Button asChild>
								<Link href="/events">{t("ctaButton")}</Link>
							</Button>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

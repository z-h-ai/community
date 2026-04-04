import { Button } from "@community/ui/ui/button";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

export function WarmCommunity() {
	const t = useTranslations("warmCommunity");

	const features = [
		{
			icon: t("features.home.icon"),
			title: t("features.home.title"),
			description: t("features.home.description"),
		},
		{
			icon: t("features.support.icon"),
			title: t("features.support.title"),
			description: t("features.support.description"),
		},
		{
			icon: t("features.partners.icon"),
			title: t("features.partners.title"),
			description: t("features.partners.description"),
		},
		{
			icon: t("features.joy.icon"),
			title: t("features.joy.title"),
			description: t("features.joy.description"),
		},
	];

	return (
		<section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
			<div className="page-shell">
				<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-stretch">
					<div className="glass-panel overflow-hidden rounded-[2rem] p-5 sm:p-6 lg:p-8">
						<p className="section-kicker">{t("tagline")}</p>
						<h2 className="mt-4 font-brand text-3xl font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl">
							{t("title")}
						</h2>
						<p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
							{t("subtitle")}
						</p>

						<div className="mt-6 grid gap-3 sm:grid-cols-2">
							{features.map((feature) => (
								<div
									key={feature.title}
									className="glass-panel glass-panel-hover rounded-[1.5rem] p-4 text-center"
								>
									<div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-3xl shadow-subtle">
										{feature.icon}
									</div>
									<h3 className="font-brand text-lg font-bold text-foreground">
										{feature.title}
									</h3>
									<p className="mt-2 text-sm leading-6 text-muted-foreground">
										{feature.description}
									</p>
								</div>
							))}
						</div>

						<div className="mt-6 rounded-[1.5rem] bg-[var(--bg-elevated)] px-4 py-4">
							<p className="text-sm leading-7 text-muted-foreground">
								{t("activitiesTransition")}
							</p>
							<div className="mt-4">
								<Button asChild>
									<Link href="/events">
										{t("cta")}
										<ArrowRightIcon className="size-4" />
									</Link>
								</Button>
							</div>
						</div>
					</div>

					<div className="glass-panel overflow-hidden rounded-[2rem] p-4 sm:p-5">
						<div className="relative h-full min-h-[20rem] overflow-hidden rounded-[1.75rem]">
							<Image
								src="/images/events/gdc00007.webp"
								alt="温暖的社区聚会场景"
								fill
								className="object-cover"
								sizes="(max-width: 1024px) 100vw, 640px"
							/>
							<div className="absolute inset-0 bg-linear-to-t from-black/55 via-black/10 to-transparent" />
							<div className="absolute right-4 bottom-4 left-4 grid gap-3 sm:grid-cols-2">
								<div className="rounded-[1.5rem] bg-black/35 px-4 py-4 backdrop-blur-md">
									<p className="section-kicker text-white/70">
										Warm signals
									</p>
									<p className="mt-2 text-sm leading-6 text-white/90">
										以轻松但有目标的线下与线上活动，把开发者、产品人和共创伙伴真正连接起来。
									</p>
								</div>
								<div className="rounded-[1.5rem] bg-white/14 px-4 py-4 backdrop-blur-md">
									<p className="section-kicker text-white/70">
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
			</div>
		</section>
	);
}

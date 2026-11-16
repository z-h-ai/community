import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import { HhAvatarStack, HhButton, HhCard } from "@community/ui/huahuo";

const COMMUNITY_METRICS = [
	"Projects in public build",
	"Hackathon teams forming",
	"Creator notes shipping weekly",
];

export function Hero() {
	const t = useTranslations("hero");

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
			<p className="hh-kicker">
				{t("v2.year")} · {t("v2.communityTag")}
			</p>
			<h1 className="max-w-3xl font-hh-display text-[clamp(32px,4.2vw,48px)] leading-[1.15] font-extrabold tracking-hh-hero text-hh-ink">
				{t("v2.titlePart1")}
				<span className="text-hh-orange">{t("v2.titlePart2")}</span>
			</h1>
			<p className="mt-4 max-w-xl text-hh-body text-hh-muted">
				{t("v2.subtitle1")} {t("v2.subtitle2")}
			</p>

			<div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
				<HhButton asChild className="w-full sm:w-auto">
					<Link href="/auth/login">
						{t("v2.primaryCta")}
						<ArrowRightIcon className="size-4" />
					</Link>
				</HhButton>
				<HhButton variant="ghost" asChild className="w-full sm:w-auto">
					<Link href="/docs">
						<code className="font-mono text-xs">{"</>"}</code>
						{t("v2.secondaryCta")}
					</Link>
				</HhButton>
			</div>

			<div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
				<div className="relative overflow-hidden rounded-hh-work border border-hh-line bg-hh-surface shadow-hh">
					<Image
						src="/images/projects/mighty.jpg"
						alt="Zhihui creator spotlight"
						width={1200}
						height={900}
						className="h-56 w-full object-cover sm:h-72 lg:h-80"
						sizes="(max-width: 1024px) 100vw, 700px"
						priority
					/>
					<div className="flex flex-wrap items-center gap-3 px-5 py-4">
						<HhAvatarStack>
							{[1, 2, 3, 4, 5].map((index) => (
								<span
									key={index}
									className="relative grid size-9 place-items-center overflow-hidden rounded-full border-2 border-hh-surface bg-hh-fill"
								>
									<Image
										src={`/images/avatars/wechat${index}.jpg`}
										alt="Community member"
										fill
										className="object-cover"
										sizes="36px"
									/>
								</span>
							))}
						</HhAvatarStack>
						<p className="text-sm text-hh-muted">
							{t("v2.socialProof")}
						</p>
					</div>
				</div>

				<HhCard variant="soft" className="lg:sticky lg:top-24">
					<p className="hh-kicker">Community pulse</p>
					<ul className="mt-1 space-y-2">
						{COMMUNITY_METRICS.map((metric) => (
							<li
								key={metric}
								className="flex items-center gap-3 rounded-hh-field bg-hh-surface px-3 py-2.5"
							>
								<span
									aria-hidden
									className="size-2 flex-none rounded-full bg-hh-orange"
								/>
								<span className="text-sm text-hh-ink-2">
									{metric}
								</span>
							</li>
						))}
					</ul>
				</HhCard>
			</div>
		</section>
	);
}

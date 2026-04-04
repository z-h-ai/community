import { Button } from "@community/ui/ui/button";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

const COMMUNITY_METRICS = [
	"Projects in public build",
	"Hackathon teams forming",
	"Creator notes shipping weekly",
];

export function Hero() {
	const t = useTranslations("hero");

	return (
		<section className="relative isolate overflow-hidden px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-8 lg:pb-24">
			<div className="absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(circle_at_top_left,var(--hero-glow-1),transparent_40%),radial-gradient(circle_at_top_right,var(--hero-glow-2),transparent_34%)]" />
			<div className="page-shell">
				<div className="glass-panel relative overflow-hidden rounded-[2rem] px-5 py-8 sm:px-7 lg:px-10 lg:py-12">
					<div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-[radial-gradient(circle,var(--brand-soft),transparent_68%)] blur-3xl" />
					<div className="absolute bottom-0 left-0 h-48 w-48 rounded-full bg-[radial-gradient(circle,var(--hero-glow-2),transparent_70%)] blur-3xl" />

					<div className="relative grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(19rem,0.85fr)] lg:items-end">
						<div>
							<div className="mb-6 inline-flex items-center gap-3 rounded-full border border-border bg-[var(--bg-card-strong)] px-4 py-2 shadow-subtle backdrop-blur">
								<span className="section-kicker text-foreground/70">
									{t("v2.year")}
								</span>
								<span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-main)]" />
								<span className="text-xs font-medium text-muted-foreground">
									{t("v2.communityTag")}
								</span>
							</div>

							<h1 className="max-w-4xl font-brand text-4xl font-bold leading-[0.95] tracking-[-0.04em] text-foreground sm:text-5xl lg:text-7xl">
								<span className="block">
									{t("v2.titlePart1")}
								</span>
								<span className="mt-2 block text-gradient-brand">
									{t("v2.titlePart2")}
								</span>
							</h1>

							<p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
								{t("v2.subtitle1")} {t("v2.subtitle2")}
							</p>

							<div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
								<Button
									size="lg"
									className="w-full sm:w-auto"
									asChild
								>
									<Link href="/auth/login">
										{t("v2.primaryCta")}
										<ArrowRightIcon className="size-4" />
									</Link>
								</Button>
								<Button
									variant="outline"
									size="lg"
									className="w-full sm:w-auto"
									asChild
								>
									<Link href="/docs">
										<code className="font-mono text-xs">
											&lt;/&gt;
										</code>
										{t("v2.secondaryCta")}
									</Link>
								</Button>
							</div>

							<div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
								<div>
									<div className="mb-3 flex -space-x-2">
										{[1, 2, 3, 4, 5].map((index) => (
											<div
												key={index}
												className="relative h-10 w-10 overflow-hidden rounded-full border-2 border-[var(--bg-card-strong)] shadow-subtle"
											>
												<Image
													src={`/images/avatars/wechat${index}.jpg`}
													alt="Community member"
													fill
													className="object-cover"
													sizes="40px"
												/>
											</div>
										))}
									</div>
									<p className="text-sm font-mono text-muted-foreground">
										{t("v2.socialProof")}
									</p>
								</div>
								<div className="glass-panel grid gap-2 rounded-[1.5rem] p-4 sm:min-w-[18rem]">
									<p className="section-kicker">
										Community pulse
									</p>
									{COMMUNITY_METRICS.map((metric) => (
										<div
											key={metric}
											className="flex items-center gap-3 rounded-2xl bg-[var(--bg-elevated)] px-3 py-2"
										>
											<span className="h-2 w-2 rounded-full bg-[var(--brand-main)]" />
											<span className="text-sm text-foreground/88">
												{metric}
											</span>
										</div>
									))}
								</div>
							</div>
						</div>

						<div className="glass-panel relative overflow-hidden rounded-[2rem] p-4 shadow-lift">
							<div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,var(--spotlight-color),transparent_45%)]" />
							<div className="relative overflow-hidden rounded-[1.5rem] border border-border/60">
								<Image
									src="/images/projects/mighty.jpg"
									alt="Zhihui creator spotlight"
									width={1200}
									height={900}
									className="h-[20rem] w-full object-cover sm:h-[24rem]"
									sizes="(max-width: 1024px) 100vw, 420px"
								/>
							</div>
							<div className="relative mt-4 grid gap-3 sm:grid-cols-2">
								<div className="rounded-[1.5rem] bg-[var(--bg-elevated)] px-4 py-3">
									<p className="section-kicker">
										Build with peers
									</p>
									<p className="mt-2 text-sm leading-6 text-muted-foreground">
										让活动、项目、组织和帖子在同一套界面里彼此链接，减少寻找队友和展示作品的阻力。
									</p>
								</div>
								<div className="rounded-[1.5rem] bg-[var(--bg-elevated)] px-4 py-3">
									<p className="section-kicker">
										From idea to demo day
									</p>
									<p className="mt-2 text-sm leading-6 text-muted-foreground">
										在一个地方追踪灵感、黑客松、招募合伙人和社区反馈，让进展被看见。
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

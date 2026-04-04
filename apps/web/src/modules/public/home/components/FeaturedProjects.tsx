"use client";

import { Button } from "@community/ui/ui/button";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Project = {
	name: string;
	description: string;
	details: string;
	image: string;
	founder: {
		name: string;
		title: string;
		contribution: string;
	};
};

export function FeaturedProjects() {
	const t = useTranslations("featuredProjects");
	const [currentIndex, setCurrentIndex] = useState(0);
	const scrollRef = useRef<HTMLDivElement>(null);

	const projects: Project[] = [
		{
			name: "ShipAny",
			description: "一小时快速上线AI SaaS项目",
			details:
				"功能完善的 AI SaaS 开发框架，首发 4 小时收入破万刀，300+客户购买",
			image: "/images/projects/shipany.jpg",
			founder: {
				name: "Idoubi",
				title: "2024 年第二期活动成员",
				contribution:
					"社区活动 DemoDay 常驻嘉宾，其项目 ShipAny 在社区活动中展示并获得反馈支持",
			},
		},
		{
			name: "映壳",
			description: "灵动副屏手机壳",
			details:
				"获得百万级融资，基于墨水屏及NFC取电科技，用户可以在APP中随心更换壳体内容。自研软硬件，AI加持，玩法多样，现已在多个国家和地区上市",
			image: "/images/projects/yingke.jpg",
			founder: {
				name: "文龙",
				title: "2024 年第五期活动成员",
				contribution:
					"社区早期共创者，其项目映壳从技术到商业模式的孵化过程中，社区提供了深度参与与支持",
			},
		},
		{
			name: "Mighty AI",
			description: "Agent驱动型IoT生态",
			details:
				"被Cursor团队点赞，获得奇绩创坛投资的Agent应用，为智能硬件提供记忆共享、思考统一、协同行动和自主进化能力，已连接十余家新兴硬件厂商。",
			image: "/images/projects/mighty.jpg",
			founder: {
				name: "Jojo",
				title: "2024 年第八期活动成员",
				contribution:
					"社区早期共创者，MightyAI硬件生态与社区，通过工坊在深圳发掘和孵化新型智能硬件",
			},
		},
	];

	const scrollToIndex = (index: number) => {
		if (scrollRef.current) {
			const cardWidth = scrollRef.current.offsetWidth;
			scrollRef.current.scrollTo({
				left: index * cardWidth,
				behavior: "smooth",
			});
		}
		setCurrentIndex(index);
	};

	const handleScroll = () => {
		if (scrollRef.current) {
			const cardWidth = scrollRef.current.offsetWidth;
			const scrollLeft = scrollRef.current.scrollLeft;
			const index = Math.round(scrollLeft / cardWidth);
			setCurrentIndex(index);
		}
	};

	useEffect(() => {
		const ref = scrollRef.current;
		if (ref) {
			ref.addEventListener("scroll", handleScroll);
			return () => ref.removeEventListener("scroll", handleScroll);
		}
	}, []);

	return (
		<section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
			<div className="page-shell">
				<div className="glass-panel rounded-[2rem] px-5 py-8 sm:px-7 lg:px-8 lg:py-10">
					<div className="text-center">
						<p className="section-kicker">{t("tagline")}</p>
						<h2 className="mt-4 font-brand text-3xl font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl">
							{t("title")}
						</h2>
						<p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
							{t("subtitle")}
						</p>
					</div>

					<div className="mt-8 hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
						{projects.map((project) => (
							<div
								key={project.name}
								className="glass-panel glass-panel-hover spotlight-panel overflow-hidden rounded-[1.75rem]"
							>
								<div className="relative h-48 overflow-hidden border-b border-border/60">
									<Image
										src={project.image}
										alt={project.name}
										width={1000}
										height={562}
										sizes="(max-width: 1280px) 50vw, 33vw"
										className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
									/>
									<div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/60 to-transparent" />
									<div className="absolute left-4 bottom-4 rounded-full bg-white/14 px-3 py-1 text-[11px] font-mono text-white backdrop-blur-md">
										{project.description}
									</div>
								</div>
								<div className="p-5">
									<h3 className="font-brand text-2xl font-bold text-foreground">
										{project.name}
									</h3>
									<p className="mt-3 text-sm leading-7 text-muted-foreground">
										{project.details}
									</p>
									<div className="mt-5 rounded-[1.25rem] bg-[var(--bg-elevated)] px-4 py-4">
										<div className="flex items-center gap-2 text-xs font-semibold text-foreground">
											<ArrowRightIcon className="h-4 w-4" />
											<span>
												{t("founderPrefix")}{" "}
												{project.founder.name}
											</span>
										</div>
										<p className="mt-2 font-mono text-[11px] text-muted-foreground">
											{project.founder.title}
										</p>
										<p className="mt-3 text-xs leading-6 text-muted-foreground">
											{project.founder.contribution}
										</p>
									</div>
								</div>
							</div>
						))}
					</div>

					<div className="mt-8 md:hidden">
						<div
							ref={scrollRef}
							className="flex snap-x snap-mandatory gap-4 overflow-x-auto no-scrollbar"
						>
							{projects.map((project) => (
								<div
									key={project.name}
									className="glass-panel flex w-[calc(100vw-3rem)] max-w-sm flex-shrink-0 snap-center overflow-hidden rounded-[1.75rem]"
								>
									<div className="w-full">
										<div className="relative h-48 overflow-hidden border-b border-border/60">
											<Image
												src={project.image}
												alt={project.name}
												width={1000}
												height={562}
												sizes="100vw"
												className="h-full w-full object-cover"
											/>
											<div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/60 to-transparent" />
											<div className="absolute left-4 bottom-4 rounded-full bg-white/14 px-3 py-1 text-[11px] font-mono text-white backdrop-blur-md">
												{project.description}
											</div>
										</div>
										<div className="p-5">
											<h3 className="font-brand text-2xl font-bold text-foreground">
												{project.name}
											</h3>
											<p className="mt-3 text-sm leading-7 text-muted-foreground">
												{project.details}
											</p>
											<p className="mt-4 text-xs font-semibold text-foreground">
												{t("founderPrefix")}{" "}
												{project.founder.name}
											</p>
											<p className="mt-1 font-mono text-[11px] text-muted-foreground">
												{project.founder.title}
											</p>
										</div>
									</div>
								</div>
							))}
						</div>

						<div className="mt-5 flex justify-center gap-2">
							{projects.map((_, index) => (
								<button
									key={index}
									type="button"
									onClick={() => scrollToIndex(index)}
									className={`h-2.5 rounded-full transition-all ${index === currentIndex ? "w-8 bg-[var(--brand-main)]" : "w-2.5 bg-border"}`}
								/>
							))}
						</div>
					</div>

					<div className="mt-8 text-center">
						<Button asChild>
							<Link href="/projects">
								{t("cta")}
								<ArrowRightIcon className="size-4" />
							</Link>
						</Button>
					</div>
				</div>
			</div>
		</section>
	);
}

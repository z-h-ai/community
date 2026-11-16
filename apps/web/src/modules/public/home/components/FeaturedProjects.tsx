"use client";

import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { HhButton, HhTag } from "@community/ui/huahuo";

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
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="text-center">
				<p className="hh-kicker">projects</p>
				<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
					{t("title")}
				</h2>
				<p className="mx-auto mt-3 max-w-2xl text-hh-body text-hh-muted">
					{t("subtitle")}
				</p>
			</div>

			<div className="mt-8 hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
				{projects.map((project) => (
					<div
						key={project.name}
						className="group overflow-hidden rounded-hh-card border border-hh-line bg-hh-surface shadow-hh transition ease-hh hover:-translate-y-0.5 hover:shadow-hh-lg active:scale-[.97]"
					>
						<div className="relative h-48 overflow-hidden rounded-hh-work">
							<Image
								src={project.image}
								alt={project.name}
								width={1000}
								height={562}
								sizes="(max-width: 1280px) 50vw, 33vw"
								className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
							/>
							<div className="absolute bottom-3 left-3">
								<HhTag variant="hot">
									{project.description}
								</HhTag>
							</div>
						</div>
						<div className="p-5">
							<h3 className="font-hh-display text-hh-h3 font-extrabold tracking-hh-tight text-hh-ink">
								{project.name}
							</h3>
							<p className="mt-3 text-sm leading-6 text-hh-muted">
								{project.details}
							</p>
							<div className="mt-5 rounded-hh-field bg-hh-fill px-4 py-4">
								<div className="flex items-center gap-2 text-xs font-semibold text-hh-ink-2">
									<ArrowRightIcon className="size-4 text-hh-orange" />
									<span>
										{t("founderPrefix")}{" "}
										{project.founder.name}
									</span>
								</div>
								<p className="mt-2 font-mono text-[11px] text-hh-muted">
									{project.founder.title}
								</p>
								<p className="mt-3 text-xs leading-6 text-hh-muted">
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
							className="w-[calc(100vw-3rem)] max-w-sm flex-shrink-0 snap-center overflow-hidden rounded-hh-card border border-hh-line bg-hh-surface shadow-hh"
						>
							<div className="w-full">
								<div className="relative h-48 overflow-hidden rounded-hh-work">
									<Image
										src={project.image}
										alt={project.name}
										width={1000}
										height={562}
										sizes="100vw"
										className="h-full w-full object-cover"
									/>
									<div className="absolute bottom-3 left-3">
										<HhTag variant="hot">
											{project.description}
										</HhTag>
									</div>
								</div>
								<div className="p-5">
									<h3 className="font-hh-display text-hh-h3 font-extrabold tracking-hh-tight text-hh-ink">
										{project.name}
									</h3>
									<p className="mt-3 text-sm leading-6 text-hh-muted">
										{project.details}
									</p>
									<p className="mt-4 text-xs font-semibold text-hh-ink-2">
										{t("founderPrefix")}{" "}
										{project.founder.name}
									</p>
									<p className="mt-1 font-mono text-[11px] text-hh-muted">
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
							className={`h-2.5 rounded-full transition-all ease-hh ${index === currentIndex ? "w-8 bg-hh-orange" : "w-2.5 bg-hh-fill"}`}
						/>
					))}
				</div>
			</div>

			<div className="mt-10 text-center">
				<HhButton asChild>
					<Link href="/projects">
						{t("cta")}
						<ArrowRightIcon className="size-4" />
					</Link>
				</HhButton>
			</div>
		</section>
	);
}

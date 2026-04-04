"use client";

import { ArrowRightIcon, MapPinIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function CommunityChapters() {
	const t = useTranslations("communityChapters");
	const [currentIndex, setCurrentIndex] = useState(0);
	const scrollRef = useRef<HTMLDivElement>(null);

	const cityStats = [
		{
			city: t("cities.shenzhen.name"),
			members: t("cities.shenzhen.members"),
			status: t("cities.shenzhen.status"),
			image: "/images/events/meet00002.webp",
			description: t("cities.shenzhen.description"),
		},
		{
			city: t("cities.hangzhou.name"),
			members: t("cities.hangzhou.members"),
			status: t("cities.hangzhou.status"),
			image: "/images/events/meet00001.webp",
			description: t("cities.hangzhou.description"),
		},
		{
			city: t("cities.beijing.name"),
			members: t("cities.beijing.members"),
			status: t("cities.beijing.status"),
			image: "/images/events/meet00007.webp",
			description: t("cities.beijing.description"),
		},
	];

	const getStatusColor = (status: string) => {
		switch (status) {
			case t("cities.shenzhen.status"):
				return "bg-green-50 text-green-700 border-green-100";
			default:
				return "bg-gray-100 text-gray-600 border-gray-200";
		}
	};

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

	const CityCard = ({ city }: { city: (typeof cityStats)[0] }) => (
		<div className="glass-panel glass-panel-hover spotlight-panel overflow-hidden rounded-[1.75rem]">
			<div className="relative h-40 overflow-hidden border-b border-border/60">
				<Image
					src={city.image}
					alt={`${city.city}${t("chapterSuffix")}`}
					fill
					sizes="(max-width: 768px) 100vw, (max-width: 1024px) 33vw, 33vw"
					className="object-cover transition-transform duration-300 group-hover:scale-105"
				/>
				<div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/55 to-transparent" />
				<div className="absolute top-3 right-3">
					<span
						className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] border ${getStatusColor(city.status)}`}
					>
						{city.status}
					</span>
				</div>
				<div className="absolute bottom-3 left-3 rounded-full bg-white/14 px-3 py-1 text-[11px] font-mono text-white backdrop-blur-md">
					{city.members} {t("membersSuffix")}
				</div>
			</div>
			<div className="p-5">
				<h3 className="font-brand text-2xl font-bold text-foreground">
					{city.city}
					{t("chapterSuffix")}
				</h3>
				<p className="mt-3 text-sm leading-7 text-muted-foreground">
					{city.description}
				</p>
			</div>
		</div>
	);

	return (
		<section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
			<div className="page-shell">
				<div className="glass-panel rounded-[2rem] px-5 py-8 sm:px-7 lg:px-8 lg:py-10">
					<div className="text-center">
						<div className="mb-5 flex justify-center">
							<div className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] px-4 py-2 shadow-subtle">
								<MapPinIcon className="h-4 w-4 text-[var(--brand-main)]" />
								<span className="section-kicker text-foreground/70">
									{t("tagline")}
								</span>
							</div>
						</div>
						<h2 className="font-brand text-3xl font-bold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl">
							{t("title1")}
							<span className="mt-2 block text-gradient-brand">
								{t("title2")}
							</span>
						</h2>
						<p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
							{t("subtitle")}
						</p>
					</div>

					<div className="mt-8 hidden grid-cols-3 gap-4 md:grid">
						{cityStats.map((city) => (
							<CityCard key={city.city} city={city} />
						))}
					</div>

					<div className="mt-8 md:hidden">
						<div
							ref={scrollRef}
							className="flex snap-x snap-mandatory gap-4 overflow-x-auto no-scrollbar"
						>
							{cityStats.map((city) => (
								<div
									key={city.city}
									className="w-[calc(100vw-3rem)] max-w-sm flex-shrink-0 snap-center"
								>
									<CityCard city={city} />
								</div>
							))}
						</div>
						<div className="mt-5 flex justify-center gap-2">
							{cityStats.map((_, index) => (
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
						<h3 className="font-brand text-xl font-bold text-foreground">
							{t("ctaTitle")}
						</h3>
						<p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
							{t("ctaDescription")}
						</p>
						<Link
							href="/orgs"
							className="mt-5 inline-flex items-center rounded-full bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] px-4 py-2 text-xs font-bold text-white shadow-subtle transition-all hover:shadow-lift"
						>
							{t("ctaButton")}
							<ArrowRightIcon className="ml-2 h-4 w-4" />
						</Link>
					</div>
				</div>
			</div>
		</section>
	);
}

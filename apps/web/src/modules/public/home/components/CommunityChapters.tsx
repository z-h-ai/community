"use client";

import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { HhButton, HhTag } from "@community/ui/huahuo";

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

	const getStatusColor = (status: string): "hot" | "default" => {
		switch (status) {
			case t("cities.shenzhen.status"):
				return "hot";
			default:
				return "default";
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
		<div className="group overflow-hidden rounded-hh-card border border-hh-line bg-hh-surface shadow-hh transition ease-hh hover:-translate-y-0.5 hover:shadow-hh-lg active:scale-[.97]">
			<div className="relative h-40 overflow-hidden rounded-hh-work">
				<Image
					src={city.image}
					alt={`${city.city}${t("chapterSuffix")}`}
					fill
					sizes="(max-width: 768px) 100vw, (max-width: 1024px) 33vw, 33vw"
					className="object-cover transition-transform duration-300 group-hover:scale-105"
				/>
				<div className="absolute top-3 right-3">
					<HhTag variant={getStatusColor(city.status)}>
						{city.status}
					</HhTag>
				</div>
				<div className="absolute bottom-3 left-3 rounded-hh-pill bg-black/40 px-3 py-1 font-mono text-[11px] text-white backdrop-blur-md">
					{city.members} {t("membersSuffix")}
				</div>
			</div>
			<div className="p-5">
				<h3 className="font-hh-display text-hh-h3 font-extrabold tracking-hh-tight text-hh-ink">
					{city.city}
					{t("chapterSuffix")}
				</h3>
				<p className="mt-3 text-sm leading-6 text-hh-muted">
					{city.description}
				</p>
			</div>
		</div>
	);

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="text-center">
				<p className="hh-kicker">chapters</p>
				<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
					{t("title1")}
					<span className="mt-1 block text-hh-orange">
						{t("title2")}
					</span>
				</h2>
				<p className="mx-auto mt-3 max-w-2xl text-hh-body text-hh-muted">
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
							className={`h-2.5 rounded-full transition-all ease-hh ${index === currentIndex ? "w-8 bg-hh-orange" : "w-2.5 bg-hh-fill"}`}
						/>
					))}
				</div>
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
						<Link href="/orgs">
							{t("ctaButton")}
							<ArrowRightIcon className="size-4" />
						</Link>
					</HhButton>
				</div>
			</div>
		</section>
	);
}

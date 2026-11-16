import { useTranslations } from "next-intl";
import Image from "next/image";

import { HhTag } from "@community/ui/huahuo";

const partners = [
	{
		name: "Trae",
		logo: "/images/partners/trae.png",
	},
	{
		name: "HackQuest",
		logo: "/images/partners/hackquest.png",
	},
	{
		name: "OpenBuild",
		logo: "/images/partners/OpenBuild.png",
	},
	{
		name: "706青年空间",
		logo: "/images/partners/706.jpg",
	},
	{
		name: "Bays Future",
		logo: "/images/partners/bays-future.png",
	},
	{
		name: "X-Accelerator",
		logo: "/images/partners/entropyfield.png",
	},
	{
		name: "ZPilot",
		logo: "/images/partners/zpilot.png",
	},
	{
		name: "WayToAGI",
		logo: "/images/partners/waytoagi.png",
	},
	{
		name: "AI Workshop",
		logo: "/images/partners/aiworkshop.png",
	},
	{
		name: "WTeam",
		logo: "/images/partners/wteam.png",
	},
	{
		name: "tencentcloud",
		logo: "/images/partners/tencentcloud.png",
	},
	{
		name: "yuanqi",
		logo: "/images/partners/yuanqi.png",
	},
	{
		name: "MIP",
		logo: "/images/partners/MIP.png",
	},
];

export function Partners() {
	const t = useTranslations("partners");

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="text-center">
				<div className="mb-3 flex justify-center">
					<HhTag variant="default">{t("ecosystem")}</HhTag>
				</div>
				<p className="hh-kicker">partners</p>
				<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
					{t("collaboration")}
					<span className="block text-hh-muted">{t("together")}</span>
				</h2>
				<p className="mx-auto mt-3 max-w-2xl text-hh-body text-hh-muted">
					{t("supportCommunity")}
				</p>
			</div>

			<div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
				{partners.map((partner) => (
					<div
						key={partner.name}
						className="group flex h-24 items-center justify-center rounded-hh-card border border-hh-line bg-hh-surface p-4 shadow-hh transition ease-hh hover:-translate-y-0.5 hover:shadow-hh-lg active:scale-[.97]"
					>
						<Image
							src={partner.logo}
							alt={partner.name}
							width={120}
							height={80}
							className="max-h-full max-w-full object-contain transition-transform duration-300 ease-hh group-hover:scale-105"
						/>
					</div>
				))}
			</div>
		</section>
	);
}

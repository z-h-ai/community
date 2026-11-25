import { cn } from "@community/lib-shared/utils";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/**
 * 首页首屏横幅（原 P070 首屏轮播静态化，2026-11-25 用户裁决）
 *
 * 用户反馈两点：①首屏不要出现作品（原轮播第 3 帧「投稿举例」展示投稿封面，
 * 自动轮播会让作品墙周期性出现在首屏）；②不要可滚动（原 scroll-snap 横向
 * 轮播容器在滚轮下表现差，「本身就应该截取上半部分」）。故收敛为单一静态
 * 横幅：社群眉题 + 双层主标题 + 副题 + 加入/了解入口 + spark 水印。
 *
 * 近期活动 / 作品墙 / 成员组织不再进首屏——下方 HOME-02 指标、「近期活动」
 * 「作品墙」区块已完整承载这些内容，首屏轮播属重复展示。
 *
 * 数据无关（词表直读），`loadHomeData` 失败时也恒渲染，页面不再需要
 * `available:false` 降级壳。纯服务端组件，无 hooks、无轮播 JS。
 *
 * 视觉（值表 §10.8 intro 帧）：圆角 28px overflow hidden、bg-hh-paper；
 * 双层 hero-title 首行 EN 档 clamp(40px,5.4vw,68px)、次行 CN 档
 * clamp(24px,3vw,36px)（值表 §2.2）；spark 水印桌面 420px / right -80 /
 * bottom -150 / .9、s-paper 移动 180px / right -50 / bottom -60 / .5
 * （reference style.css:306,395）；底部内距不再为指示器/箭头留位（控件已删）。
 */

const BTN_BASE = cn(
	"inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,background-color] duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
	"active:scale-[0.97]",
);

const BTN_VARIANTS = {
	primary:
		"bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
	ghost: "bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
} as const;

function Kicker({ children }: { children: React.ReactNode }) {
	return (
		<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
			{children}
		</p>
	);
}

/**
 * 花火 spark 水印（reference assets/spark-light.svg 的内联 12 芒简化版）：
 * 放射芒用同一 userSpaceOnUse 径向渐变（中心透明 → 芒尖实色）表达「根部渐隐」，
 * 中心保留墨色四角星。纯确定性几何（无随机、无时钟），SSR 稳定。
 */
function SparkMark({ className }: { className?: string }) {
	const rays = Array.from({ length: 12 }, (_, k) => {
		const angle = (k * Math.PI) / 6;
		const dx = Math.cos(angle);
		const dy = Math.sin(angle);
		const px = -dy;
		const py = dx;
		const point = (radius: number, halfWidth: number, side: number) =>
			`${(256 + dx * radius + px * halfWidth * side).toFixed(1)},${(256 + dy * radius + py * halfWidth * side).toFixed(1)}`;
		return `M${point(84, 6.5, 1)} L${point(205, 9.5, 1)} L${point(205, 9.5, -1)} L${point(84, 6.5, -1)} Z`;
	});
	const dots = Array.from({ length: 8 }, (_, k) => {
		const angle = ((k * 45 + 22) * Math.PI) / 180;
		const color = ["#C46246", "#E18D69", "#EDAF86"][k % 3];
		return { angle, color };
	});

	return (
		<svg
			viewBox="0 0 512 512"
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			<defs>
				<radialGradient
					cx="256"
					cy="256"
					r="215"
					gradientUnits="userSpaceOnUse"
					id="hh-spark-deep"
				>
					<stop offset="0" stopColor="#B45238" stopOpacity="0" />
					<stop
						offset="0.55"
						stopColor="#B45238"
						stopOpacity="0.55"
					/>
					<stop offset="1" stopColor="#B45238" />
				</radialGradient>
				<radialGradient
					cx="256"
					cy="256"
					r="215"
					gradientUnits="userSpaceOnUse"
					id="hh-spark-light"
				>
					<stop offset="0" stopColor="#DF8664" stopOpacity="0" />
					<stop
						offset="0.55"
						stopColor="#DF8664"
						stopOpacity="0.55"
					/>
					<stop offset="1" stopColor="#DF8664" />
				</radialGradient>
			</defs>
			{rays.map((d, k) => (
				<path
					key={d.slice(0, 24)}
					d={d}
					fill={
						k % 2 ? "url(#hh-spark-light)" : "url(#hh-spark-deep)"
					}
				/>
			))}
			{dots.map(({ angle, color }, k) => (
				<circle
					key={`${color}-${k}`}
					cx={(256 + Math.cos(angle) * 242).toFixed(1)}
					cy={(256 + Math.sin(angle) * 242).toFixed(1)}
					r={k % 3 === 0 ? 7 : 5}
					fill={color}
					opacity="0.7"
				/>
			))}
			<path
				d="M256,216 Q262,250 296,256 Q262,262 256,296 Q250,262 216,256 Q250,250 256,216Z"
				fill="var(--hh-ink)"
			/>
		</svg>
	);
}

export async function HeroBanner() {
	const t = await getTranslations("hero");

	return (
		<section
			aria-label={t("v2.communityTag")}
			className="relative overflow-hidden rounded-[28px] bg-hh-paper px-[22px] pt-8 pb-11 lg:px-12 lg:pt-12 lg:pb-14"
		>
			<SparkMark className="pointer-events-none absolute right-[-80px] bottom-[-150px] w-[420px] opacity-90 max-lg:right-[-50px] max-lg:bottom-[-60px] max-lg:w-[180px] max-lg:opacity-50" />
			<Kicker>{t("v2.communityTag")}</Kicker>
			{/* 双层 hero-title（值表 §2.2 index.html:84-85）：首行 EN 档
				clamp(40px,5.4vw,68px)、次行 CN 档 clamp(24px,3vw,36px) */}
			<h1 className="mt-2 text-hh-ink">
				<span className="block text-[clamp(40px,5.4vw,68px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
					{t("v2.titlePart1")}
				</span>
				<span className="mt-1 block text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
					{t("v2.titlePart2")}
				</span>
			</h1>
			<p className="mt-4 mb-6 max-w-[480px] text-sm text-hh-muted lg:text-[15px]">
				{t("v2.subtitle1")} {t("v2.subtitle2")}
			</p>
			<div className="flex flex-wrap gap-2.5">
				<Link
					href="/auth/login"
					className={cn(BTN_BASE, BTN_VARIANTS.primary)}
				>
					{t("v2.primaryCta")}
				</Link>
				<Link href="#why" className={cn(BTN_BASE, BTN_VARIANTS.ghost)}>
					{t("v2.secondaryCta")}
				</Link>
			</div>
		</section>
	);
}

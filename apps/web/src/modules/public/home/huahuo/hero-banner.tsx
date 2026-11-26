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
 * 双层 hero-title 两行同档 clamp(40px,5.4vw,68px)（2026-11-26 用户裁决，
 * 原次行 CN 档 24–36px 主次失衡）；spark 水印桌面 420px / right -80 /
 * bottom -150 / .9、移动 180px / right -50 / bottom -60 / .5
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
 * 花火 spark 水印（2026-11-26 按 logo-huahuo-light.svg 花火构造重做）：
 * 与 logo 同构——12 根芒各自独立 linearGradient（沿芒轴根部透明 → 芒尖实色，
 * 替换旧版误用的单一径向渐变）、12 芒 12 色（#AA4830–#F2BC92 深浅错落）、
 * 芒尖带实色圆点（火花头）、长短参差（88–185）且角度带 ±3° 自然扰动
 * （替代旧版等长等角的机械感）；外围 8 颗散点同 logo 色板与参差半径；
 * 中心保留墨色四角星（var(--hh-ink) 随主题切换）。纯确定性几何
 * （无随机、无时钟），SSR 稳定。
 */
type SparkRay = {
	angle: number; // 度：0 = 正右，90 = 正下（SVG y 轴向下）
	inner: number; // 芒根距中心
	outer: number; // 芒尖距中心
	color: string; // logo 色板原值
	dotR: number; // 芒尖火花头半径（logo 4.6–6.9 × 512/215 换算）
};

const SPARK_RAYS: SparkRay[] = [
	{ angle: -90, inner: 66, outer: 184, color: "#B45238", dotR: 16 },
	{ angle: -58, inner: 64, outer: 109, color: "#D16F50", dotR: 12 },
	{ angle: -32, inner: 66, outer: 159, color: "#DF8664", dotR: 14 },
	{ angle: 1, inner: 62, outer: 92, color: "#E69974", dotR: 11 },
	{ angle: 30, inner: 66, outer: 174, color: "#F2BC92", dotR: 15 },
	{ angle: 59, inner: 62, outer: 117, color: "#EDAD85", dotR: 12 },
	{ angle: 90, inner: 66, outer: 153, color: "#EAA57F", dotR: 14 },
	{ angle: 122, inner: 62, outer: 98, color: "#DD8260", dotR: 11 },
	{ angle: 150, inner: 66, outer: 185, color: "#CB694C", dotR: 16 },
	{ angle: 180, inner: 62, outer: 113, color: "#BF5D42", dotR: 12 },
	{ angle: -149, inner: 66, outer: 164, color: "#AA4830", dotR: 14 },
	{ angle: -120, inner: 60, outer: 88, color: "#B9573D", dotR: 11 },
];

// 外围散点：logo 同款「非等距 + 半径参差」节奏（角度/半径/点径/色板均取自 logo）
const SPARK_DOTS = [
	{ angle: -75, radius: 204, r: 7.2, color: "#C46246" },
	{ angle: -16, radius: 147, r: 6.0, color: "#E18D69" },
	{ angle: 15, radius: 218, r: 8.6, color: "#EDAF86" },
	{ angle: 75, radius: 156, r: 6.0, color: "#E89F79" },
	{ angle: 105, radius: 212, r: 7.2, color: "#E59672" },
	{ angle: 165, radius: 142, r: 6.0, color: "#CA684B" },
	{ angle: -165, radius: 209, r: 8.6, color: "#B45238" },
	{ angle: -105, radius: 154, r: 6.0, color: "#BE5C41" },
];

// 芒形：根细（半宽 3.5）尖宽（半宽 11）的楔形，与 logo「根窄尖宽 + 火花头收尾」一致
const RAY_ROOT_HW = 3.5;
const RAY_TIP_HW = 11;

function SparkMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 512 512"
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			<defs>
				{SPARK_RAYS.map((ray, k) => {
					const rad = (ray.angle * Math.PI) / 180;
					const dx = Math.cos(rad);
					const dy = Math.sin(rad);
					return (
						<linearGradient
							key={ray.color}
							id={`hh-ray-${k}`}
							gradientUnits="userSpaceOnUse"
							x1={(256 + dx * ray.inner).toFixed(1)}
							y1={(256 + dy * ray.inner).toFixed(1)}
							x2={(256 + dx * ray.outer).toFixed(1)}
							y2={(256 + dy * ray.outer).toFixed(1)}
						>
							<stop
								offset="0"
								stopColor={ray.color}
								stopOpacity="0"
							/>
							<stop
								offset="0.55"
								stopColor={ray.color}
								stopOpacity="0.55"
							/>
							<stop offset="1" stopColor={ray.color} />
						</linearGradient>
					);
				})}
			</defs>
			{SPARK_RAYS.map((ray, k) => {
				const rad = (ray.angle * Math.PI) / 180;
				const dx = Math.cos(rad);
				const dy = Math.sin(rad);
				const px = -dy;
				const py = dx;
				const point = (
					radius: number,
					halfWidth: number,
					side: number,
				) =>
					`${(256 + dx * radius + px * halfWidth * side).toFixed(1)},${(256 + dy * radius + py * halfWidth * side).toFixed(1)}`;
				const d = `M${point(ray.inner, RAY_ROOT_HW, 1)} L${point(ray.outer, RAY_TIP_HW, 1)} L${point(ray.outer, RAY_TIP_HW, -1)} L${point(ray.inner, RAY_ROOT_HW, -1)} Z`;
				return (
					<g key={`${ray.angle}-${ray.color}`}>
						<path d={d} fill={`url(#hh-ray-${k})`} />
						<circle
							cx={(256 + dx * ray.outer).toFixed(1)}
							cy={(256 + dy * ray.outer).toFixed(1)}
							r={ray.dotR}
							fill={ray.color}
						/>
					</g>
				);
			})}
			{SPARK_DOTS.map(({ angle, radius, r, color }) => {
				const rad = (angle * Math.PI) / 180;
				return (
					<circle
						key={`${angle}-${color}`}
						cx={(256 + Math.cos(rad) * radius).toFixed(1)}
						cy={(256 + Math.sin(rad) * radius).toFixed(1)}
						r={r}
						fill={color}
						opacity="0.7"
					/>
				);
			})}
			<path
				d="M256,208 Q263.2,248 304,256 Q263.2,264 256,304 Q248.8,264 208,256 Q248.8,248 256,208Z"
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
			{/* 双层 hero-title：2026-11-26 用户裁决两行同档字号（原次行 CN 档
				clamp(24px,3vw,36px) 视觉上主次失衡，统一为 EN 档 clamp(40px,5.4vw,68px)） */}
			<h1 className="mt-2 text-hh-ink">
				<span className="block text-[clamp(40px,5.4vw,68px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
					{t("v2.titlePart1")}
				</span>
				<span className="mt-1 block text-[clamp(40px,5.4vw,68px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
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

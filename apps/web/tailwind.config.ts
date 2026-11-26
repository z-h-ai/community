import type { Config } from "tailwindcss";

const config: Config = {
	content: [
		"./src/**/*.{js,ts,jsx,tsx,mdx}",
		"./content/**/*.{js,ts,jsx,tsx,mdx}",
		"../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
	],
	theme: {
		extend: {
			/*
			 * 花火壳层断点（IMPL-S-01，C-03 已批准 BREAKING）：
			 * lg 由 Tailwind 默认 1024px 重定义为 901px（花火唯一断点 900/901，
			 * 见 docs/design-system/rules/huahuo-derived-v1.md §8）。
			 * 注意：本仓库实际走 Tailwind v4 管线（postcss @tailwindcss/postcss，
			 * 未加载本 JS 配置），lg=901px 的真实生效处在 src/app/globals.css 的
			 * `@theme { --breakpoint-lg: 56.3125rem }`；此处为镜像声明，保持两边一致。
			 * DARK-R1-SHELL（X-8）：px → 等值 rem（56.3125rem×16px=901px）——
			 * px/rem 单位混合会使 Tailwind v4 对断点 media 的排序失效（lg 被
			 * 排到 sm/md 之前，同属性 sm:X lg:Y 在桌面被 sm 覆盖，lg 档全量失效），
			 * 统一 rem 后排序恢复 sm<md<lg<xl。详见 globals.css 同名注释。
			 */
			screens: {
				lg: "56.3125rem",
			},
			colors: {
				/*
				 * 花火语义色板（huahuo-derived-v1.md §1.1/§1.2，变量定义在
				 * src/app/globals.css `:root`）。C-05：primary/cta = orange，
				 * selected = ink，两个语义不互相映射。既有槽位（primary/muted…）
				 * 保持旧视觉语义不动，未迁移页面不受影响。
				 */
				hh: {
					ink: "var(--hh-ink)",
					"ink-2": "var(--hh-ink-2)",
					paper: "var(--hh-paper)",
					orange: {
						DEFAULT: "var(--hh-orange)",
						d: "var(--hh-orange-d)",
						soft: "var(--hh-orange-soft)",
					},
					bg: "var(--hh-bg)",
					surface: "var(--hh-surface)",
					fill: "var(--hh-fill)",
					muted: "var(--hh-muted)",
					line: "var(--hh-line)",
					primary: "var(--hh-orange)",
					cta: "var(--hh-orange)",
					selected: "var(--hh-ink)",
					"warn-bg": "var(--hh-warn-bg)",
					"warn-text": "var(--hh-warn-text)",
					white: "var(--hh-on-accent)",
					"glass-topbar": "var(--hh-glass-topbar)",
					"glass-tabs": "var(--hh-glass-tabs)",
					scrim: "var(--hh-scrim)",
					"on-ink-muted": "var(--hh-on-ink-muted)",
					"on-ink-faint": "var(--hh-on-ink-faint)",
					"on-ink-label": "var(--hh-on-ink-label)",
					"on-ink-chip": "var(--hh-on-ink-chip)",
					"on-orange-muted": "var(--hh-on-orange-muted)",
				},
				border: "var(--border)",
				input: "var(--input)",
				ring: "var(--ring)",
				background: "var(--background)",
				foreground: "var(--foreground)",
				primary: {
					DEFAULT: "var(--primary)",
					foreground: "var(--primary-foreground)",
				},
				secondary: {
					DEFAULT: "var(--secondary)",
					foreground: "var(--secondary-foreground)",
				},
				destructive: {
					DEFAULT: "var(--destructive)",
					foreground: "var(--destructive-foreground)",
				},
				muted: {
					DEFAULT: "var(--muted)",
					foreground: "var(--muted-foreground)",
				},
				accent: {
					DEFAULT: "var(--accent)",
					foreground: "var(--accent-foreground)",
				},
				popover: {
					DEFAULT: "var(--popover)",
					foreground: "var(--popover-foreground)",
				},
				card: {
					DEFAULT: "var(--card)",
					foreground: "var(--card-foreground)",
				},
			},
			borderRadius: {
				lg: "var(--radius)",
				md: "calc(var(--radius) - 2px)",
				sm: "calc(var(--radius) - 4px)",
			},
			fontFamily: {
				/* FND-01：Manrope + PingFang 中文栈；不再沿用 Inter / Space Grotesk */
				sans: [
					"Manrope",
					"PingFang SC",
					"Noto Sans SC",
					"Source Han Sans SC",
					"Microsoft YaHei",
					"sans-serif",
				],
				brand: [
					"Manrope",
					"PingFang SC",
					"Noto Sans SC",
					"Source Han Sans SC",
					"Microsoft YaHei",
					"sans-serif",
				],
				mono: ["JetBrains Mono", "monospace"],
			},
			fontSize: {
				"2xs": "0.625rem",
			},
			boxShadow: {
				subtle: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
				lift: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
				/* 花火阴影（huahuo-derived-v1.md §6） */
				hh: "var(--hh-shadow)",
				"hh-lg": "var(--hh-shadow-lg)",
				"hh-primary": "var(--hh-shadow-primary)",
				"hh-tabs": "var(--hh-shadow-tabs)",
				"hh-toast": "var(--hh-shadow-toast)",
				"hh-mbar": "var(--hh-shadow-mbar)",
			},
			transitionTimingFunction: {
				/* 花火全站缓动（huahuo-derived-v1.md §7 --ease） */
				hh: "var(--hh-ease)",
			},
			keyframes: {
				"accordion-down": {
					from: { height: "0" },
					to: { height: "var(--radix-accordion-content-height)" },
				},
				"accordion-up": {
					from: { height: "var(--radix-accordion-content-height)" },
					to: { height: "0" },
				},
				loading: {
					"0%": { transform: "translateX(-100%)" },
					"100%": { transform: "translateX(200%)" },
				},
			},
			animation: {
				"accordion-down": "accordion-down 0.2s ease-out",
				"accordion-up": "accordion-up 0.2s ease-out",
				loading: "loading 1s ease-in-out infinite",
			},
		},
	},
	plugins: [
		require("tailwindcss-animate"),
		({ addUtilities }: any) => {
			addUtilities({
				".scrollbar-hide": {
					/* IE and Edge */
					"-ms-overflow-style": "none",
					/* Firefox */
					"scrollbar-width": "none",
					/* Safari and Chrome */
					"&::-webkit-scrollbar": {
						display: "none",
					},
				},
				".line-clamp-2": {
					display: "-webkit-box",
					"-webkit-line-clamp": "2",
					"-webkit-box-orient": "vertical",
					overflow: "hidden",
				},
			});
		},
	],
} satisfies Config;

export default config;

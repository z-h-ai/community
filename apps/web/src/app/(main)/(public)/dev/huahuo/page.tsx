/**
 * Dev-only fixture page for the huahuo design language (no nav entry, noindex).
 * Serves as the screenshot target for token-layer and component review evidence
 * (docs/huahuo/reviews/). Not linked from any production surface.
 * Overlay components (modal/toast) have their own fixture at /dev/huahuo-overlay.
 */
import type { Metadata } from "next";

import {
	HhAvatar,
	HhAvatarStack,
	HhButton,
	HhCard,
	HhField,
	HhInput,
	HhPill,
	HhPillSep,
	HhPills,
	HhProgress,
	HhRank,
	HhStagebar,
	HhTag,
	HhTextarea,
} from "@community/ui/huahuo";

export const metadata: Metadata = {
	title: "huahuo tokens fixture",
	robots: { index: false, follow: false },
};

const colors = [
	{ name: "hh-orange", cls: "bg-hh-orange" },
	{ name: "hh-orange-d", cls: "bg-hh-orange-d" },
	{ name: "hh-orange-soft", cls: "bg-hh-orange-soft" },
	{ name: "hh-ink", cls: "bg-hh-ink" },
	{ name: "hh-ink-2", cls: "bg-hh-ink-2" },
	{ name: "hh-paper", cls: "bg-hh-paper" },
	{ name: "hh-bg", cls: "bg-hh-bg" },
	{ name: "hh-surface", cls: "bg-hh-surface" },
	{ name: "hh-fill", cls: "bg-hh-fill" },
	{ name: "hh-muted", cls: "bg-hh-muted" },
];

const radii = [
	{ name: "rounded-hh-pill", cls: "rounded-hh-pill" },
	{ name: "rounded-hh-hero", cls: "rounded-hh-hero" },
	{ name: "rounded-hh-card", cls: "rounded-hh-card" },
	{ name: "rounded-hh-work", cls: "rounded-hh-work" },
	{ name: "rounded-hh-input", cls: "rounded-hh-input" },
	{ name: "rounded-hh-field", cls: "rounded-hh-field" },
	{ name: "rounded-hh-icon", cls: "rounded-hh-icon" },
	{ name: "rounded-hh-sm", cls: "rounded-hh-sm" },
];

const shadows = [
	{ name: "shadow-hh", cls: "shadow-hh" },
	{ name: "shadow-hh-lg", cls: "shadow-hh-lg" },
	{ name: "shadow-hh-primary", cls: "shadow-hh-primary" },
];

export default function HuahuoTokensFixture() {
	return (
		<div className="hh-root mx-auto max-w-3xl px-6 py-12">
			<p className="hh-kicker">fixture</p>
			<h1 className="font-hh-display text-hh-h1 font-extrabold text-hh-ink">
				花火 token 样张
			</h1>
			<p className="mt-2 font-hh-display text-hh-num font-extrabold text-hh-orange">
				1234
			</p>
			<p className="text-hh-body text-hh-muted">
				正文 15px/1.6 —— 暖纸底、品牌橙、大圆角胶囊、800 字重。
			</p>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					色板
				</h2>
				<div className="mt-4 grid grid-cols-5 gap-3">
					{colors.map((c) => (
						<div key={c.name} className="text-center">
							<div
								className={`h-14 w-full border border-hh-line ${c.cls}`}
							/>
							<p className="mt-1 text-2xs text-hh-muted">
								{c.name}
							</p>
						</div>
					))}
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					圆角阶梯
				</h2>
				<div className="mt-4 flex flex-wrap items-end gap-3">
					{radii.map((r) => (
						<div key={r.name} className="text-center">
							<div
								className={`h-14 w-24 border border-hh-line bg-hh-fill ${r.cls}`}
							/>
							<p className="mt-1 text-2xs text-hh-muted">
								{r.name}
							</p>
						</div>
					))}
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					阴影
				</h2>
				<div className="mt-4 flex flex-wrap gap-6">
					{shadows.map((s) => (
						<div key={s.name} className="text-center">
							<div
								className={`h-16 w-28 rounded-hh-card bg-hh-surface ${s.cls}`}
							/>
							<p className="mt-2 text-2xs text-hh-muted">
								{s.name}
							</p>
						</div>
					))}
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					动效
				</h2>
				<div className="mt-4 flex gap-4">
					<div className="animate-hh-fade-up rounded-hh-card bg-hh-orange-soft px-4 py-3">
						fade-up
					</div>
					<div className="animate-hh-pop rounded-hh-card bg-hh-orange px-4 py-3 text-white">
						pop
					</div>
					<div className="animate-hh-pulse rounded-hh-pill bg-hh-orange px-4 py-3 text-white">
						pulse
					</div>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Button
				</h2>
				<div className="mt-4 flex flex-wrap items-center gap-3">
					<HhButton>主要</HhButton>
					<HhButton variant="ghost">次级</HhButton>
					<HhButton variant="ink">墨色</HhButton>
					<HhButton size="sm">小号</HhButton>
					<HhButton disabled>禁用</HhButton>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Pills / 选中态
				</h2>
				<HhPills className="mt-4">
					<HhPill on>全部</HhPill>
					<HhPill>进行中</HhPill>
					<HhPill>已结束</HhPill>
					<HhPillSep />
					<HhPill>归档</HhPill>
				</HhPills>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Tag
				</h2>
				<div className="mt-4 flex flex-wrap items-center gap-2">
					<HhTag>默认</HhTag>
					<HhTag variant="hot">热门</HhTag>
					<HhTag variant="ink">PINNED</HhTag>
					<HhTag variant="warn">预警</HhTag>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Card
				</h2>
				<div className="mt-4 grid gap-4 md:grid-cols-3">
					<HhCard>
						<p className="font-hh-display font-extrabold">默认卡</p>
						<p className="mt-1 text-sm text-hh-muted">
							hairline + 24px 圆角
						</p>
					</HhCard>
					<HhCard variant="soft">
						<p className="font-hh-display font-extrabold">
							soft 卡
						</p>
						<p className="mt-1 text-sm text-hh-muted">
							fill 底无边框
						</p>
					</HhCard>
					<HhCard variant="dashed">
						<p className="font-hh-display font-extrabold">空状态</p>
						<p className="mt-1 text-sm text-hh-muted">虚线居中</p>
					</HhCard>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Input / Field
				</h2>
				<div className="mt-4 grid max-w-xl gap-5">
					<HhField label="昵称" required hint="显示在社区中的名字">
						<HhInput placeholder="请输入昵称" />
					</HhField>
					<HhField label="邮箱" error="邮箱格式不正确">
						<HhInput
							type="email"
							aria-invalid
							defaultValue="not-an-email"
						/>
					</HhField>
					<HhField label="简介">
						<HhTextarea placeholder="介绍你自己…" />
					</HhField>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Progress / Rank / Stagebar
				</h2>
				<div className="mt-4 max-w-xl space-y-4">
					<HhProgress value={62} />
					<div className="flex items-center gap-6">
						<span className="flex items-center gap-1.5">
							<HhRank top={1}>1</HhRank>
							<span className="text-sm">橙 #1</span>
						</span>
						<span className="flex items-center gap-1.5">
							<HhRank top={4}>8</HhRank>
							<span className="text-sm">灰 #8</span>
						</span>
					</div>
					<HhStagebar
						steps={["报名", "初审", "进行中", "评审", "公示"]}
						current={2}
					/>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-hh-h2 font-extrabold tracking-hh-tight">
					Avatar / Stack
				</h2>
				<div className="mt-4 flex flex-wrap items-center gap-5">
					<HhAvatar>花</HhAvatar>
					<HhAvatar size="sm" className="bg-hh-ink">
						SM
					</HhAvatar>
					<HhAvatar size="lg" className="bg-hh-orange-d">
						LG
					</HhAvatar>
					<HhAvatarStack>
						<HhAvatar>阿</HhAvatar>
						<HhAvatar className="bg-hh-ink">北</HhAvatar>
						<HhAvatar className="bg-hh-orange-d">城</HhAvatar>
						<HhAvatar className="bg-hh-muted">+9</HhAvatar>
					</HhAvatarStack>
				</div>
			</section>
		</div>
	);
}

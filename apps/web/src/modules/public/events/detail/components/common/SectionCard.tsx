"use client";

import { Button } from "@community/ui/ui/button";
import { HH_BTN_GHOST_SM, HH_CARD } from "../../hh-style";

/**
 * 区块卡（花火 §10.1 .card + §10.3 .btn-sm）：
 * surface 底 / line 边 / 24px 圆角 / shadow-hh，标题区用 .sec-title 语言。
 */
export function SectionCard({
	id,
	title,
	ctaLabel,
	ctaHref,
	ctaOnClick,
	ctaDisabled,
	children,
}: {
	id: string;
	title: string;
	ctaLabel?: string;
	ctaHref?: string;
	ctaOnClick?: () => void;
	ctaDisabled?: boolean;
	children: React.ReactNode;
}) {
	return (
		<section id={id} className={`scroll-mt-[68px] p-6 ${HH_CARD}`}>
			<div className="mb-4 flex flex-row items-center justify-between gap-3 border-b border-hh-line pb-3">
				<h3 className="font-brand text-base font-bold tracking-[-0.01em] text-hh-ink">
					{title}
				</h3>
				{ctaLabel ? (
					<Button
						variant="ghost"
						size="sm"
						className={HH_BTN_GHOST_SM}
						disabled={ctaDisabled}
						onClick={ctaOnClick}
						asChild={Boolean(ctaHref)}
					>
						{ctaHref ? <a href={ctaHref}>{ctaLabel}</a> : ctaLabel}
					</Button>
				) : null}
			</div>
			<div className="space-y-4">{children}</div>
		</section>
	);
}

"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
/**
 * Dev-only fixture for overlay components (modal open state + toast visible).
 * Modal opens after mount (useEffect) so SSR/CSR markup stays identical —
 * avoids a Radix defaultOpen hydration mismatch. Not linked anywhere.
 */
import { useEffect, useState } from "react";

import {
	HhButton,
	HhModalContent,
	HhModalTitle,
	HhToast,
} from "@community/ui/huahuo";

export default function HuahuoOverlayFixture() {
	const [open, setOpen] = useState(false);

	useEffect(() => {
		setOpen(true);
	}, []);

	return (
		<div className="hh-root mx-auto max-w-3xl px-6 py-12">
			<p className="hh-kicker">fixture</p>
			<h1 className="font-hh-display text-hh-h1 font-extrabold text-hh-ink">
				Overlay 样张
			</h1>
			<p className="mt-2 text-hh-body text-hh-muted">
				Modal 挂载后自动打开（桌面居中 / 移动底部抽屉），Toast
				常驻底部。
			</p>

			<DialogPrimitive.Root open={open} onOpenChange={setOpen}>
				<DialogPrimitive.Trigger asChild>
					<HhButton className="mt-6">打开 Modal</HhButton>
				</DialogPrimitive.Trigger>
				<HhModalContent aria-describedby={undefined}>
					<HhModalTitle>加入社区</HhModalTitle>
					<p className="mt-2 text-sm text-hh-muted">
						Modal 内容：桌面居中 24px 圆角，移动端底部抽屉；backdrop
						为 rgba(20,20,19,.35) + blur(4px)。
					</p>
					<DialogPrimitive.Close asChild>
						<HhButton className="mt-6 w-full">好的</HhButton>
					</DialogPrimitive.Close>
				</HhModalContent>
			</DialogPrimitive.Root>

			<HhToast>请先登录后参与</HhToast>
		</div>
	);
}

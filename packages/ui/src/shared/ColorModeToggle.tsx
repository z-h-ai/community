"use client";

import { Button } from "@community/ui/ui/button";
import { HardDriveIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useIsClient } from "usehooks-ts";

export function ColorModeToggle() {
	const { resolvedTheme, setTheme, theme } = useTheme();
	const isClient = useIsClient();

	if (!isClient) {
		return null;
	}

	const cycleTheme = () => {
		const currentTheme = theme ?? "system";
		const themeOrder = ["system", "light", "dark"];
		const currentIndex = themeOrder.indexOf(currentTheme);
		const nextIndex = (currentIndex + 1) % themeOrder.length;
		setTheme(themeOrder[nextIndex]);
	};

	const getIcon = () => {
		const currentTheme = theme ?? "system";
		if (currentTheme === "system") {
			return <HardDriveIcon className="size-4" />;
		}
		if (currentTheme === "light") {
			return <SunIcon className="size-4" />;
		}
		return <MoonIcon className="size-4" />;
	};

	// 值表控件语言（工单 IMPL-S-05 任务 3，S-04 登记③）：.pill/.btn-ghost
	// （style.css:62,69）surface 底 + ink 字 + 1px line 边；hover 底 var(--fill)
	// （§1.3 顶栏项 / pill hover style.css:42,71）；focus 橙边 + 橙 15% 环（§10.3）。
	return (
		<Button
			variant="ghost"
			size="icon"
			onClick={cycleTheme}
			data-test="color-mode-toggle"
			aria-label="Color mode"
			className="border-hh-line bg-hh-surface text-hh-ink hover:bg-hh-fill hover:text-hh-ink focus-visible:border-hh-orange focus-visible:ring-hh-orange/15"
		>
			{getIcon()}
		</Button>
	);
}

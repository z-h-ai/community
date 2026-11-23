"use client";

import { config } from "@community/config";
import type { Locale } from "@community/lib-shared/i18n";
import { Button } from "@community/ui/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { LanguagesIcon } from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

const { locales } = config.i18n;

export function LocaleSwitch({
	onLocaleChange,
}: {
	onLocaleChange?: (locale: Locale) => Promise<void>;
}) {
	const router = useRouter();
	const currentLocale = useLocale();
	const [value, setValue] = useState<string>(currentLocale);

	// 值表控件语言（工单 IMPL-S-05 任务 3，S-04 登记③）：.pill/.btn-ghost
	// surface 底 + ink 字 + 1px line 边；hover 底 var(--fill)；focus 橙边 +
	// 橙 15% 环（§10.3）。
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					aria-label="Language"
					className="border-hh-line bg-hh-surface text-hh-ink hover:bg-hh-fill hover:text-hh-ink focus-visible:border-hh-orange focus-visible:ring-hh-orange/15"
				>
					<LanguagesIcon className="size-4" />
				</Button>
			</DropdownMenuTrigger>

			<DropdownMenuContent>
				<DropdownMenuRadioGroup
					value={value}
					onValueChange={async (newValue) => {
						setValue(newValue);
						if (onLocaleChange) {
							await onLocaleChange(newValue as Locale);
						}
						router.refresh();
					}}
				>
					{Object.entries(locales).map(([locale, { label }]) => {
						return (
							<DropdownMenuRadioItem key={locale} value={locale}>
								{label}
							</DropdownMenuRadioItem>
						);
					})}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

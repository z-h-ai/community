import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
} from "@/modules/account/events/components/huahuo-events";
import { HH_KICKER } from "./huahuo-submissions";

interface SubmissionPageShellProps {
	eyebrow: string;
	title: string;
	backHref: string;
	backLabel: string;
	children: ReactNode;
}

export function SubmissionPageShell({
	eyebrow,
	title,
	backHref,
	backLabel,
	children,
}: SubmissionPageShellProps) {
	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mx-auto w-full max-w-4xl space-y-6">
					<div>
						<Button
							variant="ghost"
							size="sm"
							className={cn(HH_BTN_GHOST, HH_BTN_SM, "-ml-3")}
							asChild
						>
							<Link href={backHref}>
								<ArrowLeftIcon className="mr-1 size-4" />
								{backLabel}
							</Link>
						</Button>
					</div>

					<div className="space-y-1.5">
						<p className={HH_KICKER}>{eyebrow}</p>
						<h1 className={HH_PAGE_TITLE}>{title}</h1>
					</div>

					<div className="space-y-6">{children}</div>
				</div>
			</div>
		</div>
	);
}

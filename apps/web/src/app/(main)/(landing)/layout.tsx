import type { PropsWithChildren } from "react";

import { HhTabIsland } from "@/modules/public/shared/components/huahuo/HhTabIsland";
import { HhTopbar } from "@/modules/public/shared/components/huahuo/HhTopbar";

/**
 * Huahuo landing shell: huahuo topbar + mobile floating tab island.
 * Lives outside (public) so the homepage keeps the legacy sidebar untouched
 * while migrated pages adopt the huahuo layout (D-002 incremental migration).
 */
export default function LandingLayout({ children }: PropsWithChildren) {
	return (
		<div className="hh-root flex min-h-screen flex-col bg-hh-bg">
			<HhTopbar />
			<main className="flex-1 pb-28 lg:pb-0">{children}</main>
			<HhTabIsland />
		</div>
	);
}

import * as React from "react";

import { cn } from "../lib/utils";

/**
 * Huahuo toast: ink pill bottom-center; used for login-required nudges instead of
 * modal interruption (design-system.json "Toast"). Presentational primitive —
 * visibility is owned by the consumer (or a toast manager like sonner).
 */
function HhToast({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			role="status"
			data-slot="hh-toast"
			className={cn(
				"fixed bottom-6 left-1/2 z-70 -translate-x-1/2",
				"inline-flex h-10 max-w-[calc(100vw-32px)] items-center gap-2 rounded-hh-pill bg-hh-ink px-4 text-sm text-white shadow-hh-lg",
				className,
			)}
			{...props}
		/>
	);
}

export { HhToast };

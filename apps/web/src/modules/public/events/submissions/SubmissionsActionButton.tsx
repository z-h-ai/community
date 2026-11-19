"use client";

import { Target } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useSession } from "@/modules/account/auth/hooks/use-session";
import { Button } from "@community/ui/ui/button";
import { useQuery } from "@tanstack/react-query";
import { HH_BTN_PRIMARY } from "./hh-style";
import { useEventRegistrationStatus } from "./useEventRegistrationStatus";

interface SubmissionsActionButtonProps {
	eventId: string;
	isSubmissionOpen?: boolean;
	className?: string;
	size?: "default" | "sm" | "lg" | "icon";
	variant?:
		| "default"
		| "destructive"
		| "outline"
		| "secondary"
		| "ghost"
		| "link";
	/** demo = DEMO_JSON 投影数据面（身份/报名来自演示层） */
	dataSource?: "demo" | "live";
	/** demo 数据面：报名状态来自 demo 投影 */
	demoRegistration?: "APPROVED" | "PENDING" | "WAITLISTED" | null;
}

export function SubmissionsActionButton({
	eventId,
	isSubmissionOpen = false,
	className,
	size = "default",
	variant,
	dataSource = "live",
	demoRegistration = null,
}: SubmissionsActionButtonProps) {
	const { user: sessionUser } = useSession();
	const router = useRouter();
	const isDemoSource = dataSource === "demo";

	const manageHref = `/events/${eventId}/submissions`;
	const computedVariant = variant ?? "ghost";

	// demo：报名状态来自 demo 投影；live：走真实报名状态接口
	const { data: liveRegistration, isLoading: isLiveRegistrationLoading } =
		useEventRegistrationStatus(
			eventId,
			isDemoSource ? undefined : (sessionUser?.id ?? undefined),
		);
	// demo 身份与画廊共用同一 query key（React Query 去重）
	const { data: demoUser } = useQuery({
		queryKey: ["demo-session-user"],
		enabled: isDemoSource,
		queryFn: async () => {
			const response = await fetch("/api/demo/session", {
				credentials: "include",
			});
			if (!response.ok) return null;
			const payload = await response.json();
			return (
				(payload.data?.user as { id: string; name: string } | null) ??
				null
			);
		},
		staleTime: 60 * 1000,
		refetchInterval: 60 * 1000,
	});
	const user = isDemoSource ? (demoUser ?? null) : sessionUser;
	const registration = isDemoSource
		? demoRegistration
			? { status: demoRegistration }
			: null
		: liveRegistration;
	const isRegistrationLoading = isDemoSource
		? false
		: isLiveRegistrationLoading;

	const label = isSubmissionOpen ? "提交/编辑作品" : "管理我的作品";

	const { status: registrationStatus } = registration ?? {};
	const isRegistrationApproved = registrationStatus === "APPROVED";

	const handleRequireAuth = () => {
		const redirectTo = encodeURIComponent(manageHref);
		router.push(`/auth/login?redirectTo=${redirectTo}`);
	};

	const handleUnregisteredClick = () => {
		toast.error("需要报名才能提交作品");
	};

	const actionClassName =
		className ?? `${HH_BTN_PRIMARY}${size === "lg" ? " !h-11 !px-6" : ""}`;

	if (!user) {
		return (
			<Button
				size={size}
				variant={computedVariant}
				className={actionClassName}
				onClick={handleRequireAuth}
			>
				<Target className="mr-1.5 h-4 w-4" />
				{label}
			</Button>
		);
	}

	if (isRegistrationLoading) {
		return (
			<Button
				size={size}
				variant={computedVariant}
				className={actionClassName}
				disabled
			>
				<Target className="mr-1.5 h-4 w-4" />
				{label}
			</Button>
		);
	}

	if (!isRegistrationApproved) {
		return (
			<Button
				size={size}
				variant={computedVariant}
				className={actionClassName}
				onClick={handleUnregisteredClick}
			>
				<Target className="mr-1.5 h-4 w-4" />
				{label}
			</Button>
		);
	}

	// F-07 既有行为保持：APPROVED 分支自链回画廊页（迁移后仍存在）
	return (
		<Button
			size={size}
			variant={computedVariant}
			className={actionClassName}
			asChild
		>
			<Link href={manageHref}>
				<Target className="mr-1.5 h-4 w-4" />
				{label}
			</Link>
		</Button>
	);
}

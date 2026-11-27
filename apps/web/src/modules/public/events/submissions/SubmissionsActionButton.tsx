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
	// DEF-EVENTS-012（B3）：APPROVED 分支不再自链画廊本页（迁移遗留，
	// 九态矩阵 2 格 BROKEN）——投稿开放时直达投稿/编辑表单（与 CROSS-02
	// 卡片 CTA、报名成功弹窗同目标）；投稿关闭时落画廊「我的作品」过滤视图
	// （gallery 支持 ?mine=1 预置 filter，页面读 searchParams 透传）。
	const approvedHref = isSubmissionOpen
		? `/events/${eventId}/submissions/new`
		: `${manageHref}?mine=1`;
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

	// FORM-SOLO-R1（FORM-CROSS-3，events E4+public P3 双侧同治理，合并取详注）：
	// 删除 size==="lg" 死分支（!h-11 44px 非设计档位 32/40/48）。两处调用点
	// （EventSubmissionsGallery.tsx:760 传 size="sm"、submissions/page.tsx:78 传
	// size="lg"）均显式传 className，?? 兜底分支实际不可达，删分支字符串行为零
	// 影响；size prop 类型保留（继续透传 Button size），只删死字符串。统一引用
	// HH_BTN_PRIMARY 档。

	const actionClassName = className ?? HH_BTN_PRIMARY;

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

	// DEF-EVENTS-012（B3）：APPROVED 分支改指投稿表单/我的作品过滤视图，
	// 不再自链画廊本页（原 F-07 迁移遗留行为已按票体修复）
	return (
		<Button
			size={size}
			variant={computedVariant}
			className={actionClassName}
			asChild
		>
			<Link href={approvedHref}>
				<Target className="mr-1.5 h-4 w-4" />
				{label}
			</Link>
		</Button>
	);
}

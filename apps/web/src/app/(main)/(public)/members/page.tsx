"use client";

import {
	HH_BTN_PRIMARY,
	HH_CARD_DASHED,
	HH_H3,
	HH_MUTED_TEXT,
	HH_PAGE_SHELL,
} from "@/modules/public/organizations/components/huahuo-organizations";
import { cn } from "@community/lib-shared/utils";
import { useSession } from "@shared/auth/hooks/use-session";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface UserOrganization {
	id: string;
	name: string;
	slug: string;
	logo: string | null;
	_count: { members: number };
	memberRole: string;
}

/**
 * P094 成员入口（gate 版型）· 工单 IMPL-R1-09（花火形态）
 *
 * 视觉：游客/无组织两态 = §10.2 `.card.dashed` 空态标准容器（40px 24px 居中）+
 * `.h3`/`.muted` 文字层级；主操作 = §10.1 `.btn-primary` 橙胶囊（C-05）。
 * 行为零变化红线：useSession + useQuery 偏好组织跳转逻辑（preferred-org-slug
 * 命中 → 该组织 ?tab=members；未命中 → 首个组织；无组织停留）逐字保持，
 * 仅换外壳容器与按钮视觉。
 */
export default function MembersPage() {
	const t = useTranslations();
	const { user } = useSession();
	const router = useRouter();

	const { data, isLoading } = useQuery({
		queryKey: ["user-organizations-for-members"],
		queryFn: async () => {
			const response = await fetch("/api/user/organizations");
			if (!response.ok) throw new Error("Failed to fetch");
			return response.json();
		},
		enabled: !!user,
		staleTime: 1000 * 60 * 5,
	});

	const organizations: UserOrganization[] = data?.data?.organizations ?? [];

	useEffect(() => {
		if (!isLoading && organizations.length > 0) {
			const savedSlug = localStorage.getItem("preferred-org-slug");
			const targetOrg = savedSlug
				? organizations.find((o) => o.slug === savedSlug) ||
					organizations[0]
				: organizations[0];
			router.replace(`/orgs/${targetOrg.slug}?tab=members`);
		}
	}, [isLoading, organizations, router]);

	if (!user) {
		return (
			<div className={HH_PAGE_SHELL}>
				<div className={cn(HH_CARD_DASHED, "py-20")}>
					<Users className="mx-auto mb-4 h-12 w-12 text-hh-muted" />
					<h2 className={cn(HH_H3, "mb-2")}>
						{t("tab_nav.members")}
					</h2>
					<p className={cn(HH_MUTED_TEXT, "mx-auto mb-6 max-w-md")}>
						登录后查看你所在组织的成员列表
					</p>
					<Link
						href="/auth/login?redirectTo=/members"
						className={cn(HH_BTN_PRIMARY, "mx-auto")}
					>
						{t("common.menu.login")}
					</Link>
				</div>
			</div>
		);
	}

	if (isLoading || organizations.length > 0) {
		return (
			<div className={HH_PAGE_SHELL}>
				<div className="flex items-center justify-center py-20">
					<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
				</div>
			</div>
		);
	}

	// All users with organizations are redirected above, so only "no org" state remains
	return (
		<div className={HH_PAGE_SHELL}>
			<div className={cn(HH_CARD_DASHED, "py-20")}>
				<Users className="mx-auto mb-4 h-12 w-12 text-hh-muted" />
				<h2 className={cn(HH_H3, "mb-2")}>还未加入任何组织</h2>
				<p className={cn(HH_MUTED_TEXT, "mx-auto mb-6 max-w-md")}>
					加入一个组织后即可查看成员列表
				</p>
				<Link href="/orgs" className={cn(HH_BTN_PRIMARY, "mx-auto")}>
					浏览组织
				</Link>
			</div>
		</div>
	);
}

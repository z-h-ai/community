"use client";

import { useUserOrganizations } from "@account/organizations/hooks/use-user-organizations";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import { ChevronDown } from "lucide-react";
import Link from "next/link";

interface OrganizationSwitcherProps {
	currentSlug: string;
	currentName: string;
	currentLogo?: string | null;
	/** Appended to `/orgs/${slug}` for each link, e.g. "/members" */
	linkSuffix?: string;
	/**
	 * G13-D V01/V02：根元素撑满父容器（触发钮 button 默认 fit-content，
	 * 长组织名无法被父级 min-w-0 收窄触发 truncate，会溢出压住右侧操作钮）。
	 * 仅在父容器宽度受限的头部布局开启，避免影响自适应行内的其他消费方。
	 */
	fullWidth?: boolean;
}

export function OrganizationSwitcher({
	currentSlug,
	currentName,
	currentLogo,
	linkSuffix = "",
	fullWidth = false,
}: OrganizationSwitcherProps) {
	const { organizations } = useUserOrganizations();

	const logoElement = (
		<OrganizationLogo
			name={currentName}
			logoUrl={currentLogo ?? undefined}
			className="h-7 w-7 shrink-0 rounded-md border border-hh-line"
		/>
	);

	// G13-D V01/V02：长组织名 truncate，防止换行挤压并与右侧操作钮重叠
	const nameElement = (
		<span className="min-w-0 truncate font-brand text-base font-bold text-hh-ink">
			{currentName}
		</span>
	);

	if (organizations.length <= 1) {
		return (
			<div
				className={
					fullWidth
						? "flex w-full min-w-0 items-center gap-2"
						: "flex min-w-0 items-center gap-2"
				}
			>
				{logoElement}
				{nameElement}
			</div>
		);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className={
					fullWidth
						? "flex w-full min-w-0 items-center gap-2 outline-none hover:opacity-80 transition-opacity"
						: "flex min-w-0 items-center gap-2 outline-none hover:opacity-80 transition-opacity"
				}
			>
				{logoElement}
				{nameElement}
				<ChevronDown className="h-3.5 w-3.5 shrink-0 text-hh-muted" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-56">
				{organizations.map((org) => (
					<DropdownMenuItem key={org.id} asChild>
						<Link
							href={`/orgs/${org.slug}${linkSuffix}`}
							className="flex min-w-0 cursor-pointer items-center gap-2"
						>
							<OrganizationLogo
								name={org.name}
								logoUrl={org.logo ?? undefined}
								className="h-5 w-5 shrink-0 rounded-sm border border-hh-line"
							/>
							<span
								className={`min-w-0 truncate text-sm ${
									org.slug === currentSlug
										? "font-bold text-hh-ink"
										: "text-hh-muted"
								}`}
							>
								{org.name}
							</span>
						</Link>
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

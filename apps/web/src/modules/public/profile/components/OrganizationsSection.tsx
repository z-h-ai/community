import {
	HH_CARD_DASHED,
	HH_SEC_TITLE,
	HH_TAG_MUTED,
} from "@/modules/public/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Building2 } from "lucide-react";
import Link from "next/link";
import type { UserProfile } from "../types";
import { getImageUrl, getRoleDisplayName } from "../types";

interface OrganizationsSectionProps {
	user: UserProfile;
	currentUserId?: string;
	t: any;
}

export function OrganizationsSection({
	user,
	currentUserId,
	t,
}: OrganizationsSectionProps) {
	const isSelf = currentUserId === user.id;

	// Non-self with no orgs: hide
	if (user.members.length === 0 && !isSelf) {
		return null;
	}

	return (
		<div>
			{/* Section divider */}
			<div className="mb-4 flex items-center gap-4">
				<h3 className={HH_SEC_TITLE}>
					{t("userProfile.organizations")}
				</h3>
				<span aria-hidden className="h-px flex-1 bg-hh-line" />
			</div>

			{user.members.length > 0 ? (
				<div className="flex flex-wrap gap-3">
					{user.members.map((member: any) => (
						<Link
							key={member.id}
							href={`/orgs/${member.organization.slug}`}
							className={cn(
								"flex cursor-pointer items-center gap-2 rounded-[18px] border border-hh-line bg-hh-surface px-3.5 py-2.5 shadow-none transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh",
							)}
						>
							{member.organization.logo ? (
								<img
									src={
										getImageUrl(member.organization.logo) ||
										undefined
									}
									alt={member.organization.name}
									className="w-6 h-6 rounded-full"
								/>
							) : (
								<div className="flex size-6 items-center justify-center rounded-full bg-hh-orange-soft text-xs font-semibold text-hh-orange-d">
									{member.organization.name
										.charAt(0)
										.toUpperCase()}
								</div>
							)}
							<span className="font-brand text-sm font-bold text-hh-ink">
								{member.organization.name}
							</span>
							<span className={HH_TAG_MUTED}>
								{getRoleDisplayName(member.role)}
							</span>
						</Link>
					))}
				</div>
			) : (
				<div className={HH_CARD_DASHED}>
					<div className="mx-auto mb-4 flex size-10 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
						<Building2 className="size-[18px]" />
					</div>
					<p className="text-sm leading-[1.6] text-hh-muted">
						你还没有加入任何组织
					</p>
				</div>
			)}
		</div>
	);
}

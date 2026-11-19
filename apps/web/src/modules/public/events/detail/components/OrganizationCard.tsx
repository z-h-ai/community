"use client";
import { EventHostSubscriptionButton } from "@community/ui/shared/EventHostSubscriptionButton";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import Link from "next/link";

type Organization = {
	id: string;
	name: string;
	slug?: string;
	logo?: string;
};

export function OrganizationCard({
	title,
	organization,
}: {
	title: string;
	organization: Organization;
}) {
	if (!organization) return null;
	return (
		<Card className="rounded-[24px] border-hh-line bg-hh-surface shadow-hh">
			<CardHeader>
				<CardTitle className="font-brand text-base font-bold tracking-[-0.01em] text-hh-ink">
					{title}
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<Link
					href={`/orgs/${organization.slug}`}
					className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-hh-fill"
				>
					<OrganizationLogo
						name={organization.name}
						logoUrl={organization.logo}
						className="h-10 w-10"
					/>
					<div>
						<div className="font-medium">{organization.name}</div>
						{organization.slug && (
							<div className="text-sm text-hh-muted">
								@{organization.slug}
							</div>
						)}
					</div>
				</Link>
				<EventHostSubscriptionButton
					organizationId={organization.id}
					hostName={organization.name}
					size="sm"
				/>
			</CardContent>
		</Card>
	);
}

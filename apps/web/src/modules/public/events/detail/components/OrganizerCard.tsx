"use client";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { EventHostSubscriptionButton } from "@community/ui/shared/EventHostSubscriptionButton";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Organizer = {
	id: string;
	name: string;
	image?: string;
	username?: string;
	bio?: string;
	userRoleString?: string;
	city?: string;
};

export function OrganizerCard({
	title,
	organizer,
	showSubscription = true,
}: {
	title: string;
	organizer: Organizer;
	showSubscription?: boolean;
}) {
	const pathname = usePathname();

	const organizerIdOrUsername = organizer.username || organizer.id;
	const returnTo = pathname
		? `?returnTo=${encodeURIComponent(pathname)}`
		: "";

	return (
		<Card className="rounded-[24px] border-hh-line bg-hh-surface shadow-hh">
			<CardHeader>
				<CardTitle className="font-brand text-base font-bold tracking-[-0.01em] text-hh-ink">
					{title}
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<Link
					href={`/u/${organizerIdOrUsername}${returnTo}`}
					className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-hh-fill"
				>
					<UserAvatar
						name={organizer.name}
						avatarUrl={organizer.image}
						userId={organizer.id}
						className="h-10 w-10"
					/>
					<div>
						<div className="font-medium">{organizer.name}</div>
						{organizer.userRoleString && (
							<div className="text-sm text-hh-muted">
								{organizer.userRoleString}
							</div>
						)}
						{organizer.city && (
							<div className="text-sm text-hh-muted">
								{organizer.city}
							</div>
						)}
					</div>
				</Link>
				{organizer.bio && (
					<p className="text-sm text-hh-muted line-clamp-3">
						{organizer.bio}
					</p>
				)}
				{showSubscription && (
					<EventHostSubscriptionButton
						hostUserId={organizer.id}
						hostName={organizer.name}
						size="sm"
					/>
				)}
			</CardContent>
		</Card>
	);
}

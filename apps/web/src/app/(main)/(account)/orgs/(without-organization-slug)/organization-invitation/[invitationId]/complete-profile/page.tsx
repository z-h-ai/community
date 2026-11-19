import { db } from "@community/lib-server/database/prisma/client";
import { getInvitationMissingFieldLabels } from "@/features/profile/invitation-requirements";
import { getBaseUrl } from "@community/lib-shared/utils";
import { getInvitation, getSession } from "@shared/auth/lib/server";
import {
	HH_CARD_DASHED,
	HH_H3,
	HH_MUTED_TEXT,
} from "@/modules/public/organizations/components/huahuo-organizations";
import { InvitationProfileCompletionForm } from "@account/organizations/components/InvitationProfileCompletionForm";
import { cn } from "@community/lib-shared/utils";
import { redirect } from "next/navigation";
import { withQuery } from "ufo";

function buildInvitationPath(invitationId: string) {
	return `/orgs/organization-invitation/${invitationId}`;
}

export default async function InvitationCompleteProfilePage({
	params,
}: {
	params: Promise<{ invitationId: string }>;
}) {
	const { invitationId } = await params;

	const invitation = await getInvitation(invitationId);

	if (!invitation) {
		return (
			<div className="mx-auto w-full max-w-3xl px-4 pt-3 pb-16 lg:pt-9">
				<div className={cn(HH_CARD_DASHED, "space-y-3")}>
					<h1 className={HH_H3}>邀请已失效</h1>
					<p className={HH_MUTED_TEXT}>
						我们无法找到该邀请，可能是链接有误或邀请已被撤回。
					</p>
				</div>
			</div>
		);
	}

	const session = await getSession();

	if (!session) {
		return redirect(
			withQuery("/auth/login", {
				invitationId,
				redirectTo: `${buildInvitationPath(invitationId)}/complete-profile`,
			}),
		);
	}

	const viewerId = session.user.id;

	if (invitation.status !== "pending") {
		return redirect(buildInvitationPath(invitationId));
	}

	if (new Date(invitation.expiresAt).getTime() <= Date.now()) {
		return redirect(buildInvitationPath(invitationId));
	}

	if (invitation.targetUserId && invitation.targetUserId !== viewerId) {
		return (
			<div className="mx-auto w-full max-w-3xl px-4 pt-3 pb-16 lg:pt-9">
				<div className={cn(HH_CARD_DASHED, "space-y-3")}>
					<h1 className={HH_H3}>无法完善资料</h1>
					<p className={HH_MUTED_TEXT}>
						该邀请仅面向指定成员，请使用收到邀请的账号登录。
					</p>
				</div>
			</div>
		);
	}

	const existingMembership = await db.member.findUnique({
		where: {
			organizationId_userId: {
				organizationId: invitation.organizationId,
				userId: viewerId,
			},
		},
	});

	if (existingMembership) {
		return redirect(`/orgs/${invitation.organization.slug}`);
	}

	const user = await db.user.findUnique({
		where: { id: viewerId },
		select: {
			email: true,
			phoneNumber: true,
			userRoleString: true,
			bio: true,
			currentWorkOn: true,
			lifeStatus: true,
			wechatId: true,
		},
	});

	if (!user) {
		return redirect(buildInvitationPath(invitationId));
	}

	const missingFields = getInvitationMissingFieldLabels(user);

	const defaultValues = {
		email: user.email ?? "",
		phoneNumber: user.phoneNumber ?? "",
		userRoleString: user.userRoleString ?? "",
		bio: user.bio ?? "",
		currentWorkOn: user.currentWorkOn ?? "",
		lifeStatus: user.lifeStatus ?? "",
		wechatId: user.wechatId ?? "",
	};

	const shareUrl = `${getBaseUrl()}${buildInvitationPath(invitationId)}`;

	return (
		<div className="mx-auto w-full max-w-3xl px-4 pt-3 pb-16 lg:pt-9">
			<InvitationProfileCompletionForm
				invitationId={invitationId}
				organizationName={invitation.organization.name}
				organizationSlug={invitation.organization.slug}
				organizationLogo={invitation.organization.logo || undefined}
				defaultValues={defaultValues}
				initialMissingFields={missingFields}
				invitationPath={buildInvitationPath(invitationId)}
				shareUrl={shareUrl}
				expiresAt={invitation.expiresAt.toISOString()}
			/>
		</div>
	);
}

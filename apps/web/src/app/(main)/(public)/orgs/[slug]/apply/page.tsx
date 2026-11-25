import { OrganizationApplicationForm } from "@/modules/public/organizations/components/OrganizationApplicationForm";
import { toLocalDisplayUrl } from "@/server/storage/public-url";
import { db } from "@community/lib-server/database/prisma/client";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

interface OrganizationApplicationPageProps {
	params: Promise<{ slug: string }>;
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
	params,
}: OrganizationApplicationPageProps): Promise<Metadata> {
	const { slug } = await params;

	// Validate slug format - should not be a file name
	if (slug.includes(".") || slug.length > 100) {
		return {
			title: "申请加入组织",
			description: "申请加入社区组织",
		};
	}

	// Fetch organization data for meta
	try {
		// Use internal API call instead of external URL
		const baseUrl =
			process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
		if (!baseUrl) {
			console.error(
				"Missing NEXT_PUBLIC_SITE_URL or NEXT_PUBLIC_APP_URL environment variable",
			);
			return {
				title: "申请加入组织",
				description: "申请加入社区组织",
			};
		}

		const response = await fetch(
			`${baseUrl}/api/organizations/by-slug/${slug}`,
			{
				// Add headers to avoid caching issues in SSR
				cache: "no-store",
			},
		);
		if (response.ok) {
			const organization = await response.json();
			return {
				title: `申请加入 ${organization.name}`,
				description: `申请加入 ${organization.name} 组织，一起成长！`,
			};
		}
	} catch (error) {
		console.error("Failed to fetch organization for metadata:", error);
	}

	return {
		title: "申请加入组织",
		description: "申请加入社区组织",
	};
}

export default async function OrganizationApplicationPage({
	params,
	searchParams,
}: OrganizationApplicationPageProps) {
	const { slug } = await params;
	const resolvedSearch = await searchParams;
	const invitationCodeRaw = resolvedSearch?.["invited-code"];
	const invitationCode = Array.isArray(invitationCodeRaw)
		? invitationCodeRaw[0]
		: invitationCodeRaw || null;
	const inviterIdRaw = resolvedSearch?.inviteby;
	const inviterId = Array.isArray(inviterIdRaw)
		? inviterIdRaw[0]
		: inviterIdRaw || null;

	// Validate slug format - should not be a file name
	if (slug.includes(".") || slug.length > 100) {
		return notFound();
	}

	const organization = await db.organization.findUnique({
		where: { slug },
		// DEF-ORG-003（B3）：select 下发给表单的组织身份兜底——私有组织的
		// 受邀人在 by-slug GAP-06 口径下拿不到组织数据（404 不泄漏存在性），
		// 页面已按邀请参数授权放行，这里把同一份身份随 props 传入表单，
		// 避免申请页落「组织不存在或未公开」死路。
		select: {
			id: true,
			isPublic: true,
			name: true,
			slug: true,
			summary: true,
			description: true,
			location: true,
			tags: true,
			logo: true,
			memberQrCode: true,
			audienceQrCode: true,
			contactInfo: true,
		},
	});

	if (!organization) {
		return notFound();
	}

	// OR-2（T-ORG-V32-01）：私有组织语义——邀请是私有组织唯一入会路径，
	// 带邀请参数的受邀人与本组织成员放行；其余非成员维持 notFound
	//（不泄漏存在性，与 GAP-06 by-slug 口径一致）
	if (!organization.isPublic) {
		const isInvitee = Boolean(invitationCode || inviterId);
		if (!isInvitee) {
			const session = await getSession();
			const viewerIsMember = session
				? Boolean(
						await db.member.findFirst({
							where: {
								organizationId: organization.id,
								userId: session.user.id,
							},
							select: { id: true },
						}),
					)
				: false;
			if (!viewerIsMember) {
				return notFound();
			}
		}
	}

	return (
		<OrganizationApplicationForm
			slug={slug}
			invitationCode={invitationCode}
			inviterId={inviterId}
			organizationFallback={{
				id: organization.id,
				name: organization.name,
				slug: organization.slug,
				summary: organization.summary,
				description: organization.description,
				location: organization.location,
				tags: organization.tags,
				logo: toLocalDisplayUrl(organization.logo) ?? null,
				memberQrCode:
					toLocalDisplayUrl(organization.memberQrCode) ?? null,
				audienceQrCode:
					toLocalDisplayUrl(organization.audienceQrCode) ?? null,
				contactInfo: organization.contactInfo,
			}}
		/>
	);
}

import "server-only";
import {
	auth,
	type ActiveOrganization,
	type User,
} from "@community/lib-server/auth";
import { getInvitationById } from "@community/lib-server/database";
import { getPublicStorageUrl } from "@community/lib-server/storage";
import { toLocalDisplayUrl } from "@/server/storage/public-url";
import { headers } from "next/headers";
import { cache } from "react";

// S3ACCT-2：local driver 下把 getPublicStorageUrl 拼出的 COS 域 URL 归一为
// 同源回读相对路径；S3 driver 原样透传。空值语义与原实现一致（→ undefined）
const displayUrl = (value: string | null | undefined) =>
	value ? toLocalDisplayUrl(getPublicStorageUrl(value) ?? value) : undefined;

export const getSession = cache(async () => {
	const session = await auth.api.getSession({
		headers: await headers(),
		query: {
			disableCookieCache: true,
		},
	});

	// Type cast user to our extended User type if session exists
	if (session) {
		return {
			...session,
			user: {
				...(session.user as User),
				// S3ACCT-2：local driver 下裸 path 头像归一为同源回读相对路径
				image: toLocalDisplayUrl(session.user.image) ?? null,
			},
		};
	}

	return session;
});

export const getActiveOrganization = cache(async (slug: string) => {
	try {
		const activeOrganization = await (auth.api as any).getFullOrganization({
			query: {
				organizationSlug: slug,
			},
			headers: await headers(),
		});

		// Convert storage paths to full URLs
		if (activeOrganization) {
			return {
				...activeOrganization,
				logo: displayUrl(activeOrganization.logo),
				coverImage: displayUrl(activeOrganization.coverImage),
				audienceQrCode: displayUrl(activeOrganization.audienceQrCode),
				memberQrCode: displayUrl(activeOrganization.memberQrCode),
			} as ActiveOrganization;
		}

		return activeOrganization;
	} catch (error) {
		return null;
	}
});

export const getOrganizationList = cache(async () => {
	try {
		const organizationList = await (auth.api as any).listOrganizations({
			headers: await headers(),
		});

		// Convert storage paths to full URLs for each organization
		return organizationList.map((org: any) => ({
			...org,
			logo: displayUrl(org.logo),
			coverImage: displayUrl(org.coverImage),
			audienceQrCode: displayUrl(org.audienceQrCode),
			memberQrCode: displayUrl(org.memberQrCode),
		}));
	} catch (error) {
		return [];
	}
});

export const getUserAccounts = cache(async () => {
	try {
		const userAccounts = await auth.api.listUserAccounts({
			headers: await headers(),
		});

		return userAccounts;
	} catch (error) {
		return [];
	}
});

export const getUserPasskeys = cache(async () => {
	try {
		const userPasskeys = await (auth.api as any).listPasskeys({
			headers: await headers(),
		});

		return userPasskeys;
	} catch (error) {
		return [];
	}
});

export const getInvitation = cache(async (id: string) => {
	try {
		return await getInvitationById(id);
	} catch (error) {
		return null;
	}
});

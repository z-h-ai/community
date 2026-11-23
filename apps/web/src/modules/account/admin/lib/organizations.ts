/**
 * AD-06（工单 T-ADMIN-IMPL-03）：组织平台级读/改/删的 ADMIN 域 API 封装。
 *
 * 断点 D-8 根因：/admin/organizations 详情页此前走 better-auth
 * organization.getFullOrganization / organization.update（ORG 域共享 lib
 * useUpdateOrganizationMutation），两者都要求调用者是该组织成员
 *（USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION），平台管理员非任何组织成员
 * → 改名（连带详情页读回）对全部管理员 100% 不可达。
 * 改走平台级端点 /api/admin/organizations/:id（GET=VIEW_ORGANIZATIONS、
 * PUT/DELETE=MANAGE_ORGANIZATIONS）；ORG 域共享 lib（modules/organizations/**、
 * modules/account/organizations/lib/**）零改动。错误文案一律透传（AD-09 口径）。
 */

export const adminOrganizationDetailQueryKey = (id: string) =>
	["admin", "organizations", "detail", id] as const;

type AdminOrganization = {
	id: string;
	name: string;
	slug: string;
	[key: string]: unknown;
};

const readErrorMessage = async (response: Response, fallback: string) => {
	const data = (await response.json().catch(() => null)) as {
		error?: unknown;
		message?: unknown;
	} | null;

	return (
		(typeof data?.error === "string" && data.error) ||
		(typeof data?.message === "string" && data.message) ||
		`${fallback}（${response.status}）`
	);
};

export const fetchAdminOrganization = async (id: string) => {
	const response = await fetch(`/api/admin/organizations/${id}`);

	if (!response.ok) {
		throw new Error(await readErrorMessage(response, "获取组织失败"));
	}

	return (await response.json()) as AdminOrganization;
};

export const updateAdminOrganization = async (
	id: string,
	payload: { name?: string; slug?: string },
) => {
	const response = await fetch(`/api/admin/organizations/${id}`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(payload),
	});

	if (!response.ok) {
		throw new Error(await readErrorMessage(response, "保存组织失败"));
	}

	const data = (await response.json()) as {
		message?: string;
		organization: AdminOrganization;
	};

	return data.organization;
};

export const deleteAdminOrganization = async (id: string) => {
	const response = await fetch(`/api/admin/organizations/${id}`, {
		method: "DELETE",
	});

	if (!response.ok) {
		throw new Error(await readErrorMessage(response, "删除组织失败"));
	}
};

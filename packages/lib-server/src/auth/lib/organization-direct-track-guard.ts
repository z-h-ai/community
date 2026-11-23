import { APIError } from "better-auth/api";

/**
 * T-ACCT-GAP13-01：better-auth organization 双轨直调守卫。
 *
 * 背景（T-QF-ORG-RT-03-QF 验收点 2/3）：组织编辑与成员角色管理已统一迁移
 * 到 Hono `/api/organizations/*`（T-ORG-RUNTIME-03/04），但受信 Origin 会话
 * 仍可直调 better-auth 端点绕过 Hono 层校验：
 *  - `POST /organization/update`：owner/admin 绕过 OrganizationUpdateSchema
 *    长度边界与文本/图片内容审核直接落库（QF 实测 200 + DB 变更）；
 *  - `POST /organization/update-member-role`：admin 非 owner 可越权授予
 *    admin（GAP-13 绕过残留，QF 实测 200 + DB role=admin），且可授予 Hono
 *    层不存在的 `owner`/任意自定义角色（角色放大）。
 *
 * 根因：better-auth organization 插件默认权限 admin 即持有
 * `organization: ["update"]` 与 `member: ["update"]`，且无内容审核链路。
 *
 * 处置（工单方案 a+b 组合）：经 better-auth `hooks.before` 对这两个管理类
 * 直轨端点强制 403（业务只走 Hono）。不按 Hono 口径放行合法改写——直轨
 * 关闭后不存在「校验口径漂移」面，验收口径确定：任何会话直调一律 403 且
 * DB 零变更。
 *
 * 影响面核查（无合法消费方，前端已全部切 Hono）：
 *  - `organization/update`：前端零调用（ChangeOrganizationNameForm /
 *    OrganizationLogoForm / OrganizationForm / useUpdateOrganizationMutation
 *    均已切 Hono PUT），服务端无 auth.api.updateOrganization 调用；
 *  - `organization/update-member-role`：前端零调用
 *    （OrganizationCommunityMembersList 已切 Hono PATCH role），服务端无
 *    auth.api.updateMemberRole 调用；
 *  - 不触达 sign-in/sign-up/get-session/update-user 等正常认证端点，也不
 *    触达 organization/set-active、delete、邀请创建/接受等仍在用的端点。
 *
 * 失败语义 fail-closed：守卫只做路径判断并抛 APIError，不吞异常。
 */

const BLOCKED_ORGANIZATION_MANAGEMENT_PATHS = new Set([
	"/organization/update",
	"/organization/update-member-role",
]);

interface DirectTrackGuardContext {
	path?: string;
	[key: string]: unknown;
}

/**
 * better-auth `hooks.before` 入口：仅命中组织管理类直轨端点，其余端点
 * 立即返回（零开销、零行为变化）。
 */
export const organizationDirectTrackGuard = async (
	ctx: DirectTrackGuardContext,
): Promise<void> => {
	const path = ctx?.path ?? "";
	if (!BLOCKED_ORGANIZATION_MANAGEMENT_PATHS.has(path)) {
		return;
	}

	throw new APIError("FORBIDDEN", {
		message: `组织管理操作已统一走 /api/organizations 接口，直轨端点 ${path} 已停用`,
	});
};

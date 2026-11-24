import {
	AdminPermission,
	hasPermission,
	isAdmin,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { AuditLogPanel } from "@/modules/account/admin/components/AuditLogPanel";
import {
	HH_BOOL_FALSE,
	HH_BOOL_TRUE,
	HH_CARD,
	HH_CARD_LABEL,
	HH_CARD_SOFT,
	HH_CODE_CHIP,
	HH_PAGE_CANVAS,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_ROW,
	HH_SEC_TITLE,
	HH_TAG_HOT,
	HH_TAG_MUTED,
} from "./huahuo-debug";

/**
 * P017 /admin/debug 权限诊断（花火形态）· 工单 IMPL-R2-13。
 * 身份摘要与权限布尔值逻辑零改动（getSession/Object.values(AdminPermission)/
 * hasPermission/isAdmin 本体零触碰）；✅/❌ 内容字符零变化。
 * 视觉：值表 §11.1 管理版型 + §10.2 .card/.card.soft + §10.7 .row 行列表 +
 * §10.5 .tag 族；布尔真值 orange-d / 假值 muted（D-7 零红零绿）。
 */
export default async function DebugPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	const userPermissions = Object.values(AdminPermission).map(
		(permission) => ({
			permission,
			hasPermission: hasPermission(session.user, permission),
		}),
	);

	const grantedCount = userPermissions.filter((p) => p.hasPermission).length;

	return (
		<div className={HH_PAGE_CANVAS}>
			<div className="mx-auto w-full max-w-4xl">
				<div className="mb-6">
					<h2 className={HH_PAGE_TITLE}>调试信息</h2>
					<p className={HH_PAGE_SUB}>
						当前登录身份的会话摘要与权限矩阵（只读诊断）
					</p>
				</div>

				<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
					<div className={HH_CARD_SOFT}>
						<h2 className={HH_SEC_TITLE}>用户信息</h2>
						<div className="mt-4">
							<div className={HH_ROW}>
								<span className={HH_CARD_LABEL}>用户ID</span>
								<span className="font-mono text-[13px] break-all text-hh-ink">
									{session.user.id}
								</span>
							</div>
							<div className={HH_ROW}>
								<span className={HH_CARD_LABEL}>用户名</span>
								<span className="text-sm font-semibold text-hh-ink">
									{session.user.name}
								</span>
							</div>
							<div className={HH_ROW}>
								<span className={HH_CARD_LABEL}>邮箱</span>
								<span className="text-sm break-all text-hh-ink">
									{session.user.email}
								</span>
							</div>
							<div className={HH_ROW}>
								<span className={HH_CARD_LABEL}>角色</span>
								<span className={HH_CODE_CHIP}>
									{(session.user as any).role || "null"}
								</span>
							</div>
							<div className={HH_ROW}>
								<span className={HH_CARD_LABEL}>
									是否管理员
								</span>
								<span
									className={
										isAdmin(session.user)
											? HH_BOOL_TRUE
											: HH_BOOL_FALSE
									}
								>
									{isAdmin(session.user) ? "✅ 是" : "❌ 否"}
								</span>
							</div>
						</div>
					</div>

					<div className={HH_CARD}>
						<div className="flex items-baseline justify-between gap-3">
							<h2 className={HH_SEC_TITLE}>权限检查</h2>
							<span className={HH_TAG_MUTED}>
								{grantedCount}/{userPermissions.length}
							</span>
						</div>
						<div className="mt-4 max-h-96 space-y-0 overflow-y-auto pr-1">
							{userPermissions.map(
								({ permission, hasPermission: has }) => (
									<div key={permission} className={HH_ROW}>
										<span className="font-mono text-[13px] text-hh-ink">
											{permission}
										</span>
										<span
											className={
												has ? HH_TAG_HOT : HH_TAG_MUTED
											}
										>
											{has ? "✅" : "❌"}
										</span>
									</div>
								),
							)}
						</div>
					</div>
				</div>

				{/* AD15-01（票H）：审计日志读取面板——AdminLog 只写不读的读取端（client 组件，
				    数据经 GET /api/super-admin/admin-logs，权限门维持页面现状） */}
				<div className="mt-8">
					<AuditLogPanel />
				</div>
			</div>
		</div>
	);
}

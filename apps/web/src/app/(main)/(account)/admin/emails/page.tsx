import { EmailManagementDashboard } from "@account/admin/components/EmailManagementDashboard";
import { HH_EMAILS_SCOPE } from "./huahuo-emails";

/**
 * P020 入口页 /admin/emails（花火形态）· 工单 T-ADMIN-V31-01 FE-1（HD-6a）。
 * 此前 AdminNav「邮件」项指向本路由但缺 page.tsx（404 死链），现补齐。
 * 与 /admin/emails/dashboard 双入口同构（导航落点 + 既有直达页）：页级
 * HH_EMAILS_SCOPE 叠压（§10.2 .card + §10.4 按钮族）+ EmailManagement
 * Dashboard 顶部三页互链条。发送邮件入口为写动作，仅视觉橙化、取证零点击。
 */
export default function SuperAdminEmailPage() {
	return (
		<div className={HH_EMAILS_SCOPE}>
			<EmailManagementDashboard />
		</div>
	);
}

import { EmailManagementDashboard } from "@account/admin/components/EmailManagementDashboard";
import { HH_EMAILS_SCOPE } from "../huahuo-emails";

/**
 * P020 /admin/emails/dashboard（花火形态）· 工单 IMPL-R2-13。
 * EmailManagementDashboard 禁改；页级 HH_EMAILS_SCOPE 叠压（§10.2 .card +
 * §10.4 按钮族）。发送邮件入口为写动作，仅视觉橙化、取证零点击。
 */
export default function SuperAdminEmailDashboardPage() {
	return (
		<div className={HH_EMAILS_SCOPE}>
			<EmailManagementDashboard />
		</div>
	);
}

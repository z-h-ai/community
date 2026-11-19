import { EmailAnalytics } from "@account/admin/components/EmailAnalytics";
import { HH_EMAILS_SCOPE } from "../huahuo-emails";

/**
 * P018 /admin/emails/analytics（花火形态）· 工单 IMPL-R2-13。
 * EmailAnalytics 禁改；页级 HH_EMAILS_SCOPE 叠压（§11.1 表格 + recharts
 * stroke/fill 属性选择器重着色 + D-7 色域映射）。时间筛选行为零改动
 * （period 查询参数链、零值态文案均组件本体）。
 */
export default function SuperAdminEmailAnalyticsPage() {
	return (
		<div className={HH_EMAILS_SCOPE}>
			<EmailAnalytics />
		</div>
	);
}

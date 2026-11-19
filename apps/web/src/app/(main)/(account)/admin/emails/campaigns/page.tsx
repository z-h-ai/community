import { EmailCampaignManagement } from "@account/admin/components/EmailCampaignManagement";
import { HH_EMAILS_SCOPE } from "../huahuo-emails";

/**
 * P019 /admin/emails/campaigns（花火形态）· 工单 IMPL-R2-13。
 * EmailCampaignManagement 禁改；页级 HH_EMAILS_SCOPE 叠压（§11.1 表格 +
 * 类型徽章五族 + 状态变体映射）。草稿/已安排等状态徽章仅视觉迁移；
 * 发送/删除等写动作零点击红线不变。
 */
export default function SuperAdminEmailCampaignsPage() {
	return (
		<div className={HH_EMAILS_SCOPE}>
			<EmailCampaignManagement />
		</div>
	);
}

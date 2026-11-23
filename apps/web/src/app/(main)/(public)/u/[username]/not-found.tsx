import { StatusState } from "@/modules/public/shared/components/StatusState";
import { UserXIcon } from "lucide-react";

/**
 * P114 · /u/[username] 段未找到边界 · 工单 IMPL-S-02 任务 4
 * q-contract-v1 §2.4：保留「图标 + 标题 + 3 条原因 + 返回首页」结构与语义，
 * 文案英文→中文（语言口径登记：四页统一中文）；404 终态挂
 * community-not-found 标识；只在 /u/[username] 段生效（区分断言依据）。
 */
export default function ProfileNotFound() {
	return (
		<StatusState
			kicker="404"
			title="个人主页未找到"
			description="你要查看的主页不存在，或已被设为私密。"
			icon={<UserXIcon className="size-7" />}
			reasons={[
				"该用户名不存在",
				"该主页已被设为私密",
				"该用户已注销账号",
			]}
			testId="community-not-found"
			actions={[{ label: "返回首页", href: "/", variant: "primary" }]}
		/>
	);
}

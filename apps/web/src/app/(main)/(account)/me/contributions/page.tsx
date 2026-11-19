import { ContributionDashboard } from "@/modules/account/contributions/components/ContributionDashboard";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
} from "@account/events/components/huahuo-events";

/**
 * P041 我的贡献 · 花火化（工单 IMPL-R1-08）
 * 画布 HH_CANVAS（bg-hh-bg #FAFAF8）+ 版心 HH_PAGE_SHELL（1040px 居中，值表
 * `.main/.page`）；ContributionDashboard 统计仅当前用户口径零变化。
 */
export default function ContributionsPage() {
	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<ContributionDashboard />
			</div>
		</div>
	);
}

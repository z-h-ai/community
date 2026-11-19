import { AgendaGenerator } from "@/modules/tools/agenda/components/AgendaGenerator";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/tools/agenda/huahuo-agenda";
import { cn } from "@community/lib-shared/utils";

/**
 * P109 /tools/agenda-generator · 工单 IMPL-R1-14（B21）
 *
 * 花火化：值表 §1.1 画布 #FAFAF8 页内自挂 + §3 `.main/.page` 版心 1040px +
 * §2.2 `.page-head`（h1 30/800/-.01em + 14px muted 副文，容器下距 24px）。
 * `generateMetadata` 文案与 AgendaGenerator 业务零改动（工具页无数据库读取，
 * 离线执行演示；写动作红线：外部生成动作零点击零新增，见组件内注释）。
 */
export async function generateMetadata() {
	return {
		title: "活动议程生成器",
		description:
			"快速创建专业的活动议程文档，支持自定义活动信息、时间安排、角色分工和二维码管理，一键生成可打印的HTML格式文档。",
	};
}

export default function AgendaGeneratorPage() {
	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mb-6">
					<h1 className={HH_PAGE_TITLE}>活动议程生成器</h1>
					<p className={cn(HH_PAGE_SUB, "max-w-3xl")}>
						快速创建专业的活动议程文档，支持自定义活动信息、时间安排、角色分工和二维码管理，一键生成可打印的HTML格式文档。
					</p>
				</div>

				<AgendaGenerator />
			</div>
		</div>
	);
}

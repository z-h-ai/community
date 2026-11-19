import { FunctionalRolesDirectory } from "@/modules/public/functional-roles/components/FunctionalRolesDirectory";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/functional-roles/components/huahuo-roles";
import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "职能角色对接",
	description: "浏览所有社区组织的在任职能角色，快速找到对应负责人",
};

export default async function RolesPage() {
	// B19 花火迁移（工单 IMPL-R2-12）：画布 #FAFAF8 + 版心 1040px（值表 §1.1/§3，原 container max-w-6xl pt-16/24/28 玻璃壳退出）
	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<FunctionalRolesDirectory />
			</div>
		</div>
	);
}

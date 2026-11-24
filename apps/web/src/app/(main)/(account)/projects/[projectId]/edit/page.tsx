import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

import ProjectEditClient from "./edit-client";

/**
 * DEF-ACCOUNT-001（B3）：作品编辑页服务端会话门槛（写法对齐
 * /events/[eventId]/edit 的 EventEditGatePage）。
 *
 * 此前本页为纯客户端渲染，匿名访客直达编辑页壳，页面数据/表单结构
 * 在客户端 fetch 401 兜底前已暴露；middleware 保护表
 * （src/lib/route-protection.ts，DEF-SHELL-001 批次并入）与本页门
 * 此前不对称——events 编辑页有 in-page 门而 projects 编辑页没有。
 * 越权（非作者）写操作仍由 API 层 403 拦截，这里只挡匿名：
 * 登录用户流程不变。
 */
export default async function ProjectEditGatePage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return <ProjectEditClient />;
}

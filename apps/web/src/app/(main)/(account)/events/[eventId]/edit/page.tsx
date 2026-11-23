import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

import EventEditPage from "./edit-client";

/**
 * T-EV3-A11N-01：活动编辑页服务端会话门槛（写法对齐 /me/edit）。
 *
 * 此前本页为纯客户端渲染，匿名访客直达编辑表单，数据仅靠
 * GET /api/events/:id 的 401 兜底。越权（非组织者）仍由 API 层 403 拦截，
 * 这里只挡匿名：登录用户流程不变。
 */
export default async function EventEditGatePage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return <EventEditPage />;
}

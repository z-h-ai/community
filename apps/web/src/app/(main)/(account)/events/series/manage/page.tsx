import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

import EventSeriesManagePage from "./manage-client";

/**
 * T-EV3-A11N-02：系列管理页服务端会话门槛（写法对齐 T-EV3-A11N-01 的
 * create/edit/manage 门面）。
 *
 * 此前本页为纯客户端渲染，匿名访客可见管理页骨架与「创建系列」入口，
 * 数据仅靠 API 层 401 兜底。越权（非组织者）仍由 API 层 403 拦截，
 * 这里只挡匿名：登录用户流程不变。
 */
export default async function EventSeriesManageGatePage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return <EventSeriesManagePage />;
}

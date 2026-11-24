import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

import CreateEventSeriesPage from "./create-client";

/**
 * T-EV3-A11N-02：创建系列页服务端会话门槛（写法对齐 T-EV3-A11N-01 的
 * create/edit/manage 门面）。
 *
 * 此前本页为纯客户端渲染，匿名访客可见完整创建系列表单，且挂载即触发
 * useUserOrganizations 等需鉴权 fetch 全部 401。这里只挡匿名：
 * 登录用户流程不变，表单交互仍在 create-client 客户端组件内。
 */
export default async function CreateEventSeriesGatePage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return <CreateEventSeriesPage />;
}

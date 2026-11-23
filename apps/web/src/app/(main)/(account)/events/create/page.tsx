import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

import CreateEventPage from "./create-client";

/**
 * T-EV3-A11N-01：创建活动页服务端会话门槛。
 *
 * 写法对齐 /me/edit：server component 先 getSession()，匿名 redirect /auth/login。
 * 此前本页为纯客户端渲染，匿名访客可见完整创建表单（含发布按钮），且挂载即触发
 * 4 个需鉴权 fetch 全部 401 + 3 条 console error（集成 QV d511b8c 5b 缺口）。
 * 登录用户流程不变：表单交互仍在 create-client 客户端组件内。
 */
export default async function CreateEventGatePage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return <CreateEventPage />;
}

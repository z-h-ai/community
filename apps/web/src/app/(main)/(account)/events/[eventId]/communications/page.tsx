import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

import EventCommunicationsPage from "@/modules/account/events/components/EventCommunicationsPage";

/**
 * T-EV3-A11N-02：活动触达（communications）页服务端会话门槛。
 * 本页原为 server component 薄壳，直接在门面加 getSession/redirect，
 * 其余逻辑不动。越权（非组织者）仍由 API 层 403 拦截，这里只挡匿名。
 */
export default async function Page() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return <EventCommunicationsPage />;
}

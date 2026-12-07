import { getSession } from "@/modules/account/auth/lib/server";
import { redirect } from "next/navigation";
import { DraftsClient } from "./drafts-client";

export const metadata = {
	title: "草稿箱",
};

// HH-ITER-R1-A3：草稿箱——保存草稿的统一落地页（继续编辑/发布/删除）。
export default async function EventDraftsPage() {
	const session = await getSession();
	if (!session) {
		redirect("/auth/login?redirectTo=%2Fevents%2Fdrafts");
	}

	return <DraftsClient />;
}

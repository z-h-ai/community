import { BadgeManagementCenter } from "@account/admin/components/BadgeManagementCenter";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

export default async function BadgeManagementPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!hasPermission(session.user, AdminPermission.VIEW_BADGES)) {
		return redirect("/");
	}

	return <BadgeManagementCenter />;
}

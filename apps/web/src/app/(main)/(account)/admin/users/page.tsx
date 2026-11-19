import { UserManagementCenter } from "@account/admin/components/UserManagementCenter";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

export default async function UserManagementPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!hasPermission(session.user, AdminPermission.VIEW_USERS)) {
		return redirect("/");
	}

	return <UserManagementCenter />;
}

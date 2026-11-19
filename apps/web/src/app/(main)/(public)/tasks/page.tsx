import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { getSession } from "@shared/auth/lib/server";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/tasks/components/huahuo-tasks";
import { TasksTabs } from "@/modules/public/tasks/components/TasksTabs";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("tasks");

	return {
		title: t("meta.title"),
		description: t("meta.description"),
	};
}

export default async function TasksPage() {
	const session = await getSession();

	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<TasksTabs isAuthenticated={!!session?.user} />
			</div>
		</div>
	);
}

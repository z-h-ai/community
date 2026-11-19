"use client";

import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/tasks/components/huahuo-tasks";
import { CreateTask } from "@/modules/public/tasks/components/CreateTask";

export default function CreateTaskPage() {
	return (
		<>
			<MobilePageHeader title="发布任务" />
			<div className={HH_PAGE_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<CreateTask />
				</div>
			</div>
		</>
	);
}

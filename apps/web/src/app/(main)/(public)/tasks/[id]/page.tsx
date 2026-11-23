import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/tasks/components/huahuo-tasks";
import { TaskDetail } from "@/modules/public/tasks/components/TaskDetail";

// Enable ISR: Revalidate every 30 minutes for tasks
export const revalidate = 1800;

interface TaskDetailPageProps {
	params: Promise<{
		id: string;
	}>;
}

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
	const { id } = await params;

	return (
		<>
			<MobilePageHeader title="任务详情" />
			<div className={HH_PAGE_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<TaskDetail taskId={id} />
				</div>
			</div>
		</>
	);
}

import { db } from "@community/lib-server/database";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@account/events/components/huahuo-events";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { NotificationsMessageCenter } from "./NotificationsMessageCenter";

/**
 * P047 通知中心 · 花火化（工单 IMPL-R1-08）
 * - 页头改值表 `.page-head` 语言（.h1 30px/800 + 12px muted 计数行，Manrope 走
 *   font-brand，去掉旧 font-mono）；画布 HH_CANVAS + 版心 HH_PAGE_SHELL。
 * - 行为零变化：getSession 匿名 `redirect("/auth/login")` 守卫、db.notification
 *   直读（含 relatedUser include、orderBy desc、take 50）、未读计数逻辑全部原样。
 *   登录态内容无 DATABASE_URL 不可达（BLOCKED 登记，不造假数据）。
 */
export async function generateMetadata() {
	return {
		title: "消息中心",
		description: "查看和管理你的社区消息",
	};
}

export default async function NotificationsPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	const notifications = await db.notification.findMany({
		where: {
			userId: session.user.id,
		},
		include: {
			relatedUser: {
				select: {
					id: true,
					name: true,
					image: true,
					username: true,
				},
			},
		},
		orderBy: {
			createdAt: "desc",
		},
		take: 50,
	});

	const unreadCount = notifications.filter(
		(notification) => !notification.read,
	).length;

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mx-auto w-full max-w-3xl pb-20 md:pb-16">
					<div className="mb-5 flex flex-col justify-between gap-2 md:flex-row md:items-end">
						<div>
							<h1 className={HH_PAGE_TITLE}>消息中心</h1>
							<p className={HH_PAGE_SUB}>
								{unreadCount > 0
									? `${unreadCount} 未读`
									: "全部已读"}
							</p>
						</div>
					</div>

					<NotificationsMessageCenter
						userId={session.user.id}
						unreadCount={unreadCount}
						notifications={notifications.map((notification) => ({
							id: notification.id,
							type: notification.type,
							title: notification.title,
							content: notification.content,
							read: notification.read,
							readAt: notification.readAt?.toISOString() ?? null,
							actionUrl: notification.actionUrl,
							priority: notification.priority,
							createdAt: notification.createdAt.toISOString(),
							relatedUser: notification.relatedUser
								? {
										id: notification.relatedUser.id,
										name: notification.relatedUser.name,
										image: notification.relatedUser.image,
										username:
											notification.relatedUser.username,
									}
								: null,
						}))}
					/>
				</div>
			</div>
		</div>
	);
}

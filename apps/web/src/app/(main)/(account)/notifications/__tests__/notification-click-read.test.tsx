// @vitest-environment jsdom
import React from "react";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { NotificationsMessageCenter } from "../NotificationsMessageCenter";

/**
 * T-ACCT-V5-03 · ACCOUNT-011：无 actionUrl 的通知点击后不标记已读。
 *
 * D-诊断：handleNotificationSelect 在 `!notification.actionUrl` 分支
 * setSelectedNotification 后直接 return，POST /api/notifications/:id/read
 * 在分支之后永不执行 → 无跳转目标的通知永远保持未读、未读 badge 不降。
 *
 * 修复：把「未读则 POST :id/read」提到 actionUrl 分支之前，两分支共用。
 *
 * 验证方式：jsdom + react-dom/client 真实渲染（repository 无 RTL，vitest
 * node 环境默认无 DOM，此处按文件级 docblock 启用 jsdom），派发真实
 * click 事件驱动完整链路。Dialog mock 捕获 open prop 作为
 * setSelectedNotification 的观测点。
 */

const slots = vi.hoisted(() => ({
	dialogOpen: null as null | boolean,
	routerPush: vi.fn(),
}));

vi.mock("@community/lib-shared/utils", () => ({
	cn: (...args: unknown[]) => args.filter(Boolean).join(" "),
}));
vi.mock("@community/ui/ui/button", () => ({
	Button: (props: {
		children?: React.ReactNode;
		className?: string;
		title?: string;
	}) =>
		React.createElement(
			"button",
			{ className: props.className, title: props.title },
			props.children,
		),
}));
vi.mock("@community/ui/ui/dialog", () => ({
	Dialog: (props: { open: boolean; children?: React.ReactNode }) => {
		slots.dialogOpen = props.open;
		return React.createElement(React.Fragment, null, props.children);
	},
	DialogContent: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DialogDescription: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DialogFooter: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DialogHeader: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DialogTitle: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
}));
vi.mock("@community/ui/ui/dropdown-menu", () => ({
	DropdownMenu: ({ children }: { children?: React.ReactNode }) => children,
	DropdownMenuContent: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DropdownMenuItem: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DropdownMenuTrigger: ({ children }: { children?: React.ReactNode }) =>
		children,
}));
vi.mock("@community/ui/ui/tabs", () => ({
	Tabs: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	TabsContent: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	TabsList: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	TabsTrigger: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
}));
vi.mock("lucide-react", () => {
	const icon = () => null;
	return {
		BellIcon: icon,
		CheckIcon: icon,
		ChevronDownIcon: icon,
		ChevronUpIcon: icon,
		Clock3Icon: icon,
		HeartIcon: icon,
		MailIcon: icon,
		MegaphoneIcon: icon,
		MessageCircleIcon: icon,
		MoreVerticalIcon: icon,
		ShieldIcon: icon,
		SlidersHorizontalIcon: icon,
		StarIcon: icon,
		TicketIcon: icon,
		TrashIcon: icon,
		UserPlusIcon: icon,
		UsersIcon: icon,
	};
});
vi.mock("date-fns", () => ({
	formatDistanceToNow: () => "刚刚",
}));
vi.mock("date-fns/locale", () => ({
	zhCN: {},
}));
vi.mock("next/link", () => {
	const Link = (props: { href: string; children?: React.ReactNode }) =>
		React.createElement("a", { href: props.href }, props.children);
	return { Link, default: Link };
});
vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: slots.routerPush }),
}));
vi.mock("../NotificationActions", () => ({
	NotificationActions: ({ children }: { children?: React.ReactNode }) =>
		children,
}));

type Item = Parameters<
	typeof NotificationsMessageCenter
>[0]["notifications"][number];

const notif = (overrides: Partial<Item>): Item => ({
	id: "n-1",
	type: "USER_LIKED",
	title: "默认通知标题",
	content: "默认通知内容",
	read: false,
	readAt: null,
	actionUrl: null,
	priority: "NORMAL",
	createdAt: new Date("2026-11-01T10:00:00Z").toISOString(),
	relatedUser: null,
	...overrides,
});

const mount = async (props: {
	userId: string;
	notifications: Item[];
	unreadCount: number;
}) => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	let root: Root | null = null;
	await act(async () => {
		root = createRoot(container);
		root.render(<NotificationsMessageCenter {...props} />);
	});
	return {
		container,
		unmount: async () => {
			await act(async () => {
				root?.unmount();
			});
			container.remove();
		},
	};
};

const clickByText = async (
	container: HTMLElement,
	tag: string,
	text: string,
) => {
	// 通知行根元素带 cursor-pointer 类；取最内层匹配，避免点中外层 wrapper
	const targets = Array.from(
		container.querySelectorAll<HTMLElement>(tag),
	).filter(
		(el) =>
			(el.className.includes("cursor-pointer") || tag === "button") &&
			el.textContent?.includes(text),
	);
	const target = targets.at(-1);
	if (!target) {
		throw new Error(`element <${tag}> with text "${text}" not found`);
	}
	await act(async () => {
		target.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
	});
	return target;
};

describe("T-ACCT-V5-03 · ACCOUNT-011 通知点击标记已读", () => {
	let mockFetch: ReturnType<typeof vi.fn>;
	let openSpy: ReturnType<typeof vi.spyOn>;

	beforeAll(() => {
		globalThis.IS_REACT_ACT_ENVIRONMENT = true;
	});

	beforeEach(() => {
		mockFetch = vi.fn(async () => ({ ok: true }));
		vi.stubGlobal("fetch", mockFetch);
		slots.routerPush.mockReset();
		slots.dialogOpen = null;
		openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		openSpy.mockRestore();
		vi.restoreAllMocks();
	});

	it("无 actionUrl 未读通知点击：POST :id/read 发出，详情照常打开，不跳转", async () => {
		const { container, unmount } = await mount({
			userId: "u1",
			notifications: [
				notif({
					id: "p1x006-fix-1",
					title: "无跳转通知标题",
					actionUrl: null,
				}),
			],
			unreadCount: 1,
		});

		await clickByText(container, "div", "无跳转通知标题");

		expect(mockFetch).toHaveBeenCalledTimes(1);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/notifications/p1x006-fix-1/read",
			{
				method: "POST",
			},
		);
		// setSelectedNotification 仍被调（详情 dialog 照常打开）
		expect(slots.dialogOpen).toBe(true);
		expect(slots.routerPush).not.toHaveBeenCalled();
		expect(openSpy).not.toHaveBeenCalled();

		await unmount();
	});

	it("有内部 actionUrl 未读通知点击：POST 仍发出 + 路由跳转不回归", async () => {
		const { container, unmount } = await mount({
			userId: "u1",
			notifications: [
				notif({
					id: "n-inner",
					title: "内部跳转通知标题",
					actionUrl: "/events/42",
				}),
			],
			unreadCount: 1,
		});

		await clickByText(container, "div", "内部跳转通知标题");

		expect(mockFetch).toHaveBeenCalledWith(
			"/api/notifications/n-inner/read",
			{
				method: "POST",
			},
		);
		expect(slots.routerPush).toHaveBeenCalledWith("/events/42");
		expect(slots.dialogOpen).toBe(false);

		await unmount();
	});

	it("有外部 actionUrl 未读通知点击：POST 仍发出 + window.open 不回归", async () => {
		const { container, unmount } = await mount({
			userId: "u1",
			notifications: [
				notif({
					id: "n-ext",
					title: "外部跳转通知标题",
					actionUrl: "https://example.com/x",
				}),
			],
			unreadCount: 1,
		});

		await clickByText(container, "div", "外部跳转通知标题");

		expect(mockFetch).toHaveBeenCalledWith(
			"/api/notifications/n-ext/read",
			{
				method: "POST",
			},
		);
		expect(openSpy).toHaveBeenCalledWith(
			"https://example.com/x",
			"_blank",
			"noopener,noreferrer",
		);
		expect(slots.routerPush).not.toHaveBeenCalled();

		await unmount();
	});

	it("已读通知（无 actionUrl）点击：不重复 POST，详情照常打开", async () => {
		const { container, unmount } = await mount({
			userId: "u1",
			notifications: [
				notif({
					id: "n-read",
					title: "已读通知标题",
					read: true,
					actionUrl: null,
				}),
			],
			unreadCount: 0,
		});

		// 已读行收在历史区，需先展开
		await clickByText(container, "button", "查看历史消息");
		await clickByText(container, "div", "已读通知标题");

		expect(mockFetch).not.toHaveBeenCalled();
		expect(slots.dialogOpen).toBe(true);

		await unmount();
	});

	it("POST 失败：console.error 不阻塞 UI，详情照常打开（既有行为不回归）", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		mockFetch = vi.fn(async () => {
			throw new Error("network down");
		});
		vi.stubGlobal("fetch", mockFetch);

		const { container, unmount } = await mount({
			userId: "u1",
			notifications: [
				notif({
					id: "n-fail",
					title: "失败仍打开标题",
					actionUrl: null,
				}),
			],
			unreadCount: 1,
		});

		await clickByText(container, "div", "失败仍打开标题");

		expect(mockFetch).toHaveBeenCalledTimes(1);
		expect(slots.dialogOpen).toBe(true);
		expect(errSpy).toHaveBeenCalled();

		errSpy.mockRestore();
		await unmount();
	});
});

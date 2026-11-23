"use client";
import { cn } from "@community/lib-shared/utils";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MyTasks } from "./MyTasks";
import { TaskHall } from "./TaskHall";
import {
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_PAGE_TITLE,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
} from "./huahuo-tasks";

interface TasksTabsProps {
	isAuthenticated: boolean;
}

function MobileCreateButton() {
	return (
		<Link
			href="/tasks/create"
			className={cn(
				HH_BTN_PRIMARY,
				"fixed right-4 bottom-20 z-40 size-12 gap-0 rounded-full px-0 shadow-hh-lg md:hidden",
			)}
		>
			<PlusIcon className="h-5 w-5" />
		</Link>
	);
}

export function TasksTabs({ isAuthenticated }: TasksTabsProps) {
	const t = useTranslations("tasks");
	const tGlobal = useTranslations();
	const searchParams = useSearchParams();
	const router = useRouter();
	const pathname = usePathname();

	const resolveTab = (tabValue?: string | null) =>
		tabValue === "my" ? "my" : "all";

	const [activeTab, setActiveTab] = useState(
		resolveTab(searchParams?.get("tab")),
	);

	const handleTabChange = (value: string) => {
		setActiveTab(value);
		const params = new URLSearchParams(searchParams?.toString() || "");
		if (value === "all") {
			params.delete("tab");
		} else {
			params.set("tab", value);
		}
		const newURL = params.toString()
			? `${pathname}?${params.toString()}`
			: pathname;
		router.push(newURL);
	};

	useEffect(() => {
		setActiveTab(resolveTab(searchParams?.get("tab")));
	}, [searchParams]);

	if (!isAuthenticated) {
		return (
			<div className="w-full">
				{/* GAP-19：页头下距收敛为 .page-head 24px（原 mb-3/sm:mb-5 双档退出） */}
				<div className="mb-6 hidden lg:block">
					<h1 className={HH_PAGE_TITLE}>{t("title")}</h1>
				</div>
				<TaskHall />
				{/* <MobileCreateButton /> */}
			</div>
		);
	}

	return (
		<Tabs
			value={activeTab}
			onValueChange={handleTabChange}
			className="w-full"
		>
			{/* GAP-19：页头下距收敛为 .page-head 24px（原 mb-3/sm:mb-5 双档退出） */}
			<div className="mb-6 hidden flex-col gap-3 lg:flex md:flex-row md:items-end md:justify-between">
				<div className="flex items-center gap-3">
					<h1 className={HH_PAGE_TITLE}>{t("title")}</h1>
					<Link
						href="/tasks/create"
						className={cn(
							HH_BTN_PRIMARY,
							HH_BTN_SM,
							"hidden md:inline-flex",
						)}
					>
						<PlusIcon className="h-3.5 w-3.5" />
						发布任务
					</Link>
				</div>
				<TabsList
					className={cn(HH_TABS_LIST, "w-full max-w-sm md:w-auto")}
				>
					<TabsTrigger value="all" className={HH_TABS_TRIGGER}>
						{t("allTasks")}
					</TabsTrigger>
					<TabsTrigger value="my" className={HH_TABS_TRIGGER}>
						{t("myTasks.title")}
					</TabsTrigger>
				</TabsList>
			</div>

			{activeTab !== "all" && (
				<div className="mb-3 flex items-center justify-between rounded-full bg-hh-fill px-3 py-1.5 lg:hidden">
					<span className="text-sm font-medium text-hh-ink">
						{t("myTasks.title")}
					</span>
					<button
						type="button"
						onClick={() => handleTabChange("all")}
						className="text-sm font-medium text-hh-orange-d"
					>
						{tGlobal("mePage.viewAll")}
					</button>
				</div>
			)}

			<TabsContent value="all" className="mt-0">
				<TaskHall />
			</TabsContent>

			<TabsContent value="my" className="mt-0">
				<MyTasks />
			</TabsContent>

			{/* <MobileCreateButton /> */}
		</Tabs>
	);
}

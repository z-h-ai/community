"use client";

import { cn } from "@community/lib-shared/utils";
import { Tabs, TabsList, TabsTrigger } from "@community/ui/ui/tabs";
import type { PostChannel } from "@prisma/client";
import { POST_CHANNELS, type PostChannelKey } from "../lib/post-channels";
import { HH_TABS_LIST, HH_TABS_TRIGGER } from "./huahuo-posts";

interface PostChannelFilterProps {
	value?: PostChannel;
	onChange: (channel?: PostChannel) => void;
}

export function PostChannelFilter({ value, onChange }: PostChannelFilterProps) {
	return (
		<Tabs
			value={value || "ALL"}
			onValueChange={(v) =>
				onChange(v === "ALL" ? undefined : (v as PostChannel))
			}
		>
			{/* 值表 §10.4 `.seg/.tabs`：容器 surface + --shadow + 圆角 999（HH_TABS_LIST，原 glass-panel 白玻璃容器退出）；
				选中 = ink 底白字（C-05：selected≠primary，原 data-active 品牌渐变退出，渐变链变量本体未动） */}
			<TabsList
				className={cn(
					HH_TABS_LIST,
					"w-full justify-start gap-2 sm:flex-wrap",
				)}
			>
				<TabsTrigger
					value="ALL"
					className={cn(HH_TABS_TRIGGER, "shrink-0")}
				>
					全部
				</TabsTrigger>
				{(Object.keys(POST_CHANNELS) as PostChannelKey[]).map((key) => {
					const ch = POST_CHANNELS[key];
					const Icon = ch.icon;
					return (
						<TabsTrigger
							key={key}
							value={key}
							className={cn(HH_TABS_TRIGGER, "shrink-0")}
						>
							<Icon className={`h-3 w-3 ${ch.color}`} />
							{ch.label}
						</TabsTrigger>
					);
				})}
			</TabsList>
		</Tabs>
	);
}

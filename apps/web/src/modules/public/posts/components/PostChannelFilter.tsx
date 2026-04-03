"use client";

import { Tabs, TabsList, TabsTrigger } from "@community/ui/ui/tabs";
import type { PostChannel } from "@prisma/client";
import { POST_CHANNELS, type PostChannelKey } from "../lib/post-channels";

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
			<TabsList className="glass-panel w-full justify-start gap-2 overflow-x-auto rounded-[1.5rem] p-2 no-scrollbar sm:flex-wrap">
				<TabsTrigger
					value="ALL"
					className="shrink-0 rounded-full border border-transparent px-3 py-1.5 text-xs font-bold data-[state=active]:bg-linear-to-br data-[state=active]:from-[var(--brand-gradient-start)] data-[state=active]:to-[var(--brand-gradient-end)] data-[state=active]:text-white data-[state=inactive]:bg-transparent data-[state=inactive]:text-muted-foreground"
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
							className="shrink-0 rounded-full border border-transparent px-3 py-1.5 text-xs font-bold data-[state=active]:bg-linear-to-br data-[state=active]:from-[var(--brand-gradient-start)] data-[state=active]:to-[var(--brand-gradient-end)] data-[state=active]:text-white data-[state=inactive]:bg-transparent data-[state=inactive]:text-muted-foreground"
						>
							<Icon className={`mr-1 h-3 w-3 ${ch.color}`} />
							{ch.label}
						</TabsTrigger>
					);
				})}
			</TabsList>
		</Tabs>
	);
}

"use client";

import { Loader2, Search } from "lucide-react";
import { useState } from "react";

import { useParticipantSearch } from "@/features/event-submissions/hooks";
import type { UserSearchResult } from "@/features/event-submissions/types";
import { useDebounce } from "@/hooks/use-debounce";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Button } from "@community/ui/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@community/ui/ui/command";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@community/ui/ui/popover";
import { HH_SEARCH_TRIGGER } from "./huahuo-submissions";

interface UserSearchComboboxProps {
	eventId: string;
	scope?: "event" | "global";
	excludeIds?: string[];
	placeholder?: string;
	onSelect: (user: UserSearchResult) => void;
	triggerLabel?: string;
	disabled?: boolean;
}

export function UserSearchCombobox({
	eventId,
	scope = "event",
	excludeIds = [],
	onSelect,
	placeholder = "搜索用户...",
	triggerLabel = "搜索",
	disabled = false,
}: UserSearchComboboxProps) {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const debouncedQuery = useDebounce(query, 400);
	const { data, isLoading } = useParticipantSearch({
		eventId,
		query: debouncedQuery,
		scope,
		excludeIds,
		enabled: open,
	});

	const handleSelect = (user: UserSearchResult) => {
		onSelect(user);
		setOpen(false);
		setQuery("");
	};

	const handleOpenChange = (next: boolean) => {
		if (disabled) return;
		setOpen(next);
	};

	return (
		<Popover open={open} onOpenChange={handleOpenChange}>
			<PopoverTrigger asChild>
				<Button
					variant="ghost"
					role="combobox"
					aria-expanded={open}
					className={HH_SEARCH_TRIGGER}
					disabled={disabled}
				>
					<span className="flex min-w-0 items-center gap-2">
						<Search className="mr-0 size-4 shrink-0" />
						<span className="truncate">{triggerLabel}</span>
					</span>
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="overflow-hidden rounded-[16px] border-hh-line bg-hh-surface p-0 shadow-hh-lg"
			>
				{/* Disable client-side filtering; results are already filtered server-side */}
				<Command shouldFilter={false}>
					<div className="relative">
						<CommandInput
							placeholder={placeholder}
							value={query}
							onValueChange={setQuery}
						/>
						{isLoading && (
							<Loader2 className="absolute right-2 top-2 size-4 animate-spin text-hh-muted" />
						)}
					</div>
					<CommandList>
						{debouncedQuery.length < 2 && (
							<CommandEmpty>请输入至少两个字符</CommandEmpty>
						)}
						{debouncedQuery.length >= 2 &&
							!isLoading &&
							data?.length === 0 && (
								<CommandEmpty>未找到匹配的用户</CommandEmpty>
							)}
						<CommandGroup>
							{data?.map((user) => (
								<CommandItem
									key={user.id}
									value={
										[user.name, user.username, user.email]
											.filter(Boolean)
											.join(" ") || user.id
									}
									onSelect={() => handleSelect(user)}
								>
									<div className="flex items-center gap-3">
										<Avatar className="h-8 w-8">
											<AvatarImage
												src={user.image ?? undefined}
											/>
											<AvatarFallback>
												{user.name?.slice(0, 2) ?? "?"}
											</AvatarFallback>
										</Avatar>
										<div>
											<p className="text-sm font-semibold text-hh-ink">
												{user.name}
											</p>
											<p className="text-xs text-hh-muted">
												{user.username
													? `@${user.username}`
													: user.email}
											</p>
										</div>
									</div>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}

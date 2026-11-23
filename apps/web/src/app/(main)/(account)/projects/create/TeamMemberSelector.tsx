"use client";

import { HH_MUTED_TEXT_EMPTY } from "@/modules/public/projects/components/huahuo-projects";
import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Button } from "@community/ui/ui/button";
import { Label } from "@community/ui/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import {
	MemberSearchInput,
	type MemberSearchUser,
} from "@shared/components/MemberSearchInput";
import { UserPlus, X } from "lucide-react";
import { useState } from "react";

type User = MemberSearchUser;

interface TeamMember {
	user: User;
	role: "LEADER" | "MEMBER";
}

interface TeamMemberSelectorProps {
	selectedMembers: TeamMember[];
	onChange: (members: TeamMember[]) => void;
	currentUserId?: string; // 当前用户ID，避免选择自己
}

export function TeamMemberSelector({
	selectedMembers,
	onChange,
	currentUserId,
}: TeamMemberSelectorProps) {
	const [searchQuery, setSearchQuery] = useState("");

	// 添加团队成员
	const handleAddMember = (
		user: User,
		role: "LEADER" | "MEMBER" = "MEMBER",
	) => {
		const newMember: TeamMember = { user, role };
		onChange([...selectedMembers, newMember]);
		setSearchQuery("");
	};

	// 移除团队成员
	const handleRemoveMember = (userId: string) => {
		onChange(selectedMembers.filter((member) => member.user.id !== userId));
	};

	// 更新成员角色
	const handleRoleChange = (userId: string, newRole: "LEADER" | "MEMBER") => {
		onChange(
			selectedMembers.map((member) =>
				member.user.id === userId
					? { ...member, role: newRole }
					: member,
			),
		);
	};

	return (
		<div className="space-y-4">
			<div>
				<Label
					htmlFor="teamMemberSearch"
					className="text-sm font-medium text-hh-ink"
				>
					添加团队成员
				</Label>
				<p className={cn(HH_MUTED_TEXT_EMPTY, "mt-1")}>
					搜索已注册用户并添加为团队成员
				</p>
			</div>

			{/* 搜索框 */}
			<MemberSearchInput
				id="teamMemberSearch"
				value={searchQuery}
				onValueChange={setSearchQuery}
				onSelect={handleAddMember}
				placeholder="输入姓名、用户名或手机号搜索..."
				excludeUserIds={[
					...(currentUserId ? [currentUserId] : []),
					...selectedMembers.map((member) => member.user.id),
				]}
				dropdownClassName="z-20"
			/>

			{/* 已选择的团队成员列表 */}
			{selectedMembers.length > 0 && (
				<div className="space-y-3">
					<div className="text-sm font-medium text-hh-ink">
						团队成员 ({selectedMembers.length})
					</div>
					<div className="space-y-2">
						{selectedMembers.map((member) => (
							<div
								key={member.user.id}
								className="relative flex-col gap-3 rounded-[14px] border border-hh-line bg-hh-fill p-3 sm:flex sm:flex-row sm:items-center sm:justify-between"
							>
								{/* 移除按钮（D-7：悬停橙系，不用红） */}
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() =>
										handleRemoveMember(member.user.id)
									}
									className="absolute top-2 right-2 rounded-md border border-transparent text-hh-muted hover:bg-hh-orange-soft hover:text-hh-orange-d sm:relative sm:top-0 sm:right-0"
								>
									<X className="h-2 w-2" />
								</Button>
								<div className="flex items-start gap-3 sm:flex-1 sm:items-center">
									<Avatar className="mb-2 h-10 w-10 sm:mb-0 sm:h-8 sm:w-8">
										<AvatarImage src={member.user.image} />
										<AvatarFallback>
											{member.user.name[0]?.toUpperCase()}
										</AvatarFallback>
									</Avatar>
									<div className="min-w-0 flex-1 space-y-1">
										<div className="text-sm font-medium text-hh-ink">
											{member.user.name}
										</div>
										<div className="text-xs text-hh-muted">
											{member.user.username &&
												`@${member.user.username}`}
											{member.user.userRoleString && (
												<span
													className={
														member.user.username
															? " • "
															: ""
													}
												>
													{member.user.userRoleString}
												</span>
											)}
										</div>
									</div>
									{/* <Badge
										variant={
											member.role === "LEADER"
												? "default"
												: "secondary"
										}
									>
										{member.role === "LEADER"
											? "团队领导"
											: "团队成员"}
									</Badge> */}
								</div>

								<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 sm:border-hh-line sm:pl-4 sm:border-l">
									<div className="flex flex-col gap-1 sm:w-28">
										{/* 角色选择器 */}
										<Select
											value={member.role}
											onValueChange={(
												value: "LEADER" | "MEMBER",
											) =>
												handleRoleChange(
													member.user.id,
													value,
												)
											}
										>
											<SelectTrigger className="h-9 w-full rounded-[10px] sm:h-8">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="MEMBER">
													成员
												</SelectItem>
												<SelectItem value="LEADER">
													领导
												</SelectItem>
											</SelectContent>
										</Select>
									</div>
								</div>
							</div>
						))}
					</div>
				</div>
			)}

			{selectedMembers.length === 0 && (
				<div className="rounded-[24px] border border-hh-line border-dashed px-6 py-10 text-center text-hh-muted">
					<UserPlus className="mx-auto mb-2 h-8 w-8 text-hh-muted/50" />
					<p className="text-sm">还没有添加团队成员</p>
					<p className={cn(HH_MUTED_TEXT_EMPTY, "mt-1")}>
						搜索并添加已注册的用户作为团队成员
					</p>
				</div>
			)}
		</div>
	);
}

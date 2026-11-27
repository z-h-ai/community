"use client";

import {
	HH_AVATAR_LG,
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_PAGE_TITLE,
	HH_TAG,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	hhRarityTagClass,
} from "@/modules/public/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import type { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { InteractiveBadge } from "@community/ui/ui/interactive-badge";
import { TruncatedText } from "@community/ui/ui/truncated-text";
import { UserLevelBadges } from "@shared/level/components/LevelBadge";
import { builtInAvatarPath } from "@shared/lib/avatar-policy";
import {
	CalendarDays,
	Copy,
	ExternalLinkIcon,
	EyeIcon,
	GithubIcon,
	GlobeIcon,
	Star,
	Trophy,
	TwitterIcon,
	Users,
} from "lucide-react";
import { type ComponentProps, useCallback, useState } from "react";
import { toast } from "sonner";
import type { UserProfile } from "../types";
import { getImageUrl, getLifeStatusLabel } from "../types";

/**
 * T-ACCT-AVATAR-FALLBACK（G7）：头像加载失败回退的纯函数口径。
 * 当前已落在内置头像上时原样返回（内置头像自身 404 不再重试，防 onError 循环）；
 * 否则切到内置头像（与 UserAvatar 组件同款 builtInAvatarPath 口径）。
 */
export const avatarSrcOnError = (
	currentSrc: string,
	fallbackSrc: string,
): string => (currentSrc === fallbackSrc ? currentSrc : fallbackSrc);

/**
 * G7 头像渲染子组件：懒初始化 state（SSR/CSR 一致，无 hydration 抖动）；
 * onError + ref 挂载补查双保险（404 可能在 hydration 挂上 onError 前返回，
 * error 事件直接丢失——实测 dev 模式 error ~105ms）；guard 防循环。
 * 由调用方按 <user.id,user.image> 加 key 重挂载，等价「props 变化重置」，
 * 不用 effect 回写，避免 StrictMode 下挂载 effect 把 ref 的修正又改回失败 URL。
 */
function IdentityAvatar({ user }: { user: UserProfile }) {
	const fallbackAvatarSrc = builtInAvatarPath(user.id);
	const [avatarSrc, setAvatarSrc] = useState(() =>
		user.image
			? getImageUrl(user.image) || fallbackAvatarSrc
			: fallbackAvatarSrc,
	);
	const handleAvatarError = useCallback(() => {
		setAvatarSrc((current) => avatarSrcOnError(current, fallbackAvatarSrc));
	}, [fallbackAvatarSrc]);
	const avatarRef = useCallback(
		(node: HTMLImageElement | null) => {
			if (
				node &&
				node.complete &&
				node.naturalWidth === 0 &&
				avatarSrc !== fallbackAvatarSrc
			) {
				setAvatarSrc(fallbackAvatarSrc);
			}
		},
		[avatarSrc, fallbackAvatarSrc],
	);

	return (
		<img
			ref={avatarRef}
			src={avatarSrc}
			alt={user.name || "User"}
			onError={handleAvatarError}
			className={cn("rounded-full object-cover", HH_AVATAR_LG)}
		/>
	);
}

interface ProfileIdentityProps {
	user: UserProfile;
	currentUserId?: string;
	translations: {
		editProfile: string;
	};
}

export function ProfileIdentity({
	user,
	currentUserId,
	translations,
}: ProfileIdentityProps) {
	const skills = user.skills || [];
	const normalizedSkills = Array.isArray(skills)
		? skills.filter(
				(skill): skill is string =>
					typeof skill === "string" && skill.trim().length > 0,
			)
		: [];

	const copyToClipboard = useCallback((value: string, label: string) => {
		if (!value) return;
		if (typeof navigator === "undefined" || !navigator.clipboard) {
			toast.error(`复制${label}失败，请手动复制`);
			return;
		}
		navigator.clipboard
			.writeText(value)
			.then(() => toast.success(`${label}已复制`))
			.catch(() => toast.error(`复制${label}失败，请稍后重试`));
	}, []);

	const safeExternalUrl = useCallback((raw: string | null | undefined) => {
		if (!raw) return null;
		const trimmed = raw.trim();
		if (!trimmed) return null;
		const lower = trimmed.toLowerCase();
		if (
			lower.startsWith("javascript:") ||
			lower.startsWith("data:") ||
			lower.startsWith("vbscript:")
		) {
			return null;
		}
		try {
			const url = trimmed.includes("://")
				? new URL(trimmed)
				: new URL(`https://${trimmed}`);
			if (url.protocol !== "http:" && url.protocol !== "https:") {
				return null;
			}
			return url.toString();
		} catch {
			return null;
		}
	}, []);

	const githubUrl = safeExternalUrl(user.githubUrl);
	const twitterUrl = safeExternalUrl(user.twitterUrl);
	const websiteUrl = safeExternalUrl(user.websiteUrl);

	const ExpandableValueBadge = ({
		label,
		value,
		variant,
		className,
	}: {
		label: string;
		value: string;
		variant: ComponentProps<typeof Badge>["variant"];
		className?: string;
	}) => {
		const shouldExpand =
			value.length > 18 || value.includes("\n") || value.includes("\r");

		if (!shouldExpand) {
			return (
				<span
					className={cn(
						HH_TAG,
						"h-7 max-w-full text-[13px]",
						className,
					)}
					title={value}
				>
					<span className="truncate">{value}</span>
				</span>
			);
		}

		return (
			<Dialog>
				<DialogTrigger asChild>
					<span
						className={cn(
							HH_TAG,
							"h-7 cursor-pointer text-[13px]",
							className,
						)}
						title={value}
					>
						<span className="truncate">{value}</span>
					</span>
				</DialogTrigger>
				{/* MODAL-FIT-R1 展示类 → sm:max-w-md */}
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>{label}</DialogTitle>
					</DialogHeader>
					<div className="space-y-3">
						<p
							className="whitespace-pre-line break-words text-sm"
							style={{ overflowWrap: "anywhere" }}
						>
							{value}
						</p>
						<div className="flex justify-end">
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => copyToClipboard(value, label)}
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							>
								<Copy className="mr-2 h-4 w-4" />
								复制
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
		);
	};

	return (
		<div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
			{/* Avatar */}
			<div className="shrink-0">
				{/* G7：按 <user.id,user.image> 加 key，user 变化重挂载即重置 */}
				<IdentityAvatar
					key={`${user.id}:${user.image ?? ""}`}
					user={user}
				/>
			</div>

			{/* Basic info */}
			<div className="flex-1 text-center sm:text-left">
				{/* Desktop edit button */}
				{currentUserId === user.id && (
					<div className="hidden sm:flex justify-end mb-1">
						<a
							href="/me/edit"
							className="inline-flex h-8 items-center justify-center rounded-full border border-transparent bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-[box-shadow,background] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh-lg focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:outline-none"
						>
							{translations.editProfile}
						</a>
					</div>
				)}

				<h1 className={cn(HH_PAGE_TITLE, "mb-2")}>
					<span
						className="break-words"
						style={{ overflowWrap: "anywhere" }}
					>
						{user.name || "User"}
					</span>
				</h1>

				{/* User level badges */}
				<div className="mb-3 flex justify-center sm:justify-start">
					<UserLevelBadges user={user} size="md" />
				</div>

				<div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-3">
					{user.currentWorkOn && (
						<ExpandableValueBadge
							label="当前在做"
							value={user.currentWorkOn}
							variant="default"
							className={cn(
								HH_TAG_HOT,
								"h-7 max-w-[180px] text-[13px] sm:max-w-[250px] md:max-w-[350px] lg:max-w-[450px]",
							)}
						/>
					)}
					{user.userRoleString && (
						<ExpandableValueBadge
							label="用户角色"
							value={user.userRoleString}
							variant="secondary"
							className={cn(
								HH_TAG_MUTED,
								"h-7 max-w-[160px] text-[13px] sm:max-w-[200px] md:max-w-[250px] lg:max-w-[300px]",
							)}
						/>
					)}
					{user.gender && user.gender !== "NOT_SPECIFIED" && (
						<div className="flex items-center text-sm text-hh-muted">
							<Users className="h-4 w-4 mr-1" />
							{user.gender === "MALE"
								? "男"
								: user.gender === "FEMALE"
									? "女"
									: "其他"}
						</div>
					)}
					{user.region && (
						<div className="flex items-center text-sm text-hh-muted">
							<GlobeIcon className="h-4 w-4 mr-1" />
							<span
								className="max-w-[220px] truncate"
								title={user.region}
							>
								{user.region}
							</span>
						</div>
					)}
					{user.lifeStatus && (
						<span className={cn(HH_TAG_MUTED, "h-7 text-[13px]")}>
							{getLifeStatusLabel(user.lifeStatus)}
						</span>
					)}
				</div>

				{/* Inline meta: views + joinDate */}
				<div className="mb-3 flex items-center justify-center gap-3 font-brand text-xs text-hh-muted tabular-nums sm:justify-start">
					<span className="flex items-center gap-1">
						<EyeIcon className="h-3 w-3" />
						{user.profileViews} 浏览
					</span>
					{user.joinedAt && (
						<>
							<span className="h-3 w-px bg-hh-line" />
							<span className="flex items-center gap-1">
								<CalendarDays className="h-3 w-3" />
								{new Date(user.joinedAt).toLocaleDateString(
									"zh-CN",
									{ year: "numeric", month: "short" },
								)}{" "}
								加入
							</span>
						</>
					)}
				</div>

				{user.bio && (
					<div className="mb-4">
						<TruncatedText
							text={user.bio}
							maxLines={4}
							maxLength={180}
							className="text-center text-sm leading-[1.7] text-hh-muted sm:text-left"
						/>
					</div>
				)}

				{/* Skills */}
				{normalizedSkills.length > 0 && (
					<div className="mb-4">
						<div className="mb-2 flex items-center justify-center gap-2 text-sm text-hh-muted sm:justify-start">
							<Star className="h-4 w-4 text-hh-muted" />
							<span>技能</span>
						</div>
						<div className="flex flex-wrap gap-1 justify-center sm:justify-start">
							{normalizedSkills
								.slice(0, 5)
								.map((skill, index) => (
									<span
										key={index}
										className={cn(
											HH_TAG_MUTED,
											"max-w-[140px]",
										)}
										title={skill}
									>
										<span className="truncate">
											{skill}
										</span>
									</span>
								))}
							{normalizedSkills.length > 5 && (
								<Dialog>
									<DialogTrigger asChild>
										<span
											className={cn(
												HH_TAG_MUTED,
												"cursor-pointer transition-colors duration-200 ease-hh hover:bg-hh-orange-soft hover:text-hh-orange-d",
											)}
										>
											+{normalizedSkills.length - 5}
										</span>
									</DialogTrigger>
									{/* MODAL-FIT-R1 内容类（列表）→ sm:max-w-2xl */}
									<DialogContent className="sm:max-w-2xl">
										<DialogHeader>
											<DialogTitle>技能</DialogTitle>
										</DialogHeader>
										<div className="max-h-[50vh] overflow-auto">
											<div className="flex flex-wrap gap-2">
												{normalizedSkills.map(
													(skill, index) => (
														<span
															key={`${skill}-${index}`}
															className={cn(
																HH_TAG_MUTED,
																"max-w-[220px]",
															)}
															title={skill}
														>
															<span className="truncate">
																{skill}
															</span>
														</span>
													),
												)}
											</div>
										</div>
									</DialogContent>
								</Dialog>
							)}
						</div>
					</div>
				)}

				{/* Social links */}
				{(githubUrl || twitterUrl || websiteUrl) && (
					<div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
						{githubUrl && (
							<a
								href={githubUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="flex items-center text-sm text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-orange-d"
							>
								<GithubIcon className="h-4 w-4 mr-1" />
								GitHub
							</a>
						)}
						{twitterUrl && (
							<a
								href={twitterUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="flex items-center text-sm text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-orange-d"
							>
								<TwitterIcon className="h-4 w-4 mr-1" />
								Twitter
							</a>
						)}
						{websiteUrl && (
							<a
								href={websiteUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="flex items-center text-sm text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-orange-d"
							>
								<ExternalLinkIcon className="h-4 w-4 mr-1" />
								Website
							</a>
						)}
					</div>
				)}

				{/* Top Badges Display */}
				{user.userBadges && user.userBadges.length > 0 && (
					<div className="mt-4">
						<div className="flex flex-wrap gap-2 justify-center sm:justify-start">
							{user.userBadges
								.slice(0, 3)
								.map((userBadge: any) => {
									const badge = userBadge.badge;
									const dotClass = cn(
										"flex size-5 items-center justify-center rounded-full",
										hhRarityTagClass(badge.rarity)
											.split(" ")
											.filter((c) => c.startsWith("bg-"))
											.join(" "),
									);

									return (
										<InteractiveBadge
											key={userBadge.id}
											className="flex cursor-pointer items-center gap-1 rounded-[18px] border border-hh-line bg-hh-surface p-1.5 shadow-none transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh"
											scrollToTarget="achievements-section"
										>
											<div className={dotClass}>
												<Trophy className="h-3 w-3 text-hh-orange-d" />
											</div>
											<span className="text-xs font-medium text-hh-muted">
												{badge.name}
											</span>
										</InteractiveBadge>
									);
								})}
							{user.userBadges.length > 3 && (
								<InteractiveBadge
									className="flex cursor-pointer items-center gap-1 rounded-[18px] border border-hh-line bg-hh-fill p-1.5 shadow-none transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh"
									scrollToTarget="achievements-section"
								>
									<Trophy className="h-4 w-4 text-hh-muted" />
									<span className="text-xs text-hh-muted">
										+{user.userBadges.length - 3}
									</span>
								</InteractiveBadge>
							)}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

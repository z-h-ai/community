"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
} from "@/modules/public/profile/components/huahuo-profile";
import type { ProfileUser } from "@/modules/public/shared/components/UserSlideDeckUtils";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { UserFollowButton } from "@community/ui/ui/user-follow-button";
import { UserLikeButton } from "@community/ui/ui/user-like-button";
import { QrCodeIcon, Send, Share2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ProfileSlideModeLauncher } from "../ProfileSlideModeLauncher";
import type { UserProfile } from "../types";

interface ProfileActionsProps {
	user: UserProfile;
	currentUserId?: string;
	profileUser: ProfileUser;
	onShowQR: () => void;
}

export function ProfileActions({
	user,
	currentUserId,
	profileUser,
	onShowQR,
}: ProfileActionsProps) {
	const [isMobile, setIsMobile] = useState(false);
	const [isSendingCard, setIsSendingCard] = useState(false);
	const [scrolled, setScrolled] = useState(false);
	const isSelfProfile = currentUserId === user.id;
	const showFollowAction =
		!!currentUserId && !isSelfProfile && currentUserId !== user.id;
	const shouldShowMobileFloatingBar =
		isMobile && (showFollowAction || isSelfProfile || !currentUserId);
	const shouldShowSendCardBackButton = !currentUserId && !isSelfProfile;

	useEffect(() => {
		const checkMobile = () => setIsMobile(window.innerWidth <= 768);
		checkMobile();
		window.addEventListener("resize", checkMobile);
		return () => window.removeEventListener("resize", checkMobile);
	}, []);

	// T-SHELL-V31-05：常驻 TabBar（SH-M1）后 844 视口无空间同时容纳「常显条 +
	// 首卡标题完整」，条改为滚动后浮现（scrollY > 56 ≈ TopBar 高度），显示位
	// 置抬升至 TabBar 之上（与 MobileCTA/MobileBottomToolbar 同款公式）。
	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 56);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	const checkProfileComplete = () => {
		if (!currentUserId) return false;
		if (!user.name || !user.bio || !user.userRoleString) return false;
		return true;
	};

	const handleSendCard = async () => {
		if (!currentUserId) {
			const currentPath = window.location.pathname;
			window.location.href = `/auth/login?redirectTo=${encodeURIComponent(currentPath)}`;
			return;
		}
		if (!checkProfileComplete()) {
			toast.error("请先完善你的个人信息", {
				description: "需要填写姓名、个人简介和角色后才能发送名片",
				action: {
					label: "去完善",
					onClick: () => {
						window.location.href = `/me/edit?redirectAfterProfile=/u/${window.location.pathname.split("/").pop() || ""}`;
					},
				},
			});
			return;
		}
		setIsSendingCard(true);
		const profileUrl = `${window.location.origin}/u/${user.username}`;
		try {
			await navigator.clipboard.writeText(profileUrl);
			toast.success("名片链接已复制", {
				description: "可以粘贴分享给对方了",
			});
		} catch {
			toast.error("复制失败，请稍后重试");
		} finally {
			setIsSendingCard(false);
		}
	};

	const handleSendCardBack = async () => {
		if (!currentUserId) {
			const currentPath = window.location.pathname;
			const targetUsername = user.username;
			window.location.href = `/auth/login?redirectTo=${encodeURIComponent(currentPath)}&sendCardBack=true&targetUser=${targetUsername}`;
			return;
		}
		handleSendCard();
	};

	const handleShareProfile = useCallback(async () => {
		if (typeof window === "undefined" || !user.username) return;
		const profileUrl = `${window.location.origin}/u/${user.username}`;
		const shareTitle = user.name
			? `${user.name}的个人主页`
			: "智回个人主页";

		let shareError: unknown = null;
		if (typeof navigator !== "undefined" && navigator.share) {
			try {
				await navigator.share({ title: shareTitle, url: profileUrl });
			} catch (error) {
				if (
					!(error instanceof DOMException) ||
					error.name !== "AbortError"
				) {
					shareError = error;
				}
			}
		}
		try {
			if (typeof navigator !== "undefined" && navigator.clipboard) {
				await navigator.clipboard.writeText(profileUrl);
				toast.success("链接已复制，可直接分享给朋友");
			} else {
				window.prompt("复制链接", profileUrl);
				toast.success("请手动复制链接");
			}
		} catch {
			toast.error("复制失败，请稍后重试");
			return;
		}
		if (shareError) {
			toast.info("系统分享未成功，但链接已复制");
		}
	}, [user.name, user.username]);

	return (
		<>
			{/* Mobile share button - floating top right（V31-04：top-4→top-[81px]
			    与 ProfileHeader 吸顶圆徽同口径，避开 sticky TopBar 玻璃层 57px） */}
			<Button
				variant="ghost"
				size="icon"
				onClick={handleShareProfile}
				className="fixed top-[81px] right-4 z-50 size-12 rounded-full border border-transparent bg-hh-surface text-hh-ink shadow-hh transition-[background,box-shadow] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh-lg lg:hidden"
			>
				<Share2 className="h-5 w-5" />
			</Button>

			{/* Desktop Action buttons */}
			<div className="hidden sm:flex flex-col sm:flex-row items-center gap-3">
				<div className="flex gap-2 w-full sm:w-auto justify-center sm:justify-start">
					{currentUserId && currentUserId !== user.id && (
						<>
							<UserFollowButton
								userId={user.id}
								initialFollowed={user.isFollowed}
								isMutualFollow={user.isMutualFollow}
								isLoggedIn={!!currentUserId}
							/>
							<UserLikeButton
								userId={user.id}
								initialLiked={user.isLiked}
								isLoggedIn={!!currentUserId}
							/>
						</>
					)}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{isSelfProfile && (
						<Button
							variant="outline"
							size="sm"
							onClick={handleSendCard}
							disabled={isSendingCard}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<Send className="h-4 w-4" />
							发名片
						</Button>
					)}
					{isSelfProfile && user.username && (
						<Button
							variant="outline"
							size="sm"
							onClick={onShowQR}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<QrCodeIcon className="h-4 w-4" />
							二维码
						</Button>
					)}
					<Button
						variant="outline"
						size="sm"
						onClick={handleShareProfile}
						className={cn("hidden items-center lg:flex", HH_BTN_SM)}
					>
						<Share2 className="h-4 w-4" />
						分享
					</Button>
					<ProfileSlideModeLauncher user={profileUser} />
				</div>
			</div>

			{/* Mobile Action buttons */}
			<div className="flex sm:hidden flex-wrap items-center justify-center gap-2">
				{isSelfProfile && (
					<>
						<a
							href="/me/edit"
							className={cn(
								"inline-flex flex-1 items-center justify-center rounded-full border border-transparent bg-hh-surface font-semibold text-hh-ink shadow-hh transition-[box-shadow,background] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh-lg focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:outline-none",
								HH_BTN_SM,
							)}
						>
							编辑资料
						</a>
						<Button
							variant="outline"
							size="sm"
							onClick={handleSendCard}
							disabled={isSendingCard}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<Send className="h-4 w-4" />
							发名片
						</Button>
						{user.username && (
							<Button
								variant="outline"
								size="sm"
								onClick={onShowQR}
								className={cn("flex items-center", HH_BTN_SM)}
							>
								<QrCodeIcon className="h-4 w-4" />
								二维码
							</Button>
						)}
					</>
				)}
			</div>

			{/* Mobile Fixed Bottom Action Buttons（T-SHELL-V31-05 翻案 V31-02 AC-2：
			    常驻 TabBar（SH-M1）吃掉底部 73px 后，常显条与首卡标题在 844 视口
			    几何无解（抬升必压标题、下移必被 TabBar 盖），改为滚动后浮现 +
			    抬升至 TabBar 之上（calc(86px+safe-area)，与 MobileCTA 同款公式）；
			    配合页面 pb-32 保末屏） */}
			{shouldShowMobileFloatingBar && (
				// 页面容器 space-y-6 会给本条注入 24px margin（margin 参与 fixed
				// 定位，把盒子整体上推 24px），显式清零保证与 MobileCTA 同一净位
				<div
					style={{ marginBlock: 0 }}
					className={cn(
						"fixed inset-x-0 bottom-[calc(86px+env(safe-area-inset-bottom))] z-40 sm:hidden flex justify-center px-4",
						"transition-[transform,opacity] duration-300 ease-hh",
						scrolled
							? "translate-y-0 opacity-100"
							: "pointer-events-none translate-y-[120%] opacity-0",
					)}
				>
					<div className="flex w-full max-w-md flex-wrap items-center justify-center gap-3">
						{isSelfProfile ? (
							<>
								<Button
									variant="outline"
									size="sm"
									onClick={handleSendCard}
									disabled={isSendingCard}
									className={cn(
										HH_BTN_GHOST,
										"h-11 min-w-0 flex-1 rounded-full px-4 text-base shadow-hh-lg",
									)}
								>
									<Send className="h-4 w-4" />
									发名片
								</Button>
								{user.username && (
									<Button
										variant="outline"
										size="sm"
										onClick={onShowQR}
										className={cn(
											HH_BTN_GHOST,
											"h-11 min-w-0 flex-1 rounded-full px-4 text-base shadow-hh-lg",
										)}
									>
										<QrCodeIcon className="h-4 w-4" />
										二维码
									</Button>
								)}
							</>
						) : (
							<>
								{shouldShowSendCardBackButton ? (
									<Button
										variant="default"
										size="sm"
										onClick={handleSendCardBack}
										disabled={isSendingCard}
										className={cn(
											HH_BTN_PRIMARY,
											"h-11 min-w-0 flex-1 rounded-full px-4 text-base",
										)}
									>
										<Send className="h-4 w-4 mr-2" />
										回发名片
									</Button>
								) : (
									currentUserId && (
										<>
											<Button
												variant="outline"
												size="sm"
												onClick={handleSendCard}
												disabled={isSendingCard}
												className={cn(
													HH_BTN_GHOST,
													"h-11 min-w-0 flex-1 rounded-full px-4 text-base shadow-hh-lg",
												)}
											>
												<Send className="h-4 w-4" />
												回发名片
											</Button>
											{showFollowAction && (
												<UserFollowButton
													userId={user.id}
													initialFollowed={
														user.isFollowed
													}
													isMutualFollow={
														user.isMutualFollow
													}
													isLoggedIn={!!currentUserId}
													className="h-11 min-w-0 flex-1 rounded-full px-4 text-base shadow-hh-lg"
												/>
											)}
										</>
									)
								)}
							</>
						)}
					</div>
				</div>
			)}
		</>
	);
}

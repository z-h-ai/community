"use client";

/**
 * P028 授予勋章弹窗花火迁移（IMPL-R1-15）。
 * 视觉层：HH 对话框语言 + 稀有度标签四族（HH_RARITY_TAG，零彩虹）+ 选中态 =
 * 橙描边 + 橙浅底（单选语义，非分段选中，故用主色而非 ink）。
 * 写动作红线：「确认颁发」零点击；弹窗开→取消可取证。逻辑/数据流零变化。
 */

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { Textarea } from "@community/ui/ui/textarea";
import { Award, Crown, Star, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_TITLE,
	HH_FIELD,
	HH_MUTED_TEXT,
	HH_RARITY_TAG,
	HH_TAG_MUTED,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface BadgeData {
	id: string;
	name: string;
	description: string;
	rarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY";
	color?: string;
	isActive?: boolean;
}

interface UserBadgeAwardProps {
	userId: string;
	userName: string;
	trigger?: React.ReactNode;
}

const RARITY_ICON: Record<string, typeof Trophy> = {
	COMMON: Trophy,
	UNCOMMON: Star,
	RARE: Award,
	EPIC: Crown,
	LEGENDARY: Crown,
};

const RARITY_LABEL: Record<string, string> = {
	COMMON: "普通",
	UNCOMMON: "不凡",
	RARE: "稀有",
	EPIC: "史诗",
	LEGENDARY: "传说",
};

export function UserBadgeAward({
	userId,
	userName,
	trigger,
}: UserBadgeAwardProps) {
	const [isOpen, setIsOpen] = useState(false);
	const [badges, setBadges] = useState<BadgeData[]>([]);
	const [userBadges, setUserBadges] = useState<any[]>([]);
	const [loading, setLoading] = useState(false);
	const [selectedBadgeId, setSelectedBadgeId] = useState<string>("");
	const [reason, setReason] = useState("");

	useEffect(() => {
		if (isOpen) {
			fetchBadges();
			fetchUserBadges();
		}
	}, [isOpen, userId]);

	const fetchBadges = async () => {
		try {
			const response = await fetch("/api/super-admin/badges");
			if (response.ok) {
				const data = await response.json();
				setBadges(
					data.badges.filter(
						(badge: BadgeData) => badge.isActive !== false,
					),
				);
			}
		} catch (error) {
			console.error("Failed to fetch badges:", error);
		}
	};

	const fetchUserBadges = async () => {
		try {
			const response = await fetch(
				`/api/super-admin/users/${userId}/badges`,
			);
			if (response.ok) {
				const data = await response.json();
				setUserBadges(data.badges);
			}
		} catch (error) {
			console.error("Failed to fetch user badges:", error);
		}
	};

	const handleAward = async () => {
		if (!selectedBadgeId) {
			toast.error("请选择要颁发的勋章");
			return;
		}

		setLoading(true);
		try {
			const response = await fetch(
				`/api/super-admin/users/${userId}/badges`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						badgeId: selectedBadgeId,
						reason: reason.trim() || undefined,
					}),
				},
			);

			if (response.ok) {
				toast.success("勋章颁发成功！");
				setIsOpen(false);
				setSelectedBadgeId("");
				setReason("");
				fetchUserBadges();
			} else {
				const error = await response.json();
				toast.error(error.error || "颁发失败");
			}
		} catch (error) {
			console.error("Award badge error:", error);
			toast.error("颁发失败");
		} finally {
			setLoading(false);
		}
	};

	const getRarityInfo = (rarity: string) => {
		return {
			label: RARITY_LABEL[rarity] || RARITY_LABEL.COMMON,
			className: HH_RARITY_TAG[rarity] || HH_RARITY_TAG.COMMON,
			icon: RARITY_ICON[rarity] || Trophy,
		};
	};

	// 获取用户已拥有的勋章ID列表
	const userBadgeIds = userBadges.map((ub) => ub.badge?.id || ub.badgeId);

	return (
		<Dialog open={isOpen} onOpenChange={setIsOpen}>
			<DialogTrigger asChild>
				{trigger || (
					<Button size="sm" className={HH_DIALOG_ACTION}>
						<Award className="mr-1 h-4 w-4" />
						颁发勋章
					</Button>
				)}
			</DialogTrigger>
			{/* MODAL-FIT-R1：表单/选择列表类定档 2xl（已合规保留），纵向间距压缩降滚动 */}
			<DialogContent className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}>
				<DialogHeader>
					<DialogTitle className={HH_DIALOG_TITLE}>
						为 {userName} 颁发勋章
					</DialogTitle>
				</DialogHeader>

				<div className="space-y-6">
					{/* 用户已拥有的勋章 */}
					{userBadges.length > 0 && (
						<div>
							<h4 className={`mb-3 ${HH_FIELD}`}>已拥有的勋章</h4>
							<div className="flex flex-wrap gap-2">
								{userBadges.map((userBadge) => {
									const badge = userBadge.badge;
									const rarityInfo = getRarityInfo(
										badge.rarity,
									);
									const Icon = rarityInfo.icon;
									return (
										<span
											key={userBadge.id}
											className={rarityInfo.className}
										>
											<Icon className="h-3 w-3" />
											{badge.name}
										</span>
									);
								})}
							</div>
						</div>
					)}

					{/* 选择勋章 */}
					<div>
						<h4 className={`mb-3 ${HH_FIELD}`}>选择要颁发的勋章</h4>
						{/* MODAL-FIT-R1：勋章卡 sm 起两列，缩短内滚列表高度 */}
						<div className="grid max-h-64 gap-3 overflow-y-auto sm:grid-cols-2">
							{badges.map((badge) => {
								const rarityInfo = getRarityInfo(badge.rarity);
								const Icon = rarityInfo.icon;
								const isAwarded = userBadgeIds.includes(
									badge.id,
								);

								return (
									<div
										key={badge.id}
										className={cn(
											"cursor-pointer rounded-[14px] border p-3 transition-colors ease-hh",
											selectedBadgeId === badge.id
												? "border-hh-orange bg-hh-orange-soft"
												: "border-hh-line bg-hh-surface hover:bg-hh-fill",
											isAwarded &&
												"cursor-not-allowed opacity-50",
										)}
										onClick={() => {
											if (!isAwarded) {
												setSelectedBadgeId(badge.id);
											}
										}}
									>
										<div className="flex items-center justify-between">
											<div className="flex items-center space-x-3">
												<div className="shrink-0">
													<Icon className="h-6 w-6 text-hh-orange-d" />
												</div>
												<div>
													<div className="flex items-center space-x-2">
														<h5 className="text-sm font-semibold text-hh-ink">
															{badge.name}
														</h5>
														<span
															className={
																rarityInfo.className
															}
														>
															{rarityInfo.label}
														</span>
														{isAwarded && (
															<span
																className={
																	HH_TAG_MUTED
																}
															>
																已拥有
															</span>
														)}
													</div>
													<p
														className={`mt-1 ${HH_MUTED_TEXT}`}
													>
														{badge.description}
													</p>
												</div>
											</div>
											{selectedBadgeId === badge.id &&
												!isAwarded && (
													<div className="flex h-4 w-4 items-center justify-center rounded-full bg-hh-orange">
														<div className="h-2 w-2 rounded-full bg-hh-white" />
													</div>
												)}
										</div>
									</div>
								);
							})}
						</div>
					</div>

					{/* 颁发原因 */}
					<div>
						<label className={`mb-2 block ${HH_FIELD}`}>
							颁发原因 (可选)
						</label>
						<Textarea
							className={HH_TEXTAREA}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder="例如：在技术分享活动中表现突出"
							rows={3}
						/>
					</div>

					{/* 操作按钮（确认颁发 = 写动作，零点击） */}
					<div className="flex justify-end space-x-2">
						<Button
							className={HH_DIALOG_CANCEL}
							variant="outline"
							onClick={() => {
								setIsOpen(false);
								setSelectedBadgeId("");
								setReason("");
							}}
						>
							取消
						</Button>
						<Button
							className={HH_DIALOG_ACTION}
							onClick={handleAward}
							disabled={loading || !selectedBadgeId}
						>
							{loading ? "颁发中..." : "确认颁发"}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

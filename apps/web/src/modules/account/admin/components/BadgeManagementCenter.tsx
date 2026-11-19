"use client";

/**
 * P011 /admin/badges 花火迁移（IMPL-R1-15）。
 * 视觉层：画布 #FAFAF8 + 卡族 24px/line/surface + 标签四族（稀有度映射
 * HH_RARITY_TAG，零彩虹）+ 主 CTA 橙 + 空态虚线卡；D-7：删除等危险动作用
 * ghost 壳 + 橙深文字。逻辑/数据流零变化；删除写动作保留 confirm 闸门。
 */

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { Textarea } from "@community/ui/ui/textarea";
import {
	Award,
	Crown,
	Edit,
	ExternalLink,
	Info,
	Plus,
	Star,
	Trash2,
	Trophy,
	Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
	HH_BODY_TEXT,
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_LABEL,
	HH_CARD_SOFT,
	HH_CHECK_ACCENT,
	HH_EMPTY_ICON,
	HH_FIELD,
	HH_H3,
	HH_ICON_BOX_HOT,
	HH_ICON_BOX_INK,
	HH_ICON_BOX_SOFT,
	HH_INPUT,
	HH_MUTED_TEXT,
	HH_NOTICE,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_RARITY_TAG,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface BadgeData {
	id: string;
	name: string;
	description: string;
	icon?: string;
	color?: string;
	rarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY";
	isActive: boolean;
	isAutoAwarded: boolean;
	conditions?: any;
	awardedCount: number;
	createdAt: string;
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

export function BadgeManagementCenter() {
	const [badges, setBadges] = useState<BadgeData[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingBadge, setEditingBadge] = useState<BadgeData | null>(null);
	const [isCreating, setIsCreating] = useState(false);

	// 表单状态
	const [formData, setFormData] = useState({
		name: "",
		description: "",
		icon: "",
		color: "",
		rarity: "COMMON" as
			| "COMMON"
			| "UNCOMMON"
			| "RARE"
			| "EPIC"
			| "LEGENDARY",
		isActive: true,
		isAutoAwarded: false,
		conditions: "",
	});

	useEffect(() => {
		fetchBadges();
	}, []);

	const fetchBadges = async () => {
		try {
			const response = await fetch("/api/super-admin/badges");
			if (response.ok) {
				const data = await response.json();
				setBadges(data.badges);
			}
		} catch (error) {
			console.error("Failed to fetch badges:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		try {
			const url = editingBadge
				? `/api/super-admin/badges/${editingBadge.id}`
				: "/api/super-admin/badges";

			const method = editingBadge ? "PUT" : "POST";

			const response = await fetch(url, {
				method,
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					...formData,
					conditions: formData.conditions
						? JSON.parse(formData.conditions)
						: null,
				}),
			});

			if (response.ok) {
				resetForm();
				fetchBadges();
			}
		} catch (error) {
			console.error("Failed to save badge:", error);
		}
	};

	const handleDelete = async (badgeId: string) => {
		if (!confirm("确定要删除这个勋章吗？已颁发的勋章将保留。")) {
			return;
		}

		try {
			const response = await fetch(`/api/super-admin/badges/${badgeId}`, {
				method: "DELETE",
			});

			if (response.ok) {
				fetchBadges();
			}
		} catch (error) {
			console.error("Failed to delete badge:", error);
		}
	};

	const resetForm = () => {
		setFormData({
			name: "",
			description: "",
			icon: "",
			color: "",
			rarity: "COMMON" as
				| "COMMON"
				| "UNCOMMON"
				| "RARE"
				| "EPIC"
				| "LEGENDARY",
			isActive: true,
			isAutoAwarded: false,
			conditions: "",
		});
		setEditingBadge(null);
		setIsCreating(false);
	};

	const startEdit = (badge: BadgeData) => {
		setFormData({
			name: badge.name,
			description: badge.description,
			icon: badge.icon || "",
			color: badge.color || "",
			rarity: badge.rarity,
			isActive: badge.isActive,
			isAutoAwarded: badge.isAutoAwarded,
			conditions: badge.conditions
				? JSON.stringify(badge.conditions, null, 2)
				: "",
		});
		setEditingBadge(badge);
		setIsCreating(true);
	};

	const getRarityBadge = (rarity: string) => {
		const label = RARITY_LABEL[rarity] || RARITY_LABEL.COMMON;
		const Icon = RARITY_ICON[rarity] || Trophy;

		return (
			<span className={HH_RARITY_TAG[rarity] || HH_RARITY_TAG.COMMON}>
				<Icon className="h-3 w-3" />
				{label}
			</span>
		);
	};

	if (loading) {
		return (
			<div className={`${HH_CANVAS} space-y-6 p-6`}>
				<div className="space-y-4">
					<div className={`${HH_SKELETON_BAR} h-8 w-64`} />
					{[...Array(3)].map((_, i) => (
						<div key={i} className={`${HH_SKELETON_CARD} h-32`} />
					))}
				</div>
			</div>
		);
	}

	const stats = [
		{
			label: "总勋章数",
			value: badges.length,
			icon: Trophy,
			box: HH_ICON_BOX_HOT,
		},
		{
			label: "活跃勋章",
			value: badges.filter((b) => b.isActive).length,
			icon: Star,
			box: HH_ICON_BOX_SOFT,
		},
		{
			label: "自动颁发",
			value: badges.filter((b) => b.isAutoAwarded).length,
			icon: Award,
			box: HH_ICON_BOX_SOFT,
		},
		{
			label: "已颁发总数",
			value: badges.reduce((sum, b) => sum + b.awardedCount, 0),
			icon: Users,
			box: HH_ICON_BOX_INK,
		},
	];

	return (
		<div className={`${HH_CANVAS} space-y-6 p-6`}>
			{/* 页面标题 */}
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h1 className={HH_PAGE_TITLE}>勋章管理</h1>
					<p className={`mt-2 ${HH_PAGE_SUB}`}>管理社区勋章系统</p>
				</div>

				<Button
					className={HH_BTN_PRIMARY}
					onClick={() => setIsCreating(true)}
				>
					<Plus className="h-4 w-4" />
					创建勋章
				</Button>
			</div>

			{/* 操作提示（§7 提示条橙浅底橙深字） */}
			<div className={HH_NOTICE}>
				<div className="flex items-start space-x-3">
					<Info className="mt-0.5 h-5 w-5" />
					<div className="flex-1">
						<h3 className="mb-2 font-semibold">颁发勋章给成员</h3>
						<p className="mb-3">
							创建勋章后，你可以通过用户管理页面为社区成员手动颁发勋章，或者设置自动颁发条件让系统自动奖励符合条件的用户。
						</p>
						<Link href="/admin/users">
							<Button className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}>
								<Users className="h-4 w-4" />
								前往用户管理页面
								<ExternalLink className="ml-1 h-3 w-3" />
							</Button>
						</Link>
					</div>
				</div>
			</div>

			{/* 统计卡片 */}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-4">
				{stats.map((stat) => {
					const Icon = stat.icon;
					return (
						<div key={stat.label} className={HH_CARD}>
							<div className="flex items-center space-x-3">
								<span className={stat.box}>
									<Icon className="h-5 w-5" />
								</span>
								<div>
									<div className="text-2xl font-extrabold tracking-[-0.02em] text-hh-ink">
										{stat.value}
									</div>
									<div className={HH_MUTED_TEXT}>
										{stat.label}
									</div>
								</div>
							</div>
						</div>
					);
				})}
			</div>

			{/* 创建/编辑表单 */}
			{isCreating && (
				<div className={HH_CARD}>
					<h2 className={HH_H3}>
						{editingBadge ? "编辑勋章" : "创建新勋章"}
					</h2>
					<form onSubmit={handleSubmit} className="mt-4 space-y-4">
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<div>
								<label className={`mb-2 block ${HH_FIELD}`}>
									勋章名称
								</label>
								<Input
									className={HH_INPUT}
									value={formData.name}
									onChange={(e) =>
										setFormData({
											...formData,
											name: e.target.value,
										})
									}
									required
								/>
							</div>

							<div>
								<label className={`mb-2 block ${HH_FIELD}`}>
									稀有度
								</label>
								<select
									value={formData.rarity}
									onChange={(e) =>
										setFormData({
											...formData,
											rarity: e.target.value as any,
										})
									}
									className={cn(
										HH_INPUT,
										"appearance-none pr-8",
									)}
								>
									<option value="COMMON">普通</option>
									<option value="UNCOMMON">不凡</option>
									<option value="RARE">稀有</option>
									<option value="EPIC">史诗</option>
									<option value="LEGENDARY">传说</option>
								</select>
							</div>
						</div>

						<div>
							<label className={`mb-2 block ${HH_FIELD}`}>
								描述
							</label>
							<Textarea
								className={HH_TEXTAREA}
								value={formData.description}
								onChange={(e) =>
									setFormData({
										...formData,
										description: e.target.value,
									})
								}
								required
							/>
						</div>

						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<div>
								<label className={`mb-2 block ${HH_FIELD}`}>
									图标 (可选)
								</label>
								<Input
									className={HH_INPUT}
									value={formData.icon}
									onChange={(e) =>
										setFormData({
											...formData,
											icon: e.target.value,
										})
									}
									placeholder="图标名称或URL"
								/>
							</div>

							<div>
								<label className={`mb-2 block ${HH_FIELD}`}>
									颜色 (可选)
								</label>
								<Input
									className={HH_INPUT}
									value={formData.color}
									onChange={(e) =>
										setFormData({
											...formData,
											color: e.target.value,
										})
									}
									placeholder="#FF5722"
								/>
							</div>
						</div>

						<div className="space-y-2">
							<label className="flex items-center space-x-2">
								<input
									type="checkbox"
									className={HH_CHECK_ACCENT}
									checked={formData.isActive}
									onChange={(e) =>
										setFormData({
											...formData,
											isActive: e.target.checked,
										})
									}
								/>
								<span className={HH_BODY_TEXT}>启用勋章</span>
							</label>

							<label className="flex items-center space-x-2">
								<input
									type="checkbox"
									className={HH_CHECK_ACCENT}
									checked={formData.isAutoAwarded}
									onChange={(e) =>
										setFormData({
											...formData,
											isAutoAwarded: e.target.checked,
										})
									}
								/>
								<span className={HH_BODY_TEXT}>自动颁发</span>
							</label>
						</div>

						{formData.isAutoAwarded && (
							<div>
								<label className={`mb-2 block ${HH_FIELD}`}>
									自动颁发条件 (JSON格式)
								</label>
								<Textarea
									className={`${HH_TEXTAREA} font-mono text-sm`}
									value={formData.conditions}
									onChange={(e) =>
										setFormData({
											...formData,
											conditions: e.target.value,
										})
									}
									placeholder='{"contributionCount": 10, "eventAttendance": 5}'
								/>
							</div>
						)}

						<div className="flex space-x-2">
							<Button type="submit" className={HH_BTN_PRIMARY}>
								{editingBadge ? "更新勋章" : "创建勋章"}
							</Button>
							<Button
								type="button"
								className={HH_BTN_GHOST}
								onClick={resetForm}
							>
								取消
							</Button>
						</div>
					</form>
				</div>
			)}

			{/* 勋章列表（空态虚线卡） */}
			{badges.length === 0 ? (
				<div className={HH_CARD_DASHED}>
					<span className={HH_EMPTY_ICON}>
						<Trophy className="h-5 w-5" />
					</span>
					<p className={"mt-4 font-semibold text-hh-ink"}>暂无勋章</p>
					<p className={`mt-1 ${HH_MUTED_TEXT}`}>
						点击右上角「创建勋章」建立第一批社区勋章
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
					{badges.map((badge) => (
						<div key={badge.id} className={HH_CARD}>
							<div className="flex items-start justify-between gap-3">
								<div className="flex items-start space-x-3">
									<span className={HH_ICON_BOX_HOT}>
										<Trophy className="h-5 w-5" />
									</span>
									<div>
										<h3 className={HH_H3}>{badge.name}</h3>
										<p className={`mt-1 ${HH_MUTED_TEXT}`}>
											{badge.description}
										</p>
									</div>
								</div>
								<div className="flex flex-wrap items-center justify-end gap-2">
									{!badge.isActive && (
										<span className={HH_TAG_MUTED}>
											已停用
										</span>
									)}
									{badge.isAutoAwarded && (
										<span className={HH_TAG_SOFT}>
											自动
										</span>
									)}
									{getRarityBadge(badge.rarity)}
								</div>
							</div>

							<div className="mt-4 space-y-4">
								<div className="grid grid-cols-2 gap-4">
									<div className={HH_CARD_SOFT}>
										<div className={HH_CARD_LABEL}>
											已颁发
										</div>
										<div className="mt-1 font-semibold text-hh-orange-d">
											{badge.awardedCount} 次
										</div>
									</div>
									<div className={HH_CARD_SOFT}>
										<div className={HH_CARD_LABEL}>
											创建时间
										</div>
										<div
											className={`mt-1 ${HH_MUTED_TEXT}`}
										>
											{new Date(
												badge.createdAt,
											).toLocaleDateString("zh-CN")}
										</div>
									</div>
								</div>

								{badge.conditions && (
									<div>
										<div
											className={`mb-2 ${HH_CARD_LABEL}`}
										>
											自动颁发条件
										</div>
										<pre className="overflow-x-auto rounded-[14px] bg-hh-fill p-2.5 font-mono text-xs text-hh-muted">
											{JSON.stringify(
												badge.conditions,
												null,
												2,
											)}
										</pre>
									</div>
								)}

								<div className="flex space-x-2 border-t border-hh-line pt-4">
									<Button
										className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
										onClick={() => startEdit(badge)}
									>
										<Edit className="h-3.5 w-3.5" />
										编辑
									</Button>
									<Button
										className={`${HH_BTN_GHOST} ${HH_BTN_SM} ${HH_BTN_DANGER_TEXT}`}
										onClick={() => handleDelete(badge.id)}
									>
										<Trash2 className="h-3.5 w-3.5" />
										删除
									</Button>
								</div>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

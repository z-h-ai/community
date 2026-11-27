"use client";

import {
	HH_CARD,
	HH_CARD_DASHED,
	HH_H3,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_HOT,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@account/events/components/huahuo-events";
import { useSession } from "@community/lib-client/auth/client";
import { cn } from "@community/lib-shared/utils";
import { Alert, AlertDescription, AlertTitle } from "@community/ui/ui/alert";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { Progress } from "@community/ui/ui/progress";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { Textarea } from "@community/ui/ui/textarea";
import { format, formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	AlertCircle,
	Award,
	CheckCircle,
	Clock,
	Coins,
	FileText,
	History,
	Info,
	Plus,
	XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * P041 我的贡献 · ContributionDashboard 花火化（工单 IMPL-R1-08，
 * 取值 docs/design-system/rules/huahuo-derived-v1.md）
 *
 * - 统计卡：§10.2 `.card`（surface/1px line/24px）+ `.num` 30px/800（§2.2，
 *   数字走 Manrope font-brand）；标签 12px muted。
 * - 状态映射：PENDING → `.tag.warn`（#FFF4D6/#8A6400，唯一警示对）、APPROVED →
 *   `.tag.hot`（orange-soft/orange-d）、REJECTED → `.tag` muted——花火无红色系，
 *   旧 yellow/green/red 调色板零保留（零红红线）。
 * - 页头/申报按钮：.h1 + `.btn-primary` 橙胶囊（旧黑色 pill → 主 CTA 橙）。
 * - 内测提示：§10.3 `.notice` 橙浅底（D-7 橙，非红）。
 * - 标签页：§10.4 `.seg`（选中 ink 底白字）；空态 `.card.dashed`；进度条
 *   `.progress`（6px 槽 fill、橙填充，经 data-slot 作用域覆写，packages/ui 禁碰）。
 * - 行为零变化：取数/申报/表单校验/翻译键全部原样，统计仅当前用户口径不变。
 */

/** 值表 §10.7 `.work`：列表行卡 20px 圆角 + 可点卡 hover 抬升 */
const HH_LIST_ITEM =
	"overflow-hidden rounded-[20px] border border-hh-line bg-hh-surface shadow-hh transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §10.5 `.tag` 基类（页内复用声明） */
const HH_TAG_BASE =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §2.2 12px muted（meta 行） */
const HH_META = "text-xs leading-[1.6] font-brand text-hh-muted";

/** 值表 §10.3 `.field`：13px/700 label + 12px muted 说明 */
const HH_LABEL = "text-[13px] font-bold text-hh-ink";
const HH_HELP = "mb-2 text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3 输入控件：44px、圆角 14px、1px line、底 --bg；focus 橙边 + 橙环 */
const HH_FIELD_CONTROL =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg text-sm text-hh-ink focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15";
const HH_TEXTAREA_CONTROL =
	"rounded-[14px] border-hh-line bg-hh-bg text-sm leading-[1.6] text-hh-ink focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15";

/** 值表 §10.4 `.seg`：容器 + 触发器（选中 ink 底白字） */
const HH_TABS_LIST =
	"w-full overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh sm:w-fit";
const HH_TABS_TRIGGER =
	"flex-1 rounded-full border-transparent px-3.5 py-1.5 text-xs font-bold text-hh-muted shadow-none data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none sm:flex-none";

/** 值表 §10.1 `.btn-primary`：橙胶囊主 CTA（申报入口/提交） */
const HH_BTN_PRIMARY =
	"rounded-full border-transparent bg-none bg-hh-orange px-[18px] text-sm font-semibold text-hh-white shadow-hh-primary hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)]";
const HH_BTN_PRIMARY_SM =
	"h-8 rounded-full border-transparent bg-none bg-hh-orange px-3.5 text-[13px] font-bold text-hh-white shadow-hh-primary hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)]";

/** 值表 §10.1 `.btn-ghost`：取消/次操作 */
const HH_BTN_GHOST =
	"rounded-full border-transparent bg-hh-surface px-[18px] text-sm font-semibold text-hh-ink shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg";

/** 值表 §10.3 `.notice` + D-7：内测提示橙浅底 */
const HH_NOTICE_CARD = "rounded-[14px] border-hh-line bg-hh-orange-soft";

/** 值表 §10.2 `.num`：统计大数字（30px/800/Manrope） */
const HH_STAT_NUM =
	"font-brand text-3xl leading-[1.1] font-extrabold tracking-[-0.01em] text-hh-ink";

interface Contribution {
	id: string;
	type: string;
	category: string;
	description: string;
	cpValue: number;
	status: string;
	isAutomatic: boolean;
	sourceType?: string;
	sourceId?: string;
	evidence?: string;
	reviewNote?: string;
	reviewedBy?: string;
	reviewedAt?: string;
	createdAt: string;
	updatedAt: string;
	reviewer?: {
		id: string;
		name: string;
		image?: string;
	};
}

interface ContributionType {
	type: string;
	name: string;
	description: string;
	cpRange: string;
	defaultCp: number;
	category: string;
}

interface LevelInfo {
	currentLevel: number;
	nextLevel: number;
	currentLevelCp: number;
	nextLevelCp: number;
	progressPercent: number;
	levelName: string;
	nextLevelName: string;
}

/** 状态 → 花火三色标签（值表 §10.5，零红） */
const getStatusInfo = (t: any) => ({
	PENDING: {
		label: t("status.pending"),
		color: HH_TAG_WARN,
		icon: Clock,
	},
	APPROVED: {
		label: t("status.approved"),
		color: HH_TAG_HOT,
		icon: CheckCircle,
	},
	REJECTED: {
		label: t("status.rejected"),
		color: HH_TAG_MUTED,
		icon: XCircle,
	},
});

export function ContributionDashboard() {
	const { data: session } = useSession();
	const t = useTranslations("app.contributions");
	const [contributions, setContributions] = useState<Contribution[]>([]);
	const [contributionTypes, setContributionTypes] = useState<
		ContributionType[]
	>([]);
	const [levelInfo, setLevelInfo] = useState<LevelInfo | null>(null);
	const [totalCp, setTotalCp] = useState(0);
	const [loading, setLoading] = useState(true);
	const [isDialogOpen, setIsDialogOpen] = useState(false);

	// Form state
	const [formData, setFormData] = useState({
		type: "",
		category: "",
		description: "",
		requestedCp: 0,
		evidence: "",
	});

	// 获取贡献类型
	const fetchContributionTypes = async () => {
		try {
			const response = await fetch("/api/contributions/types");
			if (response.ok) {
				const data = await response.json();
				setContributionTypes(data.contributionTypes);
			}
		} catch (error) {
			console.error("获取贡献类型失败:", error);
		}
	};

	// 获取{t("contributionRecords")}
	const fetchContributions = async () => {
		try {
			setLoading(true);
			const response = await fetch("/api/contributions");
			if (response.ok) {
				const data = await response.json();
				setContributions(data.contributions || []);
				setLevelInfo(data.levelInfo);
				setTotalCp(data.totalCp || 0);
			}
		} catch (error) {
			console.error("获取贡献记录失败:", error);
		} finally {
			setLoading(false);
		}
	};

	// 提交贡献申报
	const handleSubmit = async () => {
		if (
			!formData.type ||
			!formData.category ||
			!formData.description ||
			formData.requestedCp <= 0
		) {
			toast.error(t("fillCompleteInfo"));
			return;
		}

		try {
			const response = await fetch("/api/contributions", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(formData),
			});

			if (response.ok) {
				toast.success(t("submitSuccess"));
				setIsDialogOpen(false);
				setFormData({
					type: "",
					category: "",
					description: "",
					requestedCp: 0,
					evidence: "",
				});
				fetchContributions();
			} else {
				const errorData = await response.json();
				toast.error(errorData.error || t("submitFailed"));
			}
		} catch (error) {
			console.error("提交贡献申报失败:", error);
			toast.error(t("networkError"));
		}
	};

	useEffect(() => {
		if (session?.user) {
			fetchContributionTypes();
			fetchContributions();
		}
	}, [session]);

	// 处理类型选择
	const handleTypeChange = (selectedType: string) => {
		const typeInfo = contributionTypes.find((t) => t.type === selectedType);
		if (typeInfo) {
			setFormData({
				...formData,
				type: selectedType,
				category: typeInfo.category,
				requestedCp: typeInfo.defaultCp, // 自动设置默认积分
			});
		}
	};

	// {t("contributionRecords")}列表项
	const ContributionListItem = ({
		contribution,
	}: { contribution: Contribution }) => {
		const statusInfo =
			getStatusInfo(t)[
				contribution.status as keyof ReturnType<typeof getStatusInfo>
			];
		const StatusIcon = statusInfo?.icon || AlertCircle;
		const typeInfo = contributionTypes.find(
			(t) => t.type === contribution.type,
		);

		return (
			<div className={HH_LIST_ITEM}>
				<div className="p-3">
					<div className="mb-2 flex items-start justify-between">
						<div className="min-w-0 flex-1">
							<div className="mb-1.5 flex flex-wrap items-center gap-1.5">
								<span
									className={cn(
										HH_TAG_BASE,
										statusInfo?.color || HH_TAG_MUTED,
									)}
								>
									<StatusIcon className="size-3" />
									{statusInfo?.label || contribution.status}
								</span>
								{contribution.isAutomatic && (
									<span
										className={cn(HH_TAG_BASE, HH_TAG_INK)}
									>
										{t("autoRecord")}
									</span>
								)}
								<span className={cn(HH_TAG_BASE, HH_TAG_MUTED)}>
									{contribution.category}
								</span>
							</div>
							<h3 className="mb-1 line-clamp-1 text-[15px] leading-[1.4] font-bold text-hh-ink">
								{typeInfo?.name || contribution.type}
							</h3>
							<p className="line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
								{contribution.description}
							</p>
						</div>
						<div className="ml-3 flex shrink-0 flex-col items-end gap-1">
							<div className="flex items-center gap-1 font-brand text-sm font-extrabold text-hh-ink">
								<Coins className="size-3.5 text-hh-orange" />
								<span>+{contribution.cpValue}</span>
							</div>
						</div>
					</div>

					{/* Meta info */}
					<div
						className={cn(
							HH_META,
							"mt-2 border-t border-hh-line pt-2",
						)}
					>
						{format(
							new Date(contribution.createdAt),
							"yyyy-MM-dd HH:mm",
						)}
						{contribution.reviewedAt && contribution.reviewer && (
							<span className="ml-2">
								· 审核于{" "}
								{formatDistanceToNow(
									new Date(contribution.reviewedAt),
									{ addSuffix: true, locale: zhCN },
								)}
							</span>
						)}
					</div>

					{/* 证据链接 */}
					{contribution.evidence && (
						<div className="mt-2 border-t border-hh-line pt-2">
							<div className="mb-1 text-[10px] text-hh-muted">
								证据链接
							</div>
							<a
								href={contribution.evidence}
								target="_blank"
								rel="noopener noreferrer"
								className="break-all text-xs text-hh-orange-d hover:underline"
							>
								{contribution.evidence}
							</a>
						</div>
					)}

					{/* 审核反馈 */}
					{contribution.reviewNote && (
						<div className="mt-2 border-t border-hh-line pt-2">
							<div className="mb-1 text-[10px] text-hh-muted">
								审核反馈
							</div>
							<div className="rounded-[14px] border border-hh-line bg-hh-fill p-2 text-xs leading-[1.6] text-hh-muted">
								{contribution.reviewNote}
							</div>
						</div>
					)}
				</div>
			</div>
		);
	};

	if (!session?.user) {
		return (
			<div className={cn(HH_CARD_DASHED, "py-14")}>
				<h1 className={cn(HH_H3, "mb-1")}>请先登录</h1>
				<p className={cn(HH_PAGE_SUB, "mx-auto max-w-md")}>
					您需要登录后才能查看{t("contributionRecords")}
				</p>
				<Button asChild className={cn(HH_BTN_PRIMARY, "mt-4")}>
					<a href="/auth/login">立即登录</a>
				</Button>
			</div>
		);
	}

	return (
		<div className="space-y-5">
			{/* 页头 */}
			<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
				<h1 className={HH_PAGE_TITLE}>{t("title")}</h1>
				<Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
					<DialogTrigger asChild>
						<Button
							className={cn(HH_BTN_PRIMARY, "w-full md:w-auto")}
						>
							<Plus className="size-3.5" />
							{t("declareContribution")}
						</Button>
					</DialogTrigger>
					<DialogContent className="max-h-[90vh] lg:max-h-[88vh] overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-6 shadow-hh-lg sm:max-w-2xl">
						<DialogHeader>
							<DialogTitle className="text-[22px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
								{t("declareContribution")}
							</DialogTitle>
							<DialogDescription className={HH_PAGE_SUB}>
								{t("dialogDescription")}
							</DialogDescription>
						</DialogHeader>
						{/* MODAL-FIT-R1 D2：短字段两列平铺（申请积分/证据链接并排，
							类型选择与详细描述长字段通栏）；字段顺序、校验、提交链路零变化 */}
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div className="sm:col-span-2">
								<Label htmlFor="type" className={HH_LABEL}>
									{t("contributionType")}
								</Label>
								<Select
									value={formData.type}
									onValueChange={handleTypeChange}
								>
									<SelectTrigger
										className={cn(
											HH_FIELD_CONTROL,
											"mt-2 w-full",
										)}
									>
										<SelectValue
											placeholder={t("selectType")}
										/>
									</SelectTrigger>
									<SelectContent className="rounded-[14px] border-hh-line bg-hh-surface shadow-hh-lg">
										{contributionTypes.map((type) => (
											<SelectItem
												key={type.type}
												value={type.type}
												className="rounded-[10px] text-sm text-hh-ink data-[highlighted]:bg-hh-fill"
											>
												<div>
													<div className="font-semibold">
														{type.name}
													</div>
													<div className="text-xs text-hh-muted">
														{type.description}{" "}
														(参考CP: {type.cpRange},
														默认: {type.defaultCp})
													</div>
												</div>
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="sm:col-span-2">
								<Label
									htmlFor="description"
									className={HH_LABEL}
								>
									详细描述
								</Label>
								<Textarea
									id="description"
									placeholder="详细描述您的贡献内容（至少10个字符）"
									value={formData.description}
									onChange={(e) =>
										setFormData({
											...formData,
											description: e.target.value,
										})
									}
									rows={4}
									className={cn(
										HH_TEXTAREA_CONTROL,
										"mt-2 min-h-24 resize-y",
									)}
								/>
							</div>
							<div>
								<Label
									htmlFor="requestedCp"
									className={HH_LABEL}
								>
									申请积分
								</Label>
								<div className={cn(HH_HELP, "mt-1")}>
									系统已根据贡献类型设置默认值，您可以根据实际贡献价值调整
								</div>
								<Input
									id="requestedCp"
									type="number"
									min="1"
									max="500"
									placeholder="根据贡献价值申请积分"
									value={formData.requestedCp || ""}
									onChange={(e) =>
										setFormData({
											...formData,
											requestedCp:
												Number.parseInt(
													e.target.value,
												) || 0,
										})
									}
									className={cn(HH_FIELD_CONTROL, "mt-2")}
								/>
							</div>
							<div>
								<Label htmlFor="evidence" className={HH_LABEL}>
									证据链接（可选）
								</Label>
								<Input
									id="evidence"
									placeholder="提供相关证据链接，如文章、作品、活动页面等"
									value={formData.evidence}
									onChange={(e) =>
										setFormData({
											...formData,
											evidence: e.target.value,
										})
									}
									className={cn(HH_FIELD_CONTROL, "mt-2")}
								/>
							</div>
						</div>
						<DialogFooter>
							<Button
								variant="outline"
								onClick={() => setIsDialogOpen(false)}
								className={HH_BTN_GHOST}
							>
								取消
							</Button>
							<Button
								onClick={handleSubmit}
								className={HH_BTN_PRIMARY}
							>
								提交申报
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>

			{/* 内测提示 */}
			<Alert className={HH_NOTICE_CARD}>
				<Info className="size-4 text-hh-orange-d" />
				<AlertTitle className="text-[13px] font-bold text-hh-orange-d">
					内测阶段
				</AlertTitle>
				<AlertDescription className="text-[13px] leading-[1.6] text-hh-orange-d/90">
					贡献积分系统目前处于内测阶段，功能仍在完善中。内测期间的积分数据将不会保留，正式上线后将重置所有积分记录。感谢您的参与和反馈！
				</AlertDescription>
			</Alert>

			{/* 统计卡片 · AC-D2：<sm 两列折行（2+1）防 min-content 溢出，≥sm 三列不变；
				卡片 min-w-0 允许 1fr 轨道收缩，长等级名走既有 truncate 优雅截断 */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
				<div className={cn(HH_CARD, "min-w-0 p-3 sm:p-6")}>
					<div className="mb-2 flex items-center justify-between">
						<span className="text-xs font-bold tracking-wide text-hh-muted uppercase">
							{t("totalPoints")}
						</span>
						<Coins className="size-4 text-hh-muted" />
					</div>
					<div className={HH_STAT_NUM}>{totalCp}</div>
					{levelInfo && (
						<p className={cn(HH_META, "mt-1 truncate")}>
							{t("currentLevel", {
								level: levelInfo.levelName,
							})}
						</p>
					)}
				</div>
				<div className={cn(HH_CARD, "min-w-0 p-3 sm:p-6")}>
					<div className="mb-2 flex items-center justify-between">
						<span className="text-xs font-bold tracking-wide text-hh-muted uppercase">
							{t("contributionRecords")}
						</span>
						<History className="size-4 text-hh-muted" />
					</div>
					<div className={HH_STAT_NUM}>{contributions.length}</div>
					<p className={cn(HH_META, "mt-1 truncate")}>
						{t("totalContributions")}
					</p>
				</div>
				<div className={cn(HH_CARD, "min-w-0 p-3 sm:p-6")}>
					<div className="mb-2 flex items-center justify-between">
						<span className="text-xs font-bold tracking-wide text-hh-muted uppercase">
							{t("levelProgress")}
						</span>
						<Award className="size-4 text-hh-muted" />
					</div>
					{levelInfo ? (
						<div>
							<div className={HH_STAT_NUM}>
								L{levelInfo.currentLevel}
							</div>
							{/* 值表 §10.9 `.progress`：6px 槽 fill、橙填充（data-slot 作用域覆写，共享件禁碰） */}
							<Progress
								value={levelInfo.progressPercent}
								className="mt-2 h-1.5 rounded-full bg-hh-fill [&_[data-slot=progress-indicator]]:bg-hh-orange"
							/>
							<p className={cn(HH_META, "mt-1 truncate")}>
								<span className="hidden sm:inline">
									距离{levelInfo.nextLevelName}还需{" "}
								</span>
								<span className="sm:hidden">还需 </span>
								{levelInfo.nextLevelCp -
									(levelInfo.currentLevelCp + totalCp)}{" "}
								积分
							</p>
						</div>
					) : (
						<div className={HH_STAT_NUM}>--</div>
					)}
				</div>
			</div>

			{/* {t("contributionRecords")}列表 */}
			<Tabs defaultValue="all" className="space-y-4">
				<TabsList className={HH_TABS_LIST}>
					<TabsTrigger value="all" className={HH_TABS_TRIGGER}>
						{t("tabs.all")}
					</TabsTrigger>
					<TabsTrigger value="PENDING" className={HH_TABS_TRIGGER}>
						{t("tabs.pending")}
					</TabsTrigger>
					<TabsTrigger value="APPROVED" className={HH_TABS_TRIGGER}>
						{t("tabs.approved")}
					</TabsTrigger>
					<TabsTrigger value="REJECTED" className={HH_TABS_TRIGGER}>
						{t("tabs.rejected")}
					</TabsTrigger>
				</TabsList>

				<TabsContent value="all" className="mt-0 space-y-3">
					{loading ? (
						<div className="space-y-3">
							{[1, 2, 3].map((i) => (
								<div
									key={i}
									className="rounded-[20px] border border-hh-line bg-hh-surface p-3"
								>
									<div className="animate-pulse space-y-2">
										<div className="flex items-start justify-between">
											<div className="flex-1 space-y-2">
												<div className="h-4 w-24 rounded bg-hh-fill" />
												<div className="h-3 w-48 rounded bg-hh-fill" />
											</div>
											<div className="h-5 w-12 rounded bg-hh-fill" />
										</div>
									</div>
								</div>
							))}
						</div>
					) : contributions.length > 0 ? (
						<div className="space-y-3">
							{contributions.map((contribution) => (
								<ContributionListItem
									key={contribution.id}
									contribution={contribution}
								/>
							))}
						</div>
					) : (
						<div className={HH_CARD_DASHED}>
							<History className="mx-auto mb-3 size-10 text-hh-muted" />
							<h3 className={cn(HH_H3, "mb-1")}>
								还没有{t("contributionRecords")}
							</h3>
							<p className={cn(HH_PAGE_SUB, "mx-auto max-w-md")}>
								开始为社区贡献，获取您的第一个贡献点吧
							</p>
							<Button
								onClick={() => setIsDialogOpen(true)}
								className={cn(HH_BTN_PRIMARY, "mt-4")}
							>
								<Plus className="size-3.5" />
								{t("declareContribution")}
							</Button>
						</div>
					)}
				</TabsContent>

				{["PENDING", "APPROVED", "REJECTED"].map((status) => (
					<TabsContent
						key={status}
						value={status}
						className="mt-0 space-y-3"
					>
						{contributions.filter((c) => c.status === status)
							.length > 0 ? (
							<div className="space-y-3">
								{contributions
									.filter((c) => c.status === status)
									.map((contribution) => (
										<ContributionListItem
											key={contribution.id}
											contribution={contribution}
										/>
									))}
							</div>
						) : (
							<div className={HH_CARD_DASHED}>
								<FileText className="mx-auto mb-3 size-10 text-hh-muted" />
								<h3 className={cn(HH_H3, "mb-1")}>
									{t("noRecordsInStatus")}
								</h3>
								<p className={HH_PAGE_SUB}>
									此状态下还没有贡献记录
								</p>
							</div>
						)}
					</TabsContent>
				))}
			</Tabs>
		</div>
	);
}

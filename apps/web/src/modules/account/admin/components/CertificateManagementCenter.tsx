"use client";

/**
 * P012 /admin/certificates 花火迁移（IMPL-R1-15）。
 * 视觉层：画布 #FAFAF8 + 表格容器 24px/line/surface（§11.1 表头 fill 底）+
 * 标签四族（奖级 GOLD→热橙 / SILVER→fill / 其余→弱）+ 主 CTA 橙 + 空态虚线卡；
 * D-7：删除为 ghost 壳 + 橙深文字。逻辑/数据流零变化；删除保留 confirm 闸门；
 * 颁发证书弹窗（写动作）确认按钮零点击取证。
 */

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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import { Textarea } from "@community/ui/ui/textarea";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	Calendar,
	AwardIcon as CertificateIcon,
	ExternalLink,
	Eye,
	Plus,
	Search,
	ShieldAlert,
	Trash2,
	Trophy,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED_SM,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_EMPTY_ICON,
	HH_FIELD,
	HH_H3,
	HH_ICON_BOX_HOT,
	HH_ICON_BOX_WARN,
	HH_INPUT,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SEARCH_INPUT,
	HH_SELECT_TRIGGER,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TABLE_ROW_HOVER,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface Certificate {
	id: string;
	awardedAt: string;
	reason: string | null;
	score: number | null;
	certificateUrl: string | null;
	certificateGenerated: boolean;
	project: {
		id: string;
		title: string;
		user: {
			id: string;
			name: string | null;
			username: string | null;
			image: string | null;
		};
	};
	award: {
		id: string;
		name: string;
		description: string;
		level: string;
		category: string;
	};
	event: {
		id: string;
		title: string;
	} | null;
	awarder: {
		id: string;
		name: string | null;
	};
}

interface Award {
	id: string;
	name: string;
	description: string;
	level: string;
	category: string;
}

// N1b：GET /api/super-admin/projects 返回扁平字段（userName/userId/userAvatar），
// 无嵌套 user 对象；user? 仅为历史嵌套结构的可选兜底，渲染一律扁平字段优先
interface Project {
	id: string;
	title: string;
	userName: string | null;
	userId?: string;
	user?: {
		id: string;
		name: string | null;
		username: string | null;
	};
}

// N1b：GET /api/super-admin/events 返回扁平行（id/title/type/status/startTime/
// organizerName 等 15 字段），组件仅消费 id/title
interface Event {
	id: string;
	title: string;
}

const NO_EVENT_VALUE = "__no_event__";

type CertificateCreateForm = {
	projectId: string;
	awardId: string;
	eventId?: string;
	reason: string;
	score: string;
};

export function CertificateManagementCenter() {
	const [certificates, setCertificates] = useState<Certificate[]>([]);
	const [awards, setAwards] = useState<Award[]>([]);
	const [projects, setProjects] = useState<Project[]>([]);
	const [events, setEvents] = useState<Event[]>([]);
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");
	const [filterLevel, setFilterLevel] = useState<string>("all");
	const [filterCategory, setFilterCategory] = useState<string>("all");
	const [filterGenerated, setFilterGenerated] = useState<string>("all");
	const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
	// 列表加载失败态：403 = 无权限（整页错误卡），其余 = 中性失败文案（FE-4 静默治理）
	const [listError, setListError] = useState<"forbidden" | "error" | null>(
		null,
	);

	// 创建证书表单状态
	const [createForm, setCreateForm] = useState<CertificateCreateForm>({
		projectId: "",
		awardId: "",
		eventId: undefined,
		reason: "",
		score: "",
	});

	useEffect(() => {
		fetchCertificates();
		fetchAwards();
		fetchProjects();
		fetchEvents();
	}, []);

	const fetchCertificates = async () => {
		try {
			setLoading(true);
			const response = await fetch("/api/super-admin/certificates");
			if (response.ok) {
				const data = await response.json();
				setCertificates(data.data || []);
				setListError(null);
			} else if (response.status === 403) {
				setListError("forbidden");
			} else {
				setListError("error");
			}
		} catch (error) {
			console.error("Failed to fetch certificates:", error);
			setListError("error");
		} finally {
			setLoading(false);
		}
	};

	const fetchAwards = async () => {
		try {
			// AD09-01（票E）：奖项下拉改用 award 表数据源。原 GET /api/badges 返回
			// badge 表（两表 id 交集为 0），POST /api/projects/:projectId/awards
			// 服务端校验 awardId ∈ award 表 → 此前颁发必 404。
			const response = await fetch("/api/super-admin/awards");
			if (response.ok) {
				const data = await response.json();
				setAwards(data.data || []);
			}
		} catch (error) {
			console.error("Failed to fetch awards:", error);
		}
	};

	const fetchProjects = async () => {
		try {
			const response = await fetch("/api/super-admin/projects");
			if (response.ok) {
				const data = await response.json();
				// N1（票I）：该端点返回裸数组（EventsManagement/ProjectsManagement
				// 均按裸数组消费），此前读 data.data → undefined → 作品下拉恒空。
				setProjects(data.data || data || []);
			}
		} catch (error) {
			console.error("Failed to fetch projects:", error);
		}
	};

	const fetchEvents = async () => {
		try {
			const response = await fetch("/api/super-admin/events");
			if (response.ok) {
				const data = await response.json();
				// N1（票I）：同 fetchProjects，裸数组端点兼容读法（活动下拉恒空同因）。
				setEvents(data.data || data || []);
			}
		} catch (error) {
			console.error("Failed to fetch events:", error);
		}
	};

	const handleCreateCertificate = async () => {
		try {
			const payload = {
				// 真实路由为 POST /api/projects/:projectId/awards，body.projectId 必填（SHELL-14）
				projectId: createForm.projectId,
				awardId: createForm.awardId,
				eventId:
					createForm.eventId && createForm.eventId !== NO_EVENT_VALUE
						? createForm.eventId
						: undefined,
				reason: createForm.reason || undefined,
				score: createForm.score
					? Number.parseFloat(createForm.score)
					: undefined,
			};

			const response = await fetch(
				`/api/projects/${createForm.projectId}/awards`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(payload),
				},
			);

			if (response.ok) {
				await fetchCertificates();
				setIsCreateDialogOpen(false);
				setCreateForm({
					projectId: "",
					awardId: "",
					eventId: undefined,
					reason: "",
					score: "",
				});
			} else {
				const error = await response.json();
				alert(`创建失败: ${error.error}`);
			}
		} catch (error) {
			console.error("Failed to create certificate:", error);
			alert("创建失败");
		}
	};

	const handleDeleteCertificate = async (certificateId: string) => {
		if (!confirm("确定要删除这个获奖证书吗？")) {
			return;
		}

		try {
			const response = await fetch(`/api/certificates/${certificateId}`, {
				method: "DELETE",
			});

			if (response.ok) {
				await fetchCertificates();
			} else {
				const error = await response.json();
				alert(`删除失败: ${error.error}`);
			}
		} catch (error) {
			console.error("Failed to delete certificate:", error);
			alert("删除失败");
		}
	};

	const filteredCertificates = certificates.filter((certificate) => {
		const matchesSearch =
			certificate.project.title
				.toLowerCase()
				.includes(searchTerm.toLowerCase()) ||
			certificate.project.user.name
				?.toLowerCase()
				.includes(searchTerm.toLowerCase()) ||
			certificate.award.name
				.toLowerCase()
				.includes(searchTerm.toLowerCase());

		const matchesLevel =
			filterLevel === "all" || certificate.award.level === filterLevel;
		const matchesCategory =
			filterCategory === "all" ||
			certificate.award.category === filterCategory;
		const matchesGenerated =
			filterGenerated === "all" ||
			(filterGenerated === "generated" &&
				certificate.certificateGenerated) ||
			(filterGenerated === "not_generated" &&
				!certificate.certificateGenerated);

		return (
			matchesSearch && matchesLevel && matchesCategory && matchesGenerated
		);
	});

	// 奖级 → 花火标签（标签四族派生：GOLD 热橙 / SILVER fill / 其余弱）。
	const getLevelTagClass = (level: string) => {
		switch (level) {
			case "GOLD":
				return HH_TAG_HOT;
			case "SILVER":
				return HH_TAG_SOFT;
			default:
				return HH_TAG_MUTED;
		}
	};

	// 奖项类别图标色（派生：竞赛/贡献类橙深字，其余 muted——零彩虹）。
	const getCategoryColor = (category: string) => {
		switch (category) {
			case "HACKATHON":
			case "CONTRIBUTION":
				return "text-hh-orange-d";
			default:
				return "text-hh-muted";
		}
	};

	if (loading) {
		return (
			<div className={`${HH_CANVAS} space-y-6 p-6`}>
				<div className="space-y-6">
					<div className={`${HH_SKELETON_BAR} h-8 w-64`} />
					<div className={`${HH_SKELETON_CARD} h-64`} />
				</div>
			</div>
		);
	}

	// 列表加载失败：整页错误卡（403 = 无权限明确态，其余 = 中性失败文案）
	if (listError) {
		const forbidden = listError === "forbidden";
		return (
			<div className={`${HH_CANVAS} space-y-6 p-6`}>
				<div className="space-y-6">
					<div>
						<h2 className={HH_PAGE_TITLE}>获奖证书管理</h2>
						<p className={`mt-2 ${HH_PAGE_SUB}`}>
							管理所有用户的获奖证书
						</p>
					</div>
					<div className={HH_CARD}>
						<span className={HH_ICON_BOX_WARN}>
							<ShieldAlert className="h-5 w-5" />
						</span>
						<h2 className="mt-3 text-base font-bold text-hh-ink">
							{forbidden ? "无权限访问" : "证书列表加载失败"}
						</h2>
						<p className="mt-1 text-[13px] text-hh-muted">
							{forbidden
								? "当前账号无证书管理权限，请联系超级管理员"
								: "证书列表加载失败，请稍后重试"}
						</p>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className={`${HH_CANVAS} space-y-6 p-6`}>
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h2 className={HH_PAGE_TITLE}>获奖证书管理</h2>
					<p className={`mt-2 ${HH_PAGE_SUB}`}>
						管理所有用户的获奖证书
					</p>
				</div>
				<Dialog
					open={isCreateDialogOpen}
					onOpenChange={setIsCreateDialogOpen}
				>
					<DialogTrigger asChild>
						<Button className={HH_BTN_PRIMARY}>
							<Plus className="h-4 w-4" />
							颁发证书
						</Button>
					</DialogTrigger>
					{/* MODAL-FIT-R1：表单类定档 2xl，覆盖 token 内 sm:max-w-lg */}
					<DialogContent
						className={`${HH_DIALOG_CONTENT} sm:max-w-2xl`}
					>
						<DialogHeader>
							<DialogTitle className={HH_DIALOG_TITLE}>
								颁发获奖证书
							</DialogTitle>
							<DialogDescription className={HH_DIALOG_DESC}>
								为作品颁发奖项和证书
							</DialogDescription>
						</DialogHeader>
						{/* MODAL-FIT-R1：短字段两列并排 + 间距压缩，降低 800 视口滚动 */}
						<div className="grid gap-3 py-4 sm:grid-cols-2">
							<div className="grid gap-2">
								<Label className={HH_FIELD} htmlFor="project">
									作品
								</Label>
								<Select
									value={createForm.projectId}
									onValueChange={(value) =>
										setCreateForm((prev) => ({
											...prev,
											projectId: value,
										}))
									}
								>
									<SelectTrigger
										className={HH_SELECT_TRIGGER}
									>
										<SelectValue placeholder="选择作品" />
									</SelectTrigger>
									<SelectContent>
										{projects.map((project) => (
											<SelectItem
												key={project.id}
												value={project.id}
											>
												{/* N1b：端点为扁平 userName，原 project.user.name
												    在裸数组进场后必 TypeError 崩整页 */}
												{project.title} -{" "}
												{project.userName ??
													project.user?.name ??
													project.user?.username ??
													project.userId}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="grid gap-2">
								<Label className={HH_FIELD} htmlFor="award">
									奖项
								</Label>
								<Select
									value={createForm.awardId}
									onValueChange={(value) =>
										setCreateForm((prev) => ({
											...prev,
											awardId: value,
										}))
									}
								>
									<SelectTrigger
										className={HH_SELECT_TRIGGER}
									>
										<SelectValue placeholder="选择奖项" />
									</SelectTrigger>
									<SelectContent>
										{awards.map((award) => (
											<SelectItem
												key={award.id}
												value={award.id}
											>
												{award.name} ({award.level})
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="grid gap-2 sm:col-span-2">
								<Label className={HH_FIELD} htmlFor="event">
									关联活动（可选）
								</Label>
								<Select
									value={createForm.eventId ?? undefined}
									onValueChange={(value) =>
										setCreateForm((prev) => ({
											...prev,
											eventId: value,
										}))
									}
								>
									<SelectTrigger
										className={HH_SELECT_TRIGGER}
									>
										<SelectValue placeholder="选择活动" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value={NO_EVENT_VALUE}>
											无关联活动
										</SelectItem>
										{events.map((event) => (
											<SelectItem
												key={event.id}
												value={event.id}
											>
												{event.title}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="grid gap-2 sm:col-span-2">
								<Label className={HH_FIELD} htmlFor="reason">
									获奖理由（可选）
								</Label>
								<Textarea
									id="reason"
									className={HH_TEXTAREA}
									placeholder="输入获奖理由..."
									value={createForm.reason}
									onChange={(e) =>
										setCreateForm((prev) => ({
											...prev,
											reason: e.target.value,
										}))
									}
								/>
							</div>
							<div className="grid gap-2">
								<Label className={HH_FIELD} htmlFor="score">
									评分（可选，0-10分）
								</Label>
								<Input
									id="score"
									type="number"
									min="0"
									max="10"
									step="0.1"
									className={HH_INPUT}
									placeholder="0.0"
									value={createForm.score}
									onChange={(e) =>
										setCreateForm((prev) => ({
											...prev,
											score: e.target.value,
										}))
									}
								/>
							</div>
						</div>
						<DialogFooter className="gap-2">
							<Button
								className={HH_DIALOG_ACTION}
								onClick={handleCreateCertificate}
								disabled={
									!createForm.projectId || !createForm.awardId
								}
							>
								颁发证书
							</Button>
							<Button
								className={HH_DIALOG_CANCEL}
								onClick={() => setIsCreateDialogOpen(false)}
							>
								取消
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>

			<div className={HH_CARD}>
				<div className="flex items-start justify-between gap-3">
					<div className="flex items-center space-x-2">
						<span className={HH_ICON_BOX_HOT}>
							<CertificateIcon className="h-5 w-5" />
						</span>
						<h2 className={HH_H3}>证书列表</h2>
					</div>
					<p className={HH_MUTED_TEXT}>
						总共 {certificates.length} 个证书，已生成{" "}
						{
							certificates.filter((c) => c.certificateGenerated)
								.length
						}{" "}
						个
					</p>
				</div>
				<div className="mt-4 space-y-4">
					{/* 搜索和筛选 */}
					<div className="flex flex-col gap-4 sm:flex-row">
						<div className="relative flex-1">
							<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-muted" />
							<Input
								placeholder="搜索作品、用户或奖项..."
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
								className={`${HH_SEARCH_INPUT} pl-9`}
							/>
						</div>
						{/* DARK-R1-ADMIN 票4：窄视口三个固定 120px 触发器放不下，
						    压到 min-content 仍溢出 41px → 允许换行 + 窄屏半宽（sm 起恢复 120px）。 */}
						<div className="flex flex-wrap gap-2">
							<Select
								value={filterLevel}
								onValueChange={setFilterLevel}
							>
								<SelectTrigger
									className={`${HH_SELECT_TRIGGER} h-11 w-[calc(50%-6px)] sm:w-[120px]`}
								>
									<SelectValue placeholder="奖项级别" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">
										所有级别
									</SelectItem>
									<SelectItem value="GOLD">金奖</SelectItem>
									<SelectItem value="SILVER">银奖</SelectItem>
									<SelectItem value="BRONZE">铜奖</SelectItem>
								</SelectContent>
							</Select>
							<Select
								value={filterCategory}
								onValueChange={setFilterCategory}
							>
								<SelectTrigger
									className={`${HH_SELECT_TRIGGER} h-11 w-[calc(50%-6px)] sm:w-[120px]`}
								>
									<SelectValue placeholder="奖项类别" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">
										所有类别
									</SelectItem>
									<SelectItem value="HACKATHON">
										黑客松
									</SelectItem>
									<SelectItem value="CONTRIBUTION">
										贡献
									</SelectItem>
									<SelectItem value="COMMUNITY">
										社区
									</SelectItem>
									<SelectItem value="SPECIAL">
										特殊
									</SelectItem>
								</SelectContent>
							</Select>
							<Select
								value={filterGenerated}
								onValueChange={setFilterGenerated}
							>
								<SelectTrigger
									className={`${HH_SELECT_TRIGGER} h-11 w-[calc(50%-6px)] sm:w-[120px]`}
								>
									<SelectValue placeholder="生成状态" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">全部</SelectItem>
									<SelectItem value="generated">
										已生成
									</SelectItem>
									<SelectItem value="not_generated">
										未生成
									</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>

					{/* 证书表格（§11.1 admin 表格语言） */}
					<div className={HH_TABLE_CONTAINER}>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className={HH_TABLE_HEAD}>
										作品信息
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										获奖用户
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										奖项
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										关联活动
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										颁发时间
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										证书状态
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										操作
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{filteredCertificates.map((certificate) => (
									<TableRow
										key={certificate.id}
										className={HH_TABLE_ROW_HOVER}
									>
										<TableCell className={HH_TABLE_CELL}>
											<div className="space-y-1">
												<div className="font-medium">
													{certificate.project.title}
												</div>
												<div className={HH_MUTED_TEXT}>
													{certificate.reason &&
														`获奖理由: ${certificate.reason}`}
													{certificate.score &&
														` | 评分: ${certificate.score}/10`}
												</div>
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="font-medium">
												{certificate.project.user
													.name ||
													certificate.project.user
														.username}
											</div>
											<div className={HH_MUTED_TEXT}>
												@
												{
													certificate.project.user
														.username
												}
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="space-y-1">
												<div className="flex items-center space-x-2">
													<Trophy
														className={`h-4 w-4 ${getCategoryColor(certificate.award.category)}`}
													/>
													<span className="font-medium">
														{certificate.award.name}
													</span>
												</div>
												<span
													className={getLevelTagClass(
														certificate.award.level,
													)}
												>
													{certificate.award.level}
												</span>
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											{certificate.event ? (
												<div className="flex items-center space-x-2">
													<Calendar className="h-4 w-4 text-hh-muted" />
													<span className="text-sm">
														{
															certificate.event
																.title
														}
													</span>
												</div>
											) : (
												<span
													className={`text-sm ${HH_MUTED_TEXT}`}
												>
													无关联活动
												</span>
											)}
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="text-sm">
												{format(
													new Date(
														certificate.awardedAt,
													),
													"yyyy-MM-dd HH:mm",
													{ locale: zhCN },
												)}
											</div>
											<div className={HH_MUTED_TEXT}>
												颁发者:{" "}
												{certificate.awarder.name}
											</div>
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											{certificate.certificateGenerated ? (
												<div className="flex items-center space-x-2">
													<span
														className={HH_TAG_HOT}
													>
														已生成
													</span>
													{certificate.certificateUrl && (
														<Button
															size="sm"
															variant="ghost"
															className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
															onClick={() =>
																window.open(
																	certificate.certificateUrl!,
																	"_blank",
																)
															}
														>
															<ExternalLink className="h-4 w-4" />
														</Button>
													)}
												</div>
											) : (
												<span className={HH_TAG_MUTED}>
													未生成
												</span>
											)}
										</TableCell>
										<TableCell className={HH_TABLE_CELL}>
											<div className="flex items-center space-x-1">
												<Button
													size="sm"
													variant="ghost"
													className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
													onClick={() =>
														window.open(
															`/certificates/${certificate.id}`,
															"_blank",
														)
													}
												>
													<Eye className="h-4 w-4" />
												</Button>
												<Button
													size="sm"
													variant="ghost"
													className={`${HH_BTN_GHOST} ${HH_BTN_SM} ${HH_BTN_DANGER_TEXT}`}
													onClick={() =>
														handleDeleteCertificate(
															certificate.id,
														)
													}
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											</div>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>

					{filteredCertificates.length === 0 && (
						<div className={HH_CARD_DASHED_SM}>
							<span className={HH_EMPTY_ICON}>
								<CertificateIcon className="h-5 w-5" />
							</span>
							<p className={`mt-3 ${HH_MUTED_TEXT}`}>
								没有找到符合条件的证书
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

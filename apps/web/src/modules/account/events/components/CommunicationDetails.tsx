"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_H3,
	HH_ROW,
	HH_ROW_MAIN,
	HH_TAG_MUTED,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Progress } from "@community/ui/ui/progress";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	CheckCircle,
	Clock,
	Download,
	Eye,
	Mail,
	MessageSquare,
	RotateCcw,
	Search,
	Send,
	Users,
	XCircle,
} from "lucide-react";
import { useState } from "react";

interface CommunicationRecord {
	id: string;
	recipientId: string;
	recipientEmail?: string;
	recipientPhone?: string;
	status: "PENDING" | "SENT" | "DELIVERED" | "READ" | "FAILED" | "CANCELLED";
	sentAt?: string;
	deliveredAt?: string;
	readAt?: string;
	errorMessage?: string;
	retryCount: number;
	recipient: {
		id: string;
		name: string;
		image?: string;
		username?: string;
		email?: string;
		phoneNumber?: string;
	};
}

interface CommunicationData {
	id: string;
	type: "EMAIL" | "SMS";
	subject: string;
	content: string;
	imageUrl?: string;
	status: "PENDING" | "SENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
	totalRecipients: number;
	sentCount: number;
	deliveredCount: number;
	failedCount: number;
	createdAt: string;
	sentAt?: string;
	sender: {
		id: string;
		name: string;
		image?: string;
	};
}

interface CommunicationDetailsProps {
	communication: CommunicationData;
	records: CommunicationRecord[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onRetry?: (communicationId: string) => Promise<void>;
}

export function CommunicationDetails({
	communication,
	records,
	open,
	onOpenChange,
	onRetry,
}: CommunicationDetailsProps) {
	const [searchTerm, setSearchTerm] = useState("");
	const [isRetrying, setIsRetrying] = useState(false);

	const filteredRecords = records.filter((record) => {
		const searchLower = searchTerm.toLowerCase();
		return (
			record.recipient.name.toLowerCase().includes(searchLower) ||
			record.recipient.email?.toLowerCase().includes(searchLower) ||
			record.recipient.username?.toLowerCase().includes(searchLower)
		);
	});

	const handleRetry = async () => {
		if (!onRetry) return;

		setIsRetrying(true);
		try {
			await onRetry(communication.id);
		} finally {
			setIsRetrying(false);
		}
	};

	const getStatusIcon = (status: CommunicationRecord["status"]) => {
		switch (status) {
			case "PENDING":
				return <Clock className="h-4 w-4" />;
			case "SENT":
				return <Send className="h-4 w-4" />;
			case "DELIVERED":
				return <CheckCircle className="h-4 w-4" />;
			case "READ":
				return <Eye className="h-4 w-4" />;
			case "FAILED":
				return <XCircle className="h-4 w-4 text-hh-orange-d" />;
			case "CANCELLED":
				return <XCircle className="h-4 w-4" />;
		}
	};

	const getStatusText = (status: CommunicationRecord["status"]) => {
		switch (status) {
			case "PENDING":
				return "待发送";
			case "SENT":
				return "已发送";
			case "DELIVERED":
				return "已送达";
			case "READ":
				return "已阅读";
			case "FAILED":
				return "发送失败";
			case "CANCELLED":
				return "已取消";
		}
	};

	const getStatusColor = (status: CommunicationRecord["status"]) => {
		return hhStatusTagClass(status);
	};

	const getRecordsByStatus = (status: CommunicationRecord["status"]) => {
		return filteredRecords.filter((record) => record.status === status);
	};

	const successRate =
		communication.totalRecipients > 0
			? Math.round(
					(communication.deliveredCount /
						communication.totalRecipients) *
						100,
				)
			: 0;

	const failedRecords = getRecordsByStatus("FAILED");
	const canRetry = failedRecords.length > 0 && onRetry;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* MODAL-FIT-R1：详情/记录列表 3xl 上限档；box flex-col + 正文滚动，
				header 与统计常驻，避免 80vh 截断无兜底滚动 */}
			<DialogContent className="flex max-h-[85vh] flex-col overflow-hidden rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-3xl lg:max-h-[88vh]">
				<DialogHeader>
					<div className="flex items-center space-x-3">
						{communication.type === "EMAIL" ? (
							<Mail className="h-6 w-6 text-hh-orange-d" />
						) : (
							<MessageSquare className="h-6 w-6 text-hh-orange-d" />
						)}
						<div>
							<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
								{communication.subject}
							</DialogTitle>
							<DialogDescription className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
								{communication.type === "EMAIL"
									? "邮件"
									: "短信"}
								通信详情 · 发送者：{communication.sender.name} ·
								{format(
									new Date(communication.createdAt),
									"yyyy年MM月dd日 HH:mm",
									{ locale: zhCN },
								)}
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				<div className="min-h-0 flex-1 space-y-6 overflow-y-auto">
					{/* 统计概览 */}
					<Card className={HH_CARD}>
						<CardHeader className="border-b-0 px-0 pb-3 pt-0">
							<div className="flex items-center justify-between">
								<CardTitle className={HH_H3}>
									发送统计
								</CardTitle>
								{canRetry && (
									<Button
										size="sm"
										variant="outline"
										onClick={handleRetry}
										disabled={isRetrying}
										className={cn(HH_BTN_GHOST, HH_BTN_SM)}
									>
										<RotateCcw className="mr-2 h-4 w-4" />
										{isRetrying
											? "重试中..."
											: `重试失败项 (${failedRecords.length})`}
									</Button>
								)}
							</div>
						</CardHeader>
						<CardContent className="px-0">
							<div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
								<div className="text-center">
									<div className="text-2xl font-bold text-hh-ink tabular-nums">
										{communication.totalRecipients}
									</div>
									<div className="text-sm text-hh-muted">
										总接收人
									</div>
								</div>
								<div className="text-center">
									<div className="text-2xl font-bold text-hh-ink tabular-nums">
										{communication.sentCount}
									</div>
									<div className="text-sm text-hh-muted">
										已发送
									</div>
								</div>
								<div className="text-center">
									<div className="text-2xl font-bold text-hh-ink tabular-nums">
										{communication.deliveredCount}
									</div>
									<div className="text-sm text-hh-muted">
										送达成功
									</div>
								</div>
								<div className="text-center">
									<div className="text-2xl font-bold text-hh-orange-d tabular-nums">
										{communication.failedCount}
									</div>
									<div className="text-sm text-hh-muted">
										发送失败
									</div>
								</div>
							</div>

							{/* 成功率 */}
							<div className="space-y-2">
								<div className="flex justify-between text-sm">
									<span>发送成功率</span>
									<span
										className={cn(
											"font-semibold tabular-nums",
											successRate >= 90
												? "text-hh-ink"
												: successRate >= 70
													? "text-hh-warn-text"
													: "text-hh-orange-d",
										)}
									>
										{successRate}%
									</span>
								</div>
								<Progress value={successRate} className="h-2" />
							</div>
						</CardContent>
					</Card>

					{/* 消息内容预览 */}
					<Card className={HH_CARD}>
						<CardHeader className="border-b-0 px-0 pb-3 pt-0">
							<CardTitle className={HH_H3}>消息内容</CardTitle>
						</CardHeader>
						<CardContent className="px-0">
							<div className="rounded-[14px] bg-hh-fill p-4">
								<div className="mb-2 font-semibold text-hh-ink">
									{communication.subject}
								</div>
								<div className="text-[13px] leading-[1.6] text-hh-muted whitespace-pre-wrap">
									{communication.content}
								</div>
								{communication.imageUrl && (
									<img
										src={communication.imageUrl}
										alt="提醒图片"
										className="mt-3 h-40 w-full rounded-[14px] border border-hh-line object-cover"
									/>
								)}
							</div>
						</CardContent>
					</Card>

					{/* 发送记录 */}
					<Card className={HH_CARD}>
						<CardHeader className="border-b-0 px-0 pb-3 pt-0">
							<div className="flex items-center justify-between gap-2">
								<CardTitle className={HH_H3}>
									发送记录
								</CardTitle>
								<div className="flex min-w-0 items-center space-x-2">
									<div className="relative min-w-0 flex-1 sm:max-w-64">
										<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-muted" />
										<Input
											placeholder="搜索用户..."
											value={searchTerm}
											onChange={(e) =>
												setSearchTerm(e.target.value)
											}
											className="w-full pl-10"
										/>
									</div>
									<Button
										size="sm"
										variant="outline"
										className={cn(
											HH_BTN_GHOST,
											HH_BTN_SM,
											"shrink-0",
										)}
									>
										<Download className="mr-2 h-4 w-4" />
										导出
									</Button>
								</div>
							</div>
						</CardHeader>
						<CardContent className="px-0">
							<Tabs defaultValue="all" className="w-full">
								<TabsList className="grid w-full grid-cols-6">
									<TabsTrigger
										value="all"
										className="text-xs"
									>
										全部 ({filteredRecords.length})
									</TabsTrigger>
									<TabsTrigger
										value="delivered"
										className="text-xs"
									>
										成功 (
										{getRecordsByStatus("DELIVERED").length}
										)
									</TabsTrigger>
									<TabsTrigger
										value="sent"
										className="text-xs"
									>
										已发送 (
										{getRecordsByStatus("SENT").length})
									</TabsTrigger>
									<TabsTrigger
										value="failed"
										className="text-xs"
									>
										失败 (
										{getRecordsByStatus("FAILED").length})
									</TabsTrigger>
									<TabsTrigger
										value="pending"
										className="text-xs"
									>
										待发送 (
										{getRecordsByStatus("PENDING").length})
									</TabsTrigger>
									<TabsTrigger
										value="read"
										className="text-xs"
									>
										已读 (
										{getRecordsByStatus("READ").length})
									</TabsTrigger>
								</TabsList>

								<div className="mt-4 max-h-96 overflow-y-auto">
									<TabsContent value="all">
										<RecordList records={filteredRecords} />
									</TabsContent>
									<TabsContent value="delivered">
										<RecordList
											records={getRecordsByStatus(
												"DELIVERED",
											)}
										/>
									</TabsContent>
									<TabsContent value="sent">
										<RecordList
											records={getRecordsByStatus("SENT")}
										/>
									</TabsContent>
									<TabsContent value="failed">
										<RecordList
											records={getRecordsByStatus(
												"FAILED",
											)}
										/>
									</TabsContent>
									<TabsContent value="pending">
										<RecordList
											records={getRecordsByStatus(
												"PENDING",
											)}
										/>
									</TabsContent>
									<TabsContent value="read">
										<RecordList
											records={getRecordsByStatus("READ")}
										/>
									</TabsContent>
								</div>
							</Tabs>
						</CardContent>
					</Card>
				</div>
			</DialogContent>
		</Dialog>
	);

	function RecordList({ records }: { records: CommunicationRecord[] }) {
		if (records.length === 0) {
			return (
				<div className="py-8 text-center text-[13px] leading-[1.6] text-hh-muted">
					<Users className="mx-auto mb-4 h-12 w-12 opacity-50" />
					<p>暂无记录</p>
				</div>
			);
		}

		return (
			<div className="space-y-2">
				{records.map((record) => (
					<div
						key={record.id}
						className={cn(
							HH_ROW,
							"ease-hh rounded-[14px] border border-hh-line bg-hh-surface px-3 transition-colors duration-200 hover:bg-hh-fill",
						)}
					>
						<div className="flex items-center space-x-3">
							<Avatar className="h-8 w-8">
								<AvatarImage src={record.recipient.image} />
								<AvatarFallback className="bg-hh-orange text-xs text-hh-white">
									{record.recipient.name.charAt(0)}
								</AvatarFallback>
							</Avatar>
							<div className="min-w-0">
								<div className="truncate text-[15px] font-semibold text-hh-ink">
									{record.recipient.name}
									{record.recipient.username && (
										<span className="ml-1 text-[13px] leading-[1.6] text-hh-muted">
											@{record.recipient.username}
										</span>
									)}
								</div>
								<div className="truncate text-[13px] leading-[1.6] text-hh-muted">
									{communication.type === "EMAIL"
										? record.recipientEmail
										: record.recipientPhone}
								</div>
							</div>
						</div>

						<div
							className={cn(
								HH_ROW_MAIN,
								"flex items-center justify-end space-x-3",
							)}
						>
							{record.retryCount > 0 && (
								<Badge
									variant="outline"
									className={HH_TAG_MUTED}
								>
									重试 {record.retryCount} 次
								</Badge>
							)}
							<Badge
								variant="outline"
								className={getStatusColor(record.status)}
							>
								{getStatusIcon(record.status)}
								<span className="ml-1">
									{getStatusText(record.status)}
								</span>
							</Badge>
							{record.sentAt && (
								<div className="min-w-0 text-[13px] leading-[1.6] text-hh-muted tabular-nums">
									{format(new Date(record.sentAt), "HH:mm", {
										locale: zhCN,
									})}
								</div>
							)}
						</div>

						{record.errorMessage && (
							<div
								className="ml-2 max-w-xs truncate text-[13px] leading-[1.6] text-hh-orange-d"
								title={record.errorMessage}
							>
								{record.errorMessage}
							</div>
						)}
					</div>
				))}
			</div>
		);
	}
}

"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_H3,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	CheckCircle,
	Clock,
	Mail,
	MessageSquare,
	RotateCcw,
	Send,
	Users,
	XCircle,
} from "lucide-react";
import { useState } from "react";

interface CommunicationRecord {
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
		username?: string;
	};
}

interface CommunicationHistoryProps {
	eventId: string;
	communications: CommunicationRecord[];
	canRetry?: boolean;
	onRetry?: (communicationId: string) => Promise<void>;
	onViewDetails?: (communication: CommunicationRecord) => void;
}

export function CommunicationHistory({
	eventId,
	communications,
	canRetry = false,
	onRetry,
	onViewDetails,
}: CommunicationHistoryProps) {
	const [retryingId, setRetryingId] = useState<string | null>(null);
	const [confirmRetry, setConfirmRetry] = useState<string | null>(null);

	const handleRetry = async (communicationId: string) => {
		if (!onRetry) return;

		setRetryingId(communicationId);
		try {
			await onRetry(communicationId);
		} finally {
			setRetryingId(null);
			setConfirmRetry(null);
		}
	};

	const getStatusIcon = (status: CommunicationRecord["status"]) => {
		switch (status) {
			case "PENDING":
				return <Clock className="h-4 w-4" />;
			case "SENDING":
				return <Send className="h-4 w-4 animate-pulse" />;
			case "COMPLETED":
				return <CheckCircle className="h-4 w-4" />;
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
			case "SENDING":
				return "发送中";
			case "COMPLETED":
				return "已完成";
			case "FAILED":
				return "发送失败";
			case "CANCELLED":
				return "已取消";
		}
	};

	const getStatusColor = (status: CommunicationRecord["status"]) => {
		return hhStatusTagClass(status);
	};

	const getSuccessRate = (comm: CommunicationRecord) => {
		if (comm.totalRecipients === 0) return 0;
		return Math.round((comm.deliveredCount / comm.totalRecipients) * 100);
	};

	if (communications.length === 0) {
		return (
			<Card className={HH_CARD_DASHED}>
				<CardContent className="p-0">
					<div className="flex flex-col items-center space-y-4">
						<div className="rounded-[12px] bg-hh-fill p-3">
							<MessageSquare className="h-8 w-8 text-hh-muted" />
						</div>
						<div>
							<h3 className={cn(HH_H3, "mb-1")}>暂无通信记录</h3>
							<p className="text-[13px] leading-[1.6] text-hh-muted">
								还没有向参与者发送过任何消息
							</p>
						</div>
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			{communications.map((comm) => (
				<Card
					key={comm.id}
					className={cn(
						HH_CARD,
						"ease-hh transition-[box-shadow] duration-[250ms] hover:shadow-hh-lg",
					)}
				>
					<CardHeader className="px-4 pb-3 md:px-6">
						<div className="flex items-start justify-between">
							<div className="flex items-start space-x-3">
								<div className="mt-1 flex-shrink-0">
									{comm.type === "EMAIL" ? (
										<Mail className="h-5 w-5 text-hh-orange-d" />
									) : (
										<MessageSquare className="h-5 w-5 text-hh-orange-d" />
									)}
								</div>
								<div className="min-w-0 flex-1">
									<div className="mb-1 flex items-center space-x-2">
										<CardTitle
											className={cn(HH_H3, "truncate")}
										>
											{comm.subject}
										</CardTitle>
										<Badge
											variant="outline"
											className={getStatusColor(
												comm.status,
											)}
										>
											{getStatusIcon(comm.status)}
											<span className="ml-1">
												{getStatusText(comm.status)}
											</span>
										</Badge>
									</div>
									<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
										由 {comm.sender.name} 发送于{" "}
										{format(
											new Date(comm.createdAt),
											"yyyy年MM月dd日 HH:mm",
											{ locale: zhCN },
										)}
									</CardDescription>
								</div>
							</div>
							<div className="flex items-center space-x-2">
								{canRetry &&
									comm.status === "FAILED" &&
									comm.failedCount > 0 && (
										<Button
											size="sm"
											variant="outline"
											onClick={() =>
												setConfirmRetry(comm.id)
											}
											disabled={retryingId === comm.id}
											className={cn(
												HH_BTN_GHOST,
												HH_BTN_SM,
											)}
										>
											<RotateCcw className="mr-1 h-3 w-3" />
											重试失败
										</Button>
									)}
								<Button
									size="sm"
									variant="ghost"
									onClick={() => onViewDetails?.(comm)}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									查看详情
								</Button>
							</div>
						</div>
					</CardHeader>
					<CardContent className="px-4 pt-0 md:px-6">
						<div className="space-y-3">
							{/* 内容预览 */}
							<div className="rounded-[14px] bg-hh-fill p-3 text-[13px] leading-[1.6] text-hh-muted">
								<p className="line-clamp-2 whitespace-pre-wrap">
									{comm.content}
								</p>
								{comm.imageUrl && (
									<img
										src={comm.imageUrl}
										alt="提醒图片"
										className="mt-2 h-20 w-full rounded-[12px] border border-hh-line object-cover"
									/>
								)}
							</div>

							{/* 发送统计 */}
							<div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
								<div className="flex items-center space-x-2">
									<Users className="h-4 w-4 text-hh-muted" />
									<div>
										<div className="font-semibold text-hh-ink tabular-nums">
											{comm.totalRecipients}
										</div>
										<div className="text-[13px] leading-[1.6] text-hh-muted">
											总接收人
										</div>
									</div>
								</div>
								<div className="flex items-center space-x-2">
									<Send className="h-4 w-4 text-hh-muted" />
									<div>
										<div className="font-semibold text-hh-ink tabular-nums">
											{comm.sentCount}
										</div>
										<div className="text-[13px] leading-[1.6] text-hh-muted">
											已发送
										</div>
									</div>
								</div>
								<div className="flex items-center space-x-2">
									<CheckCircle className="h-4 w-4 text-hh-muted" />
									<div>
										<div className="font-semibold text-hh-ink tabular-nums">
											{comm.deliveredCount}
										</div>
										<div className="text-[13px] leading-[1.6] text-hh-muted">
											送达成功
										</div>
									</div>
								</div>
								<div className="flex items-center space-x-2">
									<XCircle className="h-4 w-4 text-hh-orange-d" />
									<div>
										<div className="font-semibold text-hh-orange-d tabular-nums">
											{comm.failedCount}
										</div>
										<div className="text-[13px] leading-[1.6] text-hh-muted">
											发送失败
										</div>
									</div>
								</div>
							</div>

							{/* 成功率 */}
							{comm.status === "COMPLETED" && (
								<div className="flex items-center justify-between text-sm">
									<span className="text-hh-muted">
										发送成功率
									</span>
									<span
										className={cn(
											"font-semibold tabular-nums",
											getSuccessRate(comm) >= 90
												? "text-hh-ink"
												: getSuccessRate(comm) >= 70
													? "text-hh-warn-text"
													: "text-hh-orange-d",
										)}
									>
										{getSuccessRate(comm)}%
									</span>
								</div>
							)}

							{/* 发送时间 */}
							{comm.sentAt && (
								<div className="text-[13px] leading-[1.6] text-hh-muted tabular-nums">
									发送完成时间：
									{format(
										new Date(comm.sentAt),
										"yyyy年MM月dd日 HH:mm",
										{ locale: zhCN },
									)}
								</div>
							)}
						</div>
					</CardContent>
				</Card>
			))}

			{/* 重试确认对话框 */}
			<AlertDialog
				open={!!confirmRetry}
				onOpenChange={() => setConfirmRetry(null)}
			>
				<AlertDialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
					<AlertDialogHeader>
						<AlertDialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							确认重试发送
						</AlertDialogTitle>
						<AlertDialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							这将重新尝试发送失败的消息。确定要继续吗？
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>取消</AlertDialogCancel>
						<AlertDialogAction
							onClick={() =>
								confirmRetry && handleRetry(confirmRetry)
							}
							disabled={retryingId !== null}
						>
							{retryingId ? "重试中..." : "确认重试"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_NOTICE,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { Alert, AlertDescription, AlertTitle } from "@community/ui/ui/alert";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Card, CardContent, CardHeader } from "@community/ui/ui/card";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	AlertCircle,
	ArrowLeft,
	CheckCircle,
	Clock,
	MessageSquare,
	Send,
	XCircle,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CommunicationDetails } from "./CommunicationDetails";
import { CommunicationHistory } from "./CommunicationHistory";
import { SendCommunicationForm } from "./SendCommunicationForm";

interface Event {
	id: string;
	title: string;
	organizerId: string;
	_count: {
		registrations: number;
	};
}

interface CommunicationLimitInfo {
	canSend: boolean;
	remainingCount: number;
	totalUsed: number;
	maxAllowed: number;
}

interface CommunicationRecipient {
	userId: string;
	name: string;
	email: string | null;
	status: "APPROVED" | "PENDING";
	checkedIn: boolean;
	isSendableEmail: boolean;
}

type RecipientScope =
	| "ALL"
	| "APPROVED_ONLY"
	| "UNCHECKED_IN_ONLY"
	| "SELECTED";

interface CommunicationSendSummary {
	validRecipients: number;
	missingEmailCount: number;
	virtualEmailCount: number;
	unmatchedSelectedCount: number;
}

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

interface CommunicationDetailRecord {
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

interface EventCommunicationsPageProps {
	embedded?: boolean;
}

export default function EventCommunicationsPage({
	embedded = false,
}: EventCommunicationsPageProps = {}) {
	const params = useParams();
	const router = useRouter();
	const eventId = params.eventId as string;

	// State
	const [event, setEvent] = useState<Event | null>(null);
	const [limitInfo, setLimitInfo] = useState<CommunicationLimitInfo | null>(
		null,
	);
	const [communications, setCommunications] = useState<CommunicationRecord[]>(
		[],
	);
	const [recipients, setRecipients] = useState<CommunicationRecipient[]>([]);
	const [sendSummary, setSendSummary] =
		useState<CommunicationSendSummary | null>(null);
	const [selectedCommunication, setSelectedCommunication] =
		useState<CommunicationRecord | null>(null);
	const [communicationRecords, setCommunicationRecords] = useState<
		CommunicationDetailRecord[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [sending, setSending] = useState(false);
	const [detailsOpen, setDetailsOpen] = useState(false);

	// 加载初始数据
	useEffect(() => {
		const loadData = async () => {
			try {
				setLoading(true);

				// 并行加载活动信息、通信限制和通信历史
				const [eventRes, limitRes, commRes, recipientRes] =
					await Promise.all([
						fetch(`/api/events/${eventId}`),
						fetch(`/api/event-communications/${eventId}/limit`),
						fetch(`/api/event-communications/${eventId}`),
						fetch(
							`/api/event-communications/${eventId}/recipients`,
						),
					]);

				if (!eventRes.ok) {
					if (eventRes.status === 404) {
						toast.error("活动不存在");
						router.push("/dashboard/events");
						return;
					}
					if (eventRes.status === 403) {
						toast.error("您没有权限管理该活动的通信功能");
						router.back();
						return;
					}
					throw new Error("加载活动信息失败");
				}

				const [eventData, limitData, commData, recipientData] =
					await Promise.all([
						eventRes.json(),
						limitRes.json(),
						commRes.json(),
						recipientRes.json(),
					]);

				setEvent(eventData.data);
				setLimitInfo(limitData.data);
				setCommunications(commData.data.communications || []);
				setRecipients(recipientData.data?.recipients || []);
			} catch (error) {
				console.error("加载数据失败:", error);
				toast.error("加载数据失败，请重试");
			} finally {
				setLoading(false);
			}
		};

		if (eventId) {
			loadData();
		}
	}, [eventId, router]);

	// 发送通信
	const handleSendCommunication = async (data: {
		type: "EMAIL";
		subject: string;
		content: string;
		imageUrl?: string;
		recipientScope: RecipientScope;
		selectedRecipientIds?: string[];
	}) => {
		try {
			setSending(true);

			const response = await fetch(
				`/api/event-communications/${eventId}/send`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				},
			);

			const result = await response.json();

			if (!response.ok) {
				throw new Error(result.error || "发送失败");
			}

			const stats = result.stats || {};
			const missingEmailCount =
				typeof stats.missingEmailCount === "number"
					? stats.missingEmailCount
					: 0;
			const virtualEmailCount =
				typeof stats.virtualEmailCount === "number"
					? stats.virtualEmailCount
					: 0;
			const unmatchedSelectedCount =
				typeof stats.unmatchedSelectedCount === "number"
					? stats.unmatchedSelectedCount
					: 0;
			const validRecipients =
				typeof stats.validRecipients === "number"
					? stats.validRecipients
					: 0;

			setSendSummary({
				validRecipients,
				missingEmailCount,
				virtualEmailCount,
				unmatchedSelectedCount,
			});

			toast.success(`提醒发送已启动，预计实际通知 ${validRecipients} 人`);

			const skippedByEmail = missingEmailCount + virtualEmailCount;
			if (skippedByEmail > 0) {
				toast.info(
					`有 ${skippedByEmail} 人因邮箱未填写或无效被跳过（未填写 ${missingEmailCount} 人，虚拟邮箱 ${virtualEmailCount} 人）`,
				);
			}
			if (unmatchedSelectedCount > 0) {
				toast.info(
					`有 ${unmatchedSelectedCount} 位手动选择参与者不在可发送名单中，已自动跳过`,
				);
			}
			if (result.warning) {
				toast.warning(result.warning);
			}

			// 刷新限制信息和通信历史
			const [limitRes, commRes, recipientRes] = await Promise.all([
				fetch(`/api/event-communications/${eventId}/limit`),
				fetch(`/api/event-communications/${eventId}`),
				fetch(`/api/event-communications/${eventId}/recipients`),
			]);

			if (limitRes.ok && commRes.ok && recipientRes.ok) {
				const [limitData, commData, recipientData] = await Promise.all([
					limitRes.json(),
					commRes.json(),
					recipientRes.json(),
				]);

				setLimitInfo(limitData.data);
				setCommunications(commData.data.communications || []);
				setRecipients(recipientData.data?.recipients || []);
			}
		} catch (error) {
			console.error("发送失败:", error);
			toast.error(error instanceof Error ? error.message : "发送失败");
		} finally {
			setSending(false);
		}
	};

	// 重试失败的通信
	const handleRetry = async (communicationId: string) => {
		try {
			const response = await fetch(
				`/api/event-communications/${eventId}/${communicationId}/retry`,
				{
					method: "POST",
				},
			);

			const result = await response.json();

			if (!response.ok) {
				throw new Error(result.error || "重试失败");
			}

			toast.success(result.message || "重试已开始");

			// 刷新通信历史
			const commRes = await fetch(`/api/event-communications/${eventId}`);
			if (commRes.ok) {
				const commData = await commRes.json();
				setCommunications(commData.data.communications || []);
			}
		} catch (error) {
			console.error("重试失败:", error);
			toast.error(error instanceof Error ? error.message : "重试失败");
		}
	};

	// 查看通信详情
	const handleViewDetails = (communication: CommunicationRecord) => {
		try {
			setSelectedCommunication(communication);

			fetch(
				`/api/event-communications/${eventId}/${communication.id}/records`,
			)
				.then((response) => response.json())
				.then((data) => {
					if (data.data) {
						setCommunicationRecords(data.data.records || []);
						setDetailsOpen(true);
					} else {
						throw new Error(data.error || "加载详情失败");
					}
				})
				.catch((error) => {
					console.error("加载详情失败:", error);
					toast.error(
						error instanceof Error ? error.message : "加载详情失败",
					);
				});
		} catch (error) {
			console.error("加载详情失败:", error);
			toast.error(
				error instanceof Error ? error.message : "加载详情失败",
			);
		}
	};

	// 渲染统计数据
	const renderStats = () => {
		if (!limitInfo) return null;

		const totalSent = communications.reduce(
			(sum, comm) => sum + comm.sentCount,
			0,
		);
		const totalDelivered = communications.reduce(
			(sum, comm) => sum + comm.deliveredCount,
			0,
		);
		const totalFailed = communications.reduce(
			(sum, comm) => sum + comm.failedCount,
			0,
		);

		return (
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
				<Card className={HH_CARD}>
					<CardContent className="p-0">
						<div className="flex items-center gap-2 lg:gap-3">
							<Send className="h-4 w-4 flex-shrink-0 text-hh-muted lg:h-5 lg:w-5" />
							<div className="min-w-0">
								<div className="text-xl font-bold text-hh-ink tabular-nums lg:text-2xl">
									{limitInfo.totalUsed}
								</div>
								<div className="text-xs text-hh-muted lg:text-sm">
									已使用次数
								</div>
							</div>
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardContent className="p-0">
						<div className="flex items-center gap-2 lg:gap-3">
							<Clock className="h-4 w-4 flex-shrink-0 text-hh-muted lg:h-5 lg:w-5" />
							<div className="min-w-0">
								<div className="text-xl font-bold text-hh-ink tabular-nums lg:text-2xl">
									{limitInfo.remainingCount}
								</div>
								<div className="text-xs text-hh-muted lg:text-sm">
									剩余次数
								</div>
							</div>
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardContent className="p-0">
						<div className="flex items-center gap-2 lg:gap-3">
							<CheckCircle className="h-4 w-4 flex-shrink-0 text-hh-muted lg:h-5 lg:w-5" />
							<div className="min-w-0">
								<div className="text-xl font-bold text-hh-ink tabular-nums lg:text-2xl">
									{totalDelivered}
								</div>
								<div className="text-xs text-hh-muted lg:text-sm">
									成功送达
								</div>
							</div>
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardContent className="p-0">
						<div className="flex items-center gap-2 lg:gap-3">
							<XCircle className="h-4 w-4 flex-shrink-0 text-hh-orange-d lg:h-5 lg:w-5" />
							<div className="min-w-0">
								<div className="text-xl font-bold text-hh-orange-d tabular-nums lg:text-2xl">
									{totalFailed}
								</div>
								<div className="text-xs text-hh-muted lg:text-sm">
									发送失败
								</div>
							</div>
						</div>
					</CardContent>
				</Card>
			</div>
		);
	};

	if (loading) {
		return (
			<div className="space-y-6">
				<div className="flex items-center space-x-3">
					<Skeleton className="h-6 w-6 rounded-full bg-hh-fill" />
					<Skeleton className="h-8 w-48 rounded-[14px] bg-hh-fill" />
				</div>

				<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
					{Array.from({ length: 4 }).map((_, i) => (
						<Card key={i} className={HH_CARD}>
							<CardContent className="p-0">
								<Skeleton className="h-16 w-full rounded-[14px] bg-hh-fill" />
							</CardContent>
						</Card>
					))}
				</div>

				<Card className={HH_CARD}>
					<CardHeader className="px-4 py-4 md:px-6">
						<Skeleton className="h-6 w-32 rounded-[14px] bg-hh-fill" />
					</CardHeader>
					<CardContent className="px-4 py-6 md:px-6">
						<Skeleton className="h-64 w-full rounded-[14px] bg-hh-fill" />
					</CardContent>
				</Card>
			</div>
		);
	}

	if (!event || !limitInfo) {
		return (
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					{/* 取数失败终态与 B06 其余页同壳：HH_CANVAS 背景 + 1040px 版心 +
					    h1 页头；embedded 时壳层由宿主页（P033 manage）提供，不重复包 */}
					<div className="space-y-6">
						{!embedded && (
							<h1 className={HH_PAGE_TITLE}>活动通信</h1>
						)}
						<Alert variant="destructive" className={HH_NOTICE}>
							<AlertCircle className="h-4 w-4" />
							<AlertDescription>
								加载活动信息失败，请刷新页面重试。
							</AlertDescription>
						</Alert>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{!embedded && (
				<div className="flex items-center space-x-3">
					<Button
						variant="ghost"
						size="sm"
						onClick={() => router.back()}
						className={cn(HH_BTN_GHOST, HH_BTN_SM, "px-3")}
					>
						<ArrowLeft className="h-4 w-4" />
					</Button>
					<div>
						<h1
							className={cn(
								HH_PAGE_TITLE,
								"flex items-center space-x-2",
							)}
						>
							<MessageSquare className="h-6 w-6 text-hh-orange-d" />
							<span>活动通信</span>
						</h1>
						<p className={cn(HH_PAGE_SUB, "mt-1")}>
							{event.title} · {event._count.registrations}{" "}
							名参与者
						</p>
					</div>
				</div>
			)}

			{sendSummary && (
				<Alert className={HH_NOTICE}>
					<CheckCircle className="h-4 w-4" />
					<AlertTitle className="font-bold">
						最近一次发送摘要
					</AlertTitle>
					<AlertDescription>
						本次实际通知 {sendSummary.validRecipients}{" "}
						人。因邮箱未填写或无效跳过{" "}
						{sendSummary.missingEmailCount +
							sendSummary.virtualEmailCount}{" "}
						人（未填写 {sendSummary.missingEmailCount} 人，虚拟邮箱{" "}
						{sendSummary.virtualEmailCount} 人）。
						{sendSummary.unmatchedSelectedCount > 0
							? `另有 ${sendSummary.unmatchedSelectedCount} 位手动选择参与者不在可发送名单中。`
							: ""}
					</AlertDescription>
				</Alert>
			)}

			{/* 统计数据 */}
			{renderStats()}

			{/* 主要内容 */}
			<Tabs defaultValue="send" className="space-y-4 lg:space-y-6">
				<TabsList className="grid w-full grid-cols-2 h-auto">
					<TabsTrigger
						value="send"
						className="flex items-center gap-1.5 py-2.5 lg:gap-2 lg:py-3"
					>
						<Send className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
						<span className="text-sm lg:text-base">发送通知</span>
					</TabsTrigger>
					<TabsTrigger
						value="history"
						className="flex items-center gap-1.5 py-2.5 lg:gap-2 lg:py-3"
					>
						<Clock className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
						<span className="text-sm lg:text-base">通信历史</span>
						{communications.length > 0 && (
							<Badge
								variant="secondary"
								className={cn(HH_TAG_MUTED, "ml-1")}
							>
								{communications.length}
							</Badge>
						)}
					</TabsTrigger>
				</TabsList>

				<TabsContent value="send">
					<SendCommunicationForm
						eventTitle={event.title}
						participantCount={event._count.registrations}
						participants={recipients}
						limitInfo={limitInfo}
						onSend={handleSendCommunication}
						disabled={sending}
					/>
				</TabsContent>

				<TabsContent value="history">
					<CommunicationHistory
						eventId={eventId}
						communications={communications}
						canRetry={true}
						onRetry={handleRetry}
						onViewDetails={handleViewDetails}
					/>
				</TabsContent>
			</Tabs>

			{/* 通信详情对话框 */}
			{selectedCommunication && (
				<CommunicationDetails
					communication={selectedCommunication}
					records={communicationRecords}
					open={detailsOpen}
					onOpenChange={setDetailsOpen}
					onRetry={handleRetry}
				/>
			)}
		</div>
	);
}

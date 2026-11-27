"use client";

import { useToast } from "@/hooks/use-toast";
import { InviteMemberForm } from "@account/organizations/components/InviteMemberForm";
import { OrganizationFunctionalRolesPanel } from "@account/organizations/components/OrganizationFunctionalRolesPanel";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_SOFT,
	HH_H3,
	HH_INPUT,
	HH_META,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_SELECT_TRIGGER,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
	HH_TAG_HOT,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
} from "@account/organizations/components/huahuo-org-settings";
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
	AlertDialogTrigger,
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
import { Checkbox } from "@community/ui/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	Crown,
	Mail,
	MessageSquare,
	Search,
	Settings,
	Trash2,
	UserCheck,
	UserX,
	Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SendMessageModal } from "./SendMessageModal";

interface OrganizationMember {
	id: string;
	role: string;
	createdAt: string;
	user?: {
		id: string;
		name: string | null;
		email: string;
		username: string | null;
		image: string | null;
		bio: string | null;
		userRoleString: string | null;
		region: string | null;
		showEmail: boolean;
		showWechat: boolean;
		wechatId: string | null;
		githubUrl: string | null;
		twitterUrl: string | null;
		websiteUrl: string | null;
		skills: string[];
		profilePublic: boolean;
		// 会员身份字段
		membershipLevel?: string | null;
	};
	inviter?: {
		id: string;
		name: string | null;
		username: string | null;
	} | null;
	// Legacy fields for backward compatibility
	name?: string;
	email?: string;
	joinedAt?: string;
	lastActiveAt?: string;
	contributionValue?: number;
	status?: "active" | "inactive";
}

interface MemberApplication {
	id: string;
	name: string;
	email: string;
	username: string | null;
	userId: string;
	appliedAt: string;
	status: "pending" | "approved" | "rejected";
	message: string;
	phoneNumber: string | null;
	phoneNumberVerified?: boolean | null;
	wechatId: string | null;
	inviter?: {
		id: string;
		name: string | null;
		email: string | null;
		username: string | null;
	} | null;
	referral?: {
		inviteeName: string;
		inviterName: string | null;
		inviterEmail: string | null;
		invitationReason: string | null;
		eligibilityDetails: string | null;
	};
}

interface MemberInvitation {
	id: string;
	organizationId: string;
	role: string;
	status: "pending" | "accepted" | "expired";
	email: string | null;
	expiresAt: string;
	targetUserId: string | null;
	targetUser: {
		id: string;
		name: string | null;
		email: string | null;
		username: string | null;
		image: string | null;
	} | null;
	inviter: {
		id: string;
		name: string | null;
		email: string | null;
	} | null;
	metadata: {
		originalEmail?: string | null;
		targetUserId?: string | null;
		placeholderEmailUsed?: boolean;
		notificationSent?: boolean;
		linkType?: string;
		createdByUserId?: string;
		claimedByUserId?: string | null;
		claimedEmail?: string | null;
		claimedAt?: string | null;
		pendingProfileUserId?: string | null;
		inviterQuestionnaire?: {
			inviteeName?: string;
			invitationReason?: string;
			eligibilityDetails?: string;
		};
	};
	linkType?: string;
	notificationSent?: boolean;
	sharePath: string;
	shareUrl: string;
	createdAt: string;
	updatedAt: string;
}

interface ReferralInvitationRequest {
	id: string;
	code: string;
	status: "PENDING" | "APPLICATION_SUBMITTED" | "APPROVED" | "REJECTED";
	inviteeName: string;
	invitationReason: string;
	eligibilityDetails: string;
	inviter: {
		id: string;
		name: string | null;
		email: string | null;
	} | null;
	application: {
		id: string;
		status: string;
		submittedAt: string;
		user: {
			id: string;
			name: string | null;
			email: string | null;
			username: string | null;
		} | null;
	} | null;
	createdAt: string;
	updatedAt: string;
}

export function OrganizationMembersAdmin({
	organizationSlug,
}: {
	organizationSlug?: string;
}) {
	const [activeTab, setActiveTab] = useState("members");
	const [members, setMembers] = useState<OrganizationMember[]>([]);
	const [applications, setApplications] = useState<MemberApplication[]>([]);
	const [invitations, setInvitations] = useState<MemberInvitation[]>([]);
	const [referralRequests, setReferralRequests] = useState<
		ReferralInvitationRequest[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [invitationsLoadFailed, setInvitationsLoadFailed] = useState(false);
	const [searchTerm, setSearchTerm] = useState("");
	const [roleFilter, setRoleFilter] = useState("all");
	const [showInviteModal, setShowInviteModal] = useState(false);
	const [selectedMembers, setSelectedMembers] = useState<Set<string>>(
		new Set(),
	);
	const [showMessageModal, setShowMessageModal] = useState(false);
	// G13-D V08：受控 Dialog（无 DialogTrigger）关闭后 Radix 不会自动归还焦点，记录触发钮手动归还
	const inviteTriggerRef = useRef<HTMLButtonElement>(null);
	const messageTriggerRef = useRef<HTMLButtonElement>(null);
	const [organizationData, setOrganizationData] = useState<{
		id: string;
		name: string;
		slug: string;
	} | null>(null);
	const { toast } = useToast();

	// GAP-38：slug 取值源唯一——useParams 取代 window.location 魔法下标
	const params = useParams();

	const getOrgSlug = () => organizationSlug || (params.slug as string);

	const resolvedOrganizationSlug =
		organizationSlug || organizationData?.slug || getOrgSlug();

	useEffect(() => {
		fetchMembers();
		fetchApplications();
		fetchInvitations();
	}, []);

	const fetchMembers = async () => {
		try {
			const orgSlug = resolvedOrganizationSlug;
			const response = await fetch(
				`/api/organizations/${orgSlug}/members`,
			);
			if (response.ok) {
				const data = await response.json();
				setMembers(data.members || []);
				setOrganizationData(data.organization);
				setLoadFailed(false);
			} else {
				// GAP-09：成员列表失败落 loadFailed，不再永远骨架（P055 先例）
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch members:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	const fetchApplications = async () => {
		try {
			const orgSlug = resolvedOrganizationSlug;
			// First get organization data to get the ID
			const orgResponse = await fetch(
				`/api/organizations/by-slug/${orgSlug}`,
			);
			if (!orgResponse.ok) {
				return;
			}

			const orgData = await orgResponse.json();
			const response = await fetch(
				`/api/organizations/${orgData.id}/applications?status=PENDING`,
			);
			if (response.ok) {
				const data = await response.json();
				// Transform the API response to match the expected format
				const transformedApplications = (data.applications || []).map(
					(app: any) => ({
						id: app.id,
						name: app.user.name || "未知用户",
						email: app.user.email,
						username: app.user.username || null,
						userId: app.user.id,
						appliedAt: app.submittedAt,
						status: app.status.toLowerCase(),
						message: app.reason,
						phoneNumber: app.user.phoneNumber ?? null,
						phoneNumberVerified:
							app.user.phoneNumberVerified ?? null,
						wechatId: app.user.wechatId ?? null,
						inviter: app.inviter
							? {
									id: app.inviter.id,
									name: app.inviter.name ?? null,
									email: app.inviter.email ?? null,
									username: app.inviter.username ?? null,
								}
							: null,
						referral: app.invitationRequest
							? {
									inviteeName:
										app.invitationRequest.inviteeName || "",
									inviterName:
										app.invitationRequest.inviter?.name ||
										null,
									inviterEmail:
										app.invitationRequest.inviter?.email ||
										null,
									invitationReason:
										app.invitationRequest
											.invitationReason || null,
									eligibilityDetails:
										app.invitationRequest
											.eligibilityDetails || null,
								}
							: undefined,
					}),
				);
				setApplications(transformedApplications);
			}
		} catch (error) {
			console.error("Failed to fetch applications:", error);
		}
	};

	const fetchInvitations = async () => {
		try {
			const orgSlug = resolvedOrganizationSlug;
			const response = await fetch(
				`/api/organizations/${orgSlug}/invitations`,
			);
			if (response.ok) {
				const data = await response.json();
				setInvitations(data.invitations || []);
				setReferralRequests(data.referralRequests || []);
				setInvitationsLoadFailed(false);
			} else {
				// GAP-09：邀请列表失败落 invitationsLoadFailed，不再伪装空态
				setInvitationsLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch invitations:", error);
			setInvitationsLoadFailed(true);
		}
	};

	const handleRoleChange = async (memberId: string, newRole: string) => {
		try {
			const orgSlug = resolvedOrganizationSlug;
			const response = await fetch(
				`/api/organizations/${orgSlug}/members/${memberId}/role`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ role: newRole }),
				},
			);
			if (response.ok) {
				fetchMembers();
			} else {
				// GAP-10：角色变更失败不再静默（判定/请求零改动，仅补反馈）
				const errorData = await response
					.json()
					.catch(() => ({}) as { error?: string });
				toast({
					title: "角色变更失败",
					description:
						errorData.error || "请稍后重试或检查管理员权限",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Failed to update role:", error);
			toast({
				title: "操作失败",
				description: "角色变更请求未完成",
				variant: "destructive",
			});
		}
	};

	const handleRemoveMember = async (memberId: string) => {
		try {
			const orgSlug = resolvedOrganizationSlug;
			const response = await fetch(
				`/api/organizations/${orgSlug}/members/${memberId}`,
				{
					method: "DELETE",
				},
			);
			if (response.ok) {
				fetchMembers();
				toast({
					title: "成功",
					description: "成员已成功移除",
				});
			} else {
				const errorData = await response.json();
				toast({
					title: "移除失败",
					description: errorData.error || "未知错误",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Failed to remove member:", error);
			toast({
				title: "操作失败",
				description: "移除成员失败",
				variant: "destructive",
			});
		}
	};

	const handleApplicationAction = async (
		applicationId: string,
		action: "approve" | "reject",
	) => {
		try {
			const response = await fetch(
				`/api/organizations/applications/${applicationId}/review`,
				{
					method: "PUT",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						status: action === "approve" ? "APPROVED" : "REJECTED",
						reviewNote:
							action === "reject" ? "申请被拒绝" : undefined,
					}),
				},
			);
			if (response.ok) {
				fetchApplications();
				if (action === "approve") {
					fetchMembers();
				}
				toast({
					title: "操作成功",
					description:
						action === "approve" ? "申请已通过" : "申请已拒绝",
				});
			} else {
				const errorData = await response.json();
				toast({
					title: "操作失败",
					description: errorData.error || "未知错误",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Failed to handle application:", error);
			toast({
				title: "操作失败",
				description: "处理申请失败",
				variant: "destructive",
			});
		}
	};

	const handleInvitationAction = async (
		invitationId: string,
		action: "approve" | "reject",
	) => {
		try {
			const orgSlug = resolvedOrganizationSlug;

			if (action === "approve") {
				// For approval, we need to accept the invitation
				const response = await fetch(
					`/api/organizations/invitations/${invitationId}/accept`,
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
					},
				);

				if (response.ok) {
					fetchInvitations();
					fetchMembers();
					toast({
						title: "邀请通过",
						description: "成员邀请已通过，用户已加入组织",
					});
				} else {
					const errorData = await response.json();
					toast({
						title: "操作失败",
						description: errorData.error || "通过邀请失败",
						variant: "destructive",
					});
				}
			} else {
				// GAP-05：接线真实 reject 端点（原先无服务端实现，仅 stub 提示）
				const response = await fetch(
					`/api/organizations/invitations/${invitationId}/reject`,
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
					},
				);

				if (response.ok) {
					fetchInvitations();
					toast({
						title: "邀请已拒绝",
						description: "该成员邀请已标记为拒绝",
					});
				} else {
					const errorData = await response
						.json()
						.catch(() => ({}) as { error?: string });
					toast({
						title: "操作失败",
						description: errorData.error || "拒绝邀请失败",
						variant: "destructive",
					});
				}
			}
		} catch (error) {
			console.error("Failed to handle invitation:", error);
			toast({
				title: "操作失败",
				description: "处理邀请失败",
				variant: "destructive",
			});
		}
	};

	// 批量操作函数
	const handleSelectMember = (memberId: string) => {
		const newSelected = new Set(selectedMembers);
		if (newSelected.has(memberId)) {
			newSelected.delete(memberId);
		} else {
			newSelected.add(memberId);
		}
		setSelectedMembers(newSelected);
	};

	const handleSelectAll = () => {
		if (selectedMembers.size === filteredMembers.length) {
			setSelectedMembers(new Set());
		} else {
			setSelectedMembers(new Set(filteredMembers.map((m) => m.id)));
		}
	};

	const handleBatchRoleChange = async (newRole: string) => {
		const selectedArray = Array.from(selectedMembers);
		let successCount = 0;

		for (const memberId of selectedArray) {
			try {
				const orgSlug = resolvedOrganizationSlug;
				const response = await fetch(
					`/api/organizations/${orgSlug}/members/${memberId}/role`,
					{
						method: "PATCH",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ role: newRole }),
					},
				);
				if (response.ok) {
					successCount++;
				}
			} catch (error) {
				console.error(
					"Failed to update role for member:",
					memberId,
					error,
				);
			}
		}

		toast({
			title: "批量操作完成",
			description: `成功修改 ${successCount}/${selectedArray.length} 个成员的角色`,
		});

		setSelectedMembers(new Set());
		fetchMembers();
	};

	const handleBatchRemove = async () => {
		const selectedArray = Array.from(selectedMembers);
		let successCount = 0;

		for (const memberId of selectedArray) {
			try {
				const orgSlug = resolvedOrganizationSlug;
				const response = await fetch(
					`/api/organizations/${orgSlug}/members/${memberId}`,
					{
						method: "DELETE",
					},
				);
				if (response.ok) {
					successCount++;
				}
			} catch (error) {
				console.error("Failed to remove member:", memberId, error);
			}
		}

		toast({
			title: "批量删除完成",
			description: `成功删除 ${successCount}/${selectedArray.length} 个成员`,
		});

		setSelectedMembers(new Set());
		fetchMembers();
	};

	// 群发消息函数
	const handleSendMessage = async (
		type: "EMAIL" | "SMS",
		subject: string,
		content: string,
	) => {
		try {
			const orgSlug = resolvedOrganizationSlug;
			const response = await fetch(
				`/api/organizations/${orgSlug}/send-message`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						type,
						subject,
						content,
						memberIds:
							selectedMembers.size > 0
								? Array.from(selectedMembers)
								: undefined,
					}),
				},
			);

			if (response.ok) {
				const result = await response.json();
				toast({
					title: "消息发送完成",
					description: `成功发送 ${result.successCount}/${result.totalCount} 条消息`,
				});
				setShowMessageModal(false);
				setSelectedMembers(new Set());
			} else {
				const errorData = await response.json();
				toast({
					title: "发送失败",
					description: errorData.error || "未知错误",
					variant: "destructive",
				});
			}
		} catch (error) {
			console.error("Failed to send message:", error);
			toast({
				title: "发送失败",
				description: "网络错误",
				variant: "destructive",
			});
		}
	};

	const filteredMembers = members.filter((member) => {
		const name = member.user?.name || member.name || "";
		const email = member.user?.email || member.email || "";

		const matchesSearch =
			name.toLowerCase().includes(searchTerm.toLowerCase()) ||
			email.toLowerCase().includes(searchTerm.toLowerCase());
		const matchesRole = roleFilter === "all" || member.role === roleFilter;
		return matchesSearch && matchesRole;
	});

	const pendingApplications = applications.filter(
		(app) => app.status === "pending",
	);

	const pendingInvitations = invitations.filter(
		(invitation) => invitation.status === "pending",
	);

	const pendingReferralRequests = referralRequests.filter(
		(request) =>
			request.status === "PENDING" ||
			request.status === "APPLICATION_SUBMITTED",
	);

	if (loadFailed) {
		// GAP-09：加载失败 = 虚线卡 + 说明 + 重试（P055 先例，不伪装空态）
		return (
			<div className={cn(HH_CARD_DASHED, "py-10")}>
				<p className="text-sm font-semibold text-hh-ink">
					成员管理数据加载失败
				</p>
				<p className={cn("mt-1", HH_PAGE_SUB)}>
					网络或服务暂时不可用，请稍后重试。
				</p>
				<Button
					variant="outline"
					size="sm"
					className={cn(HH_BTN_GHOST, HH_BTN_SM, "mt-4")}
					onClick={() => {
						setLoading(true);
						fetchMembers();
					}}
				>
					重试
				</Button>
			</div>
		);
	}

	if (loading) {
		return (
			<div className="animate-pulse space-y-6">
				<div className="h-8 w-64 rounded-[14px] bg-hh-fill" />
				<div className="h-96 rounded-[24px] bg-hh-fill" />
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* 页面标题（壳层 layout 持有 .h1，此处为区块标题 20/800） */}
			<div className="flex items-center justify-between">
				<div>
					<h2 className={HH_SEC_TITLE}>成员管理</h2>
					<p className={HH_PAGE_SUB}>管理组织成员与权限</p>
				</div>
				<div className="flex space-x-2">
					<Button
						ref={messageTriggerRef}
						variant="outline"
						className={cn(HH_BTN_GHOST)}
						onClick={() => setShowMessageModal(true)}
						disabled={members.length === 0}
					>
						<MessageSquare className="w-4 h-4 mr-2" />
						群发消息
					</Button>
					<Button
						ref={inviteTriggerRef}
						className={HH_BTN_PRIMARY}
						onClick={() => setShowInviteModal(true)}
					>
						<Mail className="w-4 h-4 mr-2" />
						邀请成员
					</Button>
				</div>
			</div>

			<Tabs
				value={activeTab}
				onValueChange={setActiveTab}
				className="space-y-6"
			>
				<TabsList className={HH_TABS_LIST}>
					<TabsTrigger
						value="members"
						className={cn(HH_TABS_TRIGGER, "whitespace-nowrap")}
					>
						成员列表
					</TabsTrigger>
					<TabsTrigger
						value="applications"
						className={cn(
							HH_TABS_TRIGGER,
							"relative whitespace-nowrap",
						)}
					>
						申请审批
						{pendingApplications.length > 0 && (
							<Badge
								className={cn(
									HH_TAG_HOT,
									"ml-2 h-5 w-5 p-0 text-xs",
								)}
							>
								{pendingApplications.length}
							</Badge>
						)}
					</TabsTrigger>
					<TabsTrigger
						value="functionalRoles"
						className={cn(HH_TABS_TRIGGER, "whitespace-nowrap")}
					>
						职能角色
					</TabsTrigger>
				</TabsList>

				<TabsContent value="members" className="space-y-6">
					{/* 搜索和筛选 */}
					<Card className={HH_CARD}>
						<CardHeader>
							<CardTitle className={HH_H3}>成员列表</CardTitle>
							<CardDescription className={HH_META}>
								当前组织共有 {members.length} 名成员
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="flex items-center space-x-4">
								<div className="relative flex-1">
									<Search className="absolute left-3 top-3 h-4 w-4 text-hh-muted" />
									<Input
										placeholder="搜索成员姓名或邮箱..."
										value={searchTerm}
										onChange={(e) =>
											setSearchTerm(e.target.value)
										}
										className={cn(HH_INPUT, "pl-10")}
									/>
								</div>
								<Select
									value={roleFilter}
									onValueChange={setRoleFilter}
								>
									<SelectTrigger
										className={cn(
											HH_SELECT_TRIGGER,
											"w-32",
										)}
									>
										<SelectValue placeholder="角色筛选" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">
											全部角色
										</SelectItem>
										<SelectItem value="member">
											普通成员
										</SelectItem>
										<SelectItem value="admin">
											管理员
										</SelectItem>
									</SelectContent>
								</Select>
							</div>

							{/* 批量操作栏（值表 §10.2 .card.soft 语言收窄为行面板） */}
							{selectedMembers.size > 0 && (
								<div
									className={cn(
										HH_CARD_SOFT,
										"rounded-[14px] p-4",
									)}
								>
									<div className="flex items-center justify-between">
										<div className="flex items-center space-x-4">
											<div className="flex items-center space-x-2">
												<Users className="w-4 h-4 text-hh-orange-d" />
												<span className="text-sm text-hh-ink">
													已选择{" "}
													{selectedMembers.size}{" "}
													个成员
												</span>
											</div>
										</div>
										<div className="flex items-center space-x-2">
											<Select
												onValueChange={
													handleBatchRoleChange
												}
											>
												<SelectTrigger
													className={cn(
														HH_SELECT_TRIGGER,
														"w-32",
													)}
												>
													<SelectValue placeholder="批量角色" />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="member">
														设为普通成员
													</SelectItem>
													<SelectItem value="admin">
														设为管理员
													</SelectItem>
												</SelectContent>
											</Select>
											<Button
												size="sm"
												variant="outline"
												className={cn(
													HH_BTN_GHOST,
													HH_BTN_SM,
												)}
												onClick={() =>
													setShowMessageModal(true)
												}
											>
												<MessageSquare className="w-4 h-4 mr-1" />
												发消息
											</Button>
											<AlertDialog>
												<AlertDialogTrigger asChild>
													{/* D-7：destructive 语义 = ghost 壳 + orange-d 字（花火无红色系） */}
													<Button
														size="sm"
														variant="destructive"
														className={cn(
															HH_BTN_GHOST,
															HH_BTN_SM,
															HH_BTN_DANGER_TEXT,
														)}
													>
														<Trash2 className="w-4 h-4 mr-1" />
														批量删除
													</Button>
												</AlertDialogTrigger>
												<AlertDialogContent>
													<AlertDialogHeader>
														<AlertDialogTitle>
															确认批量删除
														</AlertDialogTitle>
														<AlertDialogDescription>
															您确定要删除选中的{" "}
															{
																selectedMembers.size
															}{" "}
															个成员吗？此操作无法撤销。
														</AlertDialogDescription>
													</AlertDialogHeader>
													<AlertDialogFooter>
														<AlertDialogCancel
															className={cn(
																HH_BTN_GHOST,
																HH_BTN_SM,
															)}
														>
															取消
														</AlertDialogCancel>
														<AlertDialogAction
															onClick={
																handleBatchRemove
															}
															className={cn(
																HH_BTN_GHOST,
																HH_BTN_DANGER_TEXT,
																HH_BTN_SM,
															)}
														>
															确认删除
														</AlertDialogAction>
													</AlertDialogFooter>
												</AlertDialogContent>
											</AlertDialog>
											<Button
												size="sm"
												variant="ghost"
												className={cn(
													HH_BTN_GHOST,
													HH_BTN_SM,
												)}
												onClick={() =>
													setSelectedMembers(
														new Set(),
													)
												}
											>
												取消选择
											</Button>
										</div>
									</div>
								</div>
							)}

							<div className={HH_TABLE_CONTAINER}>
								{/* D-ORG-01：内层横向滚动兜底——九列 nowrap 宽表格在窄容器内可滚动到达（角色列不裁剪） */}
								<div className="overflow-x-auto">
									<Table>
										<TableHeader>
											<TableRow className="hover:bg-transparent">
												<TableHead className="w-12">
													<Checkbox
														checked={
															selectedMembers.size ===
																filteredMembers.length &&
															filteredMembers.length >
																0
														}
														onCheckedChange={
															handleSelectAll
														}
													/>
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													姓名
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													邮箱
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													邀请人
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													技能标签
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													最后活跃
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													角色
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													加入时间
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													操作
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{filteredMembers.map((member) => (
												<TableRow key={member.id}>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														<Checkbox
															checked={selectedMembers.has(
																member.id,
															)}
															onCheckedChange={() =>
																handleSelectMember(
																	member.id,
																)
															}
															disabled={
																member.role ===
																"owner"
															}
														/>
													</TableCell>
													<TableCell
														className={cn(
															HH_TABLE_CELL,
															"font-semibold text-hh-ink",
														)}
													>
														<Link
															href={`/u/${member.user?.username || member.user?.id}`}
															className="hover:text-hh-orange-d hover:underline"
														>
															{member.user
																?.name ||
																member.name ||
																"Unknown"}
														</Link>
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														{member.user?.email ||
															member.email ||
															"No email"}
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														{member.inviter ? (
															member.inviter
																.username ? (
																<Link
																	href={`/u/${member.inviter.username}`}
																	className="text-sm text-hh-muted hover:text-hh-orange-d hover:underline"
																>
																	{member
																		.inviter
																		.name ||
																		member
																			.inviter
																			.username ||
																		"未知"}
																</Link>
															) : (
																<span className="text-sm text-hh-muted">
																	{member
																		.inviter
																		.name ||
																		"未知"}
																</span>
															)
														) : (
															<span className="text-xs text-hh-muted">
																—
															</span>
														)}
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														<div className="flex flex-wrap gap-1 max-w-xs">
															{member.user
																?.skills &&
															member.user.skills
																.length > 0 ? (
																member.user.skills
																	.slice(0, 2)
																	.map(
																		(
																			skill: string,
																			index: number,
																		) => (
																			<Badge
																				key={
																					index
																				}
																				className={
																					HH_TAG_SOFT
																				}
																			>
																				{
																					skill
																				}
																			</Badge>
																		),
																	)
															) : member.user
																	?.userRoleString ? (
																<Badge
																	className={
																		HH_TAG_MUTED
																	}
																>
																	{
																		member
																			.user
																			.userRoleString
																	}
																</Badge>
															) : (
																<span className="text-xs text-hh-muted">
																	暂无技能
																</span>
															)}
															{member.user
																?.skills &&
																member.user
																	.skills
																	.length >
																	2 && (
																	<Badge
																		className={
																			HH_TAG_MUTED
																		}
																	>
																		+
																		{member
																			.user
																			.skills
																			.length -
																			2}
																	</Badge>
																)}
														</div>
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														<span className="text-xs text-hh-muted">
															{member.lastActiveAt
																? new Date(
																		member.lastActiveAt,
																	).toLocaleDateString()
																: "未知"}
														</span>
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														<Badge
															className={
																member.role ===
																"owner"
																	? HH_TAG_HOT
																	: member.role ===
																			"admin"
																		? HH_TAG_INK
																		: member.role ===
																				"core"
																			? HH_TAG_SOFT
																			: HH_TAG_MUTED
															}
														>
															{member.role ===
																"owner" && (
																<Crown className="w-3 h-3 mr-1" />
															)}
															{member.role ===
																"admin" && (
																<Crown className="w-3 h-3 mr-1" />
															)}
															{member.role ===
															"owner"
																? "组织者"
																: member.role ===
																		"admin"
																	? "管理员"
																	: member.role ===
																			"core"
																		? "核心成员"
																		: "普通成员"}
														</Badge>
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														{new Date(
															member.createdAt ||
																member.joinedAt ||
																Date.now(),
														).toLocaleDateString()}
													</TableCell>
													<TableCell
														className={
															HH_TABLE_CELL
														}
													>
														<div className="flex items-center space-x-2">
															{member.role !==
																"owner" && (
																<Dialog>
																	<DialogTrigger
																		asChild
																	>
																		<Button
																			size="sm"
																			variant="outline"
																			className={cn(
																				HH_BTN_GHOST,
																				HH_BTN_SM,
																			)}
																		>
																			<Settings className="w-4 h-4" />
																		</Button>
																	</DialogTrigger>
																	<DialogContent className="sm:max-w-md">
																		<DialogHeader>
																			<DialogTitle>
																				管理成员:{" "}
																				{member
																					.user
																					?.name ||
																					member.name ||
																					"Unknown"}
																			</DialogTitle>
																			<DialogDescription>
																				调整成员角色和权限
																			</DialogDescription>
																		</DialogHeader>
																		<div className="space-y-4 pt-4">
																			<div>
																				<label
																					htmlFor={`role-select-${member.id}`}
																					className="text-sm font-medium"
																				>
																					角色
																				</label>
																				<Select
																					value={
																						member.role
																					}
																					onValueChange={(
																						value,
																					) =>
																						handleRoleChange(
																							member.id,
																							value,
																						)
																					}
																				>
																					<SelectTrigger
																						id={`role-select-${member.id}`}
																						className={cn(
																							HH_SELECT_TRIGGER,
																							"mt-1",
																						)}
																					>
																						<SelectValue />
																					</SelectTrigger>
																					<SelectContent>
																						<SelectItem value="member">
																							普通成员
																						</SelectItem>
																						<SelectItem value="admin">
																							管理员
																						</SelectItem>
																					</SelectContent>
																				</Select>
																			</div>
																			<div className="border-t pt-4">
																				<AlertDialog>
																					<AlertDialogTrigger
																						asChild
																					>
																						<Button
																							variant="destructive"
																							size="sm"
																							className={cn(
																								HH_BTN_GHOST,
																								HH_BTN_DANGER_TEXT,
																								"w-full",
																							)}
																						>
																							<UserX className="w-4 h-4 mr-2" />
																							移除成员
																						</Button>
																					</AlertDialogTrigger>
																					<AlertDialogContent>
																						<AlertDialogHeader>
																							<AlertDialogTitle>
																								确认移除成员
																							</AlertDialogTitle>
																							<AlertDialogDescription>
																								您确定要移除成员
																								"
																								{member
																									.user
																									?.name ||
																									member.name ||
																									"Unknown"}
																								"
																								吗？此操作无法撤销。
																							</AlertDialogDescription>
																						</AlertDialogHeader>
																						<AlertDialogFooter>
																							<AlertDialogCancel>
																								取消
																							</AlertDialogCancel>
																							<AlertDialogAction
																								onClick={() =>
																									handleRemoveMember(
																										member.id,
																									)
																								}
																								className={cn(
																									HH_BTN_GHOST,
																									HH_BTN_DANGER_TEXT,
																									HH_BTN_SM,
																								)}
																							>
																								确认移除
																							</AlertDialogAction>
																						</AlertDialogFooter>
																					</AlertDialogContent>
																				</AlertDialog>
																			</div>
																		</div>
																	</DialogContent>
																</Dialog>
															)}
															{member.role ===
																"owner" && (
																<span className="text-sm text-hh-muted italic px-3 py-1">
																	组织创建者
																</span>
															)}
														</div>
													</TableCell>
												</TableRow>
											))}
										</TableBody>
									</Table>
								</div>
							</div>
						</CardContent>
					</Card>

					{/* 成员推荐申请 */}
					<Card className={HH_CARD}>
						<CardHeader>
							<CardTitle className={HH_H3}>
								成员推荐申请
							</CardTitle>
							<CardDescription className={HH_META}>
								待跟进推荐 {pendingReferralRequests.length} 个
							</CardDescription>
						</CardHeader>
						<CardContent>
							{pendingReferralRequests.length > 0 ? (
								<div className={HH_TABLE_CONTAINER}>
									{/* D-ORG-01 同病同修：内层横向滚动兜底 */}
									<div className="overflow-x-auto">
										<Table>
											<TableHeader>
												<TableRow className="hover:bg-transparent">
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														候选人
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														邀请人
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														当前状态
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														邀请信息
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														操作
													</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{pendingReferralRequests.map(
													(request) => {
														const inviter =
															request.inviter;
														const statusLabel =
															request.status ===
															"APPLICATION_SUBMITTED"
																? "候选人已提交申请"
																: "等待候选人申请";
														return (
															<TableRow
																key={request.id}
															>
																<TableCell
																	className={cn(
																		HH_TABLE_CELL,
																		"font-semibold text-hh-ink",
																	)}
																>
																	{
																		request.inviteeName
																	}
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	<div className="space-y-1">
																		<div>
																			{inviter?.name ||
																				"未知用户"}
																		</div>
																		{inviter?.email ? (
																			<div className="text-xs text-hh-muted">
																				{
																					inviter.email
																				}
																			</div>
																		) : null}
																	</div>
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	{/* 值表 §10.5：已提交 hot / 等待 muted */}
																	<Badge
																		className={
																			request.status ===
																			"APPLICATION_SUBMITTED"
																				? HH_TAG_HOT
																				: HH_TAG_MUTED
																		}
																	>
																		{
																			statusLabel
																		}
																	</Badge>
																</TableCell>
																<TableCell
																	className={cn(
																		HH_TABLE_CELL,
																		"max-w-md",
																	)}
																>
																	<Dialog>
																		<DialogTrigger
																			asChild
																		>
																			<Button
																				variant="ghost"
																				size="sm"
																				className="h-auto p-0 text-left font-normal hover:underline"
																			>
																				查看邀请详情
																			</Button>
																		</DialogTrigger>
																		<DialogContent className="sm:max-w-3xl max-h-[75vh] overflow-y-auto">
																			<DialogHeader>
																				<DialogTitle>
																					{
																						request.inviteeName
																					}{" "}
																					的推荐信息
																				</DialogTitle>
																				<DialogDescription>
																					由{" "}
																					{inviter?.name ||
																						"未知用户"}{" "}
																					提交于{" "}
																					{new Date(
																						request.createdAt,
																					).toLocaleString()}
																				</DialogDescription>
																			</DialogHeader>
																			<div className="space-y-4 py-2">
																				<div className="space-y-2">
																					<h4 className="font-medium text-sm text-hh-muted">
																						邀请理由
																					</h4>
																					<div className="p-3 bg-hh-fill rounded-[14px] text-sm whitespace-pre-wrap">
																						{request.invitationReason ||
																							"邀请人未填写"}
																					</div>
																				</div>
																				<div className="space-y-2">
																					<h4 className="font-medium text-sm text-hh-muted">
																						符合加入条件的依据
																					</h4>
																					<div className="p-3 bg-hh-fill rounded-[14px] text-sm whitespace-pre-wrap">
																						{request.eligibilityDetails ||
																							"邀请人未补充"}
																					</div>
																				</div>
																				{request.application ? (
																					<div className="space-y-2">
																						<h4 className="font-medium text-sm text-hh-muted">
																							候选人申请情况
																						</h4>
																						<div className="p-3 bg-hh-fill rounded-[14px] text-sm">
																							候选人已于{" "}
																							{new Date(
																								request
																									.application
																									.submittedAt,
																							).toLocaleString()}{" "}
																							提交申请。
																						</div>
																					</div>
																				) : null}
																			</div>
																		</DialogContent>
																	</Dialog>
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	<div className="flex items-center space-x-2">
																		{request.application ? (
																			<Button
																				size="sm"
																				className={cn(
																					HH_BTN_PRIMARY,
																					HH_BTN_SM,
																				)}
																				onClick={() => {
																					setActiveTab(
																						"applications",
																					);
																					window.requestAnimationFrame(
																						() => {
																							window.scrollTo(
																								{
																									top: 0,
																									behavior:
																										"smooth",
																								},
																							);
																						},
																					);
																				}}
																			>
																				<UserCheck className="w-4 h-4 mr-1" />
																				前往审批
																			</Button>
																		) : (
																			<span className="text-sm text-hh-muted">
																				等待候选人提交申请
																			</span>
																		)}
																	</div>
																</TableCell>
															</TableRow>
														);
													},
												)}
											</TableBody>
										</Table>
									</div>
								</div>
							) : (
								<div className={cn(HH_CARD_DASHED, "py-8")}>
									暂无待处理的成员推荐
								</div>
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value="applications" className="space-y-6">
					{/* 直接申请 */}
					<Card className={HH_CARD}>
						<CardHeader>
							<CardTitle className={HH_H3}>直接申请</CardTitle>
							<CardDescription className={HH_META}>
								待处理直接申请 {pendingApplications.length} 个
							</CardDescription>
						</CardHeader>
						<CardContent>
							{pendingApplications.length > 0 ? (
								<div className={HH_TABLE_CONTAINER}>
									{/* D-ORG-01 同病同修：内层横向滚动兜底 */}
									<div className="overflow-x-auto">
										<Table>
											<TableHeader>
												<TableRow className="hover:bg-transparent">
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														姓名
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														邮箱
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														联系方式
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														申请时间
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														申请理由
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														操作
													</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{pendingApplications.map(
													(application) => (
														<TableRow
															key={application.id}
														>
															<TableCell
																className={cn(
																	HH_TABLE_CELL,
																	"font-semibold text-hh-ink",
																)}
															>
																{application.username ? (
																	<Link
																		href={`/u/${application.username}`}
																		className="hover:text-hh-orange-d hover:underline"
																		target="_blank"
																	>
																		{
																			application.name
																		}
																	</Link>
																) : (
																	<span>
																		{
																			application.name
																		}
																	</span>
																)}
															</TableCell>
															<TableCell
																className={
																	HH_TABLE_CELL
																}
															>
																{
																	application.email
																}
															</TableCell>
															<TableCell
																className={
																	HH_TABLE_CELL
																}
															>
																<div className="flex flex-col gap-1 text-sm">
																	{application.phoneNumber ? (
																		<span>
																			手机号：
																			{
																				application.phoneNumber
																			}
																			{application.phoneNumberVerified ===
																			false ? (
																				<span className="ml-1 text-xs text-hh-muted">
																					未验证
																				</span>
																			) : null}
																		</span>
																	) : null}
																	{application.wechatId ? (
																		<span>
																			微信：
																			{
																				application.wechatId
																			}
																		</span>
																	) : null}
																	{!application.phoneNumber &&
																	!application.wechatId ? (
																		<span className="text-hh-muted">
																			未提供
																		</span>
																	) : null}
																</div>
															</TableCell>
															<TableCell
																className={
																	HH_TABLE_CELL
																}
															>
																{new Date(
																	application.appliedAt,
																).toLocaleDateString()}
															</TableCell>
															<TableCell
																className={cn(
																	HH_TABLE_CELL,
																	"max-w-md",
																)}
															>
																<Dialog>
																	<DialogTrigger
																		asChild
																	>
																		<Button
																			variant="ghost"
																			size="sm"
																			className="h-auto p-0 text-left font-normal hover:underline"
																		>
																			<div className="max-w-xs truncate">
																				{
																					application.message
																				}
																			</div>
																		</Button>
																	</DialogTrigger>
																	<DialogContent className="sm:max-w-2xl">
																		<DialogHeader>
																			<DialogTitle>
																				申请理由
																				-{" "}
																				{
																					application.name
																				}
																			</DialogTitle>
																			<DialogDescription>
																				{new Date(
																					application.appliedAt,
																				).toLocaleString()}
																			</DialogDescription>
																		</DialogHeader>
																		<div className="space-y-6 py-4 text-sm">
																			<div className="whitespace-pre-wrap">
																				{
																					application.message
																				}
																			</div>
																			<div className="space-y-2 border-t pt-4">
																				<h4 className="font-medium text-hh-muted">
																					联系方式
																				</h4>
																				{application.phoneNumber ||
																				application.wechatId ? (
																					<div className="space-y-1 text-sm">
																						{application.phoneNumber ? (
																							<p>
																								手机号：
																								{
																									application.phoneNumber
																								}
																								{application.phoneNumberVerified ===
																								false ? (
																									<span className="ml-1 text-xs text-hh-muted">
																										未验证
																									</span>
																								) : null}
																							</p>
																						) : null}
																						{application.wechatId ? (
																							<p>
																								微信：
																								{
																									application.wechatId
																								}
																							</p>
																						) : null}
																					</div>
																				) : (
																					<p className="text-sm text-hh-muted">
																						未提供
																					</p>
																				)}
																			</div>
																			{application.inviter ? (
																				<div className="space-y-2 border-t pt-4">
																					<h4 className="font-medium text-hh-muted">
																						邀请人
																					</h4>
																					<p className="text-sm">
																						{application
																							.inviter
																							.name ||
																							application
																								.inviter
																								.username ||
																							"未知"}
																						{application
																							.inviter
																							.email
																							? `（${application.inviter.email}）`
																							: null}
																					</p>
																				</div>
																			) : null}
																			{application.referral ? (
																				<div className="space-y-3 border-t pt-4">
																					<h4 className="font-medium text-hh-muted">
																						邀请人补充信息
																					</h4>
																					<div className="rounded-md bg-hh-fill rounded-[14px] p-3 whitespace-pre-wrap">
																						<strong>
																							邀请理由：
																						</strong>
																						{application
																							.referral
																							.invitationReason ||
																							"暂无"}
																					</div>
																					<div className="rounded-md bg-hh-fill rounded-[14px] p-3 whitespace-pre-wrap">
																						<strong>
																							符合加入条件的依据：
																						</strong>
																						{application
																							.referral
																							.eligibilityDetails ||
																							"暂无"}
																					</div>
																					<p className="text-xs text-hh-muted">
																						邀请人：
																						{application
																							.referral
																							.inviterName ||
																							"未知"}
																						{application
																							.referral
																							.inviterEmail
																							? `（${application.referral.inviterEmail}）`
																							: null}
																					</p>
																				</div>
																			) : null}
																		</div>
																	</DialogContent>
																</Dialog>
															</TableCell>
															<TableCell
																className={
																	HH_TABLE_CELL
																}
															>
																<div className="flex items-center space-x-2">
																	<Button
																		size="sm"
																		className={cn(
																			HH_BTN_PRIMARY,
																			HH_BTN_SM,
																		)}
																		onClick={() =>
																			handleApplicationAction(
																				application.id,
																				"approve",
																			)
																		}
																	>
																		<UserCheck className="w-4 h-4 mr-1" />
																		通过
																	</Button>
																	<Button
																		size="sm"
																		variant="outline"
																		className={cn(
																			HH_BTN_GHOST,
																			HH_BTN_DANGER_TEXT,
																			HH_BTN_SM,
																		)}
																		onClick={() =>
																			handleApplicationAction(
																				application.id,
																				"reject",
																			)
																		}
																	>
																		<UserX className="w-4 h-4 mr-1" />
																		拒绝
																	</Button>
																</div>
															</TableCell>
														</TableRow>
													),
												)}
											</TableBody>
										</Table>
									</div>
								</div>
							) : (
								<div className={cn(HH_CARD_DASHED, "py-8")}>
									暂无待处理的直接申请
								</div>
							)}
						</CardContent>
					</Card>

					{/* 成员邀请 */}
					<Card className={HH_CARD}>
						<CardHeader>
							<CardTitle className={HH_H3}>
								直接加入邀请
							</CardTitle>
							<CardDescription className={HH_META}>
								待处理直接加入邀请 {pendingInvitations.length}{" "}
								个
							</CardDescription>
						</CardHeader>
						<CardContent>
							{invitationsLoadFailed ? (
								// GAP-09：邀请加载失败显式说明 + 重试（不伪装「暂无邀请」）
								<div className={cn(HH_CARD_DASHED, "py-8")}>
									<p className="text-sm font-semibold text-hh-ink">
										邀请列表加载失败
									</p>
									<p className={cn("mt-1", HH_META)}>
										网络或服务暂时不可用，请稍后重试。
									</p>
									<Button
										variant="outline"
										size="sm"
										className={cn(
											HH_BTN_GHOST,
											HH_BTN_SM,
											"mt-3",
										)}
										onClick={() => fetchInvitations()}
									>
										重试
									</Button>
								</div>
							) : pendingInvitations.length > 0 ? (
								<div className={HH_TABLE_CONTAINER}>
									{/* D-ORG-01 同病同修：内层横向滚动兜底 */}
									<div className="overflow-x-auto">
										<Table>
											<TableHeader>
												<TableRow className="hover:bg-transparent">
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														被邀请人
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														邀请人
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														邀请时间
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														过期时间
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														邀请信息
													</TableHead>
													<TableHead
														className={
															HH_TABLE_HEAD
														}
													>
														操作
													</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{pendingInvitations.map(
													(invitation) => {
														const questionnaire =
															invitation.metadata
																?.inviterQuestionnaire;
														return (
															<TableRow
																key={
																	invitation.id
																}
															>
																<TableCell
																	className={cn(
																		HH_TABLE_CELL,
																		"font-semibold text-hh-ink",
																	)}
																>
																	<div className="space-y-1">
																		<div>
																			{questionnaire?.inviteeName ||
																				"未知"}
																		</div>
																		{invitation.email && (
																			<div className="text-xs text-hh-muted">
																				{
																					invitation.email
																				}
																			</div>
																		)}
																	</div>
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	<div className="space-y-1">
																		<div>
																			{invitation
																				.inviter
																				?.name ||
																				"未知用户"}
																		</div>
																		{invitation
																			.inviter
																			?.email && (
																			<div className="text-xs text-hh-muted">
																				{
																					invitation
																						.inviter
																						.email
																				}
																			</div>
																		)}
																	</div>
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	{new Date(
																		invitation.createdAt,
																	).toLocaleDateString()}
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	<div
																		className={`text-sm ${
																			new Date(
																				invitation.expiresAt,
																			) <=
																			new Date()
																				? "text-hh-orange-d"
																				: "text-hh-ink"
																		}`}
																	>
																		{new Date(
																			invitation.expiresAt,
																		).toLocaleDateString()}
																	</div>
																</TableCell>
																<TableCell
																	className={cn(
																		HH_TABLE_CELL,
																		"max-w-md",
																	)}
																>
																	{questionnaire ? (
																		<Dialog>
																			<DialogTrigger
																				asChild
																			>
																				<Button
																					variant="ghost"
																					size="sm"
																					className="h-auto p-0 text-left font-normal hover:underline"
																				>
																					查看问卷详情
																				</Button>
																			</DialogTrigger>
																			{/* MODAL-FIT-R1 D2：超大内容档上限 sm:max-w-3xl（原 max-w-4xl 超口径，
																				两段文字块无需更宽）；sm: 前缀使移动端回落共享全宽档 */}
																			<DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-y-auto">
																				<DialogHeader>
																					<DialogTitle>
																						邀请问卷详情
																						-{" "}
																						{
																							questionnaire.inviteeName
																						}
																					</DialogTitle>
																					<DialogDescription>
																						由{" "}
																						{invitation
																							.inviter
																							?.name ||
																							"未知用户"}{" "}
																						填写于{" "}
																						{new Date(
																							invitation.createdAt,
																						).toLocaleString()}
																					</DialogDescription>
																				</DialogHeader>
																				<div className="space-y-6 py-4">
																					<div className="space-y-2">
																						<h4 className="font-medium text-sm text-hh-muted">
																							邀请理由
																						</h4>
																						<div className="p-3 bg-hh-fill rounded-[14px] text-sm whitespace-pre-wrap">
																							{questionnaire.invitationReason ||
																								"邀请人未填写"}
																						</div>
																					</div>
																					<div className="space-y-2">
																						<h4 className="font-medium text-sm text-hh-muted">
																							符合加入条件的依据
																						</h4>
																						<div className="p-3 bg-hh-fill rounded-[14px] text-sm whitespace-pre-wrap">
																							{questionnaire.eligibilityDetails ||
																								"邀请人未补充"}
																						</div>
																					</div>
																				</div>
																			</DialogContent>
																		</Dialog>
																	) : (
																		<span className="text-sm text-hh-muted">
																			无问卷数据
																		</span>
																	)}
																</TableCell>
																<TableCell
																	className={
																		HH_TABLE_CELL
																	}
																>
																	<div className="flex items-center space-x-2">
																		<Button
																			size="sm"
																			className={cn(
																				HH_BTN_PRIMARY,
																				HH_BTN_SM,
																			)}
																			onClick={() =>
																				handleInvitationAction(
																					invitation.id,
																					"approve",
																				)
																			}
																			disabled={
																				new Date(
																					invitation.expiresAt,
																				) <=
																				new Date()
																			}
																		>
																			<UserCheck className="w-4 h-4 mr-1" />
																			通过
																		</Button>
																		<Button
																			size="sm"
																			variant="outline"
																			className={cn(
																				HH_BTN_GHOST,
																				HH_BTN_DANGER_TEXT,
																				HH_BTN_SM,
																			)}
																			onClick={() =>
																				handleInvitationAction(
																					invitation.id,
																					"reject",
																				)
																			}
																		>
																			<UserX className="w-4 h-4 mr-1" />
																			拒绝
																		</Button>
																	</div>
																</TableCell>
															</TableRow>
														);
													},
												)}
											</TableBody>
										</Table>
									</div>
								</div>
							) : (
								<div className={cn(HH_CARD_DASHED, "py-8")}>
									暂无待处理的直接加入邀请
								</div>
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent value="functionalRoles" className="space-y-6">
					<OrganizationFunctionalRolesPanel
						organizationSlug={resolvedOrganizationSlug}
						organizationId={organizationData?.id}
						members={members}
					/>
				</TabsContent>
			</Tabs>

			{/* Send Message Modal */}
			<SendMessageModal
				open={showMessageModal}
				onOpenChange={(open) => {
					setShowMessageModal(open);
					// G13-D V08：关闭后焦点归还「群发消息」触发钮
					if (!open) {
						window.setTimeout(
							() => messageTriggerRef.current?.focus(),
							0,
						);
					}
				}}
				onSendMessage={handleSendMessage}
				selectedCount={selectedMembers.size}
				totalCount={members.length}
			/>

			{/* Invite Member Modal */}
			<Dialog
				open={showInviteModal}
				onOpenChange={(open) => {
					setShowInviteModal(open);
					// G13-D V08：关闭后焦点归还「邀请成员」触发钮
					if (!open) {
						window.setTimeout(
							() => inviteTriggerRef.current?.focus(),
							0,
						);
					}
				}}
			>
				{/* MODAL-FIT-R1 D2：表单档 sm:max-w-2xl（InviteMemberForm 内部单 lg 档
					两列平铺需宽度承接）；sm: 前缀使移动端回落共享全宽档 */}
				<DialogContent className="sm:max-w-2xl">
					<DialogHeader>
						<DialogTitle>邀请成员</DialogTitle>
						<DialogDescription>
							邀请新成员加入组织
						</DialogDescription>
					</DialogHeader>
					{organizationData && (
						<div className="py-4">
							<InviteMemberForm
								organizationId={organizationData.id}
								organizationSlug={organizationData.slug}
								onMemberAdded={fetchMembers}
							/>
						</div>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}

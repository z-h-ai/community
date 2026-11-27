"use client";

import { EmailComposerForm } from "@/modules/account/emails/components/EmailComposerForm";
import type { EmailTemplateOption } from "@/modules/account/emails/components/EmailComposerForm";
import { cn } from "@community/lib-shared/utils";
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
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Label } from "@community/ui/ui/label";
import { Building2, Mail, Send, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

interface User {
	id: string;
	name: string;
	email: string;
}

interface Organization {
	id: string;
	name: string;
	memberCount: number;
}

// FE-1（工单 T-ADMIN-V31-01 HD-6a）：邮件域三页互链条（P020 入口核对）。
// pill 语言同 AdminNav（选中 = selected 底白字，hover = orange-soft/orange-d）；
// 「总览」同时覆盖 /admin/emails 入口页与 /admin/emails/dashboard 直达页。
const EMAIL_SCOPE_LINKS = [
	{ href: "/admin/emails/dashboard", label: "总览" },
	{ href: "/admin/emails/analytics", label: "分析" },
	{ href: "/admin/emails/campaigns", label: "活动" },
];

const isEmailScopeLinkActive = (pathname: string, href: string) => {
	if (href === "/admin/emails/dashboard") {
		// dashboard 分支需含精确路径（直达 /admin/emails/dashboard 时「总览」应高亮，PV-ADMIN-002）
		return (
			pathname === href ||
			pathname === "/admin/emails" ||
			pathname.startsWith(`${href}/`)
		);
	}
	return pathname === href || pathname.startsWith(`${href}/`);
};

function EmailScopeNav() {
	const pathname = usePathname();

	return (
		<nav className="flex flex-wrap items-center gap-1">
			{EMAIL_SCOPE_LINKS.map((link) => (
				<Link
					key={link.href}
					href={link.href}
					className={cn(
						"inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold transition-[background,color] duration-150 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]",
						isEmailScopeLinkActive(pathname, link.href)
							? "bg-hh-selected text-hh-white"
							: "text-hh-muted hover:bg-hh-orange-soft hover:text-hh-orange-d",
					)}
				>
					{link.label}
				</Link>
			))}
		</nav>
	);
}

export function EmailManagementDashboard() {
	const [templateType, setTemplateType] = useState<string>("");
	const [subject, setSubject] = useState<string>("");
	const [content, setContent] = useState<string>("");
	const [users, setUsers] = useState<User[]>([]);
	const [organizations, setOrganizations] = useState<Organization[]>([]);
	const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
	const [selectedOrganizations, setSelectedOrganizations] = useState<
		string[]
	>([]);
	const [selectAllUsers, setSelectAllUsers] = useState(false);
	const [loading, setLoading] = useState(false);
	const [sending, setSending] = useState(false);
	// ADM-03（工单 T-ADMIN-FIX-01）：建活动 + 群发一条龙拆两步确认——
	// 第一步确认创建活动（POST /campaigns），第二步确认发送（POST /send）；
	// 两个端点与 payload 均零改动，只加确认分支。
	const [createDialogOpen, setCreateDialogOpen] = useState(false);
	const [sendDialogOpen, setSendDialogOpen] = useState(false);
	const [pendingCampaignId, setPendingCampaignId] = useState<string | null>(
		null,
	);

	// 邮件模板选项
	const emailTemplates: EmailTemplateOption[] = [
		{ value: "announcement", label: "📢 公告" },
		{ value: "newsletter", label: "📰 周报" },
		{ value: "system", label: "🔧 系统通知" },
		{ value: "marketing", label: "📢 营销邮件" },
	];

	useEffect(() => {
		fetchUsers();
		fetchOrganizations();
	}, []);

	const fetchUsers = async () => {
		try {
			setLoading(true);
			// 获取足够多的用户用于邮件发送，限制为1000个用户
			const response = await fetch("/api/super-admin/users?limit=1000");
			if (response.ok) {
				const data = await response.json();
				console.log("Users data:", data); // 调试日志
				// 确保用户数据格式正确
				const formattedUsers = (data.users || []).map((user: any) => ({
					id: user.id,
					name: user.name || user.username || user.email,
					email: user.email,
				}));
				setUsers(formattedUsers);
			} else {
				console.error(
					"Failed to fetch users:",
					response.status,
					response.statusText,
				);
				const errorText = await response.text();
				console.error("Error response:", errorText);
			}
		} catch (error) {
			console.error("Failed to fetch users:", error);
		} finally {
			setLoading(false);
		}
	};

	const fetchOrganizations = async () => {
		try {
			// 获取足够多的组织，限制为200个组织
			const response = await fetch("/api/admin/organizations?limit=200");
			if (response.ok) {
				const data = await response.json();
				console.log("Organizations data:", data); // 调试日志
				// 组织数据已经包含了 membersCount 字段
				const orgsWithMemberCount = (data.organizations || []).map(
					(org: any) => ({
						id: org.id,
						name: org.name,
						memberCount: org.membersCount || 0,
					}),
				);
				setOrganizations(orgsWithMemberCount);
			} else {
				console.error(
					"Failed to fetch organizations:",
					response.status,
					response.statusText,
				);
				const errorText = await response.text();
				console.error("Error response:", errorText);
			}
		} catch (error) {
			console.error("Failed to fetch organizations:", error);
		}
	};

	const handleSelectAllUsers = (checked: boolean) => {
		setSelectAllUsers(checked);
		if (checked) {
			setSelectedUsers(users.map((user) => user.id));
		} else {
			setSelectedUsers([]);
		}
	};

	const handleUserSelection = (userId: string, checked: boolean) => {
		if (checked) {
			setSelectedUsers((prev) => [...prev, userId]);
		} else {
			setSelectedUsers((prev) => prev.filter((id) => id !== userId));
			setSelectAllUsers(false);
		}
	};

	const handleOrganizationSelection = (orgId: string, checked: boolean) => {
		if (checked) {
			setSelectedOrganizations((prev) => [...prev, orgId]);
		} else {
			setSelectedOrganizations((prev) =>
				prev.filter((id) => id !== orgId),
			);
		}
	};

	// 估算本次覆盖的收件人数（直选用户 + 所选组织成员数），用于二次确认文案
	const estimatedRecipients =
		selectedUsers.length +
		organizations
			.filter((org) => selectedOrganizations.includes(org.id))
			.reduce((sum, org) => sum + org.memberCount, 0);

	// 第一步：校验 + 打开「创建活动」确认弹窗
	const handleSendEmail = () => {
		if (!templateType || !subject || !content) {
			alert("请填写所有必填字段");
			return;
		}

		if (selectedUsers.length === 0 && selectedOrganizations.length === 0) {
			alert("请选择至少一个用户或组织");
			return;
		}

		setCreateDialogOpen(true);
	};

	// 第二步：确认后创建邮件活动（端点与 payload 不变），再弹出发送二次确认
	const handleCreateCampaign = async () => {
		setCreateDialogOpen(false);

		try {
			setSending(true);

			const campaignData = {
				title: subject,
				description: `简化邮件发送 - ${templateType}`,
				type: templateType.toUpperCase(),
				templateId: "simplifiedEmail",
				subject,
				content: {
					content,
					title: subject,
					senderName: "Zhihui Team",
				},
				audienceConfig: {
					userIds: selectedUsers,
					organizationIds: selectedOrganizations,
				},
			};

			// 创建邮件活动
			const createResponse = await fetch("/api/admin/emails/campaigns", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(campaignData),
			});

			if (!createResponse.ok) {
				throw new Error("创建邮件活动失败");
			}

			const { campaign } = await createResponse.json();
			setPendingCampaignId(campaign.id);
			setSendDialogOpen(true);
		} catch (error) {
			console.error("Failed to create campaign:", error);
			alert(
				`发送失败: ${error instanceof Error ? error.message : "未知错误"}`,
			);
		} finally {
			setSending(false);
		}
	};

	// 第三步：发送二次确认后才调用既有发送端点
	const handleConfirmSend = async () => {
		setSendDialogOpen(false);

		if (!pendingCampaignId) {
			return;
		}

		try {
			setSending(true);

			const sendResponse = await fetch(
				`/api/admin/emails/campaigns/${pendingCampaignId}/send`,
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ confirm: true }), // ADMIN-08: send 需显式确认
				},
			);

			if (!sendResponse.ok) {
				throw new Error("发送邮件失败");
			}

			const { recipientCount } = await sendResponse.json();

			alert(`邮件发送成功！预计发送给 ${recipientCount} 个用户`);

			// 重置表单
			setTemplateType("");
			setSubject("");
			setContent("");
			setSelectedUsers([]);
			setSelectedOrganizations([]);
			setSelectAllUsers(false);
		} catch (error) {
			console.error("Failed to send email:", error);
			alert(
				`发送失败: ${error instanceof Error ? error.message : "未知错误"}`,
			);
		} finally {
			setSending(false);
			setPendingCampaignId(null);
		}
	};

	const handleTemplateSelect = (
		value: string,
		template?: EmailTemplateOption,
	) => {
		setTemplateType(value);
		if (template?.defaultSubject !== undefined) {
			setSubject(template.defaultSubject);
		}
		if (template?.defaultContent !== undefined) {
			setContent(template.defaultContent);
		}
	};

	return (
		<div className="p-6 space-y-6">
			{/* FE-1（工单 T-ADMIN-V31-01）：三页互链条，挂页头最上，不重构既有布局 */}
			<EmailScopeNav />
			<div>
				<h2 className="text-3xl font-bold">邮件发送</h2>
				<p className="text-muted-foreground mt-2">
					选择模板，填写内容，选择收件人并发送邮件
				</p>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
				<EmailComposerForm
					title="邮件内容"
					description="选择邮件模板并填写内容"
					icon={<Mail className="w-5 h-5" />}
					templates={emailTemplates}
					selectedTemplate={templateType}
					onTemplateSelect={handleTemplateSelect}
					subject={subject}
					onSubjectChange={setSubject}
					content={content}
					onContentChange={setContent}
				/>

				{/* 收件人选择 */}
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center">
							<Users className="w-5 h-5 mr-2" />
							收件人选择
						</CardTitle>
						<CardDescription>
							选择要发送邮件的用户或组织
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						{/* 用户选择 */}
						<div>
							<div className="flex items-center justify-between mb-2">
								<Label>用户</Label>
								<div className="flex items-center space-x-2">
									<Checkbox
										id="selectAll"
										checked={selectAllUsers}
										onCheckedChange={handleSelectAllUsers}
									/>
									<Label
										htmlFor="selectAll"
										className="text-sm"
									>
										全选
									</Label>
								</div>
							</div>
							<div className="max-h-48 overflow-y-auto border rounded-md p-2 space-y-2">
								{loading ? (
									<p className="text-center text-muted-foreground">
										加载中...
									</p>
								) : users.length === 0 ? (
									<p className="text-center text-muted-foreground">
										暂无用户
									</p>
								) : (
									users.map((user) => (
										<div
											key={user.id}
											className="flex items-center space-x-2"
										>
											<Checkbox
												id={`user-${user.id}`}
												checked={selectedUsers.includes(
													user.id,
												)}
												onCheckedChange={(checked) =>
													handleUserSelection(
														user.id,
														checked as boolean,
													)
												}
											/>
											<Label
												htmlFor={`user-${user.id}`}
												className="text-sm flex-1"
											>
												{user.name} ({user.email})
											</Label>
										</div>
									))
								)}
							</div>
							{selectedUsers.length > 0 && (
								<p className="text-sm text-muted-foreground">
									已选择 {selectedUsers.length} 个用户
								</p>
							)}
						</div>

						{/* 组织选择 */}
						<div>
							<Label className="mb-2 block">组织</Label>
							<div className="max-h-32 overflow-y-auto border rounded-md p-2 space-y-2">
								{organizations.length === 0 ? (
									<p className="text-center text-muted-foreground">
										暂无组织
									</p>
								) : (
									organizations.map((org) => (
										<div
											key={org.id}
											className="flex items-center space-x-2"
										>
											<Checkbox
												id={`org-${org.id}`}
												checked={selectedOrganizations.includes(
													org.id,
												)}
												onCheckedChange={(checked) =>
													handleOrganizationSelection(
														org.id,
														checked as boolean,
													)
												}
											/>
											<Label
												htmlFor={`org-${org.id}`}
												className="text-sm flex-1"
											>
												<Building2 className="w-4 h-4 inline mr-1" />
												{org.name} ({org.memberCount}{" "}
												成员)
											</Label>
										</div>
									))
								)}
							</div>
							{selectedOrganizations.length > 0 && (
								<p className="text-sm text-muted-foreground">
									已选择 {selectedOrganizations.length} 个组织
								</p>
							)}
						</div>
					</CardContent>
				</Card>
			</div>

			{/* 发送按钮 */}
			<Card>
				<CardContent className="pt-6">
					<div className="flex justify-between items-center">
						<div>
							<p className="text-sm text-muted-foreground">
								将发送到：{selectedUsers.length} 个用户，
								{selectedOrganizations.length} 个组织
							</p>
						</div>
						<Button
							onClick={handleSendEmail}
							disabled={
								sending || !templateType || !subject || !content
							}
							size="lg"
						>
							{sending ? (
								<>
									<div className="animate-spin w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full" />
									发送中...
								</>
							) : (
								<>
									<Send className="w-4 h-4 mr-2" />
									发送邮件
								</>
							)}
						</Button>
					</div>
				</CardContent>
			</Card>

			{/* ADM-03（工单 T-ADMIN-FIX-01）：第一步确认——创建邮件活动（POST /campaigns） */}
			<Dialog
				open={createDialogOpen}
				onOpenChange={(open) => {
					if (!open) {
						setCreateDialogOpen(false);
					}
				}}
			>
				{/* MODAL-FIT-R1：确认类显式定档 md（SHELL 拟改共享默认 2xl，实例须自写宽度） */}
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>确认创建邮件活动</DialogTitle>
						<DialogDescription>
							即将创建活动「{subject}」，收件范围为{" "}
							{selectedUsers.length} 位直选用户与{" "}
							{selectedOrganizations.length}{" "}
							个组织的成员，预计覆盖 {estimatedRecipients} 人。
							<br />
							创建成功后仍需二次确认，邮件才会发出。
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setCreateDialogOpen(false)}
						>
							取消
						</Button>
						<Button
							onClick={handleCreateCampaign}
							disabled={sending}
						>
							{sending ? "创建中..." : "确认创建"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* ADM-03（工单 T-ADMIN-FIX-01）：第二步确认——发送邮件（POST /send） */}
			<Dialog
				open={sendDialogOpen}
				onOpenChange={(open) => {
					if (!open) {
						setSendDialogOpen(false);
					}
				}}
			>
				{/* MODAL-FIT-R1：确认类显式定档 md（SHELL 拟改共享默认 2xl，实例须自写宽度） */}
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>确认发送邮件</DialogTitle>
						<DialogDescription>
							活动已创建完成，确认后邮件将立即进入发送队列，预计发送给{" "}
							{estimatedRecipients} 位收件人。
							<br />
							发送后无法撤回，请确认收件范围无误。
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setSendDialogOpen(false)}
						>
							取消
						</Button>
						<Button onClick={handleConfirmSend} disabled={sending}>
							{sending ? "发送中..." : "确认发送"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}

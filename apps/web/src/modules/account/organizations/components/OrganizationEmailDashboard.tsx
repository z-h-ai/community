"use client";

import { EmailComposerForm } from "@/modules/account/emails/components/EmailComposerForm";
import type { EmailTemplateOption } from "@/modules/account/emails/components/EmailComposerForm";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_GROUP_TITLE,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_NOTICE_WARN,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_SELECT_TRIGGER,
	HH_STAT_NUM,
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
} from "@community/ui/ui/alert-dialog";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Label } from "@community/ui/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Mail, Send, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

// 弹层档（值表 §10.6，同值复写、取值源唯一——跨域常量模块不补导出，本文件内复写）
const HH_DIALOG_CONTENT =
	"max-h-[90vh] gap-4 overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg";
const HH_DIALOG_TITLE = "text-lg leading-[1.3] font-extrabold text-hh-ink";
const HH_DIALOG_ACTION = `${HH_BTN_PRIMARY} ${HH_BTN_SM}`;
const HH_DIALOG_CANCEL = `rounded-full border-0 bg-hh-surface text-hh-ink shadow-hh hover:border-transparent hover:bg-hh-fill hover:text-hh-ink ${HH_BTN_SM}`;

interface OrganizationMember {
	id: string;
	name: string;
	email: string;
	role: string;
	membershipLevel?: string | null;
	userRoleString?: string | null;
}

const ROLE_LABELS: Record<string, string> = {
	owner: "组织拥有者",
	admin: "管理员",
	member: "普通成员",
};

export function OrganizationEmailDashboard() {
	const params = useParams();
	const organizationSlug = (params.slug ?? params.organizationSlug) as string;
	const [members, setMembers] = useState<OrganizationMember[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [sending, setSending] = useState(false);
	// GAP-11：群发前二次确认
	const [confirmSendOpen, setConfirmSendOpen] = useState(false);

	// 邮件表单状态
	const [emailType, setEmailType] = useState<string>("");
	const [subject, setSubject] = useState<string>("");
	const [content, setContent] = useState<string>("");
	const [roleFilter, setRoleFilter] = useState<string>("all");
	const [membershipFilter, setMembershipFilter] = useState<string>("all");

	const roleOptions = useMemo(
		() =>
			Array.from(
				new Set(members.map((member) => member.role).filter(Boolean)),
			),
		[members],
	);

	const membershipOptions = useMemo(
		() =>
			Array.from(
				new Set(
					members
						.map((member) => member.membershipLevel)
						.filter(
							(level): level is string =>
								!!level && level.trim().length > 0,
						),
				),
			),
		[members],
	);

	const filteredMembers = useMemo(() => {
		return members.filter((member) => {
			const roleMatch =
				roleFilter === "all" || member.role === roleFilter;
			const membershipMatch =
				membershipFilter === "all" ||
				member.membershipLevel === membershipFilter;
			return roleMatch && membershipMatch;
		});
	}, [members, roleFilter, membershipFilter]);

	const filteredAdminCount = useMemo(
		() =>
			filteredMembers.filter(
				(member) => member.role === "admin" || member.role === "owner",
			).length,
		[filteredMembers],
	);

	const filteredMemberCount = useMemo(
		() =>
			filteredMembers.filter((member) => member.role === "member").length,
		[filteredMembers],
	);

	// 邮件模板选项
	const emailTemplates: EmailTemplateOption[] = [
		{
			value: "announcement",
			label: "📢 重要公告",
			defaultSubject: "【组织公告】重要通知",
			defaultContent:
				"亲爱的组织成员，\n\n我们有重要信息需要与您分享：\n\n[请在此处填写公告内容]\n\n感谢您对组织的支持！\n\n此致\n组织管理团队",
		},
		{
			value: "event",
			label: "🎉 活动通知",
			defaultSubject: "【活动通知】精彩活动等您参与",
			defaultContent:
				"亲爱的组织成员，\n\n我们即将举办一场精彩的活动，诚邀您参与：\n\n活动名称：[活动名称]\n活动时间：[活动时间]\n活动地点：[活动地点]\n\n请及时报名参与！\n\n此致\n组织管理团队",
		},
		{
			value: "update",
			label: "📝 组织动态",
			defaultSubject: "【组织动态】近期更新",
			defaultContent:
				"亲爱的组织成员，\n\n与您分享组织的最新动态：\n\n[请在此处填写动态内容]\n\n感谢您的关注！\n\n此致\n组织管理团队",
		},
	];

	useEffect(() => {
		fetchMembers();
	}, []);

	const fetchMembers = async () => {
		try {
			const response = await fetch(
				`/api/organizations/${organizationSlug}/members`,
			);
			if (response.ok) {
				const data = await response.json();
				// 过滤出有邮箱的成员
				const membersWithEmail = (data.members || [])
					.filter((member: any) => member.user?.email)
					.map((member: any) => ({
						id: member.user.id,
						name:
							member.user.name ||
							member.user.username ||
							"未知用户",
						email: member.user.email,
						role: member.role,
						membershipLevel: member.membershipLevel ?? null,
						userRoleString: member.user.userRoleString ?? null,
					}));
				setMembers(membersWithEmail);
				setLoadFailed(false);
			} else {
				// GAP-09：失败落 loadFailed，不再显示「0 名可发送成员」假空态（P055 先例）
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch organization members:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	const handleTemplateSelect = (
		templateValue: string,
		template?: EmailTemplateOption,
	) => {
		setEmailType(templateValue);
		const targetTemplate =
			template ?? emailTemplates.find((t) => t.value === templateValue);

		if (targetTemplate) {
			setSubject(targetTemplate.defaultSubject ?? "");
			setContent(targetTemplate.defaultContent ?? "");
		} else {
			setSubject("");
			setContent("");
		}
	};

	// GAP-11：校验通过后先弹确认框，真正发送在 performSend
	const sendEmail = () => {
		if (!emailType || !subject.trim() || !content.trim()) {
			toast.error("请填写完整的邮件信息");
			return;
		}

		if (members.length === 0) {
			toast.error("组织中没有可发送邮件的成员");
			return;
		}

		if (filteredMembers.length === 0) {
			toast.error("当前筛选条件下暂无可发送邮件的成员");
			return;
		}

		setConfirmSendOpen(true);
	};

	const performSend = async () => {
		setSending(true);
		try {
			const response = await fetch(
				`/api/organizations/${organizationSlug}/admin/emails/send`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						type: emailType,
						subject,
						content,
						recipients: filteredMembers.map(
							(member) => member.email,
						),
					}),
				},
			);

			if (response.ok) {
				toast.success(
					`邮件发送成功！已发送给 ${filteredMembers.length} 位组织成员`,
				);
				// 清空表单
				setEmailType("");
				setSubject("");
				setContent("");
			} else {
				const error = await response.json();
				toast.error(`发送失败：${error.message || "未知错误"}`);
			}
		} catch (error) {
			console.error("Failed to send email:", error);
			toast.error("发送失败，请稍后重试");
		} finally {
			setSending(false);
			setConfirmSendOpen(false);
		}
	};

	if (loadFailed) {
		// GAP-09：加载失败 = 虚线卡 + 说明 + 重试（P055 先例，不伪装空态）
		return (
			<div className={cn(HH_CARD_DASHED, "py-10")}>
				<p className="text-sm font-semibold text-hh-ink">
					组织成员列表加载失败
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
		<div className="space-y-4 sm:space-y-6">
			{/* 页内区块标题（壳层 layout 持有 .h1，此处为 .sec-title 20/800） */}
			<div>
				<h2 className={HH_SEC_TITLE}>邮件发送</h2>
				<p className={HH_PAGE_SUB}>向组织成员发送通知邮件</p>
			</div>

			{/* 成员统计（值表 §10.2 .card + §2.2 .num：大数字一律 ink，不再 blue/green 三色） */}
			<Card className={HH_CARD}>
				<CardHeader>
					<CardTitle className={HH_H3}>
						<Users className="mr-2 inline h-5 w-5 align-[-3px] text-hh-muted" />
						收件人统计
					</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
						<div className="text-center">
							<div className={HH_STAT_NUM}>
								{filteredMembers.length}
							</div>
							<p className={HH_MUTED_TEXT}>符合筛选条件的成员</p>
						</div>
						<div className="text-center">
							<div className={HH_STAT_NUM}>
								{filteredAdminCount}
							</div>
							<p className={HH_MUTED_TEXT}>管理员 / 拥有者</p>
						</div>
						<div className="text-center">
							<div className={HH_STAT_NUM}>
								{filteredMemberCount}
							</div>
							<p className={HH_MUTED_TEXT}>普通成员</p>
						</div>
					</div>
					<p className={`${HH_MUTED_TEXT} mt-4 text-center`}>
						共有 {members.length} 名成员填写了邮箱地址。
					</p>
				</CardContent>
			</Card>

			{/* 筛选条件（值表 §10.3/§10.4 token 版 `.select`，组题 .group-title） */}
			<Card className={HH_CARD}>
				<CardHeader>
					<CardTitle className={HH_H3}>筛选条件</CardTitle>
					<CardDescription className={HH_META}>
						根据角色或成员身份筛选收件人，未选择时默认发送给所有有邮箱的成员。
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="grid gap-4 md:grid-cols-2">
						<div>
							<Label className={`mb-1 block ${HH_GROUP_TITLE}`}>
								组织角色
							</Label>
							<Select
								value={roleFilter}
								onValueChange={setRoleFilter}
							>
								<SelectTrigger className={HH_SELECT_TRIGGER}>
									<SelectValue placeholder="选择角色" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">
										全部角色
									</SelectItem>
									{roleOptions.map((role) => (
										<SelectItem key={role} value={role}>
											{ROLE_LABELS[role] ?? role}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div>
							<Label className={`mb-1 block ${HH_GROUP_TITLE}`}>
								成员身份
							</Label>
							<Select
								value={membershipFilter}
								onValueChange={setMembershipFilter}
								disabled={membershipOptions.length === 0}
							>
								<SelectTrigger className={HH_SELECT_TRIGGER}>
									<SelectValue
										placeholder={
											membershipOptions.length === 0
												? "没有可选的成员身份"
												: "选择成员身份"
										}
									/>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">
										全部身份
									</SelectItem>
									{membershipOptions.map((level) => (
										<SelectItem key={level} value={level}>
											{level}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* 撰写表单：组件本体在白名单外不改，经 className prop 注入 .card 皮肤；
			    extraHeader 的 yellow 警示条 → 值表 §11.4 唯一警告色对 #FFF4D6/#8A6400 */}
			<EmailComposerForm
				className={HH_CARD}
				title="发送邮件"
				description="选择模板并编辑内容，系统会自动跳过无法发送的邮箱"
				icon={<Mail className="h-5 w-5" />}
				templates={emailTemplates}
				selectedTemplate={emailType}
				onTemplateSelect={handleTemplateSelect}
				subject={subject}
				onSubjectChange={setSubject}
				content={content}
				onContentChange={setContent}
				disabled={members.length === 0 || !emailType}
				extraHeader={
					members.length === 0 ? (
						<div className={HH_NOTICE_WARN}>
							组织中没有填写邮箱地址的成员，暂时无法发送邮件。
						</div>
					) : null
				}
			/>

			{/* 发送动作（写动作链路零改动：仅视觉迁移为 .btn-primary） */}
			<div className="mt-4">
				<Button
					onClick={sendEmail}
					disabled={
						sending ||
						!emailType ||
						!subject.trim() ||
						!content.trim() ||
						filteredMembers.length === 0
					}
					className={`${HH_BTN_PRIMARY} w-full`}
				>
					<Send className="mr-2 h-4 w-4" />
					{sending
						? "发送中..."
						: `发送给 ${filteredMembers.length} 位成员`}
				</Button>
			</div>

			{/* GAP-11：群发前二次确认（D-7） */}
			<AlertDialog open={confirmSendOpen}>
				<AlertDialogContent className={HH_DIALOG_CONTENT}>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							确认发送群发邮件
						</AlertDialogTitle>
						<AlertDialogDescription>
							将向 {filteredMembers.length} 位组织成员发送「
							{subject || "无主题邮件"}
							」，发送后不可撤回。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel
							className={HH_DIALOG_CANCEL}
							disabled={sending}
						>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							className={HH_DIALOG_ACTION}
							disabled={sending}
							onClick={(event) => {
								event.preventDefault();
								performSend();
							}}
						>
							{sending ? "发送中..." : "确认发送"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

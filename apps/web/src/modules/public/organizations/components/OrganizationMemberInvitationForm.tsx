"use client";

import { useAuthStatus } from "@/hooks/useAuthStatus";
import {
	HH_BTN_LG,
	HH_INPUT,
	HH_NOTICE_SOFT,
} from "@/modules/public/organizations/components/huahuo-org-forms";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_CARD,
	HH_MUTED_TEXT,
	HH_PAGE_TITLE,
	HH_SEC_TITLE,
} from "@/modules/public/organizations/components/huahuo-organizations";
import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import {
	ArrowLeft,
	CheckCircle,
	Copy,
	Info,
	Link2,
	Loader2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface OrganizationData {
	id: string;
	name: string;
	slug: string;
	summary: string | null;
	logo: string | null;
}

interface OrganizationMemberInvitationFormProps {
	slug: string;
}

export function OrganizationMemberInvitationForm({
	slug,
}: OrganizationMemberInvitationFormProps) {
	const [organization, setOrganization] = useState<OrganizationData | null>(
		null,
	);
	const [loading, setLoading] = useState(true);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitted, setSubmitted] = useState(false);
	const [invitationUrl, setInvitationUrl] = useState("");
	const [membershipStatus, setMembershipStatus] = useState<
		"loading" | "member" | "non-member"
	>("loading");

	const router = useRouter();
	const authStatus = useAuthStatus();
	const currentUser = authStatus.user;

	useEffect(() => {
		fetchOrganization();
		checkMembershipStatus();
	}, [slug, currentUser]);

	const fetchOrganization = async () => {
		try {
			const response = await fetch(`/api/organizations/by-slug/${slug}`);
			if (response.ok) {
				const data = await response.json();
				setOrganization(data);
			} else if (response.status === 404) {
				setOrganization(null);
				setMembershipStatus("non-member");
			}
		} catch (error) {
			console.error("Failed to fetch organization:", error);
		} finally {
			setLoading(false);
		}
	};

	const checkMembershipStatus = async () => {
		if (!currentUser) {
			const redirectTo = `/orgs/${slug}/invite-member`;
			router.push(
				`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`,
			);
			return;
		}

		try {
			const response = await fetch(`/api/organizations/by-slug/${slug}`);
			if (response.ok) {
				const data = await response.json();
				const isMember = data.members?.some(
					(m: any) => m.user.id === currentUser.id,
				);
				setMembershipStatus(isMember ? "member" : "non-member");

				// 非成员不允许访问此页面
				if (!isMember) {
					router.push(`/orgs/${slug}`);
				}
			}
		} catch (error) {
			console.error("Failed to check membership:", error);
			setMembershipStatus("non-member");
		}
	};

	const handleGenerateLink = async () => {
		if (!organization || !currentUser) {
			return;
		}
		setIsSubmitting(true);
		try {
			const response = await fetch(
				"/api/organizations/member-invitations",
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						organizationId: organization.id,
					}),
				},
			);

			if (response.ok) {
				const data = await response.json();
				setInvitationUrl(data.invitationUrl || "");
				setSubmitted(true);
			} else {
				const errorData = await response.json();
				throw new Error(
					errorData.error || "Failed to create invitation",
				);
			}
		} catch (error) {
			console.error("Failed to submit invitation:", error);
			toast.error(
				error instanceof Error ? error.message : "提交邀请失败",
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleCopyLink = async () => {
		try {
			await navigator.clipboard.writeText(invitationUrl);
			toast.success("邀请链接已复制到剪贴板");
		} catch (error) {
			toast.error("复制失败，请手动复制链接");
		}
	};

	if (loading || membershipStatus === "loading") {
		return (
			<div className="flex min-h-screen items-center justify-center">
				<div className="h-8 w-8 animate-spin rounded-full border-b-2 border-hh-orange" />
			</div>
		);
	}

	if (!organization || membershipStatus === "non-member") {
		return null;
	}

	// 成功提交后的界面
	if (submitted) {
		const orgDetailsHref = `/orgs/${organization.slug}`;

		return (
			<div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
				<div className="mb-6">
					<Button
						variant="ghost"
						className={cn(HH_BTN_GHOST, "gap-2")}
						asChild
					>
						<Link href={orgDetailsHref}>
							<ArrowLeft className="h-4 w-4" />
							返回组织页面
						</Link>
					</Button>
				</div>

				<div className="space-y-6 py-12 text-center">
					<CheckCircle className="mx-auto h-16 w-16 text-hh-orange" />
					<div className="space-y-3">
						<h1 className={HH_PAGE_TITLE}>邀请链接已生成</h1>
						<p className={HH_MUTED_TEXT}>
							请将链接分享给对方填写申请
						</p>
					</div>

					<div className={cn(HH_CARD, "mx-auto max-w-2xl text-left")}>
						<div className="mb-6 flex items-center gap-2">
							<Link2 className="h-5 w-5 text-hh-orange" />
							<h2 className={HH_SEC_TITLE}>邀请链接</h2>
						</div>
						<div className="space-y-4">
							<div className="flex flex-col gap-2 sm:flex-row">
								<Input
									readOnly
									value={invitationUrl}
									className={cn(
										HH_INPUT,
										"bg-hh-fill font-mono text-xs",
									)}
								/>
								<Button
									type="button"
									variant="outline"
									className={HH_BTN_GHOST}
									onClick={handleCopyLink}
								>
									<Copy className="mr-2 h-4 w-4" /> 复制链接
								</Button>
							</div>
							<div
								className={cn(
									HH_NOTICE_SOFT,
									"flex items-start gap-2",
								)}
							>
								<Info className="mt-0.5 h-4 w-4 shrink-0" />
								<span className="min-w-0 flex-1">
									链接将打开申请表，邀请人信息会自动带入，无需对方重复填写。
								</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		);
	}

	// 邀请问卷表单
	const orgDetailsHref = `/orgs/${organization.slug}`;
	return (
		<div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
			<div className="mb-6">
				<Button
					variant="ghost"
					className={cn(HH_BTN_GHOST, "gap-2")}
					asChild
				>
					<Link href={orgDetailsHref}>
						<ArrowLeft className="h-4 w-4" />
						返回组织页面
					</Link>
				</Button>
			</div>

			<div className="mb-8">
				<div className="mb-4 flex items-center gap-4">
					<Avatar className="h-16 w-16">
						<AvatarImage src={organization.logo || ""} />
						<AvatarFallback className="bg-hh-primary text-lg font-bold text-hh-white">
							{organization.name.charAt(0)}
						</AvatarFallback>
					</Avatar>
					<div>
						<h1 className={HH_PAGE_TITLE}>
							邀请成员加入 {organization.name}
						</h1>
						<p className="mt-1 text-sm leading-[1.6] text-hh-muted">
							{organization.summary ||
								"生成邀请链接，分享给对方填写申请"}
						</p>
					</div>
				</div>
			</div>

			<div className={cn(HH_NOTICE_SOFT, "mb-6 flex items-start gap-2")}>
				<Info className="mt-0.5 h-4 w-4 shrink-0" />
				<span className="min-w-0 flex-1">
					生成的链接会打开申请表，邀请人信息自动带入。
				</span>
			</div>

			<div className={HH_CARD}>
				<div className="mb-6 flex items-center gap-2">
					<Link2 className="h-5 w-5 text-hh-orange" />
					<h2 className={HH_SEC_TITLE}>生成邀请链接</h2>
				</div>
				<div className="space-y-6">
					<p className={HH_MUTED_TEXT}>
						点击按钮生成链接，分享给对方填写申请。
					</p>
					<div className="flex justify-end">
						<Button
							type="button"
							disabled={isSubmitting}
							className={cn(
								HH_BTN_PRIMARY,
								HH_BTN_LG,
								"w-full sm:w-auto",
							)}
							onClick={handleGenerateLink}
						>
							{isSubmitting ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									生成邀请链接...
								</>
							) : (
								<>
									<Link2 className="mr-2 h-4 w-4" />
									生成邀请链接
								</>
							)}
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}

import { db } from "@community/lib-server/database";
import { getSession } from "@shared/auth/lib/server";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
} from "@account/profile/components/huahuo-profile";
import { ProfileEditForm } from "@account/profile/components/ProfileEditForm";
import { UserAvatarForm } from "@account/settings/components/UserAvatarForm";
import { SettingsList } from "@shared/components/SettingsList";
import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { toLocalDisplayUrl } from "@/server/storage/public-url";

export async function generateMetadata() {
	const t = await getTranslations();

	return {
		title: t("profile.title"),
	};
}

export default async function ProfilePage({
	searchParams,
}: {
	searchParams: Promise<{
		[key: string]: string | string[] | undefined;
		invitationId?: string;
	}>;
}) {
	const params = await searchParams;
	const rawInvitationId = params.invitationId;
	const invitationId = Array.isArray(rawInvitationId)
		? rawInvitationId[0]
		: rawInvitationId;
	const normalizedInvitationId =
		typeof invitationId === "string" && invitationId.trim().length > 0
			? invitationId.trim()
			: undefined;
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	const t = await getTranslations();

	// Fetch user profile data directly from database
	const user = await db.user.findUnique({
		where: {
			id: session.user.id,
		},
		select: {
			id: true,
			name: true,
			email: true,
			username: true,
			bio: true,
			region: true, // 地区字段
			phoneNumber: true,
			gender: true,
			userRoleString: true, // 用户角色（字符串类型）
			currentWorkOn: true, // 当前在做
			githubUrl: true,
			twitterUrl: true,
			websiteUrl: true,
			wechatId: true,
			wechatQrCode: true, // 微信二维码
			cpValue: true,
			joinedAt: true,
			profileViews: true,
			profilePublic: true,
			showEmail: true,
			showWechat: true,
			skills: true, // 统一技能字段
			// 简化的资源匹配字段
			whatICanOffer: true,
			whatIAmLookingFor: true,
			lifeStatus: true, // 当前状态
			// 身份验证字段（S3ACCT-3：不查则 Identity 弹窗预填恒空、徽章恒
			// 「未填写」）。安全边界：本页有 getSession 门槛（无 session 重定向
			// /auth/login），且 where id = session.user.id，只回本人数据；
			// 序列化进 RSC payload 的也仅是本人会话视角。
			realName: true,
			idCard: true,
			idCardVerified: true,
			shippingAddress: true,
			shippingName: true,
			shippingPhone: true,
			identityVerifiedAt: true,
		},
	});

	if (!user) {
		throw new Error("User not found");
	}

	// S3ACCT-2：local driver 下 DB 裸 path 的 wechatQrCode 归一为同源回读
	// 相对路径（BasicInfoDialog 回显用）；S3 driver 原样透传
	user.wechatQrCode = toLocalDisplayUrl(user.wechatQrCode) ?? null;

	// 值表 §10.1 `.btn-ghost` + `.btn-sm`：32px 胶囊、surface 底 + --shadow
	const viewProfileLink = user?.username && (
		<Link
			href={`/u/${user.username}`}
			target="_blank"
			className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-transparent bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-[box-shadow,background] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh-lg focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:outline-none"
		>
			<ExternalLink className="h-3.5 w-3.5" />
			个人主页
		</Link>
	);

	// 值表 §10.1 `.btn-primary`：orange 底白字、两档投影（hover 只抬投影）
	const returnToInvitationLink = normalizedInvitationId ? (
		<Link
			href={`/orgs/organization-invitation/${normalizedInvitationId}`}
			className="inline-flex h-8 items-center justify-center rounded-full border border-transparent bg-none bg-hh-primary px-3.5 text-[13px] font-semibold text-hh-white shadow-hh-primary transition-[box-shadow] duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)] focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:outline-none"
		>
			返回加入流程
		</Link>
	) : null;

	const headerAction =
		returnToInvitationLink || viewProfileLink ? (
			<div className="flex flex-wrap items-center gap-2">
				{returnToInvitationLink}
				{viewProfileLink}
			</div>
		) : undefined;

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader title="个人资料编辑" rightAction={headerAction} />

			<div className={HH_PAGE_SHELL}>
				{/* 桌面页头（值表 §2.2 `.page-head`；移动端动作已在 MobilePageHeader） */}
				<div className="mb-6 hidden items-start justify-between gap-4 lg:flex">
					<h1 className={HH_PAGE_TITLE}>个人资料编辑</h1>
					{headerAction}
				</div>
				<SettingsList className="gap-4">
					<UserAvatarForm />
					<ProfileEditForm user={user} />
				</SettingsList>
			</div>
		</div>
	);
}

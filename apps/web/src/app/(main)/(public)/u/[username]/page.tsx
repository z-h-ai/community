import { APP_NAME } from "@/lib/brand";
import { AchievementsSection } from "@/modules/public/profile/components/AchievementsSection";
import { OrganizationsSection } from "@/modules/public/profile/components/OrganizationsSection";
import { ProfileCommentsSection } from "@/modules/public/profile/components/ProfileCommentsSection";
import { ProfileHeader } from "@/modules/public/profile/components/ProfileHeader";
import { ProjectsSection } from "@/modules/public/profile/components/ProjectsSection";
import {
	HH_CANVAS,
	HH_CARD_HERO,
	HH_HERO_SPARK,
	HH_PAGE_SHELL,
} from "@/modules/public/profile/components/huahuo-profile";
import type { UserProfile } from "@/modules/public/profile/types";
import type { ProfileUser } from "@/modules/public/shared/components/UserSlideDeckUtils";
import { getSiteUrl } from "@/modules/public/shared/lib/og-metadata";
import { toLocalDisplayUrl } from "@/server/storage/public-url";
import { db } from "@community/lib-server/database";
import { RESERVED_USERNAMES } from "@community/lib-shared/utils";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

export const dynamicParams = true;
export const revalidate = 3600;

interface PublicProfilePageProps {
	params: Promise<{
		username: string;
	}>;
}

async function getUserProfile(
	username: string,
	currentUserId?: string,
	options?: { countView?: boolean },
): Promise<UserProfile | null> {
	if (RESERVED_USERNAMES.includes(username.toLowerCase())) {
		return null;
	}

	// 入参支持 username 或 userId：站内多处链接在 username 缺失时回退拼 /u/{id}，
	// 页面查询必须同样回退，否则这些链接 404
	const user = await db.user.findFirst({
		where: {
			profilePublic: true,
			OR: [
				{ username: { equals: username, mode: "insensitive" } },
				{ id: username },
			],
		},
		select: {
			id: true,
			name: true,
			email: true,
			username: true,
			image: true,
			bio: true,
			region: true,
			phoneNumber: true,
			gender: true,
			userRoleString: true,
			currentWorkOn: true,
			skills: true,
			whatICanOffer: true,
			whatIAmLookingFor: true,
			lifeStatus: true,
			lastProfileUpdate: true,
			githubUrl: true,
			twitterUrl: true,
			websiteUrl: true,
			wechatId: true,
			wechatQrCode: true,
			profilePublic: true,
			showEmail: true,
			showWechat: true,
			cpValue: true,
			joinedAt: true,
			profileViews: true,
			membershipLevel: true,
		},
	});

	if (!user) return null;

	const [projects, members, userBadges, certificates] = await Promise.all([
		db.project.findMany({
			where: {
				userId: user.id,
				isComplete: true,
				// 作品隔离（F2）：名片「作品」区块只展示个人作品，活动投稿流创建的
				// 作品（isSubmission=true）只在活动里展示，不与个人作品混排
				isSubmission: false,
			},
			select: {
				id: true,
				title: true,
				description: true,
				featured: true,
				order: true,
				createdAt: true,
				viewCount: true,
				likeCount: true,
				commentCount: true,
				url: true,
				shortId: true,
				members: {
					take: 5,
					select: {
						user: { select: { id: true, name: true, image: true } },
					},
				},
			},
			orderBy: [
				{ featured: "desc" },
				{ order: "asc" },
				{ createdAt: "desc" },
			],
			take: 12,
		}),
		db.member.findMany({
			where: {
				userId: user.id,
			},
			select: {
				id: true,
				role: true,
				organization: {
					select: {
						id: true,
						name: true,
						slug: true,
						logo: true,
					},
				},
			},
			take: 10,
		}),
		db.userBadge.findMany({
			where: {
				userId: user.id,
				OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
			},
			select: {
				id: true,
				awardedAt: true,
				badge: {
					select: {
						id: true,
						name: true,
						description: true,
						rarity: true,
						iconUrl: true,
					},
				},
			},
			orderBy: [{ badge: { rarity: "desc" } }, { awardedAt: "desc" }],
			take: 10,
		}),
		db.projectAward.findMany({
			where: {
				project: {
					userId: user.id,
				},
			},
			select: {
				id: true,
				awardedAt: true,
				project: {
					select: { id: true, title: true, description: true },
				},
				award: {
					select: {
						id: true,
						name: true,
						organization: {
							select: { id: true, name: true, logo: true },
						},
					},
				},
				event: {
					select: { id: true, title: true },
				},
			},
			orderBy: { awardedAt: "desc" },
			take: 10,
		}),
	]);

	// Parallel follow/like checks
	const [actualFollowStatus, reverseFollowStatus, actualLikeStatus] =
		currentUserId
			? await Promise.all([
					db.userFollow.findUnique({
						where: {
							followerId_followingId: {
								followerId: currentUserId,
								followingId: user.id,
							},
						},
					}),
					db.userFollow.findUnique({
						where: {
							followerId_followingId: {
								followerId: user.id,
								followingId: currentUserId,
							},
						},
					}),
					db.userLike.findUnique({
						where: {
							userId_likedUserId: {
								userId: currentUserId,
								likedUserId: user.id,
							},
						},
					}),
				])
			: [null, null, null];

	const isFollowed = !!actualFollowStatus;
	const isFollowedByViewer = !!reverseFollowStatus;
	const isMutualFollow = isFollowed && isFollowedByViewer;
	const isSelf = currentUserId === user.id;
	const canViewContacts = isSelf || isMutualFollow;

	const rawEmail = user.email;
	const rawPhoneNumber = user.phoneNumber;
	const rawWechatId = user.wechatId;
	const rawWechatQrCode = user.wechatQrCode;
	const hasWechatInfo = Boolean(rawWechatId || rawWechatQrCode);

	// 对外可见 = 互关（或本人）且本人隐私开关放行（VFY-ACCOUNT-13）：
	// showEmail/showWechat 是资料主人的披露开关，此前互关即可拿到
	// email/wechatId，开关形同虚设（P0 泄露）。本人恒可见，不受 flag 影响；
	// phoneNumber 无对应开关，维持仅互关门控（不发明新开关）
	const canViewEmail = canViewContacts && (isSelf || user.showEmail);
	const canViewWechat =
		canViewContacts && hasWechatInfo && (isSelf || user.showWechat);

	// 非本人视角按「解锁后实际可获得」口径提示可解锁的联系方式，
	// 避免向访客预告已被主人关闭的邮箱/微信；本人恒按真实填写情况提示
	const contactAvailability = {
		email: isSelf ? Boolean(rawEmail) : Boolean(rawEmail) && user.showEmail,
		phone: Boolean(rawPhoneNumber),
		wechat: isSelf ? hasWechatInfo : hasWechatInfo && user.showWechat,
	};

	// SEOP-6（SEO-10）：浏览计数收敛到单一入口——generateMetadata 读取时
	// 不计数（原实现 metadata 与页面各 +1，每次访问 views +2）；只有带
	// { countView: true } 的页面渲染路径才 +1
	if (options?.countView) {
		db.user
			.update({
				where: { id: user.id },
				data: { profileViews: { increment: 1 } },
			})
			.catch(() => {});
	}

	return {
		...user,
		// T-ACCT-AVATAR-FALLBACK（G1）：local driver 下 DB 的 user.image 可能是
		// minio/COS 绝对 URL 或裸存储 path，SSR 直出原样进 <img src>（远程浏览器
		// 必破）或被 client getImageUrl 拼成无 bucket 前缀的必 404 URL。出口统一
		// 归一为同源回读相对路径，与 GET /api/auth/get-session 同款；S3 driver
		// 原样透传零变化。og meta 不消费 image、评论区不在本页出口，无需另行处理。
		image: toLocalDisplayUrl(user.image) ?? null,
		email: canViewEmail ? rawEmail : null,
		phoneNumber: canViewContacts ? rawPhoneNumber : null,
		wechatId: canViewWechat ? rawWechatId : null,
		wechatQrCode: canViewWechat ? rawWechatQrCode : null,
		canViewContacts,
		contactAvailability,
		projects,
		members,
		userBadges,
		certificates,
		isFollowed,
		isMutualFollow,
		isLiked: !!actualLikeStatus,
	};
}

export async function generateMetadata({
	params,
}: PublicProfilePageProps): Promise<Metadata> {
	const { username } = await params;
	const locale = await getLocale();
	const session = await getSession();
	const user = await getUserProfile(username);

	if (!user) {
		return {
			title: "Profile Not Found",
			description: "The requested profile could not be found.",
		};
	}

	// SEOP-1（SEO-01）：title 按目标用户动态生成——看别人主页不再叫「我的」；
	// 自己视角才用「我的」，zh/en 双语随用户变化
	const isZh = locale?.startsWith("zh");
	const isSelf = session?.user?.id === user.id;
	const defaultTitle = `${user.name} - ${user.userRoleString || "社区成员"} | ${APP_NAME}`;
	const title = isSelf
		? isZh
			? "我的社区名片"
			: defaultTitle
		: isZh
			? `${user.name} 的社区名片`
			: defaultTitle;
	const description =
		user.bio ||
		(isZh
			? `${user.name} 的社区名片 | ${APP_NAME}`
			: `${user.name}'s profile on Huahuo COLLECTIVE`);

	return {
		title,
		description,
		// SEOP-5（SEO-04）：canonical 收敛到规范 username 形态——大小写变体
		//（/u/LINCHUAN）与 id 回退形态（/u/{id}）都指向 DB 实际 username，
		// 避免搜索引擎重复收录
		alternates: {
			canonical: `${getSiteUrl()}/u/${user.username || user.id}`,
		},
		openGraph: {
			title,
			description,
			type: "profile",
			// SEOP-4（SEO-06）：og:url 走 env 基座（原硬编码生产域，本地/预览环境失真）
			url: `${getSiteUrl()}/u/${user.username || user.id}`,
		},
		twitter: {
			card: "summary",
			title,
			description,
		},
	};
}

export default async function PublicProfilePage({
	params,
}: PublicProfilePageProps) {
	const t = await getTranslations();
	const { username } = await params;

	const session = await getSession();
	const currentUserId = session?.user?.id;

	const user = await getUserProfile(username, currentUserId, {
		countView: true,
	});

	if (!user) {
		notFound();
	}

	const skills = user.skills || [];
	const normalizedSkills = Array.isArray(skills)
		? skills.filter(
				(skill): skill is string =>
					typeof skill === "string" && skill.trim().length > 0,
			)
		: [];

	const profileUser: ProfileUser = {
		id: user.id,
		name: user.name || "",
		username: user.username || "",
		image: user.image,
		userRoleString: user.userRoleString,
		currentWorkOn: user.currentWorkOn,
		bio: user.bio,
		region: user.region,
		skills: normalizedSkills,
		whatICanOffer: user.whatICanOffer,
		whatIAmLookingFor: user.whatIAmLookingFor,
		lifeStatus: user.lifeStatus,
		cpValue: user.cpValue,
		profileViews: user.profileViews,
		joinedAt: user.joinedAt,
		showEmail: user.showEmail,
		email: user.email,
		showWechat: user.showWechat,
		wechatId: user.wechatId,
		wechatQrCode: user.wechatQrCode,
		githubUrl: user.githubUrl,
		twitterUrl: user.twitterUrl,
		websiteUrl: user.websiteUrl,
		projects: user.projects,
		isFollowed: user.isFollowed,
		isMutualFollow: user.isMutualFollow,
		wechatInfo:
			user.isMutualFollow && user.showWechat
				? {
						wechatId: user.wechatId,
						wechatQrCode: user.wechatQrCode,
					}
				: null,
	};

	const translations = {
		editProfile: t("userProfile.editProfile"),
		collaborationInfo: t("userProfile.collaborationInfo"),
		whatICanOffer: t("userProfile.whatICanOffer"),
		whatIAmLookingFor: t("userProfile.whatIAmLookingFor"),
		statsViews: t("userProfile.views"),
		statsProjects: t("userProfile.projects"),
		statsOrganizations: t("userProfile.organizations"),
		statsBadges: t("userProfile.badgesSection") || "Badges",
	};

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				{/* V31-02 AC-2：移动端底部悬浮操作条（h-12 + bottom-6 = 72px），
				    加 pb-32 留白防压末屏卡片；sm 起无悬浮条归零，沿用版心 pb-16 */}
				<div className="relative space-y-6 pb-32 sm:pb-0">
					{/* AC-10：资料头 hero 卡（值表 §10.2 .card.hero 48px/移动 28px 22px
					    + spark-light.svg 水印 440px 右上 opacity .25 / 移动 200px）。
					    ProfileHeader 内的 fixed 移动返回钮不受 overflow 裁切影响。 */}
					<div className={HH_CARD_HERO}>
						<img
							src="/spark-light.svg"
							alt=""
							aria-hidden="true"
							className={HH_HERO_SPARK}
						/>
						<div className="relative">
							<ProfileHeader
								user={user}
								currentUserId={currentUserId}
								translations={translations}
								profileUser={profileUser}
							/>
						</div>
					</div>

					<ProjectsSection
						user={user}
						currentUserId={currentUserId}
						t={t}
					/>

					<OrganizationsSection
						user={user}
						currentUserId={currentUserId}
						t={t}
					/>

					{/* DEF-PUBLIC-006（B4）：评论足迹区块——消费既有公开端点
					    GET /api/comments/user/:userId（此前全站零调用方）；可见性
					    口径（本人含已删/他人仅 ACTIVE）由端点侧判定，前端零放宽 */}
					<ProfileCommentsSection userId={user.id} />

					<AchievementsSection
						user={user}
						currentUserId={currentUserId}
						t={t}
					/>
				</div>
			</div>
		</div>
	);
}

"use client";
import { useRouter } from "@/hooks/router";
import { useToast } from "@/hooks/use-toast";
import { resolveProfileRedirectTarget } from "@/lib/safe-redirect-path";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import { ProfileCompletionNotice } from "@/modules/account/profile/components/ProfileCompletionNotice";
import { useSession } from "@account/auth/hooks/use-session";
import { cacheInvalidation } from "@community/lib-client/cache-config";
import { PROFILE_LIMITS } from "@community/lib-shared/utils/profile-limits";
import {
	type ProfileFieldKey,
	type ProfileRequirementStatus,
	type UserProfileValidation,
	validateCoreProfile,
} from "@community/lib-shared/utils/profile-validation";
import { Button } from "@community/ui/ui/button";
import { Form } from "@community/ui/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast as sonnerToast } from "sonner";
import { z } from "zod/v4";
import { BasicInfoDialog } from "./BasicInfoDialog";
import { IdentityVerificationDialog } from "./IdentityVerificationDialog";
import { IdentityVerificationStatus } from "./IdentityVerificationStatus";
import { ProfileCoreDialog } from "./ProfileCoreDialog";
import { ProfileCorePreview } from "./ProfileCorePreview";
import { ResourceMatchingDialog } from "./ResourceMatchingDialog";
import { ResourceMatchingPreview } from "./ResourceMatchingPreview";
import { SkillsManagementDialog } from "./SkillsManagementDialog";
import { SkillsPreview } from "./SkillsPreview";
import { BasicInfoSection } from "./sections/BasicInfoSection";
import { SocialAccountsSection } from "./sections/SocialAccountsSection";

// 创建一个更好的URL验证schema
const urlSchema = z
	.string()
	.refine(
		(val) => !val || val === "" || z.string().url().safeParse(val).success,
		{ message: "Invalid URL format" },
	)
	.optional();

const profileFormSchema = z.object({
	name: z
		.string()
		.min(1, "Name is required")
		.max(100, "Name must be less than 100 characters"),
	username: z
		.string()
		.min(2, "Username must be at least 2 characters")
		.max(20, "Username must be less than 20 characters")
		.regex(
			/^[a-zA-Z0-9][a-zA-Z0-9_]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/,
			"Username can only contain letters, numbers, and underscores. Cannot start or end with underscore.",
		)
		// 空串 = 未设置用户名（表单默认值 user.username || ""），对齐服务端
		// updateProfileSchema 的 .or(z.literal(""))，否则未设置用户名的用户
		// 保存任意字段都会被 zodResolver 拦下（主页面无 FormMessage 呈现，
		// 表现为静默无反应）
		.or(z.literal("")),
	bio: z
		.string()
		.max(500, "Bio must be less than 500 characters")
		.optional()
		.or(z.literal("")),
	region: z
		.string()
		.max(50, "Region name must be less than 50 characters")
		.optional()
		.or(z.literal("")),
	gender: z.enum(["MALE", "FEMALE", "OTHER", "NOT_SPECIFIED"]).optional(),
	// 重新设计的字段
	// 服务端可选（可空），前端去掉 min(1) 硬必填：弹窗内校验报错无处呈现，
	// 硬必填会让保存全部静默无反应
	userRoleString: z
		.string()
		.max(PROFILE_LIMITS.userRoleStringMax, "Role must be 7 characters max")
		.optional(),
	currentWorkOn: z
		.string()
		.max(
			PROFILE_LIMITS.currentWorkOnMax,
			"Current status must be 10 characters max",
		)
		.optional()
		.or(z.literal("")),
	githubUrl: urlSchema,
	twitterUrl: urlSchema,
	websiteUrl: urlSchema,
	wechatId: z
		.string()
		.max(50, "WeChat ID must be less than 50 characters")
		.optional()
		.or(z.literal("")),
	wechatQrCode: z.string().optional().or(z.literal("")),
	// email 不进表单 schema：服务端 updateProfileSchema 已收口（邮箱修改走
	// 账号安全 + 邮件验证），前端保留 email 字段会伪装成可保存，toast 报成功
	// 但 DB 永不变化。展示用值直接取 user prop（S3ACCT-3 假保存修复）。
	phoneNumber: z
		.string()
		.regex(
			/^\+?[1-9]\d{1,14}|1[3-9]\d{9}$|^$/,
			"Invalid phone number format",
		)
		.optional()
		.or(z.literal("")),
	// 统一的技能系统（服务端可选，空数组/未选放行，避免弹窗内静默校验失败）
	skills: z.array(z.string()).optional(),
	// 两部分资源匹配信息
	whatICanOffer: z
		.string()
		.max(500, "What I can offer must be less than 500 characters")
		.optional()
		.or(z.literal("")),
	whatIAmLookingFor: z
		.string()
		.max(500, "What I am looking for must be less than 500 characters")
		.optional()
		.or(z.literal("")),
	// 简化的当前状态
	lifeStatus: z
		.string()
		.max(20, "Life status must be less than 20 characters")
		.optional()
		.or(z.literal("")),
	// 身份验证字段（可选，仅在需要时填写）
	realName: z
		.string()
		.max(50, "Real name must be less than 50 characters")
		.optional()
		.or(z.literal("")),
	idCard: z
		.string()
		.regex(/^[0-9X]{18}$|^$/, "Invalid ID card format")
		.optional()
		.or(z.literal("")),
	shippingAddress: z
		.string()
		.max(200, "Shipping address must be less than 200 characters")
		.optional()
		.or(z.literal("")),
	shippingName: z
		.string()
		.max(50, "Shipping name must be less than 50 characters")
		.optional()
		.or(z.literal("")),
	shippingPhone: z
		.string()
		.regex(
			/^(\+?[1-9]\d{1,14}|1[3-9]\d{9})$|^$/,
			"Invalid phone number format",
		)
		.optional()
		.or(z.literal("")),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

// 改进用户类型定义
type ProfileUser = {
	id: string;
	name: string | null;
	email: string;
	username: string | null;
	bio: string | null;
	region: string | null;
	gender?: string | null;
	userRoleString: string | null; // 改为字符串类型
	currentWorkOn: string | null;
	githubUrl: string | null;
	twitterUrl: string | null;
	websiteUrl: string | null;
	wechatId: string | null;
	wechatQrCode?: string | null;
	phoneNumber: string | null;
	skills?: string[] | null;
	// 新的资源匹配字段
	whatICanOffer?: string | null;
	whatIAmLookingFor?: string | null;
	lifeStatus?: string | null;
	// 身份验证字段
	realName?: string | null;
	idCard?: string | null;
	idCardVerified?: boolean;
	shippingAddress?: string | null;
	shippingName?: string | null;
	shippingPhone?: string | null;
	identityVerifiedAt?: Date | null;
};

interface ProfileEditFormProps {
	user: ProfileUser;
	onSuccess?: () => void;
}

interface SectionSaveState {
	isLoading: boolean;
	hasChanges: boolean;
}

export function ProfileEditForm({ user, onSuccess }: ProfileEditFormProps) {
	const t = useTranslations();
	const { toast: showToast } = useToast();
	const queryClient = useQueryClient();
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
	const { user: sessionUser, reloadSession } = useSession();
	const router = useRouter();
	const searchParams = useSearchParams();

	const invitationIdFromQuery = searchParams?.get("invitationId") ?? null;
	// TEAM-QR-01 安全跟进：站内白名单——//host、/\host 等形态既不当跳转地址
	// 也不当用户名（解析为 null，不跳转）。登录表单的 sendCardBack 流程会把
	// targetUser 原样拼进该参数，此前保存资料后可被带离本站。
	const redirectAfterProfile = resolveProfileRedirectTarget(
		searchParams?.get("redirectAfterProfile"),
	);
	const pendingInvitationIdFromSession =
		sessionUser?.pendingInvitationId ?? null;
	const [activeInvitationId, setActiveInvitationId] = useState<string | null>(
		pendingInvitationIdFromSession ?? invitationIdFromQuery,
	);
	const acceptedInvitationIdsRef = useRef(new Set<string>());

	useEffect(() => {
		const nextInvitationId =
			pendingInvitationIdFromSession ?? invitationIdFromQuery ?? null;

		if (
			nextInvitationId &&
			acceptedInvitationIdsRef.current.has(nextInvitationId)
		) {
			setActiveInvitationId(null);
			return;
		}

		setActiveInvitationId((prev) =>
			prev === nextInvitationId ? prev : nextInvitationId,
		);
	}, [pendingInvitationIdFromSession, invitationIdFromQuery]);

	// 添加组件挂载状态跟踪，防止内存泄漏
	const isMountedRef = useRef(true);
	const abortControllerRef = useRef<AbortController | null>(null);

	useEffect(() => {
		return () => {
			isMountedRef.current = false;
			// 组件卸载时取消所有进行中的请求
			abortControllerRef.current?.abort();
		};
	}, []);

	const acceptPendingInvitation = useCallback(
		async (invitationId: string) => {
			try {
				const response = await fetch(
					`/api/organizations/invitations/${invitationId}/accept`,
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
						},
						credentials: "include",
					},
				);

				const result = await response.json().catch(() => ({}));

				if (!response.ok) {
					throw new Error(
						result.error || "接受组织邀请失败，请稍后再试",
					);
				}

				if (result.status === "needs_profile") {
					if (Array.isArray(result.missingFields)) {
						const details = result.missingFields.join("、");
						sonnerToast.info(
							`我们仍检测到以下资料未完善：${details}`,
						);
					}
					setActiveInvitationId(invitationId);
					return;
				}

				setActiveInvitationId(null);
				acceptedInvitationIdsRef.current.add(invitationId);
				showToast({ title: "资料更新成功，已加入组织" });
				await reloadSession().catch(() => undefined);

				if (typeof window !== "undefined") {
					const url = new URL(window.location.href);
					url.searchParams.delete("invitationId");
					const nextPath = url.searchParams.toString()
						? `${url.pathname}?${url.searchParams.toString()}`
						: url.pathname;
					router.replace(nextPath);
				}
			} catch (error) {
				setActiveInvitationId(invitationId);
				// D16：花火无红色系，错误回执走 toast 默认胶囊（值表 §11.3）
				showToast({
					title:
						error instanceof Error
							? error.message
							: "接受组织邀请失败，请稍后再试",
				});
			}
		},
		[reloadSession, router, showToast],
	);

	// 弹窗状态
	const [skillsDialogOpen, setSkillsDialogOpen] = useState(false);
	const [identityDialogOpen, setIdentityDialogOpen] = useState(false);
	const [profileCoreDialogOpen, setProfileCoreDialogOpen] = useState(false);
	const [resourceMatchingDialogOpen, setResourceMatchingDialogOpen] =
		useState(false);
	const [basicInfoDialogOpen, setBasicInfoDialogOpen] = useState(false);

	// 各个section的保存状态
	const [sectionStates, setSectionStates] = useState<
		Record<string, SectionSaveState>
	>({
		basicInfo: { isLoading: false, hasChanges: false },
		userRole: { isLoading: false, hasChanges: false },
		socialAccounts: { isLoading: false, hasChanges: false },
		privacy: { isLoading: false, hasChanges: false },
		skills: { isLoading: false, hasChanges: false },
		resourceMatching: { isLoading: false, hasChanges: false },
		lifeStatus: { isLoading: false, hasChanges: false },
		identityVerification: { isLoading: false, hasChanges: false },
	});

	// 使用useMemo优化默认值计算
	const defaultValues = useMemo(
		(): ProfileFormValues => ({
			name: user.name || "",
			username: user.username || "",
			bio: user.bio || "",
			region: user.region || "",
			gender: (user.gender as ProfileFormValues["gender"]) || undefined,
			userRoleString: user.userRoleString || "", // 现在是字符串类型
			currentWorkOn: user.currentWorkOn || "",
			githubUrl: user.githubUrl || "",
			twitterUrl: user.twitterUrl || "",
			websiteUrl: user.websiteUrl || "",
			wechatId: user.wechatId || "",
			wechatQrCode: user.wechatQrCode || "",
			phoneNumber: user.phoneNumber || "",
			skills: user.skills || [],
			// 新的资源匹配字段
			whatICanOffer: user.whatICanOffer || "",
			whatIAmLookingFor: user.whatIAmLookingFor || "",
			lifeStatus: user.lifeStatus || "",
			// 身份验证字段
			realName: user.realName || "",
			idCard: user.idCard || "",
			shippingAddress: user.shippingAddress || "",
			shippingName: user.shippingName || "",
			shippingPhone: user.shippingPhone || "",
		}),
		[user],
	);

	const form = useForm<ProfileFormValues>({
		resolver: zodResolver(profileFormSchema),
		defaultValues,
	});

	// 监听表单变化，检测未保存的更改 - 优化版本，减少误触发
	const watchedValues = form.watch();

	// email 不随表单 watch（schema 已移除）：取 SSR user prop 展示值参与
	// 完整度统计，邮箱修改走账号安全链路
	const profileValidation = useMemo<UserProfileValidation>(() => {
		return validateCoreProfile({
			name: watchedValues.name,
			phoneNumber: watchedValues.phoneNumber,
			email: user.email,
			bio: watchedValues.bio,
			userRoleString: watchedValues.userRoleString,
			currentWorkOn: watchedValues.currentWorkOn,
			lifeStatus: watchedValues.lifeStatus,
			wechatId: watchedValues.wechatId,
			skills: watchedValues.skills,
			whatICanOffer: watchedValues.whatICanOffer,
			whatIAmLookingFor: watchedValues.whatIAmLookingFor,
		});
	}, [watchedValues, user.email]);

	const shouldShowProfileNotice = useMemo(() => {
		return (
			profileValidation.missingCount > 0 ||
			profileValidation.missingRecommendedFields.length > 0
		);
	}, [profileValidation]);
	useEffect(() => {
		// 使用深度比较，但忽略某些瞬时状态变化
		const normalizeValues = (values: any) => {
			// 创建一个副本并清理掉可能导致误判的字段
			const normalized = { ...values };
			// 如果有需要忽略的临时字段，可以在这里处理
			return normalized;
		};

		const hasChanges =
			JSON.stringify(normalizeValues(watchedValues)) !==
			JSON.stringify(normalizeValues(defaultValues));

		// 添加更长的延迟，避免在弹窗操作时误触发
		const timeoutId = setTimeout(() => {
			// 只有在弹窗都关闭的情况下才更新状态，避免弹窗操作时触发离开警告
			if (
				!skillsDialogOpen &&
				!identityDialogOpen &&
				!profileCoreDialogOpen &&
				!resourceMatchingDialogOpen
			) {
				setHasUnsavedChanges(hasChanges);
			}
		}, 300);

		return () => clearTimeout(timeoutId);
	}, [
		watchedValues,
		defaultValues,
		skillsDialogOpen,
		identityDialogOpen,
		profileCoreDialogOpen,
		resourceMatchingDialogOpen,
	]);

	// 页面离开前的警告 - 更精确的检测
	useEffect(() => {
		const handleBeforeUnload = (e: BeforeUnloadEvent) => {
			// 只有在真正有未保存更改且弹窗都未打开时才显示警告
			if (
				hasUnsavedChanges &&
				!skillsDialogOpen &&
				!identityDialogOpen &&
				!profileCoreDialogOpen &&
				!resourceMatchingDialogOpen &&
				!basicInfoDialogOpen
			) {
				const message = "您有未保存的更改，确定要离开吗？";
				e.preventDefault();
				e.returnValue = message;
				return message;
			}
		};

		// 添加对弹窗状态的监听，确保弹窗打开时临时禁用beforeunload
		const handleKeyDown = (e: KeyboardEvent) => {
			// 如果弹窗开着，ESC键也不应该触发离开警告
			if (
				(skillsDialogOpen ||
					identityDialogOpen ||
					profileCoreDialogOpen ||
					resourceMatchingDialogOpen ||
					basicInfoDialogOpen) &&
				e.key === "Escape"
			) {
				// 临时清除未保存更改状态，避免ESC关闭弹窗时触发警告
				setHasUnsavedChanges(false);
				setTimeout(() => {
					// 延迟恢复状态检查
					const currentValues = form.getValues();
					const hasChanges =
						JSON.stringify(currentValues) !==
						JSON.stringify(defaultValues);
					if (
						!skillsDialogOpen &&
						!identityDialogOpen &&
						!profileCoreDialogOpen &&
						!resourceMatchingDialogOpen &&
						!basicInfoDialogOpen
					) {
						setHasUnsavedChanges(hasChanges);
					}
				}, 100);
			}
		};

		if (typeof window !== "undefined") {
			window.addEventListener("beforeunload", handleBeforeUnload);
			window.addEventListener("keydown", handleKeyDown);
			return () => {
				window.removeEventListener("beforeunload", handleBeforeUnload);
				window.removeEventListener("keydown", handleKeyDown);
			};
		}
	}, [
		hasUnsavedChanges,
		skillsDialogOpen,
		identityDialogOpen,
		profileCoreDialogOpen,
		resourceMatchingDialogOpen,
		basicInfoDialogOpen,
		form,
		defaultValues,
	]);

	const scrollToSection = useCallback((sectionId?: string) => {
		if (!sectionId) return;
		if (typeof window === "undefined") return;
		const element = document.getElementById(sectionId);
		if (element) {
			element.scrollIntoView({ behavior: "smooth", block: "start" });
		}
	}, []);

	// 保存指定section的数据
	const saveSectionData = useCallback(
		async (
			sectionName: string,
			sectionData: Partial<ProfileFormValues>,
		) => {
			// 取消之前的请求
			abortControllerRef.current?.abort();
			abortControllerRef.current = new AbortController();

			setSectionStates((prev) => ({
				...prev,
				[sectionName]: { ...prev[sectionName], isLoading: true },
			}));

			try {
				const response = await fetch("/api/profile/update", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(sectionData),
					signal: abortControllerRef.current.signal,
				});

				if (!response.ok) {
					const errorData = await response.json().catch(() => ({}));
					const fallbackMessage = `HTTP ${response.status}: Failed to update ${sectionName}`;
					throw new Error(
						errorData.message || errorData.error || fallbackMessage,
					);
				}

				// 检查组件是否仍然挂载
				if (!isMountedRef.current) {
					return false;
				}

				showToast({
					title: "Success",
					description: `${sectionName.charAt(0).toUpperCase() + sectionName.slice(1)} updated successfully`,
				});

				// 失效相关缓存，确保数据一致性
				cacheInvalidation.onProfileUpdate(queryClient);

				// 同步 session：GET /api/profile 全是裸 fetch 不走 react-query，
				// 上面 invalidate ["profile"] 对它们无效；改 name 后顶栏（AppSidebar/
				// TopBar 走 useSession）只有 reloadSession（disableCookieCache 拉新
				// session）才拿得到新值，否则要等整页刷新或 cookie cache 过期。
				// 失败不回滚保存结果，静默吞掉（与邀请流程一致）。
				await reloadSession().catch(() => undefined);

				// T-ACCT-V5-01 缺口 A：本页「基本信息」等卡片消费的是 RSC 冻结
				// prop（me/edit/page.tsx 的 db.user.findUnique 快照），上面的
				// reloadSession 只更新 session 链，卡片要等整页刷新才换新值。
				// router.refresh() 让服务端组件重取（仅当前路由，不丢客户端状态），
				// 保存失败/中断分支不执行，避免无变化的重放。
				router.refresh();

				// 更新表单值并重置到当前状态，清除未保存更改检测
				const currentValues = form.getValues();
				const updatedValues = { ...currentValues, ...sectionData };
				form.reset(updatedValues);

				// 立即清除未保存更改状态
				setHasUnsavedChanges(false);

				setSectionStates((prev) => ({
					...prev,
					[sectionName]: { isLoading: false, hasChanges: false },
				}));

				return true;
			} catch (error) {
				// 忽略取消的请求
				if (error instanceof Error && error.name === "AbortError") {
					return false;
				}

				// 检查组件是否仍然挂载
				if (!isMountedRef.current) {
					return false;
				}

				console.error(`${sectionName} update error:`, error);
				// D16：花火无红色系，错误回执走 toast 默认胶囊（值表 §11.3）
				showToast({
					title: "Update Failed",
					description:
						error instanceof Error
							? error.message
							: `Failed to update ${sectionName}`,
				});

				setSectionStates((prev) => ({
					...prev,
					[sectionName]: { ...prev[sectionName], isLoading: false },
				}));

				return false;
			}
		},
		[showToast, form, queryClient, reloadSession, router],
	);

	// 各section的保存函数
	const saveBasicInfo = useCallback(
		async (payload?: Partial<ProfileFormValues>) => {
			// 弹窗路径直传 payload：RHF setValue 是异步调度，onSave 里先 setValue
			// 再 getValues 可能读到旧值（保存竞态）；非弹窗路径回退 getValues
			const data = payload ?? form.getValues();
			const basicInfoData = {
				name: data.name,
				// 未设置用户名时表单默认值为空串，剔除后上送避免后端 min(2) 400
				username: data.username || undefined,
				bio: data.bio,
				region: data.region,
				gender: data.gender,
				phoneNumber: data.phoneNumber,
				wechatId: data.wechatId,
				wechatQrCode: data.wechatQrCode,
				// email 不上送：服务端已收口（账号安全 + 邮件验证链路），
				// 前端上送只会得到「成功」toast 而 DB 永不变（假保存）
			};
			return await saveSectionData("basicInfo", basicInfoData);
		},
		[form, saveSectionData],
	);

	const saveUserRole = useCallback(async () => {
		const data = form.getValues();
		const userRoleData = {
			userRoleString: data.userRoleString,
			currentWorkOn: data.currentWorkOn,
		};
		return await saveSectionData("userRole", userRoleData);
	}, [form, saveSectionData]);

	const saveSocialAccounts = useCallback(async () => {
		const data = form.getValues();
		const socialData = {
			githubUrl: data.githubUrl,
			twitterUrl: data.twitterUrl,
			websiteUrl: data.websiteUrl,
		};
		return await saveSectionData("socialAccounts", socialData);
	}, [form, saveSectionData]);

	// 保存技能
	const saveSkills = useCallback(async () => {
		const data = form.getValues();
		const skillsData = {
			skills: data.skills || [],
		};
		return await saveSectionData("skills", skillsData);
	}, [form, saveSectionData]);

	// 保存核心档案信息
	const saveProfileCore = useCallback(
		async (data: any) => {
			return await saveSectionData("profileCore", data);
		},
		[saveSectionData],
	);

	// 保存资源匹配信息 - 更新为新的处理方式
	const saveResourceMatchingNew = useCallback(
		async (data: any) => {
			return await saveSectionData("resourceMatching", data);
		},
		[saveSectionData],
	);
	const saveResourceMatching = useCallback(async () => {
		const data = form.getValues();
		const resourceData = {
			whatICanOffer: data.whatICanOffer,
			whatIAmLookingFor: data.whatIAmLookingFor,
		};
		return await saveSectionData("resourceMatching", resourceData);
	}, [form, saveSectionData]);

	// 保存当前状态
	const saveLifeStatus = useCallback(async () => {
		const data = form.getValues();
		const statusData = {
			lifeStatus: data.lifeStatus,
		};
		return await saveSectionData("lifeStatus", statusData);
	}, [form, saveSectionData]);

	// 保存身份验证信息
	const saveIdentityVerification = useCallback(
		async (payload?: Partial<ProfileFormValues>) => {
			// 弹窗路径直传 payload，避开 setValue 异步调度下的 getValues 旧值竞态
			const data = payload ?? form.getValues();
			const identityData = {
				realName: data.realName,
				idCard: data.idCard,
				shippingAddress: data.shippingAddress,
				shippingName: data.shippingName,
				shippingPhone: data.shippingPhone,
			};
			return await saveSectionData("identityVerification", identityData);
		},
		[form, saveSectionData],
	);

	// 技能更改处理 - 添加延迟避免与UI交互冲突
	const handleSkillsChange = useCallback(
		(skills: string[]) => {
			// 延迟设置，避免在用户快速点击时触发离开警告
			setTimeout(() => {
				form.setValue("skills", skills, { shouldDirty: true });
			}, 200);
		},
		[form],
	);

	// 弹窗打开处理函数，确保打开弹窗时不会触发离开警告
	const handleOpenSkillsDialog = useCallback((e?: React.MouseEvent) => {
		e?.preventDefault?.();
		// 临时清除未保存更改状态
		setHasUnsavedChanges(false);
		setSkillsDialogOpen(true);
	}, []);

	const handleOpenIdentityDialog = useCallback((e?: React.MouseEvent) => {
		e?.preventDefault?.();
		// 临时清除未保存更改状态
		setHasUnsavedChanges(false);
		setIdentityDialogOpen(true);
	}, []);

	const handleOpenProfileCoreDialog = useCallback((e?: React.MouseEvent) => {
		e?.preventDefault?.();
		// 临时清除未保存更改状态
		setHasUnsavedChanges(false);
		setProfileCoreDialogOpen(true);
	}, []);

	const handleOpenResourceMatchingDialog = useCallback(
		(e?: React.MouseEvent) => {
			e?.preventDefault?.();
			// 临时清除未保存更改状态
			setHasUnsavedChanges(false);
			setResourceMatchingDialogOpen(true);
		},
		[],
	);

	const handleOpenBasicInfoDialog = useCallback((e?: React.MouseEvent) => {
		e?.preventDefault?.();
		// 临时清除未保存更改状态
		setHasUnsavedChanges(false);
		setBasicInfoDialogOpen(true);
	}, []);

	// 弹窗关闭处理函数，恢复状态检查
	const handleCloseSkillsDialog = useCallback(
		(open: boolean) => {
			setSkillsDialogOpen(open);
			if (!open) {
				// 延迟恢复状态检查，并检查组件是否仍然挂载
				setTimeout(() => {
					if (isMountedRef.current) {
						const currentValues = form.getValues();
						const hasChanges =
							JSON.stringify(currentValues) !==
							JSON.stringify(defaultValues);
						setHasUnsavedChanges(hasChanges);
					}
				}, 200);
			}
		},
		[form, defaultValues],
	);

	const handleCloseIdentityDialog = useCallback(
		(open: boolean) => {
			setIdentityDialogOpen(open);
			if (!open) {
				// 延迟恢复状态检查，并检查组件是否仍然挂载
				setTimeout(() => {
					if (isMountedRef.current) {
						const currentValues = form.getValues();
						const hasChanges =
							JSON.stringify(currentValues) !==
							JSON.stringify(defaultValues);
						setHasUnsavedChanges(hasChanges);
					}
				}, 200);
			}
		},
		[form, defaultValues],
	);

	const handleCloseProfileCoreDialog = useCallback(
		(open: boolean) => {
			setProfileCoreDialogOpen(open);
			if (!open) {
				// 延迟恢复状态检查，并检查组件是否仍然挂载
				setTimeout(() => {
					if (isMountedRef.current) {
						const currentValues = form.getValues();
						const hasChanges =
							JSON.stringify(currentValues) !==
							JSON.stringify(defaultValues);
						setHasUnsavedChanges(hasChanges);
					}
				}, 200);
			}
		},
		[form, defaultValues],
	);

	const handleCloseResourceMatchingDialog = useCallback(
		(open: boolean) => {
			setResourceMatchingDialogOpen(open);
			if (!open) {
				// 延迟恢复状态检查，并检查组件是否仍然挂载
				setTimeout(() => {
					if (isMountedRef.current) {
						const currentValues = form.getValues();
						const hasChanges =
							JSON.stringify(currentValues) !==
							JSON.stringify(defaultValues);
						setHasUnsavedChanges(hasChanges);
					}
				}, 200);
			}
		},
		[form, defaultValues],
	);

	const handleCloseBasicInfoDialog = useCallback(
		(open: boolean) => {
			setBasicInfoDialogOpen(open);
			if (!open) {
				// 延迟恢复状态检查，并检查组件是否仍然挂载
				setTimeout(() => {
					if (isMountedRef.current) {
						const currentValues = form.getValues();
						const hasChanges =
							JSON.stringify(currentValues) !==
							JSON.stringify(defaultValues);
						setHasUnsavedChanges(hasChanges);
					}
				}, 200);
			}
		},
		[form, defaultValues],
	);

	const fieldActionMap = useMemo(
		() =>
			({
				name: () => handleOpenBasicInfoDialog(),
				username: () => handleOpenBasicInfoDialog(),
				phoneNumber: () => handleOpenBasicInfoDialog(),
				email: () => handleOpenBasicInfoDialog(),
				region: () => handleOpenBasicInfoDialog(),
				gender: () => handleOpenBasicInfoDialog(),
				wechatId: () => handleOpenBasicInfoDialog(),
				bio: () => handleOpenProfileCoreDialog(),
				userRoleString: () => handleOpenProfileCoreDialog(),
				currentWorkOn: () => handleOpenProfileCoreDialog(),
				lifeStatus: () => handleOpenProfileCoreDialog(),
				skills: () => handleOpenSkillsDialog(),
				whatICanOffer: () => handleOpenResourceMatchingDialog(),
				whatIAmLookingFor: () => handleOpenResourceMatchingDialog(),
			}) satisfies Partial<Record<ProfileFieldKey, () => void>>,
		[
			handleOpenBasicInfoDialog,
			handleOpenProfileCoreDialog,
			handleOpenResourceMatchingDialog,
			handleOpenSkillsDialog,
		],
	);

	const handleFixProfileField = useCallback(
		(field: ProfileRequirementStatus) => {
			scrollToSection(field.sectionId);
			const action = fieldActionMap[field.key];
			if (action) {
				action();
			}
		},
		[scrollToSection, fieldActionMap],
	);

	// 资源匹配信息更改处理
	const handleOfferingChange = useCallback(
		(offering: string) => {
			form.setValue("whatICanOffer", offering, { shouldDirty: true });
		},
		[form],
	);

	const handleLookingForChange = useCallback(
		(lookingFor: string) => {
			form.setValue("whatIAmLookingFor", lookingFor, {
				shouldDirty: true,
			});
		},
		[form],
	);

	// 身份验证数据处理
	const getIdentityData = useCallback(() => {
		return {
			realName: user.realName || "",
			idCard: user.idCard || "",
			shippingAddress: user.shippingAddress || "",
			shippingName: user.shippingName || "",
			shippingPhone: user.shippingPhone || "",
		};
	}, [user]);

	const hasIdentityData = useMemo(() => {
		const identityData = getIdentityData();
		return Object.values(identityData).some(
			(value) => value && value.trim() !== "",
		);
	}, [getIdentityData]);

	// 当前状态更改处理 - 添加延迟避免与UI交互冲突
	const handleLifeStatusChange = useCallback(
		(status: string) => {
			// 延迟设置，避免在用户点击状态选项时触发离开警告
			setTimeout(() => {
				form.setValue("lifeStatus", status, { shouldDirty: true });
			}, 200);
		},
		[form],
	);

	// 优化提交函数（保存所有内容）
	const onSubmit = useCallback(
		async (data: ProfileFormValues) => {
			const allSections = [
				"basicInfo",
				"userRole",
				"socialAccounts",
				"privacy",
				"skills",
				"resourceMatching",
				"lifeStatus",
				"identityVerification",
			];

			// 设置所有section为loading状态
			setSectionStates((prev) => {
				const newState = { ...prev };
				allSections.forEach((section) => {
					newState[section] = {
						...newState[section],
						isLoading: true,
					};
				});
				return newState;
			});

			try {
				const response = await fetch("/api/profile/update", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				});

				if (!response.ok) {
					const errorData = await response.json().catch(() => ({}));
					const fallbackMessage = `HTTP ${response.status}: Failed to update profile`;
					throw new Error(
						errorData.message || errorData.error || fallbackMessage,
					);
				}

				// 成功提示
				showToast({
					title: t("profile.success.updated"),
					description: t("profile.success.profileSaved"),
				});

				// 失效相关缓存，确保数据一致性
				cacheInvalidation.onProfileUpdate(queryClient);

				// 同步 session（与 saveSectionData 同因：裸 fetch 消费方不走
				// react-query，invalidate ["profile"] 是空转），保证改 name 后
				// 顶栏立即显示新值
				await reloadSession().catch(() => undefined);

				// T-ACCT-V5-01 缺口 A：保存全部同样要重取 RSC prop，卡片才能
				// 立即显示新 name（原因与弹窗路径同，见 saveSectionData 注释）
				router.refresh();

				// 重置表单状态为当前值，清除未保存更改标记
				form.reset(data);
				setHasUnsavedChanges(false);

				// 重置所有section状态
				setSectionStates((prev) => {
					const newState = { ...prev };
					allSections.forEach((section) => {
						newState[section] = {
							isLoading: false,
							hasChanges: false,
						};
					});
					return newState;
				});

				// 调用成功回调
				onSuccess?.();

				const invitationToAccept = activeInvitationId;
				if (invitationToAccept) {
					await acceptPendingInvitation(invitationToAccept);
				}

				// 处理个人信息完善后的跳转逻辑：目标已由 resolveProfileRedirectTarget
				// 解析（站内路径，或 /u/<用户名>）；非法值解析为 null，不跳转
				if (redirectAfterProfile) {
					router.push(redirectAfterProfile);
				}
			} catch (error) {
				console.error("Profile update error:", error);
				// D16：花火无红色系，错误回执走 toast 默认胶囊（值表 §11.3）
				showToast({
					title: t("profile.errors.updateFailed"),
					description:
						error instanceof Error
							? error.message
							: t("profile.errors.tryAgain"),
				});

				// 重置loading状态
				setSectionStates((prev) => {
					const newState = { ...prev };
					allSections.forEach((section) => {
						newState[section] = {
							...newState[section],
							isLoading: false,
						};
					});
					return newState;
				});
			}
		},
		[
			t,
			showToast,
			onSuccess,
			form,
			queryClient,
			reloadSession,
			acceptPendingInvitation,
			activeInvitationId,
			router,
		],
	);

	return (
		<div className="space-y-4">
			{/* 资料完善提示 */}
			{shouldShowProfileNotice && (
				<ProfileCompletionNotice
					validation={profileValidation}
					variant="card"
					onFixField={handleFixProfileField}
				/>
			)}

			<Form {...form}>
				<form className="space-y-4">
					{/* 基本信息 */}
					<div id="essential-info">
						<BasicInfoSection
							initialData={{
								name: user.name,
								username: user.username,
								region: user.region,
								gender: user.gender,
								phoneNumber: user.phoneNumber,
								wechatId: user.wechatId,
								wechatQrCode: user.wechatQrCode,
								email: user.email,
							}}
							onOpenDialog={handleOpenBasicInfoDialog}
						/>
					</div>

					{/* 核心档案预览 - 替代原来的长角色信息表单 */}
					<div id="role-info">
						<ProfileCorePreview
							bio={form.watch("bio")}
							userRoleString={form.watch("userRoleString")}
							currentWorkOn={form.watch("currentWorkOn")}
							lifeStatus={form.watch("lifeStatus")}
							onManageCore={handleOpenProfileCoreDialog}
						/>
					</div>

					{/* 资源匹配预览 - 替代原来的长表单 */}
					<div id="resource-matching">
						<ResourceMatchingPreview
							whatICanOffer={form.watch("whatICanOffer")}
							whatIAmLookingFor={form.watch("whatIAmLookingFor")}
							onManageResourceMatching={
								handleOpenResourceMatchingDialog
							}
						/>
					</div>

					{/* 技能预览组件 */}
					<div id="skills">
						<SkillsPreview
							skills={form.watch("skills") || []}
							onManageSkills={handleOpenSkillsDialog}
						/>
					</div>

					{/* 社交账号 */}
					<SocialAccountsSection
						control={form.control}
						onSave={saveSocialAccounts}
						isLoading={sectionStates.socialAccounts.isLoading}
					/>

					{/* 身份验证状态组件 */}
					<IdentityVerificationStatus
						hasData={hasIdentityData}
						isVerified={user.idCardVerified || false}
						onManageIdentity={handleOpenIdentityDialog}
					/>

					{/* 全局保存按钮（FORM-SOLO-R1：页面场景统一 HH_BTN 档——
						主保存 HH_BTN_PRIMARY、次操作 HH_BTN_GHOST，均 h-10
						rounded-full；分隔线 1px line） */}
					<div className="flex flex-wrap justify-end gap-3 border-t border-hh-line pt-4">
						<Button
							type="button"
							variant="outline"
							onClick={() => form.reset(defaultValues)}
							disabled={Object.values(sectionStates).some(
								(state) => state.isLoading,
							)}
							className={HH_BTN_GHOST}
						>
							{t("profile.form.reset")}
						</Button>
						<Button
							type="button"
							onClick={form.handleSubmit(onSubmit)}
							disabled={Object.values(sectionStates).some(
								(state) => state.isLoading,
							)}
							className={HH_BTN_PRIMARY}
						>
							{Object.values(sectionStates).some(
								(state) => state.isLoading,
							)
								? t("profile.form.saving")
								: t("profile.form.saveAll")}
						</Button>
					</div>
				</form>
			</Form>

			{/* 技能管理弹窗 */}
			<SkillsManagementDialog
				open={skillsDialogOpen}
				onOpenChange={handleCloseSkillsDialog}
				selectedSkills={form.watch("skills") || []}
				onSkillsChange={(skills) => {
					form.setValue("skills", skills, { shouldDirty: true });
				}}
				onSave={saveSkills}
				isLoading={sectionStates.skills.isLoading}
			/>

			{/* 核心档案编辑弹窗 */}
			<ProfileCoreDialog
				open={profileCoreDialogOpen}
				onOpenChange={handleCloseProfileCoreDialog}
				initialData={{
					bio: user.bio,
					userRoleString: user.userRoleString,
					currentWorkOn: user.currentWorkOn,
					lifeStatus: user.lifeStatus,
				}}
				onSave={saveProfileCore}
				isLoading={sectionStates.profileCore?.isLoading}
			/>

			{/* 资源匹配编辑弹窗 */}
			<ResourceMatchingDialog
				open={resourceMatchingDialogOpen}
				onOpenChange={handleCloseResourceMatchingDialog}
				initialData={{
					whatICanOffer: user.whatICanOffer,
					whatIAmLookingFor: user.whatIAmLookingFor,
				}}
				onSave={saveResourceMatchingNew}
				isLoading={sectionStates.resourceMatching?.isLoading}
			/>

			{/* 身份验证弹窗 */}
			<IdentityVerificationDialog
				open={identityDialogOpen}
				onOpenChange={handleCloseIdentityDialog}
				initialData={getIdentityData()}
				onSave={async (data) => {
					// 更新主表单数据（预览/离开警告检测可见）；保存本身用弹窗
					// payload 直传，避免 setValue 异步调度下 getValues 读旧值
					Object.keys(data).forEach((key) => {
						form.setValue(key as any, (data as any)[key], {
							shouldDirty: true,
						});
					});
					// 保存身份验证信息
					return await saveIdentityVerification(data);
				}}
				isLoading={sectionStates.identityVerification.isLoading}
				isVerified={user.idCardVerified || false}
			/>

			{/* 基本信息编辑弹窗 */}
			<BasicInfoDialog
				open={basicInfoDialogOpen}
				onOpenChange={handleCloseBasicInfoDialog}
				userId={user.id}
				initialData={{
					name: user.name,
					username: user.username,
					region: user.region,
					gender: user.gender,
					phoneNumber: user.phoneNumber,
					wechatId: user.wechatId,
					wechatQrCode: user.wechatQrCode,
					email: user.email,
				}}
				onSave={async (data) => {
					// 更新主表单数据（预览/离开警告检测可见）；保存本身用弹窗
					// payload 直传，避免 setValue 异步调度下 getValues 读旧值
					Object.keys(data).forEach((key) => {
						form.setValue(key as any, (data as any)[key], {
							shouldDirty: true,
						});
					});
					// 保存基本信息
					return await saveBasicInfo(data);
				}}
				isLoading={sectionStates.basicInfo.isLoading}
			/>
		</div>
	);
}

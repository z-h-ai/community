"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_CARD_BODY,
	HH_CARD_FLUSH,
	HH_CARD_HEAD,
	HH_H3,
	HH_NOTICE,
} from "@/modules/account/events/components/huahuo-events";
import { resolveParticipationAgreementMarkdown } from "@community/lib-shared/events/event-work-agreements";
import { resolveRegistrationFieldConfig } from "@community/lib-shared/events/registration-fields";
import { cn } from "@community/lib-shared/utils";
import {
	type PhoneValidationResult,
	validateFullPhoneNumber,
} from "@community/lib-shared/utils/phone-validation";
import { PROFILE_LIMITS } from "@community/lib-shared/utils/profile-limits";
import { Button } from "@community/ui/ui/button";
import { Checkbox } from "@community/ui/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Label } from "@community/ui/ui/label";
import { RadioGroup, RadioGroupItem } from "@community/ui/ui/radio-group";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { MiniProgramUpgradePrompt } from "./MiniProgramUpgradePrompt";
import { PaymentModal, type PaymentOrderData } from "./PaymentModal";
import { ProfileSection } from "./ProfileSection";
import { ProjectSection } from "./ProjectSection";
import { QuestionsForm } from "./QuestionsForm";
import { TicketSelection } from "./TicketSelection";
import { WeChatBindingPrompt } from "./WeChatBindingPrompt";
import { fetchRegistrationProjectOptions } from "./registration-project-picker";
import {
	parseRegistrationErrorPayload,
	resolveRegistrationErrorMessage,
} from "./registrationErrorUtils";
import type {
	EventRegistration,
	Project,
	Question,
	TicketType,
	UserProfile,
} from "./types";
import { useTicketSelection } from "./useTicketSelection";
import {
	buildWechatPaymentClientContext,
	buildWechatPaymentClientContextQuery,
} from "./wechat-payment-client-context";

/**
 * P083 活动报名表单（花火形态）· 工单 IMPL-R1-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）+ B06
 * 已签收管理页语言（huahuo-events.ts 只 import 不改）+ auth 域按钮常量：
 * - 分节卡（§11.3 长表单推导）：.gcard 壳（HH_CARD_FLUSH）+ 标题行
 *   （HH_CARD_HEAD + §2.2 .h3）+ 字段区（HH_CARD_BODY）。
 * - 必填星号：--orange-d（§10.3 .field 必填标记），替换旧 red-500。
 * - 表单错误态（§10.3）：字段经 FormField/useFormField 接线——label 随
 *   data-error 换 orange-d、控件 aria-invalid 橙描边 + orange-soft 底、
 *   FormMessage 内联错误（FormMessage/orange-d 已在 packages/ui 落地）；
 *   校验时机、拦截顺序与文案零改动（内联错误与原 toast 并存同文案）。
 * - 协议正文（§2.1）：prose 降饱和为 ink/ink-2 + orange-d 链接，去 gray/invert。
 * - 底部操作条（§11.3 推导）：sticky 吸底 + bg-hh-bg + 1px line 上边 +
 *   安全区；取消 .btn-ghost、提交主操作橙胶囊（§10.1 40px）——提交语义、
 *   按钮状态（isSubmitting/requireApproval 文案）零改动。
 * - 子区块（ProfileSection/ProjectSection/TicketSelection/QuestionsForm）
 *   为 B01 详情弹窗共用组件，本工单不改。
 */

interface EventRegistrationFormProps {
	event: {
		id: string;
		title: string;
		type: "MEETUP" | "HACKATHON";
		requireApproval: boolean;
		requireProjectSubmission?: boolean;
		askDigitalCardConsent?: boolean;
		questions: Question[];
		ticketTypes: TicketType[];
		registrationSuccessInfo?: string;
		registrationSuccessImage?: string;
		registrationPendingInfo?: string;
		registrationPendingImage?: string;
		registrationFieldConfig?: any;
	};
	isSubmitting: boolean;
	onSubmittingChange: (isSubmitting: boolean) => void;
	onRegistrationComplete: (registration: EventRegistration) => void;
	onCancel: () => void;
	inviteCode?: string;
	giftCode?: string;
}

export function EventRegistrationForm({
	event,
	isSubmitting,
	onSubmittingChange,
	onRegistrationComplete,
	onCancel,
	inviteCode,
	giftCode,
}: EventRegistrationFormProps) {
	const t = useTranslations("events.registration");
	const router = useRouter();
	const pathname = usePathname();
	const defaultRegistrationError = t("toasts.registrationFailed");
	const fieldConfig = resolveRegistrationFieldConfig(
		event.registrationFieldConfig,
	);
	const participationAgreementMarkdown =
		resolveParticipationAgreementMarkdown(event.registrationFieldConfig);
	const participationAgreementEnabled = event.type === "HACKATHON";
	const [answers, setAnswers] = useState<Record<string, string>>({});
	const [selectedTicketType, setSelectedTicketType] = useState<string>("");
	const [selectedQuantity, setSelectedQuantity] = useState(1);
	const [paymentOrder, setPaymentOrder] = useState<PaymentOrderData | null>(
		null,
	);
	const [paymentOpen, setPaymentOpen] = useState(false);
	const [wechatBindingOpen, setWechatBindingOpen] = useState(false);
	const [wechatBindingMessage, setWechatBindingMessage] = useState<
		string | null
	>(null);
	const [miniProgramUpgradeOpen, setMiniProgramUpgradeOpen] = useState(false);
	const [miniProgramUpgradeMessage, setMiniProgramUpgradeMessage] = useState<
		string | null
	>(null);
	// 必选项（数字名片展示 / 参赛协议）迁为 react-hook-form 字段：
	// useFormField 接线（label htmlFor/id + aria-invalid + 内联错误态），
	// 取值语义不变（boolean | null / boolean），提交拦截顺序与文案零改动。
	const form = useForm<{
		allowDigitalCardDisplay: boolean | null;
		agreedParticipationAgreement: boolean;
	}>({
		defaultValues: {
			allowDigitalCardDisplay: null,
			agreedParticipationAgreement: false,
		},
	});
	const allowDigitalCardDisplay = form.watch("allowDigitalCardDisplay");
	const agreedParticipationAgreement = form.watch(
		"agreedParticipationAgreement",
	);
	const [
		participationAgreementDialogOpen,
		setParticipationAgreementDialogOpen,
	] = useState(false);
	const [projects, setProjects] = useState<Project[]>([]);
	const [projectsLoading, setProjectsLoading] = useState(false);
	const [selectedProjectId, setSelectedProjectId] = useState<string>("");
	const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
	const [profileLoading, setProfileLoading] = useState(false);
	const [showInlineProfileEdit, setShowInlineProfileEdit] = useState(false);
	const [editingProfile, setEditingProfile] = useState({
		name: "",
		bio: "",
		userRoleString: "",
		currentWorkOn: "",
		phoneNumber: "",
		email: "",
		lifeStatus: "",
		wechatId: "",
		shippingAddress: "",
	});
	const [savingProfile, setSavingProfile] = useState(false);
	const [phoneValidation, setPhoneValidation] =
		useState<PhoneValidationResult>({
			isValid: true,
		});
	const [emailError, setEmailError] = useState<string | null>(null);

	// Project quick edit states
	const [showInlineProjectEdit, setShowInlineProjectEdit] = useState(false);
	const [editingProject, setEditingProject] = useState({
		title: "",
		subtitle: "",
		stage: "IDEA_VALIDATION",
	});
	const [savingProject, setSavingProject] = useState(false);

	const WECHAT_EMAIL_SUFFIX = "@wechat.app";
	const normalizeEmail = (value?: string | null) => {
		if (!value) {
			return "";
		}
		const trimmed = value.trim();
		if (!trimmed) {
			return "";
		}
		return trimmed.toLowerCase().endsWith(WECHAT_EMAIL_SUFFIX)
			? ""
			: trimmed;
	};

	const isEmailValid = (value: string) => {
		const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		return pattern.test(value);
	};

	const isFieldEnabled = (key: keyof typeof fieldConfig.fields) =>
		fieldConfig.fields[key]?.enabled;

	const isFieldRequired = (key: keyof typeof fieldConfig.fields) =>
		fieldConfig.fields[key]?.required;

	// Handle phone number change with proper validation
	const handlePhoneNumberChange = (value: string) => {
		setEditingProfile((prev) => ({
			...prev,
			phoneNumber: value,
		}));

		// Use the proper phone validation from lib
		if (value.trim()) {
			// For Chinese phone numbers, add +86 prefix if not present
			const fullPhoneNumber = value.startsWith("+")
				? value
				: `+86${value}`;
			const validation = validateFullPhoneNumber(fullPhoneNumber);
			setPhoneValidation(validation);
		} else {
			setPhoneValidation({ isValid: true });
		}
	};

	// Fetch user projects when component mounts and requires project submission
	useEffect(() => {
		if (event.requireProjectSubmission) {
			fetchUserProjects();
		}
	}, [event.requireProjectSubmission]);

	// Fetch user profile when component mounts
	useEffect(() => {
		fetchUserProfile();
		setPhoneValidation({ isValid: true }); // Reset phone validation when component mounts
		setEmailError(null);
	}, []);

	// Initialize editing profile when user profile is loaded
	useEffect(() => {
		if (userProfile) {
			setEditingProfile({
				name: userProfile.name || "",
				bio: userProfile.bio || "",
				userRoleString: userProfile.userRoleString || "",
				currentWorkOn: userProfile.currentWorkOn || "",
				phoneNumber: userProfile.phoneNumber || "",
				email: normalizeEmail(userProfile.email),
				lifeStatus: userProfile.lifeStatus || "",
				wechatId: userProfile.wechatId || "",
				shippingAddress: userProfile.shippingAddress || "",
			});
			setEmailError(null);
		}
	}, [userProfile]);

	const fetchUserProjects = async () => {
		setProjectsLoading(true);
		try {
			// 作品隔离（F3）：关联到报名上的只能是个人作品，选择器数据源带 personalOnly
			const options = await fetchRegistrationProjectOptions();
			if (options) {
				setProjects(options);
			}
		} catch (error) {
			console.error("Error fetching projects:", error);
			toast.error(t("toasts.projectsFetchError"));
		} finally {
			setProjectsLoading(false);
		}
	};

	const fetchUserProfile = async () => {
		setProfileLoading(true);
		try {
			const response = await fetch("/api/profile");
			if (response.ok) {
				const data = await response.json();
				setUserProfile({
					bio: data.user?.bio,
					userRoleString: data.user?.userRoleString,
					currentWorkOn: data.user?.currentWorkOn,
					name: data.user?.name,
					preferredContact: data.user?.preferredContact,
					phoneNumber: data.user?.phoneNumber,
					wechatId: data.user?.wechatId,
					email: normalizeEmail(data.user?.email),
					emailVerified: data.user?.emailVerified ?? null,
					showWechat: data.user?.showWechat,
					showEmail: data.user?.showEmail,
					lifeStatus: data.user?.lifeStatus,
					shippingAddress: data.user?.shippingAddress,
				});
			}
		} catch (error) {
			console.error("Error fetching user profile:", error);
		} finally {
			setProfileLoading(false);
		}
	};

	const saveUserProfile = async (silent = false) => {
		const nameRequired = isFieldRequired("name");
		const nameToSave =
			editingProfile.name.trim() || userProfile?.name?.trim() || "";
		if (nameRequired && !nameToSave) {
			const message = "请填写姓名";
			if (!silent) toast.error(message);
			throw new Error(message);
		}

		const emailRequired = isFieldRequired("email");
		const trimmedEmail = editingProfile.email.trim();
		const effectiveEmail =
			trimmedEmail || (!emailRequired ? userProfile?.email || "" : "");

		if (emailRequired && !effectiveEmail) {
			const message = "请填写邮箱，方便接收通知";
			setEmailError(message);
			if (!silent) {
				toast.error(message);
			}
			throw new Error(message);
		}

		if (effectiveEmail && !isEmailValid(effectiveEmail)) {
			const message = "请输入有效的邮箱地址";
			setEmailError(message);
			if (!silent) {
				toast.error(message);
			}
			throw new Error(message);
		}

		setEmailError(null);

		// Check for phone validation errors before saving
		const phoneRequired = isFieldRequired("phoneNumber");
		const phoneToSave = editingProfile.phoneNumber.trim();
		if (phoneRequired && !phoneToSave) {
			const message = "请填写手机号";
			if (!silent) toast.error(message);
			throw new Error(message);
		}

		if (!phoneValidation.isValid && phoneToSave) {
			if (!silent) {
				toast.error(
					phoneValidation.errorMessage || t("toasts.invalidPhone"),
				);
			}
			throw new Error(
				phoneValidation.errorMessage || t("toasts.invalidPhone"),
			);
		}

		setSavingProfile(true);
		try {
			const payload: Record<string, unknown> = {};

			if (isFieldEnabled("bio")) payload.bio = editingProfile.bio;
			if (isFieldEnabled("userRoleString"))
				payload.userRoleString = editingProfile.userRoleString;
			if (isFieldEnabled("currentWorkOn"))
				payload.currentWorkOn = editingProfile.currentWorkOn;
			if (isFieldEnabled("lifeStatus"))
				payload.lifeStatus = editingProfile.lifeStatus;

			if (isFieldEnabled("name") || nameToSave) {
				payload.name = nameToSave;
			}
			if (phoneToSave) {
				payload.phoneNumber = phoneToSave;
			}
			if (effectiveEmail) {
				payload.email = effectiveEmail;
			}
			if (isFieldEnabled("wechatId")) {
				payload.wechatId = editingProfile.wechatId;
			}
			if (isFieldEnabled("shippingAddress")) {
				payload.shippingAddress = editingProfile.shippingAddress;
			}

			const response = await fetch("/api/profile/update", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) {
				let errorMessage = t("toasts.profileSaveFailed");
				let errorDetails: Record<string, string> = {};
				try {
					const errorData = await response.json();
					// 提取 error 字段作为通用错误消息
					errorMessage = errorData.error || errorMessage;
					// 提取 details 字段，包含具体字段的错误信息
					if (
						errorData.details &&
						typeof errorData.details === "object"
					) {
						errorDetails = errorData.details;
					}
				} catch (parseError) {
					// If JSON parsing fails, use status text
					errorMessage = `HTTP ${response.status}: ${response.statusText}`;
				}

				// 如果有具体字段的错误，显示第一个具体错误
				if (Object.keys(errorDetails).length > 0) {
					const firstErrorField = Object.keys(errorDetails)[0];
					const firstErrorMessage = errorDetails[firstErrorField];
					if (firstErrorMessage) {
						errorMessage = `${firstErrorMessage}`;
					}
				}

				throw new Error(errorMessage);
			}

			// Update local state immediately
			const updatedProfile = {
				...userProfile,
				name: nameToSave || userProfile?.name,
				bio: editingProfile.bio,
				userRoleString: editingProfile.userRoleString,
				currentWorkOn: editingProfile.currentWorkOn,
				phoneNumber: phoneToSave || userProfile?.phoneNumber,
				email: effectiveEmail || userProfile?.email,
				emailVerified:
					userProfile?.email === effectiveEmail
						? (userProfile?.emailVerified ?? null)
						: false,
				lifeStatus: editingProfile.lifeStatus,
				wechatId: editingProfile.wechatId,
				shippingAddress: editingProfile.shippingAddress,
			};
			setUserProfile(updatedProfile);
			setEditingProfile((prev) => ({
				...prev,
				email: effectiveEmail,
			}));

			if (!silent) {
				toast.success(t("toasts.profileSaved"));
				setShowInlineProfileEdit(false);
				setPhoneValidation({ isValid: true }); // Clear phone validation on successful save
			}
		} catch (error) {
			console.error("Error saving profile:", error);
			if (!silent) {
				const fallbackMessage = t("toasts.profileSaveFailed");
				toast.error(
					error instanceof Error ? error.message : fallbackMessage,
				);
			}
			throw error; // Re-throw for caller to handle
		} finally {
			setSavingProfile(false);
		}
	};

	const handleSaveProfile = async () => {
		await saveUserProfile(false);
	};

	const saveProject = async () => {
		setSavingProject(true);
		try {
			const response = await fetch("/api/projects", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					title: editingProject.title,
					subtitle: editingProject.subtitle,
					stage: editingProject.stage,
				}),
			});

			if (!response.ok) {
				let errorMessage = t("toasts.projectCreateFailed");
				try {
					const errorData = await response.json();
					errorMessage = errorData.error || errorMessage;
				} catch (parseError) {
					errorMessage = `HTTP ${response.status}: ${response.statusText}`;
				}
				throw new Error(errorMessage);
			}

			const data = await response.json();
			const newProject = data.project;

			// Update local projects list
			setProjects((prev) => [...prev, newProject]);
			setSelectedProjectId(newProject.id);

			// Reset form and close
			setEditingProject({
				title: "",
				subtitle: "",
				stage: "IDEA_VALIDATION",
			});
			setShowInlineProjectEdit(false);

			toast.success(t("toasts.projectCreated"));
		} catch (error) {
			console.error("Error creating project:", error);
			const fallbackMessage = t("toasts.projectCreateFailed");
			toast.error(
				error instanceof Error ? error.message : fallbackMessage,
			);
		} finally {
			setSavingProject(false);
		}
	};

	const handleSaveProject = async () => {
		await saveProject();
	};

	const { availableTicketTypes, selectedTicket, selectedTier, isPaidTicket } =
		useTicketSelection({
			ticketTypes: event.ticketTypes,
			selectedTicketType,
			selectedQuantity,
			onQuantityChange: setSelectedQuantity,
			disableSelection: Boolean(giftCode),
		});

	const handleAnswerChange = (questionId: string, answer: string) => {
		setAnswers((prev) => ({
			...prev,
			[questionId]: answer,
		}));
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (participationAgreementEnabled && !agreedParticipationAgreement) {
			form.setError("agreedParticipationAgreement", {
				message: t("validation.acceptParticipationAgreement"),
			});
			toast.error(t("validation.acceptParticipationAgreement"));
			return;
		}

		// Validate required questions
		const missingAnswers = event.questions
			.filter((q) => q.required && !answers[q.id])
			.map((q) => q.question);

		if (missingAnswers.length > 0) {
			toast.error(
				t("validation.missingAnswers", {
					questions: missingAnswers.join(", "),
				}),
			);
			return;
		}

		// Validate ticket type selection if there are multiple types
		if (
			!giftCode &&
			availableTicketTypes.length > 1 &&
			!selectedTicketType
		) {
			toast.error(t("validation.selectTicketType"));
			return;
		}

		if (!giftCode && selectedTicket?.priceTiers?.length && !selectedTier) {
			toast.error(t("validation.selectTierQuantity"));
			return;
		}
		// Validate digital card consent if required
		if (event.askDigitalCardConsent && allowDigitalCardDisplay === null) {
			form.setError("allowDigitalCardDisplay", {
				message: t("validation.selectDigitalCardConsent"),
			});
			toast.error(t("validation.selectDigitalCardConsent"));
			return;
		}

		const getFieldValue = (key: keyof typeof fieldConfig.fields) => {
			const editingValue = (editingProfile as any)[key];
			if (typeof editingValue === "string" && editingValue.trim()) {
				return editingValue.trim();
			}
			const saved = (userProfile as any)?.[key];
			if (typeof saved === "string" && saved.trim()) {
				return saved.trim();
			}
			return "";
		};

		const requiredFields: Array<keyof typeof fieldConfig.fields> = [];
		for (const key of Object.keys(fieldConfig.fields) as Array<
			keyof typeof fieldConfig.fields
		>) {
			if (isFieldEnabled(key) && isFieldRequired(key)) {
				requiredFields.push(key);
			}
		}

		for (const key of requiredFields) {
			const value = getFieldValue(key);
			if (!value) {
				const fieldLabels: Record<string, string> = {
					name: "姓名",
					userRoleString: "个人角色",
					currentWorkOn: "当前在做",
					lifeStatus: "当前状态",
					bio: "个人简介",
					phoneNumber: "手机号",
					email: "邮箱",
					wechatId: "微信号",
					shippingAddress: "邮寄地址",
				};
				toast.error(`请填写${fieldLabels[key] || key}`);
				if (key === "bio" || key === "userRoleString") {
					setShowInlineProfileEdit(true);
				}
				return;
			}
			if (key === "bio" && value.length < 15) {
				toast.error(t("toasts.bioTooShort"));
				setShowInlineProfileEdit(true);
				return;
			}
			if (
				key === "userRoleString" &&
				value.length > PROFILE_LIMITS.userRoleStringMax
			) {
				toast.error("个人角色不能超过7个字");
				setShowInlineProfileEdit(true);
				return;
			}
			if (
				key === "currentWorkOn" &&
				value.length > PROFILE_LIMITS.currentWorkOnMax
			) {
				toast.error("个人状态不能超过10个字");
				setShowInlineProfileEdit(true);
				return;
			}
		}

		// Only validate phone number if the event requires it
		if (isFieldEnabled("phoneNumber")) {
			const currentPhone = getFieldValue("phoneNumber");
			if (currentPhone) {
				const fullPhoneNumber = currentPhone.startsWith("+")
					? currentPhone
					: `+86${currentPhone}`;
				const phoneValidationResult =
					validateFullPhoneNumber(fullPhoneNumber);
				if (!phoneValidationResult.isValid) {
					toast.error(
						phoneValidationResult.errorMessage ||
							t("toasts.invalidPhone"),
					);
					setPhoneValidation(phoneValidationResult);
					setShowInlineProfileEdit(true);
					return;
				}
			}
		}

		// Only validate email if the event requires it
		if (isFieldEnabled("email")) {
			const currentEmail = getFieldValue("email");
			if (currentEmail && !isEmailValid(currentEmail)) {
				const message = "请输入有效的邮箱地址";
				setEmailError(message);
				toast.error(message);
				setShowInlineProfileEdit(true);
				return;
			}
		}

		setEmailError(null);

		if (event.requireProjectSubmission && !selectedProjectId) {
			toast.error(t("validation.selectProject"));
			if (!projects.length) {
				setShowInlineProjectEdit(true);
			}
			return;
		}

		// If user has unsaved changes, save them first before registration
		const fieldsToCompare: Array<keyof typeof editingProfile> = [
			"name",
			"bio",
			"userRoleString",
			"currentWorkOn",
			"phoneNumber",
			"email",
			"lifeStatus",
			"wechatId",
			"shippingAddress",
		];

		const hasUnsavedChanges = fieldsToCompare.some((key) => {
			const editingValue = (editingProfile as any)[key];
			if (typeof editingValue !== "string") {
				return false;
			}
			const normalizedEditing = editingValue.trim();
			if (!normalizedEditing) {
				return false;
			}
			const savedValue = ((userProfile as any)?.[key] || "").trim();
			return normalizedEditing !== savedValue;
		});

		if (hasUnsavedChanges) {
			try {
				onSubmittingChange(true);
				await saveUserProfile(true); // Silent save, no toast notification
				// After saving, proceed with registration
				await performRegistration();
			} catch (error) {
				// If save fails, don't proceed with registration
				console.error(
					"Failed to save profile before registration:",
					error,
				);
				// 展开编辑表单，让用户看到并修改违规内容
				setShowInlineProfileEdit(true);
				// 显示具体的错误信息
				const errorMessage =
					error instanceof Error
						? error.message
						: t("toasts.profileSaveFailed");
				toast.error(errorMessage);
			} finally {
				onSubmittingChange(false);
			}
			return;
		}

		// If profile is complete, proceed with registration
		onSubmittingChange(true);
		try {
			await performRegistration();
		} finally {
			onSubmittingChange(false);
		}
	};

	const resolveTicketTypeId = () => {
		if (availableTicketTypes.length === 0) {
			return undefined;
		}
		if (availableTicketTypes.length === 1) {
			return availableTicketTypes[0].id;
		}
		return selectedTicketType || undefined;
	};

	const buildAnswersPayload = () =>
		Object.entries(answers).map(([questionId, answer]) => ({
			questionId,
			answer,
		}));

	const performGiftRedemption = async () => {
		try {
			const response = await fetch(
				`/api/events/${event.id}/orders/invites/${giftCode}/redeem`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						answers: buildAnswersPayload(),
						...(event.requireProjectSubmission && {
							projectId: selectedProjectId,
						}),
						...(event.askDigitalCardConsent &&
							allowDigitalCardDisplay !== null && {
								allowDigitalCardDisplay:
									allowDigitalCardDisplay,
							}),
					}),
				},
			);

			if (!response.ok) {
				const errorPayload = await parseRegistrationErrorPayload(
					response,
					defaultRegistrationError,
				);
				throw new Error(errorPayload.message);
			}

			const result = await response.json();
			onRegistrationComplete(result.data);
		} catch (error) {
			console.error("Error redeeming invite:", error);
			toast.error(
				resolveRegistrationErrorMessage(
					error,
					defaultRegistrationError,
				),
			);
		}
	};

	const performPaidOrder = async () => {
		try {
			const ticketTypeId = resolveTicketTypeId();
			const clientContext = await buildWechatPaymentClientContext();
			console.log("[MINI_BIND_RECOVERY] form:start", {
				eventId: event.id,
				ticketTypeId,
				clientContext,
			});
			const requestBody = {
				ticketTypeId,
				quantity: selectedQuantity,
				answers: buildAnswersPayload(),
				...(event.requireProjectSubmission && {
					projectId: selectedProjectId,
				}),
				...(event.askDigitalCardConsent &&
					allowDigitalCardDisplay !== null && {
						allowDigitalCardDisplay: allowDigitalCardDisplay,
					}),
				...(inviteCode ? { inviteCode } : {}),
				clientContext,
			};

			console.log(
				"[MINI_BIND_RECOVERY] form:create-order:request",
				requestBody,
			);
			const response = await fetch(`/api/events/${event.id}/orders`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(requestBody),
			});

			if (!response.ok) {
				const errorPayload = await parseRegistrationErrorPayload(
					response,
					defaultRegistrationError,
				);
				const errorMessage = errorPayload.message;
				console.log("[MINI_BIND_RECOVERY] form:create-order:error", {
					status: response.status,
					errorPayload,
					clientContext,
				});
				const shouldPromptWechatBinding =
					errorPayload.code === "WECHAT_OPENID_REQUIRED" ||
					errorMessage.toLowerCase().includes("openid");
				if (shouldPromptWechatBinding) {
					if (clientContext.environmentType === "miniprogram") {
						console.log(
							"[MINI_BIND_RECOVERY] form:bind-token:request",
						);
						const bindTokenResponse = await fetch(
							"/api/payments/wechat/mini-bind-token",
							{ method: "POST" },
						);
						console.log(
							"[MINI_BIND_RECOVERY] form:bind-token:response",
							{
								status: bindTokenResponse.status,
							},
						);
						if (!bindTokenResponse.ok) {
							throw new Error(errorMessage);
						}
						const bindTokenResult = await bindTokenResponse.json();
						console.log(
							"[MINI_BIND_RECOVERY] form:bind-token:payload",
							bindTokenResult,
						);
						console.log(
							"[MINI_BIND_RECOVERY] form:pending-order:request",
						);
						const pendingOrderResponse = await fetch(
							`/api/events/${event.id}/orders/pending?${buildWechatPaymentClientContextQuery(clientContext)}`,
						);
						console.log(
							"[MINI_BIND_RECOVERY] form:pending-order:response",
							{
								status: pendingOrderResponse.status,
							},
						);
						if (!pendingOrderResponse.ok) {
							throw new Error(errorMessage);
						}
						const pendingOrderResult =
							await pendingOrderResponse.json();
						console.log(
							"[MINI_BIND_RECOVERY] form:pending-order:payload",
							pendingOrderResult,
						);
						const pendingOrder = pendingOrderResult?.data as
							| PaymentOrderData
							| undefined;
						const requestPaymentParams =
							pendingOrder?.payPayload &&
							"requestPaymentParams" in pendingOrder.payPayload
								? pendingOrder.payPayload.requestPaymentParams
								: undefined;
						if (!pendingOrder || !requestPaymentParams) {
							throw new Error(errorMessage);
						}
						console.log("[MINI_BIND_RECOVERY] form:open-payment", {
							hasBindToken: Boolean(
								bindTokenResult.data.bindToken,
							),
							hasRequestPaymentParams:
								Boolean(requestPaymentParams),
						});
						setPaymentOrder({
							...pendingOrder,
							payPayload: {
								requestPaymentParams: {
									...requestPaymentParams,
									bindToken: bindTokenResult.data.bindToken,
									baseUrl: window.location.origin,
									eventId: event.id,
								},
							},
						});
						setPaymentOpen(true);
						return;
					}

					setWechatBindingMessage(errorMessage);
					setWechatBindingOpen(true);
					return;
				}
				if (errorPayload.code === "MINI_PROGRAM_BRIDGE_REQUIRED") {
					setMiniProgramUpgradeMessage(errorMessage);
					setMiniProgramUpgradeOpen(true);
					return;
				}
				throw new Error(errorMessage);
			}

			const result = await response.json();
			if (result.data?.isExisting) {
				toast.info(t("payment.existingOrderFound"));
			}
			setPaymentOrder(result.data as PaymentOrderData);
			setPaymentOpen(true);
		} catch (error) {
			console.error("Error creating paid order:", error);
			toast.error(
				resolveRegistrationErrorMessage(
					error,
					defaultRegistrationError,
				),
			);
		}
	};

	const performFreeRegistration = async () => {
		try {
			const ticketTypeId = resolveTicketTypeId();
			const response = await fetch(`/api/events/${event.id}/register`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					ticketTypeId,
					answers: buildAnswersPayload(),
					...(event.requireProjectSubmission && {
						projectId: selectedProjectId,
					}),
					...(event.askDigitalCardConsent &&
						allowDigitalCardDisplay !== null && {
							allowDigitalCardDisplay: allowDigitalCardDisplay,
						}),
					...(inviteCode ? { inviteCode } : {}),
				}),
			});

			if (!response.ok) {
				const errorPayload = await parseRegistrationErrorPayload(
					response,
					defaultRegistrationError,
				);
				throw new Error(errorPayload.message);
			}

			const result = await response.json();
			onRegistrationComplete(result.data);
		} catch (error) {
			console.error("Error registering for event:", error);
			toast.error(
				resolveRegistrationErrorMessage(
					error,
					defaultRegistrationError,
				),
			);
		}
	};

	const performRegistration = async () => {
		if (giftCode) {
			await performGiftRedemption();
			return;
		}
		if (isPaidTicket) {
			await performPaidOrder();
			return;
		}
		await performFreeRegistration();
	};

	const handlePaymentSuccess = (registration: EventRegistration) => {
		setPaymentOpen(false);
		setPaymentOrder(null);
		onRegistrationComplete(registration);
	};

	return (
		<>
			<Form {...form}>
				<form onSubmit={handleSubmit} className="space-y-5">
					{/* Profile Section（§11.3 长表单分节卡） */}
					<div className={HH_CARD_FLUSH}>
						<div className={HH_CARD_HEAD}>
							<h2 className={HH_H3}>个人信息</h2>
						</div>
						<div className={HH_CARD_BODY}>
							<ProfileSection
								userProfile={userProfile}
								showInlineProfileEdit={showInlineProfileEdit}
								editingProfile={editingProfile}
								phoneValidation={phoneValidation}
								emailError={emailError}
								savingProfile={savingProfile}
								profileLoading={profileLoading}
								fieldConfig={fieldConfig}
								onToggleInlineEdit={setShowInlineProfileEdit}
								onSaveProfile={handleSaveProfile}
								onUpdateEditingProfile={(profile) =>
									setEditingProfile((prev) => ({
										...prev,
										...profile,
									}))
								}
								onPhoneNumberChange={handlePhoneNumberChange}
								onEmailChange={(value) => {
									setEmailError(null);
									setEditingProfile((prev) => ({
										...prev,
										email: value,
									}));
								}}
								onLifeStatusChange={(value) =>
									setEditingProfile((prev) => ({
										...prev,
										lifeStatus: value,
									}))
								}
							/>
						</div>
					</div>

					{/* Project Selection - Only show if required */}
					{event.requireProjectSubmission && (
						<div className={HH_CARD_FLUSH}>
							<div className={HH_CARD_HEAD}>
								<h2 className={HH_H3}>项目选择</h2>
							</div>
							<div className={HH_CARD_BODY}>
								<ProjectSection
									projects={projects}
									projectsLoading={projectsLoading}
									selectedProjectId={selectedProjectId}
									showInlineProjectEdit={
										showInlineProjectEdit
									}
									editingProject={editingProject}
									savingProject={savingProject}
									onProjectSelect={setSelectedProjectId}
									onRefreshProjects={fetchUserProjects}
									onCreateNewProject={() => {
										router.push(
											`/projects/create?returnTo=${encodeURIComponent(pathname)}`,
										);
									}}
									onToggleInlineEdit={
										setShowInlineProjectEdit
									}
									onSaveProject={handleSaveProject}
									onUpdateEditingProject={(project) =>
										setEditingProject((prev) => ({
											...prev,
											...project,
										}))
									}
								/>
							</div>
						</div>
					)}

					{giftCode && (
						<div className={HH_NOTICE}>
							当前使用赠票链接报名，票种与数量已由赠票确定。
						</div>
					)}

					{/* Ticket Type Selection */}
					{!giftCode && availableTicketTypes.length > 0 && (
						<div className={HH_CARD_FLUSH}>
							<div className={HH_CARD_HEAD}>
								<h2 className={HH_H3}>票种选择</h2>
							</div>
							<div className={HH_CARD_BODY}>
								<TicketSelection
									availableTicketTypes={availableTicketTypes}
									selectedTicketType={selectedTicketType}
									onTicketTypeChange={setSelectedTicketType}
									selectedQuantity={selectedQuantity}
									onQuantityChange={setSelectedQuantity}
								/>
							</div>
						</div>
					)}

					{/* Digital Card Consent（useFormField 接线 + 值表错误态） */}
					{event.askDigitalCardConsent && (
						<div className={HH_CARD_FLUSH}>
							<div className={HH_CARD_HEAD}>
								<h2 className={HH_H3}>数字名片展示</h2>
							</div>
							<div className={HH_CARD_BODY}>
								<FormField
									control={form.control}
									name="allowDigitalCardDisplay"
									render={({ field }) => (
										<FormItem>
											<FormLabel className="text-sm font-semibold">
												是否愿意在现场屏幕中公开自我介绍并展示数字名片
												<span
													className="ml-1 text-hh-orange-d"
													aria-hidden
												>
													*
												</span>
											</FormLabel>
											<FormControl>
												{/* MODAL-FIT-R1-B：Consent 选项横排，避免纵向堆叠拉高表单 */}
												<RadioGroup
													className="flex flex-wrap gap-x-6 gap-y-2"
													value={
														field.value === null
															? ""
															: String(
																	field.value,
																)
													}
													onValueChange={(value) => {
														form.clearErrors(
															"allowDigitalCardDisplay",
														);
														field.onChange(
															value === "true",
														);
													}}
												>
													<div className="flex items-center gap-2">
														<RadioGroupItem
															value="true"
															id="consent-yes"
														/>
														<Label
															htmlFor="consent-yes"
															className="cursor-pointer font-normal"
														>
															非常愿意
														</Label>
													</div>
													<div className="flex items-center gap-2">
														<RadioGroupItem
															value="false"
															id="consent-no"
														/>
														<Label
															htmlFor="consent-no"
															className="cursor-pointer font-normal"
														>
															下次一定
														</Label>
													</div>
												</RadioGroup>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
						</div>
					)}

					{/* Questions */}
					{event.questions.length > 0 && (
						<div className={HH_CARD_FLUSH}>
							<div className={HH_CARD_HEAD}>
								<h2 className={HH_H3}>报名信息</h2>
							</div>
							<div className={HH_CARD_BODY}>
								<QuestionsForm
									questions={event.questions}
									answers={answers}
									onAnswerChange={handleAnswerChange}
								/>
							</div>
						</div>
					)}

					{participationAgreementEnabled && (
						<div className={HH_CARD_FLUSH}>
							<div className={HH_CARD_HEAD}>
								<h2 className={HH_H3}>参赛协议</h2>
							</div>
							<div className={HH_CARD_BODY}>
								<FormField
									control={form.control}
									name="agreedParticipationAgreement"
									render={({ field }) => (
										<FormItem>
											<div className="flex flex-col gap-3 sm:flex-row sm:items-start">
												<FormControl>
													<Checkbox
														id="participation-agreement"
														checked={field.value}
														onCheckedChange={(
															checked,
														) => {
															form.clearErrors(
																"agreedParticipationAgreement",
															);
															field.onChange(
																checked ===
																	true,
															);
														}}
													/>
												</FormControl>
												<div className="flex-1 space-y-1">
													<FormLabel
														htmlFor="participation-agreement"
														className="cursor-pointer font-normal"
													>
														我已阅读并同意《参赛协议》
														<span
															className="ml-1 text-hh-orange-d"
															aria-hidden
														>
															*
														</span>
													</FormLabel>
													<Button
														type="button"
														variant="link"
														className="h-auto p-0 text-sm"
														onClick={() =>
															setParticipationAgreementDialogOpen(
																true,
															)
														}
													>
														查看《参赛协议》
													</Button>
												</div>
											</div>
											<FormMessage />
										</FormItem>
									)}
								/>

								<Dialog
									open={participationAgreementDialogOpen}
									onOpenChange={
										setParticipationAgreementDialogOpen
									}
								>
									{/* MODAL-FIT-R1-D：X-SHELL-1 复核——max-w-2xl 无 sm: 前缀被基类
									    sm:max-w-lg 覆盖（桌面恒 512 意图 672 失效）且挤掉移动兜底
									    max-w-[calc(100%-2rem)]，补前缀后桌面 672 生效、390 恢复 sheet 边距 */}
									<DialogContent className="max-h-[80vh] sm:max-w-2xl overflow-y-auto">
										<DialogHeader>
											<DialogTitle>参赛协议</DialogTitle>
										</DialogHeader>
										{/* §2.1 文档排版：ink/ink-2 正文 + orange-d 链接，去 gray/invert */}
										<div className="prose prose-headings:text-hh-ink prose-p:text-hh-ink-2 prose-strong:text-hh-ink prose-a:text-hh-orange-d prose-code:text-hh-orange-d prose-li:text-hh-ink-2 prose-pre:bg-hh-fill prose-pre:text-hh-ink-2 max-w-none prose-pre:overflow-x-auto prose-pre:max-w-full prose-code:break-words prose-p:break-words">
											<ReactMarkdown
												remarkPlugins={[remarkGfm]}
											>
												{participationAgreementMarkdown}
											</ReactMarkdown>
										</div>
									</DialogContent>
								</Dialog>
							</div>
						</div>
					)}

					{/* Form Actions（§11.3 吸底操作条：bg-hh-bg + 1px line + 安全区） */}
					<div className="sticky bottom-0 z-10 -mx-4 flex gap-4 border-t border-hh-line bg-hh-bg px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:-mx-6 lg:px-6">
						<Button
							type="button"
							variant="outline"
							onClick={onCancel}
							disabled={isSubmitting}
							className={cn(HH_BTN_GHOST, "flex-1")}
						>
							取消
						</Button>
						<Button
							type="submit"
							disabled={isSubmitting}
							className={cn(
								HH_BTN_PRIMARY,
								"bg-none flex-1 shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
							)}
						>
							{isSubmitting
								? t("submitting")
								: event.requireApproval
									? "提交申请"
									: "确认报名"}
						</Button>
					</div>
				</form>
			</Form>

			{paymentOrder && (
				<PaymentModal
					open={paymentOpen}
					onOpenChange={(open) => {
						setPaymentOpen(open);
						if (!open) {
							setPaymentOrder(null);
						}
					}}
					eventId={event.id}
					order={paymentOrder}
					onPaymentSuccess={handlePaymentSuccess}
				/>
			)}
			<WeChatBindingPrompt
				open={wechatBindingOpen}
				onOpenChange={(open) => {
					setWechatBindingOpen(open);
					if (!open) {
						setWechatBindingMessage(null);
					}
				}}
				message={wechatBindingMessage}
			/>
			<MiniProgramUpgradePrompt
				open={miniProgramUpgradeOpen}
				onOpenChange={(open) => {
					setMiniProgramUpgradeOpen(open);
					if (!open) {
						setMiniProgramUpgradeMessage(null);
					}
				}}
				message={miniProgramUpgradeMessage}
			/>
		</>
	);
}

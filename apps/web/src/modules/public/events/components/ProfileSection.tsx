"use client";

import { SimpleLifeStatusSelector } from "@/modules/account/profile/components/SimpleLifeStatusSelector";
import {
	registrationFieldKeys,
	resolveRegistrationFieldConfig,
} from "@community/lib-shared/events/registration-fields";
import { getPreferredContact } from "@community/lib-shared/utils/contact";
import { getLifeStatusLabel } from "@community/lib-shared/utils/life-status";
import type { PhoneValidationResult } from "@community/lib-shared/utils/phone-validation";
import { PROFILE_LIMITS } from "@community/lib-shared/utils/profile-limits";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { Textarea } from "@community/ui/ui/textarea";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
// FORM-SOLO-R1-E2/E3：内嵌按钮组统一引用本模块既有 HH_BTN 档（h-10 与弹窗
// footer 同高同风格），不手写 h-8/h-10 组合
import { HH_BTN_GHOST, HH_BTN_PRIMARY } from "../detail/hh-style";
import { ContactInfoForm } from "./ContactInfoForm";
import type { UserProfile } from "./types";

const ROLE_MAX = PROFILE_LIMITS.userRoleStringMax;
const CURRENT_WORK_MAX = PROFILE_LIMITS.currentWorkOnMax;
const BIO_MAX = 500;
const BIO_MIN = 15;

interface EditingProfile {
	name: string;
	bio: string;
	userRoleString: string;
	currentWorkOn: string;
	phoneNumber: string;
	email: string;
	lifeStatus: string;
	wechatId: string;
	shippingAddress: string;
}

interface ProfileSectionProps {
	userProfile: UserProfile | null;
	showInlineProfileEdit: boolean;
	editingProfile: EditingProfile;
	phoneValidation: PhoneValidationResult;
	emailError: string | null;
	savingProfile: boolean;
	profileLoading: boolean;
	fieldConfig?: any;
	// FORM-SOLO-R1-E2：弹窗宿主传 true——编辑态按钮组去「取消」（弹窗 footer
	// 已有取消/确认组，内嵌再出一组即用户点名的同屏双按钮组冲突）；页面版
	// 缺省 false 保留「取消」（页面无 footer，收起编辑态合理）
	embeddedInModal?: boolean;
	onToggleInlineEdit: (show: boolean) => void;
	onSaveProfile: () => void;
	onUpdateEditingProfile: (profile: Partial<EditingProfile>) => void;
	onPhoneNumberChange: (value: string) => void;
	onEmailChange: (value: string) => void;
	onLifeStatusChange: (value: string) => void;
}

export function ProfileSection({
	userProfile,
	showInlineProfileEdit,
	editingProfile,
	phoneValidation,
	emailError,
	savingProfile,
	profileLoading,
	fieldConfig,
	embeddedInModal = false,
	onToggleInlineEdit,
	onSaveProfile,
	onUpdateEditingProfile,
	onPhoneNumberChange,
	onEmailChange,
	onLifeStatusChange,
}: ProfileSectionProps) {
	const resolvedFieldConfig = resolveRegistrationFieldConfig(fieldConfig);
	const isFieldEnabled = (key: keyof typeof resolvedFieldConfig.fields) =>
		resolvedFieldConfig.fields[key]?.enabled;
	const isFieldRequired = (key: keyof typeof resolvedFieldConfig.fields) =>
		resolvedFieldConfig.fields[key]?.required;
	const requiredFields = registrationFieldKeys.filter(
		(key) => isFieldEnabled(key) && isFieldRequired(key),
	);

	// Check if userProfile is null before accessing it
	if (!userProfile || profileLoading) {
		return null;
	}

	const hasCompleteProfile = requiredFields.every((key) => {
		const value = (
			userProfile as unknown as Record<string, string | null | undefined>
		)[key];
		if (typeof value === "string") {
			const trimmed = value.trim();
			if (key === "bio") {
				return trimmed.length >= BIO_MIN;
			}
			return trimmed.length > 0;
		}
		return Boolean(value);
	});

	// For users with complete profile
	if (hasCompleteProfile) {
		return (
			<div className="space-y-4">
				<div className="flex items-center justify-between">
					<h4 className="text-base font-medium">
						{showInlineProfileEdit
							? "编辑个人信息"
							: "将使用以下信息报名"}
					</h4>
					{!showInlineProfileEdit && (
						<div className="flex gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => onToggleInlineEdit(true)}
							>
								编辑
							</Button>
						</div>
					)}
				</div>

				{/* Current Profile Display - only show when not editing */}
				{!showInlineProfileEdit && (
					<div className="bg-hh-fill rounded-md p-3">
						<div className="space-y-2">
							{isFieldEnabled("name") && userProfile.name && (
								<div>
									<span className="text-sm text-muted-foreground">
										姓名：
									</span>
									<span className="text-sm text-hh-muted ml-1">
										{userProfile.name}
									</span>
								</div>
							)}
							{isFieldEnabled("userRoleString") &&
								userProfile.userRoleString && (
									<div className="flex items-center gap-2">
										<span className="text-sm text-muted-foreground">
											角色：
										</span>
										<Badge
											variant="secondary"
											className="text-xs"
										>
											{userProfile.userRoleString}
										</Badge>
									</div>
								)}
							{isFieldEnabled("currentWorkOn") &&
								userProfile.currentWorkOn && (
									<div>
										<span className="text-sm text-muted-foreground">
											当前在做：
										</span>
										<span className="text-sm text-hh-muted ml-1">
											{userProfile.currentWorkOn}
										</span>
									</div>
								)}
							{isFieldEnabled("lifeStatus") &&
								userProfile.lifeStatus && (
									<div>
										<span className="text-sm text-muted-foreground">
											当前状态：
										</span>
										<Badge
											variant="secondary"
											className="text-xs ml-1"
										>
											{getLifeStatusLabel(
												userProfile.lifeStatus,
											)}
										</Badge>
									</div>
								)}
							{isFieldEnabled("bio") && userProfile.bio && (
								<div>
									<span className="text-sm text-muted-foreground">
										简介：
									</span>
									<p className="text-sm text-hh-muted mt-1 leading-relaxed">
										{userProfile.bio}
									</p>
								</div>
							)}
							{isFieldEnabled("shippingAddress") &&
								userProfile.shippingAddress && (
									<div>
										<span className="text-sm text-muted-foreground">
											邮寄地址：
										</span>
										<p className="text-sm text-hh-muted mt-1 leading-relaxed">
											{userProfile.shippingAddress}
										</p>
									</div>
								)}
							{(isFieldEnabled("phoneNumber") ||
								isFieldEnabled("email")) &&
								(() => {
									const contactInfo = getPreferredContact(
										userProfile as any,
									);
									return contactInfo ? (
										<div>
											<span className="text-sm text-muted-foreground">
												联系方式：
											</span>
											<span className="text-sm text-hh-muted ml-1 inline-flex items-center gap-1">
												<span>{contactInfo.icon}</span>
												{contactInfo.label}：
												{contactInfo.value}
											</span>
										</div>
									) : null;
								})()}
						</div>
					</div>
				)}

				{/* Inline Edit Form - show when editing */}
				{showInlineProfileEdit && (
					<ProfileEditForm
						editingProfile={editingProfile}
						phoneValidation={phoneValidation}
						emailError={emailError}
						savingProfile={savingProfile}
						fieldConfig={resolvedFieldConfig}
						onUpdateEditingProfile={onUpdateEditingProfile}
						onPhoneNumberChange={onPhoneNumberChange}
						onEmailChange={onEmailChange}
						onLifeStatusChange={onLifeStatusChange}
						onSave={onSaveProfile}
						showRequired={true}
						// FORM-SOLO-R1-E2：弹窗场景不传 onCancel（按钮组仅「保存更新」，
						// 收起动作由「编辑」按钮 toggle 对称完成）；页面场景保留取消=
						// 重置并收起编辑态
						onCancel={
							embeddedInModal
								? undefined
								: () => {
										onUpdateEditingProfile({
											name: userProfile?.name || "",
											bio: userProfile?.bio || "",
											userRoleString:
												userProfile?.userRoleString ||
												"",
											currentWorkOn:
												userProfile?.currentWorkOn ||
												"",
											phoneNumber:
												userProfile?.phoneNumber || "",
											email: userProfile?.email || "",
											lifeStatus:
												userProfile?.lifeStatus || "",
											wechatId:
												userProfile?.wechatId || "",
											shippingAddress:
												userProfile?.shippingAddress ||
												"",
										});
										onToggleInlineEdit(false);
									}
						}
					/>
				)}
			</div>
		);
	}

	// For users with incomplete profile
	return (
		<div className="space-y-4">
			<h4 className="text-base font-medium">请填写个人资料</h4>
			<p className="text-sm text-muted-foreground mb-4">
				活动主办方会查看您的个人简介和角色信息来审核报名，完善的资料有助于提高通过率。
			</p>

			<ProfileEditForm
				editingProfile={editingProfile}
				phoneValidation={phoneValidation}
				emailError={emailError}
				savingProfile={savingProfile}
				fieldConfig={resolvedFieldConfig}
				onUpdateEditingProfile={onUpdateEditingProfile}
				onPhoneNumberChange={onPhoneNumberChange}
				onEmailChange={onEmailChange}
				onLifeStatusChange={onLifeStatusChange}
				onSave={onSaveProfile}
				showRequired={true}
			/>
		</div>
	);
}

interface ProfileEditFormProps {
	editingProfile: EditingProfile;
	phoneValidation: PhoneValidationResult;
	emailError: string | null;
	savingProfile: boolean;
	fieldConfig: any;
	onUpdateEditingProfile: (profile: Partial<EditingProfile>) => void;
	onPhoneNumberChange: (value: string) => void;
	onEmailChange: (value: string) => void;
	onLifeStatusChange: (value: string) => void;
	onSave: () => void;
	onCancel?: () => void;
	showRequired?: boolean;
}

function ProfileEditForm({
	editingProfile,
	phoneValidation,
	emailError,
	savingProfile,
	fieldConfig,
	onUpdateEditingProfile,
	onPhoneNumberChange,
	onEmailChange,
	onLifeStatusChange,
	onSave,
	onCancel,
	showRequired = false,
}: ProfileEditFormProps) {
	const resolvedFieldConfig = resolveRegistrationFieldConfig(fieldConfig);
	const isFieldEnabled = (key: keyof typeof resolvedFieldConfig.fields) =>
		resolvedFieldConfig.fields[key]?.enabled;
	const isFieldRequired = (key: keyof typeof resolvedFieldConfig.fields) =>
		resolvedFieldConfig.fields[key]?.required;
	const requiredFields = registrationFieldKeys.filter(
		(key) => isFieldEnabled(key) && isFieldRequired(key),
	);

	// 判断是否超出限制
	const isRoleExceeded = editingProfile.userRoleString.length > ROLE_MAX;
	const isCurrentWorkExceeded =
		editingProfile.currentWorkOn.length > CURRENT_WORK_MAX;
	const isBioExceeded = editingProfile.bio.length > BIO_MAX;
	const hasMissingRequired = requiredFields.some((key) => {
		const value = (
			editingProfile as unknown as Record<
				string,
				string | null | undefined
			>
		)[key];
		if (typeof value === "string") {
			const trimmed = value.trim();
			if (key === "bio") {
				return trimmed.length < BIO_MIN;
			}
			return trimmed === "";
		}
		return !value;
	});

	return (
		// DARK-R1-T1：bg-white 硬编码白块在暗色下与浅字同相（实测 1.16:1），
		// 换 bg-hh-surface + border-hh-line（浅色两值与原白块/默认边一致零回归）；
		// placeholder 暗色继承 --muted-foreground 仅 4.19:1，容器级补深字占位色
		// （--hh-ink-2，覆盖本块全部 input/textarea，含 ContactInfoForm 子件）。
		// MODAL-FIT-R1：space-y-4 → sm 起两列栅格；
		// FORM-SOLO-R1-E2（用户裁决②，覆盖 MODAL-FIT-R1 两列口径）：输入字段
		// 一律 grid-cols-1 单列——任何断点不做多列；报名弹窗宿主已升 4xl(896)，
		// 单列纵向过长由宽度+折叠摘要态消化；行距 gap-4 不压缩；字段 DOM 顺序零改动。
		<div className="bg-hh-surface border-hh-line rounded-md border p-4 grid grid-cols-1 gap-4 dark:[&_input::placeholder]:text-hh-ink-2 dark:[&_textarea::placeholder]:text-hh-ink-2">
			{isFieldEnabled("name") && (
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						姓名
						{(showRequired || isFieldRequired("name")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<Input
						value={editingProfile.name}
						onChange={(e) =>
							onUpdateEditingProfile({ name: e.target.value })
						}
						placeholder="请输入姓名"
						className="w-full"
					/>
				</div>
			)}

			{isFieldEnabled("userRoleString") && (
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						个人角色
						{(showRequired ||
							isFieldRequired("userRoleString")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<Input
						value={editingProfile.userRoleString}
						onChange={(e) =>
							onUpdateEditingProfile({
								userRoleString: e.target.value,
							})
						}
						placeholder="例如：前端工程师、产品经理、设计师等"
						maxLength={ROLE_MAX}
						className="w-full"
					/>
					<div className="flex items-center justify-between">
						<span className="text-xs text-muted-foreground">
							您当前的主要职业角色
						</span>
						<span
							className={`text-xs ${
								isRoleExceeded
									? "text-hh-orange-d font-medium"
									: "text-muted-foreground"
							}`}
						>
							{editingProfile.userRoleString.length}/{ROLE_MAX}
						</span>
					</div>
				</div>
			)}
			{isFieldEnabled("currentWorkOn") && (
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						当前在做
						{(showRequired || isFieldRequired("currentWorkOn")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<Input
						value={editingProfile.currentWorkOn}
						onChange={(e) =>
							onUpdateEditingProfile({
								currentWorkOn: e.target.value,
							})
						}
						placeholder="例如：在做AI产品"
						maxLength={CURRENT_WORK_MAX}
						className="w-full"
					/>
					<div className="flex items-center justify-between">
						<span className="text-xs text-muted-foreground">
							一句话描述即可（10字以内）
						</span>
						<span
							className={`text-xs ${
								isCurrentWorkExceeded
									? "text-hh-orange-d font-medium"
									: "text-muted-foreground"
							}`}
						>
							{editingProfile.currentWorkOn.length}/
							{CURRENT_WORK_MAX}
						</span>
					</div>
				</div>
			)}
			{isFieldEnabled("bio") && (
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						个人简介
						{(showRequired || isFieldRequired("bio")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<Textarea
						value={editingProfile.bio}
						onChange={(e) =>
							onUpdateEditingProfile({ bio: e.target.value })
						}
						placeholder={
							showRequired
								? "请简单介绍您的技能、经验或兴趣，这将帮助活动主办方和其他参与者了解您（不少于15个字）..."
								: "请简单介绍您的技能、经验或兴趣..."
						}
						rows={3}
						maxLength={BIO_MAX}
						className="w-full"
					/>
					<div
						className={`text-xs ${
							(
								editingProfile.bio.length < BIO_MIN &&
									(showRequired || isFieldRequired("bio"))
							) || isBioExceeded
								? "text-hh-orange-d"
								: "text-muted-foreground"
						}`}
					>
						{editingProfile.bio.length}/{BIO_MAX} 字符{" "}
						{(showRequired || isFieldRequired("bio")) &&
							editingProfile.bio.length < BIO_MIN &&
							`（至少需要${BIO_MIN}个字）`}
					</div>
				</div>
			)}
			{isFieldEnabled("lifeStatus") && (
				// MODAL-FIT-R1：状态选择器为一排 pills，半宽会折行反增高度 → 通栏
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						当前状态
						{(showRequired || isFieldRequired("lifeStatus")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<SimpleLifeStatusSelector
						lifeStatus={editingProfile.lifeStatus}
						onStatusChange={(status) =>
							onUpdateEditingProfile({ lifeStatus: status })
						}
					/>
				</div>
			)}

			{/* Contact Information（MODAL-FIT-R1：通栏一格，内部 phone|email 自带 md 两列） */}
			{(isFieldEnabled("phoneNumber") || isFieldEnabled("email")) && (
				<div className="">
					<ContactInfoForm
						phoneNumber={editingProfile.phoneNumber}
						email={editingProfile.email}
						emailError={emailError}
						onPhoneNumberChange={onPhoneNumberChange}
						onEmailChange={onEmailChange}
						phoneValidation={phoneValidation}
						fieldConfig={resolvedFieldConfig}
						showRequired={showRequired}
					/>
				</div>
			)}

			{isFieldEnabled("wechatId") && (
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						微信号
						{(showRequired || isFieldRequired("wechatId")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<Input
						value={editingProfile.wechatId}
						onChange={(e) =>
							onUpdateEditingProfile({ wechatId: e.target.value })
						}
						placeholder="请输入微信号"
						className="w-full"
					/>
				</div>
			)}

			{isFieldEnabled("shippingAddress") && (
				<div className="space-y-2">
					<Label className="text-sm font-medium">
						邮寄地址
						{(showRequired ||
							isFieldRequired("shippingAddress")) && (
							<span className="text-hh-orange-d"> *</span>
						)}
					</Label>
					<Textarea
						value={editingProfile.shippingAddress}
						onChange={(e) =>
							onUpdateEditingProfile({
								shippingAddress: e.target.value,
							})
						}
						placeholder="如需寄送物料，请填写完整的邮寄地址"
						rows={2}
					/>
				</div>
			)}

			{/* FORM-SOLO-R1-E2：按钮组治理——页面场景（onCancel 存在）取消+保存
			    与 footer 同档 h-10；弹窗/资料不全场景（无 onCancel）仅「保存更新」
			    一个按钮（弹窗 footer 已有取消/确认组，同屏不再出第二组；资料不全
			    用户此前无内嵌保存按钮属缺陷，一并补齐）。HH_BTN 档引用见文件头注释 */}
			{onCancel ? (
				<div className="flex justify-end gap-2">
					<Button
						type="button"
						variant="outline"
						className={HH_BTN_GHOST}
						onClick={onCancel}
						disabled={savingProfile}
					>
						取消
					</Button>
					<Button
						type="button"
						className={HH_BTN_PRIMARY}
						onClick={onSave}
						disabled={savingProfile || hasMissingRequired}
					>
						{savingProfile ? "保存中..." : "保存更新"}
					</Button>
				</div>
			) : (
				<>
					<div className="flex justify-end">
						<Button
							type="button"
							className={HH_BTN_PRIMARY}
							onClick={onSave}
							disabled={savingProfile || hasMissingRequired}
						>
							{savingProfile ? "保存中..." : "保存更新"}
						</Button>
					</div>
					<div className="flex justify-center">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							asChild
							className="text-xs text-muted-foreground hover:text-foreground"
						>
							<a
								href="/me/edit#essential-info"
								target="_blank"
								rel="noopener noreferrer"
								className="flex items-center gap-1"
							>
								完整编辑
								<ArrowTopRightOnSquareIcon className="w-3 h-3" />
							</a>
						</Button>
					</div>
				</>
			)}
		</div>
	);
}

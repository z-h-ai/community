import { resolveRegistrationFieldConfig } from "@community/lib-shared/events/registration-fields";
import type { PhoneValidationResult } from "@community/lib-shared/utils/phone-validation";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { PhoneInput } from "@community/ui/ui/phone-input";

interface ContactInfoFormProps {
	phoneNumber: string;
	email: string;
	emailError?: string | null;
	onPhoneNumberChange: (value: string) => void;
	onEmailChange: (value: string) => void;
	phoneValidation?: PhoneValidationResult;
	fieldConfig?: any;
	showRequired?: boolean;
}

export function ContactInfoForm({
	phoneNumber,
	email,
	emailError,
	onPhoneNumberChange,
	onEmailChange,
	phoneValidation,
	fieldConfig,
	showRequired = false,
}: ContactInfoFormProps) {
	const resolvedFieldConfig = resolveRegistrationFieldConfig(fieldConfig);
	const isPhoneRequired =
		showRequired || resolvedFieldConfig.fields.phoneNumber?.required;
	const isEmailRequired =
		showRequired || resolvedFieldConfig.fields.email?.required;
	const isPhoneEnabled = resolvedFieldConfig.fields.phoneNumber?.enabled;
	const isEmailEnabled = resolvedFieldConfig.fields.email?.enabled;

	return (
		<div className="space-y-3">
			<Label className="text-sm font-medium">
				联系方式{" "}
				<span className="text-xs text-muted-foreground hidden md:inline">
					(手机号接收活动重要通知，邮箱接收资料和社区后续更新)
				</span>
			</Label>
			{/* FORM-SOLO-R1-E2（用户裁决②覆盖 MODAL-FIT-R1 两列口径）：输入字段一律单列，
			    任何断点不多列；间距 gap-3→gap-4 与宿主 ProfileEditForm 容器对齐 */}
			<div className="grid grid-cols-1 gap-4">
				{isPhoneEnabled && (
					<div className="space-y-2">
						<Label className="text-xs text-muted-foreground">
							手机号
							{isPhoneRequired && (
								<span className="text-hh-orange-d"> *</span>
							)}
						</Label>
						<PhoneInput
							value={phoneNumber}
							onChange={(value) => onPhoneNumberChange(value)}
							onValidationChange={() => {}} // Validation is handled in parent component
							defaultCountry="+86"
							placeholder="请输入手机号"
							showValidation={
								phoneValidation && !phoneValidation.isValid
							}
							className="w-full"
						/>
					</div>
				)}
				{isEmailEnabled && (
					<div className="space-y-2">
						<Label className="text-xs text-muted-foreground">
							邮箱
							{isEmailRequired && (
								<span className="text-hh-orange-d"> *</span>
							)}
						</Label>
						<Input
							type="email"
							value={email}
							onChange={(e) => onEmailChange(e.target.value)}
							placeholder="请输入常用邮箱"
							className="w-full"
						/>
						{emailError && (
							<p className="text-xs text-hh-orange-d">
								{emailError}
							</p>
						)}
					</div>
				)}
			</div>
		</div>
	);
}

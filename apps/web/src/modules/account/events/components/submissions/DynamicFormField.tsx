"use client";

import type { SubmissionFormField } from "@/features/event-submissions/types";
import { cn } from "@community/lib-shared/utils";
import { Checkbox } from "@community/ui/ui/checkbox";
import {
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { RadioGroup, RadioGroupItem } from "@community/ui/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Textarea } from "@community/ui/ui/textarea";
import type { Control } from "react-hook-form";

import {
	HH_FIELD_ERROR,
	HH_FIELD_HELP,
	HH_FIELD_LABEL,
} from "@/modules/account/events/components/huahuo-events";
import { FileUploader } from "./FileUploader";
import { ImageUploader } from "./ImageUploader";
import {
	HH_CHECKBOX,
	HH_INPUT,
	HH_RADIO_ITEM,
	HH_REQUIRED_STAR,
	HH_SELECT_TRIGGER,
	HH_TEXTAREA,
} from "./huahuo-submissions";

interface DynamicFormFieldProps {
	field: SubmissionFormField;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	control: Control<any>;
	eventId: string;
}

export function DynamicFormField({
	field,
	control,
	eventId,
}: DynamicFormFieldProps) {
	const fieldName = `customFields.${field.key}` as const;

	return (
		<FormField
			control={control}
			name={fieldName}
			render={({ field: formField }) => (
				<FormItem>
					<FormLabel className={HH_FIELD_LABEL}>
						{field.label}
						{field.required && (
							<span className={HH_REQUIRED_STAR}>*</span>
						)}
					</FormLabel>
					<FormControl>
						{renderFieldInput(field, formField, eventId)}
					</FormControl>
					{field.description && (
						<FormDescription
							className={cn("mt-1.5", HH_FIELD_HELP)}
						>
							{field.description}
						</FormDescription>
					)}
					<FormMessage className={HH_FIELD_ERROR} />
				</FormItem>
			)}
		/>
	);
}

function renderFieldInput(
	fieldConfig: SubmissionFormField,
	formField: any,
	eventId: string,
) {
	switch (fieldConfig.type) {
		case "text":
			return (
				<Input
					className={HH_INPUT}
					placeholder={fieldConfig.placeholder}
					{...formField}
					value={formField.value || ""}
				/>
			);

		case "textarea":
			return (
				<Textarea
					placeholder={fieldConfig.placeholder}
					className={HH_TEXTAREA}
					{...formField}
					value={formField.value || ""}
				/>
			);

		case "url":
			return (
				<Input
					className={HH_INPUT}
					type="url"
					placeholder={fieldConfig.placeholder || "https://"}
					{...formField}
					value={formField.value || ""}
				/>
			);

		case "phone":
			return (
				<Input
					className={HH_INPUT}
					type="tel"
					placeholder={fieldConfig.placeholder || "请输入手机号码"}
					{...formField}
					value={formField.value || ""}
				/>
			);

		case "email":
			return (
				<Input
					className={HH_INPUT}
					type="email"
					placeholder={fieldConfig.placeholder || "请输入邮箱地址"}
					{...formField}
					value={formField.value || ""}
				/>
			);

		case "select":
			return (
				<Select
					onValueChange={formField.onChange}
					value={formField.value || ""}
				>
					<SelectTrigger className={HH_SELECT_TRIGGER}>
						<SelectValue
							placeholder={fieldConfig.placeholder || "请选择"}
						/>
					</SelectTrigger>
					<SelectContent>
						{fieldConfig.options?.map((option) => (
							<SelectItem key={option} value={option}>
								{option}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			);

		case "radio":
			return (
				<RadioGroup
					onValueChange={formField.onChange}
					value={formField.value || ""}
					className="flex flex-col gap-[10px]"
				>
					{fieldConfig.options?.map((option) => (
						<div
							key={option}
							className="flex items-center space-x-2"
						>
							<RadioGroupItem
								value={option}
								id={`${fieldConfig.key}-${option}`}
								className={HH_RADIO_ITEM}
							/>
							<Label
								htmlFor={`${fieldConfig.key}-${option}`}
								className="text-[13px] font-normal text-hh-ink"
							>
								{option}
							</Label>
						</div>
					))}
				</RadioGroup>
			);

		case "checkbox":
			return (
				<div className="flex flex-col gap-[10px]">
					{fieldConfig.options?.map((option) => (
						<div
							key={option}
							className="flex items-center space-x-2"
						>
							<Checkbox
								id={`${fieldConfig.key}-${option}`}
								className={HH_CHECKBOX}
								checked={(formField.value || []).includes(
									option,
								)}
								onCheckedChange={(checked) => {
									const currentValue = formField.value || [];
									if (checked) {
										formField.onChange([
											...currentValue,
											option,
										]);
									} else {
										formField.onChange(
											currentValue.filter(
												(v: string) => v !== option,
											),
										);
									}
								}}
							/>
							<Label
								htmlFor={`${fieldConfig.key}-${option}`}
								className="text-[13px] font-normal text-hh-ink"
							>
								{option}
							</Label>
						</div>
					))}
				</div>
			);

		case "image":
			return (
				<ImageUploader
					eventId={eventId}
					value={formField.value || ""}
					onChange={formField.onChange}
					placeholder={fieldConfig.placeholder}
				/>
			);

		case "file":
			return (
				<FileUploader
					eventId={eventId}
					value={formField.value || ""}
					onChange={formField.onChange}
					placeholder={fieldConfig.placeholder}
				/>
			);

		default:
			return (
				<Input
					className={HH_INPUT}
					placeholder={fieldConfig.placeholder}
					{...formField}
					value={formField.value || ""}
				/>
			);
	}
}

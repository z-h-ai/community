import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import { Button } from "@community/ui/ui/button";
import type { UseFormHandleSubmit } from "react-hook-form";
import type { EventFormData } from "./types";

interface FormActionsProps {
	onSubmit: (data: any, status?: "DRAFT" | "PUBLISHED") => void;
	handleSubmit: UseFormHandleSubmit<EventFormData>;
	// T-EV2-03: 保存草稿不走全量校验，由父组件直接以当前表单值构造 payload
	onSaveDraft: () => void;
	isLoading?: boolean;
	isEdit?: boolean;
	isEditMode?: boolean;
}

export function FormActions({
	onSubmit,
	handleSubmit,
	onSaveDraft,
	isLoading = false,
	isEdit = false,
	isEditMode = false,
}: FormActionsProps) {
	// HH-ITER-R1-A3：「保存为模板」用户侧链路下线（EventTemplate 模型与
	// /admin/templates 管理页保留），动作区收敛为「保存草稿 + 发布/更新」。

	// T-EV2-03: 草稿保存跳过 form 全量校验，仅要求 title（前后端口径一致）
	const handleSaveDraft = () => {
		onSaveDraft();
	};

	return (
		<div className="flex flex-wrap justify-end gap-3">
			<Button
				type="button"
				variant="outline"
				disabled={isLoading}
				onClick={handleSaveDraft}
				className={HH_BTN_GHOST}
			>
				{isLoading ? "保存中..." : "保存草稿"}
			</Button>
			<Button
				type="submit"
				disabled={isLoading}
				className={HH_BTN_PRIMARY}
			>
				{isLoading
					? isEditMode
						? "更新中..."
						: "发布中..."
					: isEditMode
						? "更新模板"
						: isEdit
							? "更新活动"
							: "发布活动"}
			</Button>
		</div>
	);
}

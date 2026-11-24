"use client";
import { useRouter } from "@/hooks/router";
import { HH_FIELD_ERROR } from "@/modules/public/organizations/components/huahuo-org-forms";
import {
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_INPUT,
} from "@account/organizations/components/huahuo-org-settings";
import { useActiveOrganization } from "@account/organizations/hooks/use-active-organization";
import {
	extractOrganizationApiError,
	organizationListQueryKey,
} from "@account/organizations/lib/api";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Input } from "@community/ui/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";

const formSchema = z.object({
	name: z.string().min(3),
});

type FormSchema = z.infer<typeof formSchema>;

export function ChangeOrganizationNameForm() {
	const t = useTranslations();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { activeOrganization } = useActiveOrganization();

	const form = useForm<FormSchema>({
		resolver: zodResolver(formSchema),
		// GAP-22 返工（QV FAIL）：校验时机 onSubmit → onBlur，zod 规则 min(3) 不变。
		// 输入 <3 字符失焦即出 errors.name → 橙文案 + aria-invalid 可达（此前保存钮被
		// disabled 锁死、submit 校验永不可达）；失焦后继续编辑走默认 reValidateMode
		// onChange 实时刷新。保存 disabled 判定（isValid+dirty）零改动。
		mode: "onBlur",
		defaultValues: {
			name: activeOrganization?.name ?? "",
		},
	});

	const onSubmit = form.handleSubmit(async ({ name }) => {
		if (!activeOrganization) {
			return;
		}

		try {
			// T-ORG-RUNTIME-03：组织名编辑统一走 Hono PUT /api/organizations/:id
			// （与 OrganizationCoverImageForm 同族），不再经 better-auth
			// organization.update 双写——后者绕过 OrganizationUpdateSchema 的
			// 长度边界与 validateOrganizationContent 文本审核。
			const response = await fetch(
				`/api/organizations/${activeOrganization.id}`,
				{
					method: "PUT",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ name }),
				},
			);

			if (!response.ok) {
				const errorBody = await response.json().catch(() => ({}));
				throw new Error(
					extractOrganizationApiError(errorBody) ??
						t(
							"organizations.settings.notifications.organizationNameNotUpdated",
						),
				);
			}

			toast.success(
				t(
					"organizations.settings.notifications.organizationNameUpdated",
				),
			);

			queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});
			router.refresh();
		} catch (e) {
			toast.error(
				e instanceof Error && e.message
					? e.message
					: t(
							"organizations.settings.notifications.organizationNameNotUpdated",
						),
			);
		}
	});

	// 值表 §11.4 设置页推导：区块 = .card（24px 圆角/1px line）+ §10.3 `.input`
	// （44px/圆角 14/focus 橙边橙环）；保存动作 = `.btn-primary .btn-sm`（B12
	// ChangeEmailForm 同族先例）。zod schema/organization.update 调用链零改动。
	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<CardTitle className="text-base leading-[1.4] font-bold text-hh-ink">
					{t("organizations.settings.changeName.title")}
				</CardTitle>
			</CardHeader>
			<CardContent>
				<form onSubmit={onSubmit} className="w-full">
					{/* GAP-22：min(3) 静默失败 → aria-invalid 橙口径 + HH_FIELD_ERROR 文案；
					zod schema 与保存 disabled 判定（isValid+dirty）零改动。
					返工（QV FAIL）：mode 改 onBlur 后真实用户路径可达——输入 <3 字符失焦
					即见橙文案（aria-invalid=true），不等提交。 */}
					<Input
						{...form.register("name")}
						aria-invalid={!!form.formState.errors.name}
						aria-describedby={
							form.formState.errors.name
								? "org-name-error"
								: undefined
						}
						className={`w-full ${HH_INPUT}`}
					/>
					{form.formState.errors.name && (
						<p
							id="org-name-error"
							className={cn("mt-1.5", HH_FIELD_ERROR)}
							role="alert"
						>
							组织名称至少 3 个字符
						</p>
					)}

					<div className="mt-4 flex justify-end">
						<Button
							type="submit"
							size="sm"
							className={`${HH_BTN_PRIMARY} ${HH_BTN_SM} w-full sm:w-auto`}
							disabled={
								form.formState.isSubmitting ||
								!(
									form.formState.isValid &&
									form.formState.dirtyFields.name
								)
							}
						>
							{t("settings.save")}
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	);
}

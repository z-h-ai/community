"use client";

import {
	DEFAULT_VISITOR_RESTRICTIONS,
	type VisitorRestrictionConfig as VisitorRestrictionsConfig,
} from "@/features/permissions/visitor-restrictions";
import type { RestrictedAction } from "@/features/permissions/visitor-restrictions";
import { DEFAULT_CONTACT_FORM_CONFIG } from "@community/config/constants";
import type { ContactFormConfig } from "@community/config/types";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Input } from "@community/ui/ui/input";
import { Switch } from "@community/ui/ui/switch";
import { Textarea } from "@community/ui/ui/textarea";
import {
	AlertCircle,
	Check,
	CheckCircle,
	Copy,
	RotateCcw,
	Save,
	Shield,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
} from "./huahuo-admin-people";
import {
	APP_CONFIG_BOOLEAN_ENTRIES,
	APP_CONFIG_SECTION_LABELS,
	type AppConfigBooleanEntry,
	COMMENT_CONFIG_ENTRIES,
	COMMENT_CONFIG_KEY_SET,
	COMMENT_CONFIG_SAVING_KEY,
	type CommentConfigEntry,
	DEFAULT_SITE_SETTINGS,
	type SiteSettingsConfig,
	type SystemConfig,
	VISITOR_RESTRICTION_GROUPS,
	VISITOR_RESTRICTION_OPTIONS,
	type VisitorRestrictionOption,
} from "./system-config-constants";

/**
 * AD-01：评论系统配置的数据通道。
 *
 * 旧实现保存走 PUT /api/super-admin/config/comments.enabled 等点分 key，被两层拦截必 400：
 * 1) super-admin.ts isSystemConfigKey 白名单不含 comments.*；
 * 2) validateConfigValue 对点分 key 强制 object。失败仅 console.error → 「保存没反应、刷新还原」。
 *
 * 现改走已存在且能落库的专用端点：
 * - GET  /api/admin/comments/config → { enabled, requireApproval, maxLength, allowAnonymous, rateLimit }
 * - POST /api/admin/comments/config → 同名 camelCase 字段（maxLength 1-10000，rateLimit 1-1000）
 * 服务端白名单不动。
 */
interface CommentConfigPayload {
	enabled: boolean;
	requireApproval: boolean;
	maxLength: number;
	allowAnonymous: boolean;
	rateLimit: number;
}

const COMMENT_CONFIG_FIELD_BY_KEY: Record<string, keyof CommentConfigPayload> =
	{
		"comments.enabled": "enabled",
		"comments.require_approval": "requireApproval",
		"comments.max_length": "maxLength",
		"comments.allow_anonymous": "allowAnonymous",
		"comments.rate_limit": "rateLimit",
	};

// AD-01：补齐评论审核开关（专用端点 GET/POST 均支持 requireApproval，constants 列表缺项）
const COMMENT_REQUIRE_APPROVAL_ENTRY: CommentConfigEntry = {
	key: "comments.require_approval",
	label: "评论先审后显",
	description: "开启后新评论先进入审核队列，审核通过才对外展示。",
	type: "boolean",
	defaultValue: false,
};

const COMMENT_CONFIG_ENTRIES_ALL: CommentConfigEntry[] = [
	...COMMENT_CONFIG_ENTRIES,
	COMMENT_REQUIRE_APPROVAL_ENTRY,
];

const COMMENT_CONFIG_KEY_SET_ALL = new Set([
	...COMMENT_CONFIG_KEY_SET,
	COMMENT_REQUIRE_APPROVAL_ENTRY.key,
]);

/**
 * DEF-ADMIN-004（B4）：服务端 GET /api/super-admin/config 只返回已落库行
 * （db.systemConfig.findMany，无默认注入）。全新环境 visitor_restrictions
 * 无行时（运行时 getVisitorRestrictionsConfig 有 DEFAULT 兜底、功能正常），
 * 配置中心「新朋友权限限制」卡不渲染 → 管理界面不可达——这就是票体
 * 「无管理界面可维护该配置」的真实可达性缺口。本函数把未落库 key 以默认值
 * 补行（visitor_restrictions / contact_form / comments.*），已有行原样保留
 * （值与 updatedAt/updatedBy 不被默认覆盖）。模块级纯函数，便于缺陷回归单测。
 */
export function mergeDefaultConfigRows(
	configs: SystemConfig[],
): SystemConfig[] {
	const ensureConfigEntry = (
		rows: SystemConfig[],
		key: string,
		defaultValue: unknown,
		description: string,
	): SystemConfig[] => {
		if (rows.some((item) => item.key === key)) {
			return rows;
		}

		return [
			...rows,
			{
				key,
				value: JSON.parse(JSON.stringify(defaultValue)),
				description,
				updatedAt: new Date().toISOString(),
			},
		];
	};

	const serverConfigs = configs.filter((item) => item.key !== "beta_banner");
	const withVisitorRestrictions = ensureConfigEntry(
		serverConfigs,
		"visitor_restrictions",
		DEFAULT_VISITOR_RESTRICTIONS,
		"新朋友操作限制配置",
	);
	const withContactForm = ensureConfigEntry(
		withVisitorRestrictions,
		"contact_form",
		DEFAULT_CONTACT_FORM_CONFIG,
		"联系表单配置",
	);
	const withCommentConfigs = COMMENT_CONFIG_ENTRIES_ALL.reduce(
		(acc, entry) =>
			ensureConfigEntry(
				acc,
				entry.key,
				entry.defaultValue,
				entry.description,
			),
		withContactForm,
	);

	return withCommentConfigs.sort((a, b) => a.key.localeCompare(b.key));
}

interface SystemConfigCenterProps {
	/**
	 * AD-05/F1（角色口缝）：评论配置卡是否可管理。
	 *
	 * 依据：POST /api/admin/comments/config 服务端字面校验 `role === "super_admin"`
	 * （server/routes/admin/comments.ts requireSuperAdmin），而 /admin/config 页面门
	 * hasPermission(MANAGE_SYSTEM) 会放行 legacy `admin`（admin 被映射为超管全集）→
	 * legacy admin 看得到表单、保存必 403。裁决：收紧 UI 不放宽端点（放宽影响面大，
	 * 已否决），与 /admin/comments 页面层同口径（user.role !== "super_admin" 即灰置）。
	 * false 时渲染明确说明卡（不静默隐藏，AD-09 反馈标准）。
	 * 默认 true 保持既有调用方行为（唯一调用方 /admin/config 页面已显式传值）。
	 */
	canManageCommentConfig?: boolean;
}

export function SystemConfigCenter({
	canManageCommentConfig = true,
}: SystemConfigCenterProps) {
	const [configs, setConfigs] = useState<SystemConfig[]>([]);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState<string | null>(null);
	const [copiedPath, setCopiedPath] = useState<string | null>(null);
	const [editingConfigs, setEditingConfigs] = useState<Record<string, any>>(
		{},
	);
	// FE-5：保存系统配置前的二次确认（受控 open；保存按钮 disabled 门禁即校验门禁）
	const [confirmSaveKey, setConfirmSaveKey] = useState<string | null>(null);
	// FE-5：评论系统配置「保存全部」前的二次确认
	const [confirmCommentSave, setConfirmCommentSave] = useState(false);
	// AD-01：评论配置专用端点回显值（优先于通用列表里的 comments.* 行）
	const [commentRemote, setCommentRemote] =
		useState<CommentConfigPayload | null>(null);
	const copyResetTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (copyResetTimerRef.current) {
				window.clearTimeout(copyResetTimerRef.current);
			}
		};
	}, []);

	const groupedAppConfigEntries = useMemo(() => {
		return APP_CONFIG_BOOLEAN_ENTRIES.reduce(
			(result, entry) => {
				if (!result[entry.section]) {
					result[entry.section] = [];
				}
				result[entry.section]?.push(entry);
				return result;
			},
			{} as Record<string, AppConfigBooleanEntry[]>,
		);
	}, []);

	const configsMap = useMemo(() => {
		const map = new Map<string, SystemConfig>();
		configs.forEach((config) => {
			map.set(config.key, config);
		});
		return map;
	}, [configs]);

	const buildEditableSiteSettingsConfig = (
		value?: SiteSettingsConfig,
	): SiteSettingsConfig => ({
		site_name: value?.site_name ?? DEFAULT_SITE_SETTINGS.site_name,
		site_description:
			value?.site_description ?? DEFAULT_SITE_SETTINGS.site_description,
		announcement: value?.announcement ?? DEFAULT_SITE_SETTINGS.announcement,
		maintenance_mode:
			value?.maintenance_mode ?? DEFAULT_SITE_SETTINGS.maintenance_mode,
	});

	const buildEditableVisitorRestrictionsConfig = (
		value?: VisitorRestrictionsConfig,
	): VisitorRestrictionsConfig => ({
		...DEFAULT_VISITOR_RESTRICTIONS,
		...(value ?? {}),
	});

	const buildEditableContactFormConfig = (
		value?: ContactFormConfig,
	): ContactFormConfig => ({
		...DEFAULT_CONTACT_FORM_CONFIG,
		...(value ?? {}),
	});

	useEffect(() => {
		fetchConfigs();
	}, []);

	const fetchConfigs = async () => {
		try {
			const response = await fetch("/api/super-admin/config");
			if (!response.ok) {
				throw new Error("Failed to fetch system configs");
			}

			const data = await response.json();
			// DEF-ADMIN-004（B4）：默认行合并提为模块级 mergeDefaultConfigRows
			//（含 visitor_restrictions 注入），逻辑见该函数注释。
			const sortedConfigs = mergeDefaultConfigRows(data.configs ?? []);

			setConfigs(sortedConfigs);

			const initialState: Record<string, any> = {};
			sortedConfigs.forEach((config) => {
				initialState[config.key] = JSON.parse(
					JSON.stringify(config.value ?? null),
				);
			});
			setEditingConfigs(initialState);
		} catch (error) {
			console.error("Failed to fetch configs:", error);
			toast.error("加载系统配置失败，请刷新页面重试");
		} finally {
			setLoading(false);
		}
	};

	// AD-01：评论配置从专用端点回显；失败时回退到通用列表中的 comments.* 行
	const fetchCommentConfig = async () => {
		try {
			const response = await fetch("/api/admin/comments/config");
			if (!response.ok) {
				throw new Error(
					`Failed to fetch comment config (${response.status})`,
				);
			}

			const data = (await response.json()) as CommentConfigPayload;
			setCommentRemote({
				enabled: Boolean(data.enabled),
				requireApproval: Boolean(data.requireApproval),
				maxLength: Number(data.maxLength),
				allowAnonymous: Boolean(data.allowAnonymous),
				rateLimit: Number(data.rateLimit),
			});
		} catch (error) {
			console.warn("Failed to fetch comment config:", error);
		}
	};

	useEffect(() => {
		void fetchCommentConfig();
	}, []);

	const handleCopyConfigPath = async (path: string) => {
		if (typeof window === "undefined" || !navigator?.clipboard) {
			console.warn("Clipboard API 不可用，无法复制配置路径");
			return;
		}

		try {
			await navigator.clipboard.writeText(path);
			setCopiedPath(path);
			if (copyResetTimerRef.current) {
				window.clearTimeout(copyResetTimerRef.current);
			}
			copyResetTimerRef.current = window.setTimeout(() => {
				setCopiedPath(null);
				copyResetTimerRef.current = null;
			}, 1500);
		} catch (error) {
			console.error("复制配置路径失败:", error);
		}
	};

	const handleSaveConfig = async (key: string) => {
		setSaving(key);

		try {
			// AD-09：JSON textarea 半输入态（非法 JSON）以字符串形式暂存，保存前必须校验，
			// 校验失败 toast 提示且不发请求
			let valueToSave = editingConfigs[key];
			if (typeof valueToSave === "string") {
				try {
					valueToSave = JSON.parse(valueToSave);
				} catch {
					toast.error("配置内容不是合法 JSON，请修正后再保存");
					return;
				}
			}

			const response = await fetch(`/api/super-admin/config/${key}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					value: valueToSave,
					description: `更新${getConfigDisplayName(key)}配置`,
				}),
			});

			const data = await response.json().catch(() => null);
			if (!response.ok) {
				// AD-09：失败读后端 error 文案，toast 明示（原先仅 console.error）
				toast.error(
					typeof data?.error === "string"
						? data.error
						: `保存「${getConfigDisplayName(key)}」配置失败（${response.status}）`,
				);
				return;
			}

			toast.success(`「${getConfigDisplayName(key)}」配置已保存并生效`);
			await fetchConfigs();
		} catch (error) {
			console.error("Failed to save config:", error);
			toast.error(
				`保存「${getConfigDisplayName(key)}」配置失败，请检查网络后重试`,
			);
		} finally {
			setSaving(null);
		}
	};

	const handleResetConfig = (key: string) => {
		const originalConfig = configs.find((config) => config.key === key);
		if (!originalConfig) {
			return;
		}

		setEditingConfigs((prev) => ({
			...prev,
			[key]: JSON.parse(JSON.stringify(originalConfig.value ?? null)),
		}));
	};

	const getConfigDisplayName = (key: string) => {
		const nameMap: Record<string, string> = {
			cp_values: "积分配置",
			user_levels: "成员身份配置",
			badge_conditions: "勋章条件配置",
			event_settings: "活动设置",
			organization_settings: "组织设置",
			site_settings: "站点信息",
			visitor_restrictions: "新朋友权限限制",
			contact_form: "联系表单",
		};
		return nameMap[key] || key;
	};

	const getConfigDescription = (key: string) => {
		const descMap: Record<string, string> = {
			cp_values: "设置各种贡献行为的积分奖励",
			user_levels: "定义成员身份晋升所需的积分",
			badge_conditions: "配置自动勋章的获得条件",
			event_settings: "活动相关的全局设置",
			organization_settings: "组织功能的全局配置",
			site_settings: "更新站点名称、简介与维护模式",
			visitor_restrictions:
				"细化新朋友可执行的操作，未勾选的功能默认放开",
			contact_form: "控制联系页面的可用性与邮件目标",
		};
		return descMap[key] || "系统配置项";
	};

	const renderConfigMeta = (config: SystemConfig) => {
		const hasMeta = config.updatedAt || config.updatedBy;
		if (!hasMeta) {
			return null;
		}

		return (
			<div className="border-t border-dashed border-border/60 pt-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">
				{config.updatedAt && (
					<div>
						最后更新：
						{new Date(config.updatedAt).toLocaleString("zh-CN")}
					</div>
				)}
				{config.updatedBy && (
					<div>
						更新人：{config.updatedBy.name} (
						{config.updatedBy.email})
					</div>
				)}
			</div>
		);
	};

	const renderConfigCard = (
		config: SystemConfig,
		hasChanges: boolean,
		body: ReactNode,
		options: { colSpan?: "full" | "half" } = {},
	) => {
		const colSpanClass =
			options.colSpan === "full" ? "col-span-full" : "col-span-1";

		return (
			<div key={config.key} className={`${colSpanClass} min-w-0`}>
				<Card className="border border-border/60 shadow-none">
					<CardHeader className="p-3 pb-2">
						<div className="flex items-start justify-between gap-3">
							<div className="space-y-1">
								<CardTitle className="text-sm font-semibold tracking-tight">
									{getConfigDisplayName(config.key)}
								</CardTitle>
								<CardDescription className="text-[11px] leading-relaxed">
									{getConfigDescription(config.key)}
								</CardDescription>
							</div>
							<div className="flex flex-col items-end gap-2">
								{hasChanges && (
									<Badge
										variant="outline"
										className="flex items-center gap-1 border-orange-300 bg-orange-50 px-2 py-0.5 text-[11px] text-orange-700"
									>
										<AlertCircle className="h-3 w-3" />
										未保存
									</Badge>
								)}
								<Badge
									variant="secondary"
									className="px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em]"
								>
									{config.key}
								</Badge>
							</div>
						</div>
					</CardHeader>
					<CardContent className="space-y-3 p-3 pt-1 text-sm leading-relaxed">
						<div className="space-y-2">{body}</div>
						{renderConfigMeta(config)}
						<div className="flex justify-end gap-2 pt-1">
							<Button
								className={`${HH_DIALOG_ACTION} ${HH_BTN_SM}`}
								size="sm"
								onClick={() => setConfirmSaveKey(config.key)}
								disabled={!hasChanges || saving === config.key}
							>
								<Save className="mr-1 h-4 w-4" />
								{saving === config.key
									? "保存中..."
									: "保存配置"}
							</Button>
							{hasChanges && (
								<Button
									variant="outline"
									size="sm"
									className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
									onClick={() =>
										handleResetConfig(config.key)
									}
								>
									<RotateCcw className="mr-1 h-4 w-4" />
									重置
								</Button>
							)}
						</div>
					</CardContent>
				</Card>
			</div>
		);
	};

	const renderVisitorRestrictionsConfig = (config: SystemConfig) => {
		const currentValue = buildEditableVisitorRestrictionsConfig(
			editingConfigs[config.key] as VisitorRestrictionsConfig,
		);
		const originalValue = buildEditableVisitorRestrictionsConfig(
			config.value as VisitorRestrictionsConfig,
		);
		const hasChanges =
			JSON.stringify(currentValue) !== JSON.stringify(originalValue);
		const restrictedCount =
			Object.values(currentValue).filter(Boolean).length;

		const optionMap = VISITOR_RESTRICTION_OPTIONS.reduce(
			(acc, option) => {
				acc[option.action] = option;
				return acc;
			},
			{} as Partial<Record<RestrictedAction, VisitorRestrictionOption>>,
		);

		const updateRestriction = (
			action: RestrictedAction,
			restricted: boolean,
		) => {
			setEditingConfigs((prev) => {
				const next = buildEditableVisitorRestrictionsConfig(
					prev[config.key] as VisitorRestrictionsConfig,
				);
				return {
					...prev,
					[config.key]: {
						...next,
						[action]: restricted,
					},
				};
			});
		};

		const body = (
			<>
				<div className="flex items-start justify-between gap-3 rounded-md border border-dashed border-border/60 bg-muted/40 px-3 py-2">
					<div className="flex items-start gap-2">
						<Shield className="mt-0.5 h-4 w-4 text-blue-600" />
						<div className="space-y-1">
							<p className="text-sm font-medium">
								新朋友默认限制
							</p>
							<p className="text-[11px] text-muted-foreground">
								限制勾选后，新朋友将看到引导提示，需升级为社区成员才能继续操作。
							</p>
						</div>
					</div>
					<Badge variant="outline" className="font-mono text-[11px]">
						限制 {restrictedCount}
					</Badge>
				</div>

				<div className="space-y-2.5">
					{VISITOR_RESTRICTION_GROUPS.map((group) => {
						const items = group.actions
							.map((action) => optionMap[action])
							.filter(Boolean) as VisitorRestrictionOption[];
						const restrictedInGroup = items.filter(
							(item) => currentValue[item.action],
						).length;

						if (items.length === 0) {
							return null;
						}

						return (
							<div
								key={group.title}
								className="space-y-1.5 rounded-md border border-border/60 bg-background/70 p-2.5"
							>
								<div className="flex items-start justify-between gap-2">
									<div className="space-y-0.5">
										<p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
											{group.title}
										</p>
										<p className="text-[11px] text-muted-foreground">
											{group.hint}
										</p>
									</div>
									<Badge
										variant="outline"
										className="font-mono text-[10px]"
									>
										已限制 {restrictedInGroup}/
										{items.length}
									</Badge>
								</div>

								<div className="space-y-1.5">
									{items.map((option) => {
										const restricted =
											currentValue[option.action];
										return (
											<div
												key={option.action}
												className="flex items-start justify-between gap-3 rounded-md border border-border/40 bg-background px-3 py-2"
											>
												<div className="space-y-1">
													<div className="flex items-center gap-2">
														<p className="text-sm font-medium">
															{option.title}
														</p>
														{option.recommended && (
															<Badge
																variant="secondary"
																className="px-1.5 py-0.5 text-[10px]"
															>
																推荐
															</Badge>
														)}
													</div>
													<p className="text-[11px] leading-relaxed text-muted-foreground">
														{option.description}
													</p>
												</div>
												<Switch
													checked={restricted}
													disabled={
														saving === config.key
													}
													onCheckedChange={(value) =>
														updateRestriction(
															option.action,
															value,
														)
													}
												/>
											</div>
										);
									})}
								</div>
							</div>
						);
					})}
				</div>

				<p className="text-[11px] leading-relaxed text-muted-foreground">
					提示：限制开启后，相关 API 会返回 403
					并附带引导消息，前端可结合自定义提示提升转化。
				</p>
			</>
		);

		return renderConfigCard(config, hasChanges, body, { colSpan: "full" });
	};

	const renderContactFormConfig = (config: SystemConfig) => {
		const currentValue = buildEditableContactFormConfig(
			editingConfigs[config.key] as ContactFormConfig,
		);
		const originalValue = buildEditableContactFormConfig(
			config.value as ContactFormConfig,
		);
		const hasChanges =
			JSON.stringify(currentValue) !== JSON.stringify(originalValue);

		const updateField = <K extends keyof ContactFormConfig>(
			field: K,
			value: ContactFormConfig[K],
		) => {
			setEditingConfigs((prev) => {
				const next = buildEditableContactFormConfig(
					prev[config.key] as ContactFormConfig,
				);
				return {
					...prev,
					[config.key]: {
						...next,
						[field]: value,
					},
				};
			});
		};

		const body = (
			<>
				<div className="space-y-3">
					<div className="flex items-start justify-between gap-3 rounded-md border border-dashed border-border/60 bg-muted/40 px-3 py-2">
						<div className="space-y-1">
							<p className="text-sm font-medium">联系页面入口</p>
							<p className="text-[11px] text-muted-foreground">
								关闭后 /contact 将自动跳转首页。
							</p>
						</div>
						<Switch
							checked={currentValue.enabled}
							disabled={saving === config.key}
							onCheckedChange={(checked) =>
								updateField("enabled", checked)
							}
						/>
					</div>

					<div className="grid gap-2.5">
						<div className="space-y-1.5">
							<label className="text-xs font-medium text-muted-foreground">
								收件邮箱
							</label>
							<Input
								value={currentValue.to}
								onChange={(event) =>
									updateField("to", event.target.value)
								}
								placeholder="contact@example.com"
							/>
							<p className="text-[11px] text-muted-foreground">
								营销站联系表单会发送到此邮箱。
							</p>
						</div>

						<div className="space-y-1.5">
							<label className="text-xs font-medium text-muted-foreground">
								邮件主题
							</label>
							<Input
								value={currentValue.subject}
								onChange={(event) =>
									updateField("subject", event.target.value)
								}
								placeholder="Contact form message"
							/>
							<p className="text-[11px] text-muted-foreground">
								修改后立即生效，建议包含品牌名称。
							</p>
						</div>
					</div>
				</div>
			</>
		);

		return renderConfigCard(config, hasChanges, body, { colSpan: "full" });
	};

	const renderSiteSettingsConfig = (config: SystemConfig) => {
		const currentValue = buildEditableSiteSettingsConfig(
			editingConfigs[config.key] as SiteSettingsConfig,
		);
		const originalValue = buildEditableSiteSettingsConfig(config.value);
		const hasChanges =
			JSON.stringify(currentValue) !== JSON.stringify(originalValue);

		const updateField = <K extends keyof SiteSettingsConfig>(
			field: K,
			value: SiteSettingsConfig[K],
		) => {
			setEditingConfigs((prev) => {
				const next = buildEditableSiteSettingsConfig(
					prev[config.key] as SiteSettingsConfig,
				);
				return {
					...prev,
					[config.key]: {
						...next,
						[field]: value,
					},
				};
			});
		};

		const body = (
			<>
				<div className="grid gap-3">
					<div className="space-y-1.5">
						<label className="text-xs font-medium text-muted-foreground">
							站点名称
						</label>
						<Input
							value={currentValue.site_name}
							onChange={(event) =>
								updateField("site_name", event.target.value)
							}
							placeholder="请输入站点名称"
						/>
					</div>
					<div className="space-y-1.5">
						<label className="text-xs font-medium text-muted-foreground">
							站点简介
						</label>
						<Textarea
							value={currentValue.site_description}
							onChange={(event) =>
								updateField(
									"site_description",
									event.target.value,
								)
							}
							rows={3}
							placeholder="展示在公开页面的简短介绍"
						/>
					</div>
					<div className="space-y-1.5">
						<label className="text-xs font-medium text-muted-foreground">
							公告
						</label>
						<Textarea
							value={currentValue.announcement}
							onChange={(event) =>
								updateField("announcement", event.target.value)
							}
							rows={3}
							placeholder="可选提醒，将展示在站点显眼位置"
						/>
					</div>
				</div>

				<div className="flex items-center justify-between gap-3 rounded-md border border-dashed border-border/60 bg-muted/40 px-3 py-2">
					<div className="space-y-1">
						<p className="text-sm font-medium">维护模式</p>
						<p className="text-xs text-muted-foreground">
							开启后只有管理员可以访问站点内容。
						</p>
					</div>
					<Switch
						checked={currentValue.maintenance_mode}
						disabled={saving === config.key}
						onCheckedChange={(checked) =>
							updateField("maintenance_mode", checked)
						}
					/>
				</div>
			</>
		);

		return renderConfigCard(config, hasChanges, body, { colSpan: "full" });
	};

	const renderDefaultConfig = (config: SystemConfig) => {
		const value = editingConfigs[config.key];
		const hasChanges =
			JSON.stringify(value) !== JSON.stringify(config.value);

		if (typeof value === "boolean") {
			const body = (
				<div className="flex items-center justify-between gap-2">
					<div className="space-y-1">
						<p className="text-sm font-medium">
							{value ? "当前已启用" : "当前已禁用"}
						</p>
						<p className="text-[11px] text-muted-foreground">
							切换开关即可即时更新该配置，无需手动编辑 JSON。
						</p>
					</div>
					<Switch
						checked={value}
						onCheckedChange={(checked) =>
							setEditingConfigs((prev) => ({
								...prev,
								[config.key]: checked,
							}))
						}
					/>
				</div>
			);

			return renderConfigCard(config, hasChanges, body);
		}

		const body = (
			<>
				<div className="space-y-2">
					<label className="text-xs font-medium text-muted-foreground">
						配置内容
					</label>
					<Textarea
						value={
							typeof value === "string"
								? value
								: JSON.stringify(value, null, 2)
						}
						onChange={(event) => {
							const raw = event.target.value;
							try {
								const parsed = JSON.parse(raw);
								setEditingConfigs((prev) => ({
									...prev,
									[config.key]: parsed,
								}));
							} catch {
								setEditingConfigs((prev) => ({
									...prev,
									[config.key]: raw,
								}));
							}
						}}
						className="font-mono text-xs min-h-[96px]"
						placeholder="输入 JSON 格式的配置..."
					/>
				</div>
				<p className="text-xs text-muted-foreground">
					保持 JSON 格式；保存时会校验，非法 JSON 将拒绝提交并提示。
				</p>
			</>
		);

		return renderConfigCard(config, hasChanges, body);
	};

	const renderConfigEditor = (config: SystemConfig) => {
		if (config.key === "site_settings") {
			return renderSiteSettingsConfig(config);
		}

		if (config.key === "visitor_restrictions") {
			return renderVisitorRestrictionsConfig(config);
		}

		if (config.key === "contact_form") {
			return renderContactFormConfig(config);
		}

		return renderDefaultConfig(config);
	};

	const renderCommentConfigCard = () => {
		// AD-05/F1：非 super_admin 不渲染可编辑表单（端点必 403），改渲染明确说明卡，
		// 不静默隐藏（AD-09 反馈标准：界面可见、原因可读、无「点了必败」的入口）
		if (!canManageCommentConfig) {
			return (
				<div
					key={COMMENT_CONFIG_SAVING_KEY}
					className="col-span-full min-w-0"
				>
					<Card className="border border-border/60 bg-muted/20 shadow-none">
						<CardHeader className="p-3 pb-2">
							<div className="flex items-start justify-between gap-3">
								<div className="space-y-1">
									<CardTitle className="text-sm font-semibold tracking-tight text-muted-foreground">
										评论系统
									</CardTitle>
									<CardDescription className="text-[11px] leading-relaxed">
										评论模块开关与限制的只读提示。
									</CardDescription>
								</div>
								<Badge
									variant="secondary"
									className="px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em]"
								>
									comments.*
								</Badge>
							</div>
						</CardHeader>
						<CardContent className="p-3 pt-1 text-sm leading-relaxed">
							<div className="flex items-start gap-2 rounded-md border border-dashed border-border/60 bg-background px-3 py-2 text-muted-foreground">
								<Shield className="mt-0.5 h-4 w-4 shrink-0" />
								<div className="space-y-1">
									<p className="text-sm font-medium text-muted-foreground">
										评论配置仅超级管理员可管理，当前角色无权限
									</p>
									<p className="text-[11px] text-muted-foreground/80">
										如需调整评论开关、先审后显或频率限制，请联系超级管理员。
									</p>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>
			);
		}

		const items = COMMENT_CONFIG_ENTRIES_ALL.map((entry) => {
			const config = configsMap.get(entry.key);
			const fallbackValue = entry.defaultValue;
			// AD-01：值以专用端点回显为最高优先级（通用列表可能只有兜底默认或缺行）
			const field = COMMENT_CONFIG_FIELD_BY_KEY[entry.key];
			const remoteValue = commentRemote
				? commentRemote[field]
				: undefined;
			const rawOriginal =
				remoteValue !== undefined
					? remoteValue
					: (config?.value ?? fallbackValue);
			const normalizedOriginal =
				entry.type === "boolean"
					? typeof rawOriginal === "boolean"
						? rawOriginal
						: rawOriginal === undefined
							? Boolean(fallbackValue)
							: String(rawOriginal) === "true"
					: typeof rawOriginal === "number"
						? rawOriginal
						: (() => {
								const parsed = Number(
									rawOriginal ?? fallbackValue,
								);
								return Number.isNaN(parsed)
									? Number(fallbackValue)
									: parsed;
							})();
			const editingValue = editingConfigs[entry.key];

			let current: boolean | number | "" = normalizedOriginal;

			if (entry.type === "boolean") {
				if (typeof editingValue === "boolean") {
					current = editingValue;
				} else if (editingValue === undefined) {
					current = normalizedOriginal;
				} else {
					current = Boolean(editingValue);
				}
			} else {
				if (editingValue === "" || editingValue === null) {
					current = "";
				} else if (typeof editingValue === "number") {
					current = editingValue;
				} else if (editingValue === undefined) {
					current = normalizedOriginal;
				} else {
					const parsed = Number(editingValue);
					current = Number.isNaN(parsed) ? "" : parsed;
				}
			}

			return {
				entry,
				config,
				original: normalizedOriginal as boolean | number,
				current,
			};
		});

		const hasChanges = items.some((item) => {
			if (item.entry.type === "boolean") {
				return item.current !== item.original;
			}
			if (item.current === "") {
				return true;
			}
			return item.current !== item.original;
		});

		const hasInvalidNumber = items.some(
			(item) => item.entry.type === "number" && item.current === "",
		);
		const isSaving = saving === COMMENT_CONFIG_SAVING_KEY;

		const latestConfig = items
			.map((item) => item.config)
			.filter((config): config is SystemConfig =>
				Boolean(config?.updatedAt || config?.updatedBy),
			)
			.sort((a, b) => {
				const aTime = a?.updatedAt
					? new Date(a.updatedAt).getTime()
					: 0;
				const bTime = b?.updatedAt
					? new Date(b.updatedAt).getTime()
					: 0;
				return bTime - aTime;
			})[0];

		const updateBoolean = (key: string, value: boolean) => {
			setEditingConfigs((prev) => ({
				...prev,
				[key]: value,
			}));
		};

		const updateNumber = (key: string, rawValue: string) => {
			if (rawValue === "") {
				setEditingConfigs((prev) => ({
					...prev,
					[key]: "",
				}));
				return;
			}

			const parsed = Number(rawValue);
			if (Number.isNaN(parsed)) {
				return;
			}

			setEditingConfigs((prev) => ({
				...prev,
				[key]: parsed,
			}));
		};

		const handleSaveCommentConfigs = async () => {
			if (!hasChanges || hasInvalidNumber) {
				return;
			}

			setSaving(COMMENT_CONFIG_SAVING_KEY);

			try {
				// AD-01：整卡一次提交到评论配置专用端点（camelCase schema），
				// 替代原先逐条 PUT /api/super-admin/config/comments.* 的必 400 通道
				const payload: CommentConfigPayload = {
					enabled: Boolean(
						items.find(
							(item) => item.entry.key === "comments.enabled",
						)?.current,
					),
					requireApproval: Boolean(
						items.find(
							(item) =>
								item.entry.key === "comments.require_approval",
						)?.current,
					),
					maxLength: Number(
						items.find(
							(item) => item.entry.key === "comments.max_length",
						)?.current,
					),
					allowAnonymous: Boolean(
						items.find(
							(item) =>
								item.entry.key === "comments.allow_anonymous",
						)?.current,
					),
					rateLimit: Number(
						items.find(
							(item) => item.entry.key === "comments.rate_limit",
						)?.current,
					),
				};

				if (
					Number.isNaN(payload.maxLength) ||
					Number.isNaN(payload.rateLimit)
				) {
					toast.error("评论字数上限 / 每分钟评论上限需为有效数字");
					return;
				}

				// 与端点 zod schema 对齐（maxLength 1-10000，rateLimit 1-1000），
				// 越界在前端拦截，不发请求
				if (
					payload.maxLength < 1 ||
					payload.maxLength > 10000 ||
					payload.rateLimit < 1 ||
					payload.rateLimit > 1000
				) {
					toast.error(
						"评论字数上限需在 1-10000 之间，每分钟评论上限需在 1-1000 之间",
					);
					return;
				}

				const response = await fetch("/api/admin/comments/config", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(payload),
				});

				const data = await response.json().catch(() => null);
				if (!response.ok) {
					// AD-09：失败读后端 error 文案，toast 明示（原先仅 console.error → 看起来「保存没反应」）
					toast.error(
						typeof data?.error === "string"
							? data.error
							: `保存评论系统配置失败（${response.status}）`,
					);
					return;
				}

				toast.success("评论系统配置已保存并生效");
				await Promise.all([fetchConfigs(), fetchCommentConfig()]);
			} catch (error) {
				console.error("Failed to save comment configs:", error);
				toast.error("保存评论系统配置失败，请检查网络后重试");
			} finally {
				setSaving(null);
			}
		};

		const handleResetCommentConfigs = () => {
			setEditingConfigs((prev) => {
				const next = { ...prev };
				items.forEach((item) => {
					next[item.entry.key] = item.original;
				});
				return next;
			});
		};

		return (
			<div
				key={COMMENT_CONFIG_SAVING_KEY}
				className="col-span-full min-w-0"
			>
				<Card className="border border-border/60 shadow-none">
					<CardHeader className="p-3 pb-2">
						<div className="flex items-start justify-between gap-3">
							<div className="space-y-1">
								<CardTitle className="text-sm font-semibold tracking-tight">
									评论系统
								</CardTitle>
								<CardDescription className="text-[11px] leading-relaxed">
									统一管理评论模块开关与限制，保存后立即生效。
								</CardDescription>
							</div>
							<div className="flex flex-col items-end gap-2">
								{hasChanges && (
									<Badge
										variant="outline"
										className="flex items-center gap-1 border-orange-300 bg-orange-50 px-2 py-0.5 text-[11px] text-orange-700"
									>
										<AlertCircle className="h-3 w-3" />
										未保存
									</Badge>
								)}
								<Badge
									variant="secondary"
									className="px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em]"
								>
									comments.*
								</Badge>
							</div>
						</div>
					</CardHeader>
					<CardContent className="space-y-3 p-3 pt-1 text-sm leading-relaxed">
						<div className="space-y-2.5">
							{items.map((item) => (
								<div
									key={item.entry.key}
									className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-background px-3 py-2"
								>
									<div className="min-w-0 space-y-1">
										<p className="text-sm font-medium">
											{item.entry.label}
										</p>
										<p className="text-[11px] text-muted-foreground">
											{item.entry.description}
										</p>
										{/* DARK-R1-ADMIN 票4：点分 key 是长 mono 词（comments.require_approval），
										    窄列不可断行会撑破行内布局。 */}
										<p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70 [overflow-wrap:anywhere]">
											{item.entry.key}
										</p>
									</div>
									<div className="flex items-center gap-1.5">
										{item.entry.type === "boolean" ? (
											<Switch
												checked={Boolean(item.current)}
												onCheckedChange={(checked) =>
													updateBoolean(
														item.entry.key,
														checked,
													)
												}
												disabled={isSaving}
											/>
										) : (
											<div className="flex items-center gap-1.5">
												<Input
													type="number"
													inputMode="numeric"
													className={`w-24 text-right text-sm ${
														item.current === ""
															? "border-orange-300 focus-visible:ring-orange-400"
															: ""
													}`}
													value={
														item.current === ""
															? ""
															: String(
																	item.current,
																)
													}
													onChange={(event) =>
														updateNumber(
															item.entry.key,
															event.target.value,
														)
													}
													disabled={isSaving}
												/>
												{item.entry.suffix && (
													<span className="text-xs text-muted-foreground">
														{item.entry.suffix}
													</span>
												)}
											</div>
										)}
										<Button
											variant="ghost"
											size="icon"
											className="h-7 w-7"
											onClick={() =>
												handleCopyConfigPath(
													item.entry.key,
												)
											}
											disabled={isSaving}
											title="复制配置路径"
										>
											{copiedPath === item.entry.key ? (
												<Check className="h-3.5 w-3.5 text-green-600" />
											) : (
												<Copy className="h-3.5 w-3.5" />
											)}
										</Button>
									</div>
								</div>
							))}
						</div>

						{latestConfig?.updatedAt && (
							<div className="border-t border-dashed border-border/60 pt-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">
								<div>
									最后更新：
									{new Date(
										latestConfig.updatedAt,
									).toLocaleString("zh-CN")}
								</div>
								{latestConfig.updatedBy && (
									<div>
										更新人：
										{latestConfig.updatedBy.name} (
										{latestConfig.updatedBy.email})
									</div>
								)}
							</div>
						)}

						<div className="flex justify-end gap-2 pt-1">
							<Button
								className={`${HH_DIALOG_ACTION} ${HH_BTN_SM}`}
								size="sm"
								onClick={() => setConfirmCommentSave(true)}
								disabled={
									!hasChanges || hasInvalidNumber || isSaving
								}
							>
								<Save className="mr-1 h-4 w-4" />
								{isSaving ? "保存中..." : "保存全部"}
							</Button>
							{hasChanges && (
								<Button
									variant="outline"
									size="sm"
									className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
									onClick={handleResetCommentConfigs}
									disabled={isSaving}
								>
									<RotateCcw className="mr-1 h-4 w-4" />
									重置
								</Button>
							)}
						</div>
					</CardContent>
				</Card>

				{/* FE-5：评论系统配置保存全部二次确认（确认回调执行原保存） */}
				<AlertDialog
					open={confirmCommentSave}
					onOpenChange={setConfirmCommentSave}
				>
					{/* MODAL-FIT-R1：确认类定档 md，覆盖 token 内 sm:max-w-lg */}
					<AlertDialogContent
						className={`${HH_DIALOG_CONTENT} sm:max-w-md`}
					>
						<AlertDialogHeader>
							<AlertDialogTitle className={HH_DIALOG_TITLE}>
								确认保存评论系统配置？
							</AlertDialogTitle>
							<AlertDialogDescription className={HH_DIALOG_DESC}>
								将保存全部已修改的评论系统配置项，保存后立即对全站生效。
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel className={HH_DIALOG_CANCEL}>
								取消
							</AlertDialogCancel>
							<AlertDialogAction
								className={HH_DIALOG_ACTION}
								onClick={() => void handleSaveCommentConfigs()}
							>
								确认保存
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</div>
		);
	};

	const renderConfigGrid = () => {
		if (configs.length === 0) {
			return (
				<Card className="col-span-full border border-dashed border-border/60 bg-muted/20 shadow-none">
					<CardContent className="flex h-40 items-center justify-center text-sm text-muted-foreground">
						暂无系统配置
					</CardContent>
				</Card>
			);
		}

		const nodes: ReactNode[] = [];
		let commentCardInserted = false;

		configs.forEach((config) => {
			if (COMMENT_CONFIG_KEY_SET_ALL.has(config.key)) {
				if (!commentCardInserted) {
					const card = renderCommentConfigCard();
					if (card) {
						nodes.push(card);
						commentCardInserted = true;
					}
				}
				return;
			}

			const element = renderConfigEditor(config);
			if (element) {
				nodes.push(element);
			}
		});

		if (!commentCardInserted) {
			const card = renderCommentConfigCard();
			if (card) {
				nodes.push(card);
			}
		}

		return nodes;
	};

	const renderAppConfigOverview = () => {
		const sections = Object.entries(groupedAppConfigEntries);
		if (sections.length === 0) {
			return null;
		}

		return (
			<Card className="border border-border/60 bg-background shadow-none">
				<CardHeader className="p-3 pb-2">
					<div className="flex items-start justify-between gap-3">
						<div className="space-y-1">
							<CardTitle className="text-sm font-semibold tracking-tight">
								代码配置参考
							</CardTitle>
							<CardDescription className="text-[11px] leading-relaxed">
								来自 src/config/index.ts
								的布尔开关，当前为只读，方便评估迁移到系统配置。
							</CardDescription>
						</div>
						<Badge
							variant="outline"
							className="px-2 py-0.5 text-[10px] uppercase tracking-[0.2em]"
						>
							code
						</Badge>
					</div>
				</CardHeader>
				<CardContent className="space-y-3 p-3 pt-1">
					{sections.map(([section, entries]) => {
						const sortedEntries = [...entries].sort((a, b) =>
							a.path.localeCompare(b.path),
						);
						const sectionLabel =
							APP_CONFIG_SECTION_LABELS[section] || section;

						return (
							<div
								key={section}
								className="space-y-2 rounded-md border border-dashed border-border/60 bg-muted/10 p-3"
							>
								<div className="flex items-center justify-between gap-2">
									<p className="text-sm font-semibold text-foreground/90">
										{sectionLabel}
									</p>
									<Badge
										variant="secondary"
										className="px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.18em]"
									>
										{section}
									</Badge>
								</div>
								<div className="space-y-2.5">
									{sortedEntries.map((entry) => (
										<div
											key={entry.path}
											className="flex items-center justify-between gap-3 rounded-md border border-border/60 bg-background px-3 py-2"
										>
											<div className="min-w-0 space-y-0.5">
												<p className="text-sm font-medium">
													{entry.label}
												</p>
												{/* DARK-R1-ADMIN 票4：配置路径是长 mono 词（如
												    organizations.enableUsersToCreateOrganizations），
												    移动端窄列无法断行 → 整页横向溢出 87px。 */}
												<p className="font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
													{entry.path}
												</p>
											</div>
											<div className="flex items-center gap-1.5">
												<Switch
													checked={entry.value}
													disabled
													aria-label={entry.label}
												/>
												<Button
													variant="ghost"
													size="icon"
													className="h-7 w-7"
													onClick={() =>
														handleCopyConfigPath(
															entry.path,
														)
													}
													title="复制配置路径"
												>
													{copiedPath ===
													entry.path ? (
														<Check className="h-3.5 w-3.5 text-green-600" />
													) : (
														<Copy className="h-3.5 w-3.5" />
													)}
												</Button>
											</div>
										</div>
									))}
								</div>
							</div>
						);
					})}
				</CardContent>
			</Card>
		);
	};

	return (
		<div className="space-y-4 p-4 md:p-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">
						系统配置
					</h2>
					<p className="mt-0.5 text-sm text-muted-foreground">
						管理系统全局配置参数
					</p>
				</div>
				<Badge
					variant="outline"
					className="flex items-center gap-1 rounded-full border-green-200 bg-green-50 px-2.5 py-0.5 text-[11px] text-green-700"
				>
					<CheckCircle className="h-3 w-3" /> 系统正常运行
				</Badge>
			</div>

			<Card className="border border-dashed border-border/60 bg-muted/20 shadow-none">
				<CardContent className="flex items-start gap-2.5 p-3 text-[13px] leading-relaxed text-muted-foreground">
					<AlertCircle className="h-5 w-5 text-blue-600" />
					<div className="space-y-1">
						<p>
							修改系统配置会即时生效，请在低峰期操作并确认格式正确。
						</p>
						<p>
							推荐优先使用开关与表单控件，减少手动调整 JSON
							带来的风险。
						</p>
					</div>
				</CardContent>
			</Card>

			{loading ? (
				<div className="grid gap-3 md:grid-cols-2">
					{Array.from({ length: 4 }).map((_, index) => (
						<div
							key={index}
							className="col-span-1 h-32 animate-pulse rounded-lg border border-dashed border-border/40 bg-muted/30"
						/>
					))}
				</div>
			) : (
				<div className="grid gap-3 md:grid-cols-2">
					{renderConfigGrid()}
				</div>
			)}

			{renderAppConfigOverview()}

			{/* FE-5：保存系统配置二次确认（确认回调执行原保存，payload 不变） */}
			<AlertDialog
				open={confirmSaveKey !== null}
				onOpenChange={(open) => !open && setConfirmSaveKey(null)}
			>
				{/* MODAL-FIT-R1：确认类定档 md，覆盖 token 内 sm:max-w-lg */}
				<AlertDialogContent
					className={`${HH_DIALOG_CONTENT} sm:max-w-md`}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							确认保存系统配置？
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_DIALOG_DESC}>
							将保存「
							{confirmSaveKey
								? getConfigDisplayName(confirmSaveKey)
								: ""}
							」{confirmSaveKey ? `（${confirmSaveKey}）` : ""}
							配置，保存后立即对全站生效。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							className={HH_DIALOG_ACTION}
							onClick={() => {
								if (confirmSaveKey) {
									void handleSaveConfig(confirmSaveKey);
								}
								setConfirmSaveKey(null);
							}}
						>
							确认保存
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

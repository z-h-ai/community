"use client";

import {
	eventsTokenQueryKey,
	generateEventsToken,
	revokeEventsTokenRequest,
	useEventsTokenQuery,
} from "@account/settings/lib/events-token";
import { Alert, AlertDescription, AlertTitle } from "@community/ui/ui/alert";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Card } from "@community/ui/ui/card";
import { Skeleton } from "@community/ui/ui/skeleton";
import { SettingsItem } from "@shared/components/SettingsItem";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	AlertCircleIcon,
	CheckIcon,
	CopyIcon,
	InfoIcon,
	RefreshCcwIcon,
	ShieldAlertIcon,
	TrashIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD_SOFT,
	HH_GROUP_HELP,
	HH_NOTICE_WARN,
	HH_TAG_HOT,
} from "./huahuo-settings";

function formatTimestamp(
	formatter: ReturnType<typeof useFormatter>,
	value?: string | null,
) {
	if (!value) {
		return null;
	}

	return formatter.dateTime(new Date(value), {
		dateStyle: "medium",
		timeStyle: "short",
	});
}

export function EventsTokenBlock() {
	const t = useTranslations();
	const formatter = useFormatter();
	const queryClient = useQueryClient();
	const [revealedToken, setRevealedToken] = useState<string | null>(null);

	const { data, isPending } = useEventsTokenQuery();
	const summary = data?.summary;
	const eligibility = data?.eligibility ?? { allowed: true };

	const hasActiveToken = summary?.status === "active";
	const lastUsedLabel = useMemo(() => {
		if (!summary) {
			return null;
		}

		if (!summary.lastUsedAt) {
			return t("settings.account.security.eventsToken.status.neverUsed");
		}

		const formattedDate = formatTimestamp(formatter, summary.lastUsedAt);
		if (!formattedDate) {
			return t("settings.account.security.eventsToken.status.neverUsed");
		}

		return t("settings.account.security.eventsToken.status.lastUsed", {
			date: formattedDate,
		});
	}, [summary, formatter, t]);

	const createdLabel = useMemo(() => {
		if (!summary?.createdAt) {
			return null;
		}

		const formattedDate = formatTimestamp(formatter, summary.createdAt);
		if (!formattedDate) {
			return null;
		}

		return t("settings.account.security.eventsToken.status.createdAt", {
			date: formattedDate,
		});
	}, [summary, formatter, t]);

	const generateMutation = useMutation({
		mutationKey: ["events-token-generate"],
		mutationFn: async () => generateEventsToken(),
		onMutate: () => {
			setRevealedToken(null);
		},
		onSuccess: async (result) => {
			setRevealedToken(result.token ?? null);
			toast.success(
				t(
					"settings.account.security.eventsToken.notifications.generate.success",
				),
			);
			await queryClient.invalidateQueries({
				queryKey: eventsTokenQueryKey,
			});
		},
		onError: (error: Error) => {
			toast.error(
				error.message ||
					t(
						"settings.account.security.eventsToken.notifications.generate.error",
					),
			);
		},
	});

	const revokeMutation = useMutation({
		mutationKey: ["events-token-revoke"],
		mutationFn: async () => revokeEventsTokenRequest(),
		onSuccess: async () => {
			setRevealedToken(null);
			toast.success(
				t(
					"settings.account.security.eventsToken.notifications.revoke.success",
				),
			);
			await queryClient.invalidateQueries({
				queryKey: eventsTokenQueryKey,
			});
		},
		onError: (error: Error) => {
			toast.error(
				error.message ||
					t(
						"settings.account.security.eventsToken.notifications.revoke.error",
					),
			);
		},
	});

	const copyToken = async () => {
		if (!revealedToken) {
			return;
		}

		await navigator.clipboard.writeText(revealedToken);
		toast.success(
			t("settings.account.security.eventsToken.actions.copied"),
		);
	};

	const renderStatus = () => {
		if (isPending) {
			return (
				<div className="space-y-3">
					<Skeleton className="h-5 w-40" />
					<Skeleton className="h-16 w-full" />
					<Skeleton className="h-10 w-32" />
				</div>
			);
		}

		if (hasActiveToken) {
			return (
				<div className="space-y-3">
					<div className="flex flex-wrap items-center gap-2">
						<Badge variant="default" className={HH_TAG_HOT}>
							{t(
								"settings.account.security.eventsToken.status.active",
								{
									lastFour: summary?.tokenLastFour ?? "****",
								},
							)}
						</Badge>
						{lastUsedLabel && (
							<span className="text-sm text-hh-muted">
								{lastUsedLabel}
							</span>
						)}
					</div>
					<Card className={`${HH_CARD_SOFT} text-sm`}>
						<ul className="space-y-1 text-hh-muted">
							{createdLabel && <li>{createdLabel}</li>}
							{summary?.lastUsedIp && (
								<li>
									{t(
										"settings.account.security.eventsToken.status.lastUsedIp",
										{ ip: summary.lastUsedIp },
									)}
								</li>
							)}
						</ul>
					</Card>
				</div>
			);
		}

		return (
			<div className="flex items-start gap-3 rounded-[14px] border border-dashed border-hh-line bg-hh-bg p-4">
				<InfoIcon className="mt-1 size-4 text-hh-orange" />
				<div>
					<p className="text-[13px] font-bold text-hh-ink">
						{t("settings.account.security.eventsToken.empty.title")}
					</p>
					<p className={HH_GROUP_HELP}>
						{t(
							"settings.account.security.eventsToken.empty.description",
						)}
					</p>
				</div>
			</div>
		);
	};

	const renderTokenReveal = () => {
		if (!revealedToken) {
			return null;
		}

		return (
			<Alert className={HH_NOTICE_WARN}>
				<div className="flex items-start">
					<div className="flex-1 space-y-1">
						<AlertTitle className="flex items-center gap-2 font-bold text-hh-warn-text">
							<ShieldAlertIcon className="size-4" />
							{t(
								"settings.account.security.eventsToken.tokenReveal.title",
							)}
						</AlertTitle>
						<AlertDescription className="space-y-3">
							<p className="text-[13px] text-hh-warn-text">
								{t(
									"settings.account.security.eventsToken.tokenReveal.description",
								)}
							</p>
							<div className="flex items-center justify-between rounded-[14px] border border-dashed border-hh-warn-text/50 bg-hh-surface px-3 py-2 font-mono text-[13px] text-hh-warn-text">
								<span className="truncate">
									{revealedToken}
								</span>
								<Button
									variant="ghost"
									size="icon"
									onClick={copyToken}
								>
									<CopyIcon className="size-4" />
								</Button>
							</div>
						</AlertDescription>
					</div>
				</div>
			</Alert>
		);
	};

	const renderUsageDocs = () => (
		<Card className={`space-y-3 ${HH_CARD_SOFT} text-sm`}>
			<div className="flex items-center gap-2 font-medium">
				<AlertCircleIcon className="size-4 text-hh-orange" />
				<span>
					{t(
						"settings.account.security.eventsToken.actions.usageHeading",
					)}
				</span>
			</div>
			<ul className="list-disc space-y-1 pl-5 text-hh-muted">
				<li>
					{t(
						"settings.account.security.eventsToken.actions.usageSteps.post",
					)}
				</li>
				<li>
					{t(
						"settings.account.security.eventsToken.actions.usageSteps.header",
					)}
				</li>
				<li>
					{t(
						"settings.account.security.eventsToken.actions.usageSteps.personalOnly",
					)}
				</li>
				<li>
					{t(
						"settings.account.security.eventsToken.actions.usageSteps.limit",
					)}
				</li>
			</ul>
			{/* AC-D3：390 视口 curl 长命令把文档撑出横向滚动（doc 402 > 390），
			    收敛为 pre 自身横向滚动，不再外溢页面 */}
			<pre className="overflow-x-auto rounded-[14px] bg-hh-fill p-3 font-mono text-xs text-hh-ink">
				{`curl -X POST https://your-domain/api/events \\
  -H "Authorization: EventsToken <token>" \\
  -H "Content-Type: application/json" \\
  -d '{ "title": "...", "type": "MEETUP", ... }'`}
			</pre>
		</Card>
	);

	return (
		<SettingsItem
			title={t("settings.account.security.eventsToken.title")}
			description={t("settings.account.security.eventsToken.description")}
		>
			<div className="space-y-4">
				{renderStatus()}

				{!eligibility.allowed && (
					<Card
						className={`flex items-start gap-2 ${HH_NOTICE_WARN} p-4 text-sm`}
					>
						<ShieldAlertIcon className="size-4 shrink-0" />
						<p>
							{eligibility.reason ??
								t(
									"settings.account.security.eventsToken.eligibility.blocked",
								)}
						</p>
					</Card>
				)}

				<div className="flex flex-wrap gap-2">
					<Button
						variant="default"
						className={`${HH_BTN_PRIMARY} ${HH_BTN_SM}`}
						onClick={() => generateMutation.mutate()}
						disabled={
							generateMutation.isPending || !eligibility.allowed
						}
					>
						{hasActiveToken ? (
							<>
								<RefreshCcwIcon className="mr-2 size-4" />
								{t(
									"settings.account.security.eventsToken.actions.regenerate",
								)}
							</>
						) : (
							<>
								<CheckIcon className="mr-2 size-4" />
								{t(
									"settings.account.security.eventsToken.actions.generate",
								)}
							</>
						)}
					</Button>
					<Button
						variant="outline"
						className={`${HH_BTN_GHOST} ${HH_BTN_SM} ${HH_BTN_DANGER_TEXT}`}
						onClick={() => revokeMutation.mutate()}
						disabled={
							revokeMutation.isPending ||
							!hasActiveToken ||
							!eligibility.allowed
						}
					>
						<TrashIcon className="mr-2 size-4" />
						{t(
							"settings.account.security.eventsToken.actions.revoke",
						)}
					</Button>
				</div>

				{renderTokenReveal()}

				{renderUsageDocs()}
			</div>
		</SettingsItem>
	);
}

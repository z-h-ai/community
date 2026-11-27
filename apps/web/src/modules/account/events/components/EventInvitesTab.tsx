"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_HEAD,
	HH_H3,
	HH_NOTICE,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";

import type { EventInviteWithStats } from "@community/lib-server/database";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import {
	Copy as CopyIcon,
	Loader2,
	QrCode as QrCodeIcon,
	RefreshCw,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

interface EventInvitesTabProps {
	eventId: string;
}

type InviteRecord = EventInviteWithStats & {
	createdAt: Date;
	lastUsedAt?: Date | null;
	stats: EventInviteWithStats["stats"] & {
		lastRegistrationAt: Date | null;
	};
};

const NEW_USER_THRESHOLD_DISPLAY_CLASS = "text-hh-orange-d";

export function EventInvitesTab({ eventId }: EventInvitesTabProps) {
	const t = useTranslations("events.manage.invites");
	const locale = useLocale();
	const [invites, setInvites] = useState<InviteRecord[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [channelLabel, setChannelLabel] = useState("");
	const [creating, setCreating] = useState(false);
	const [qrInvite, setQrInvite] = useState<InviteRecord | null>(null);
	const qrRef = useRef<HTMLDivElement>(null);

	const dateFormatter = useMemo(
		() =>
			new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
				year: "numeric",
				month: "short",
				day: "numeric",
				hour: "2-digit",
				minute: "2-digit",
			}),
		[locale],
	);

	const origin = typeof window !== "undefined" ? window.location.origin : "";

	const buildShareUrl = useCallback(
		(code: string) => `${origin}/events/${eventId}?invite=${code}`,
		[eventId, locale, origin],
	);

	const normalizeInvites = useCallback(
		(rawInvites: EventInviteWithStats[]): InviteRecord[] =>
			rawInvites.map((invite) => ({
				...invite,
				createdAt: new Date(invite.createdAt),
				lastUsedAt: invite.lastUsedAt
					? new Date(invite.lastUsedAt)
					: null,
				stats: {
					...invite.stats,
					lastRegistrationAt: invite.stats.lastRegistrationAt
						? new Date(invite.stats.lastRegistrationAt)
						: null,
				},
			})),
		[],
	);

	const fetchInvites = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const response = await fetch(`/api/events/${eventId}/invites`, {
				credentials: "include",
			});

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			setInvites(normalizeInvites(data?.data?.invites ?? []));
		} catch (err) {
			console.error("Failed to load invites:", err);
			setError(t("error"));
		} finally {
			setLoading(false);
		}
	}, [eventId, normalizeInvites, t]);

	useEffect(() => {
		void fetchInvites();
	}, [fetchInvites]);

	const handleCreateChannelInvite = async () => {
		if (!channelLabel.trim()) {
			toast.error(t("channelNameRequired"));
			return;
		}

		setCreating(true);
		try {
			const response = await fetch(
				`/api/events/${eventId}/invites/channel`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					credentials: "include",
					body: JSON.stringify({ label: channelLabel.trim() }),
				},
			);

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			toast.success(t("createSuccess"));
			setChannelLabel("");
			await fetchInvites();
		} catch (err) {
			console.error("Failed to create channel invite:", err);
			toast.error(t("error"));
		} finally {
			setCreating(false);
		}
	};

	const handleCopyLink = async (invite: InviteRecord) => {
		try {
			await navigator.clipboard.writeText(buildShareUrl(invite.code));
			toast.success(t("copySuccess"));
		} catch (err) {
			console.error("Failed to copy invite link:", err);
			toast.error(t("copyFailed"));
		}
	};

	const handleDownloadQr = () => {
		if (!qrRef.current) return;
		const svg = qrRef.current.querySelector("svg");
		if (!svg) return;

		const serializer = new XMLSerializer();
		const svgData = serializer.serializeToString(svg);
		const canvas = document.createElement("canvas");
		const ctx = canvas.getContext("2d");
		const img = new Image();

		canvas.width = 300;
		canvas.height = 300;

		img.onload = () => {
			if (!ctx) return;
			ctx.fillStyle = "white";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

			const link = document.createElement("a");
			link.download = `${qrInvite?.code ?? "invite"}-qr.png`;
			link.href = canvas.toDataURL();
			link.click();
			toast.success(t("downloadQr"));
		};

		img.src = `data:image/svg+xml;base64,${btoa(svgData)}`;
	};

	const channelInvites = invites.filter(
		(invite) => invite.type === "CHANNEL",
	);
	const personalInvites = invites.filter(
		(invite) => invite.type === "USER_SHARE",
	);

	const renderInviteRows = (records: InviteRecord[]) => {
		if (records.length === 0) {
			return (
				<TableRow>
					<TableCell
						colSpan={6}
						className="py-8 text-center text-[13px] leading-[1.6] text-hh-muted"
					>
						{t("noData")}
					</TableCell>
				</TableRow>
			);
		}

		return records.map((invite) => {
			const shareUrl = buildShareUrl(invite.code);
			const displayLabel =
				invite.type === "CHANNEL"
					? invite.label || invite.code
					: invite.issuedByUser?.name || invite.label || invite.code;
			const createdLabel = t("createdAt", {
				date: dateFormatter.format(invite.createdAt),
			});
			return (
				<TableRow key={invite.id} className="align-top">
					<TableCell>
						<Badge variant="secondary" className={HH_TAG_MUTED}>
							{t(`type.${invite.type}`)}
						</Badge>
					</TableCell>
					<TableCell>
						<div className="text-[15px] font-semibold text-hh-ink">
							{displayLabel}
						</div>
						<div className="text-xs text-hh-muted">
							{createdLabel}
						</div>
						<div className="text-xs break-all text-hh-muted">
							{shareUrl}
						</div>
					</TableCell>
					<TableCell>{invite.stats.totalRegistrations}</TableCell>
					<TableCell>
						{invite.stats.newUserRegistrations > 0 ? (
							<span className={NEW_USER_THRESHOLD_DISPLAY_CLASS}>
								{t("newUserTag", {
									count: invite.stats.newUserRegistrations,
								})}
							</span>
						) : (
							<span className="text-hh-muted">0</span>
						)}
					</TableCell>
					<TableCell>
						{invite.stats.lastRegistrationAt ? (
							dateFormatter.format(
								invite.stats.lastRegistrationAt,
							)
						) : (
							<span className="text-hh-muted">
								{t("noRegistrations")}
							</span>
						)}
					</TableCell>
					<TableCell>
						<div className="flex gap-2">
							<Button
								variant="ghost"
								size="sm"
								onClick={() => void handleCopyLink(invite)}
								className="flex items-center gap-1"
							>
								<CopyIcon className="w-4 h-4" />
								复制链接
							</Button>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => setQrInvite(invite)}
								className="flex items-center gap-1"
							>
								<QrCodeIcon className="w-4 h-4" />
								{t("viewQr")}
							</Button>
						</div>
					</TableCell>
				</TableRow>
			);
		});
	};

	return (
		<div className="space-y-6">
			<Card className={HH_CARD}>
				<CardHeader className={HH_CARD_HEAD}>
					<div>
						<CardTitle className={HH_H3}>{t("title")}</CardTitle>
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							{t("description")}
						</p>
					</div>
					<div className="flex gap-2">
						<Button
							onClick={() => void fetchInvites()}
							className={cn(
								HH_BTN_GHOST,
								HH_BTN_SM,
								"flex items-center gap-1",
							)}
						>
							{loading ? (
								<Loader2 className="w-4 h-4 animate-spin" />
							) : (
								<RefreshCw className="w-4 h-4" />
							)}
							{t("refresh")}
						</Button>
					</div>
				</CardHeader>
				<CardContent className="space-y-6 px-4 py-6 md:px-6">
					<div className="space-y-2">
						<h3 className={HH_H3}>{t("channelSectionTitle")}</h3>
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							{t("channelSectionDescription")}
						</p>
						<div className="flex flex-col sm:flex-row gap-2">
							<Input
								value={channelLabel}
								onChange={(event) =>
									setChannelLabel(event.target.value)
								}
								placeholder={t("channelNamePlaceholder")}
							/>
							<Button
								onClick={() => void handleCreateChannelInvite()}
								disabled={creating}
								className={cn(
									HH_BTN_PRIMARY,
									"flex items-center gap-1",
								)}
							>
								{creating && (
									<Loader2 className="w-4 h-4 animate-spin" />
								)}
								{t("createButton")}
							</Button>
						</div>
					</div>

					{error && <div className={HH_NOTICE}>{error}</div>}

					<div className="space-y-4">
						<Card className={HH_CARD}>
							<CardHeader>
								<CardTitle className={HH_H3}>
									{t("channelSectionTitle")}
								</CardTitle>
							</CardHeader>
							<CardContent className="overflow-x-auto">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>
												{t("table.type")}
											</TableHead>
											<TableHead>
												{t("table.label")}
											</TableHead>
											<TableHead>
												{t("table.registrations")}
											</TableHead>
											<TableHead>
												{t("table.newUsers")}
											</TableHead>
											<TableHead>
												{t("table.lastRegistration")}
											</TableHead>
											<TableHead>
												{t("table.actions")}
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{loading ? (
											<TableRow>
												<TableCell
													colSpan={6}
													className="py-6 text-center text-[13px] leading-[1.6] text-hh-muted"
												>
													<Loader2 className="mx-auto mb-2 w-4 h-4 animate-spin" />
													{t("loading")}
												</TableCell>
											</TableRow>
										) : (
											renderInviteRows(channelInvites)
										)}
									</TableBody>
								</Table>
							</CardContent>
						</Card>

						<Card className={HH_CARD}>
							<CardHeader>
								<CardTitle className={HH_H3}>
									{t("type.USER_SHARE")}
								</CardTitle>
							</CardHeader>
							<CardContent className="overflow-x-auto">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>
												{t("table.type")}
											</TableHead>
											<TableHead>
												{t("table.label")}
											</TableHead>
											<TableHead>
												{t("table.registrations")}
											</TableHead>
											<TableHead>
												{t("table.newUsers")}
											</TableHead>
											<TableHead>
												{t("table.lastRegistration")}
											</TableHead>
											<TableHead>
												{t("table.actions")}
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{loading ? (
											<TableRow>
												<TableCell
													colSpan={6}
													className="py-6 text-center text-[13px] leading-[1.6] text-hh-muted"
												>
													<Loader2 className="mx-auto mb-2 w-4 h-4 animate-spin" />
													{t("loading")}
												</TableCell>
											</TableRow>
										) : (
											renderInviteRows(personalInvites)
										)}
									</TableBody>
								</Table>
							</CardContent>
						</Card>
					</div>
				</CardContent>
			</Card>

			<Dialog
				open={!!qrInvite}
				onOpenChange={(open) => !open && setQrInvite(null)}
			>
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-md">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							{t("qrTitle")}
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{t("qrDescription")}
						</DialogDescription>
					</DialogHeader>
					{qrInvite && (
						<div className="flex flex-col items-center gap-4">
							<div
								ref={qrRef}
								className="rounded-[12px] bg-hh-fill p-4"
							>
								<QRCode
									value={buildShareUrl(qrInvite.code)}
									size={220}
									className="max-w-full h-auto"
								/>
							</div>
							<div className="text-center text-[13px] leading-[1.6] break-all text-hh-muted">
								{buildShareUrl(qrInvite.code)}
							</div>
						</div>
					)}
					<DialogFooter>
						<Button
							onClick={() =>
								qrInvite && void handleCopyLink(qrInvite)
							}
							className={cn(
								HH_BTN_GHOST,
								"flex items-center gap-1",
							)}
						>
							<CopyIcon className="w-4 h-4" />
							复制链接
						</Button>
						<Button
							onClick={() => void handleDownloadQr()}
							className={cn(
								HH_BTN_PRIMARY,
								"flex items-center gap-1",
							)}
						>
							<QrCodeIcon className="w-4 h-4" />
							{t("downloadQr")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}

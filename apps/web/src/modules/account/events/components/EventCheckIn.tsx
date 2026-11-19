"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_HEAD,
	HH_DANGER_TEXT,
	HH_H3,
	HH_TAG_HOT,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";

import { Badge } from "@community/ui/ui/badge";
import { Input } from "@community/ui/ui/input";
import {
	CheckCircleIcon,
	MagnifyingGlassIcon,
	QrCodeIcon,
	UserIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { QRScanner } from "./QRScanner";

interface CheckIn {
	id: string;
	checkedInAt: string;
	user: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	operator?: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
}

interface EventCheckInProps {
	eventId: string;
	eventStatus: string;
	startTime?: string;
	endTime?: string;
	registrationsCount?: number;
}

export function EventCheckIn({
	eventId,
	eventStatus,
	registrationsCount,
}: EventCheckInProps) {
	const t = useTranslations("events.checkIn");
	const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");
	const [checkingIn, setCheckingIn] = useState(false);
	const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);
	const [registeredParticipants, setRegisteredParticipants] = useState<any[]>(
		[],
	);
	const [loadingParticipants, setLoadingParticipants] = useState(false);
	const [cancelingCheckIn, setCancelingCheckIn] = useState<string | null>(
		null,
	);

	const fetchCheckIns = async () => {
		try {
			const response = await fetch(`/api/events/${eventId}/checkin`);
			if (response.ok) {
				const data = await response.json();
				setCheckIns(data.data);
			} else {
				toast.error(t("fetchCheckInsError"));
			}
		} catch (error) {
			console.error("Error fetching check-ins:", error);
			toast.error(t("fetchCheckInsError"));
		} finally {
			setLoading(false);
		}
	};

	const fetchRegisteredParticipants = async () => {
		setLoadingParticipants(true);
		try {
			const limit = Math.max(registrationsCount ?? 0, 50);
			const params = new URLSearchParams({
				status: "APPROVED",
				limit: limit.toString(),
			});
			const response = await fetch(
				`/api/events/${eventId}/registrations?${params.toString()}`,
			);
			if (response.ok) {
				const data = await response.json();
				setRegisteredParticipants(data.data?.registrations || []);
			} else {
				toast.error(t("fetchParticipantsError"));
				setRegisteredParticipants([]);
			}
		} catch (error) {
			console.error("Error fetching registered participants:", error);
			toast.error(t("fetchParticipantsError"));
			setRegisteredParticipants([]);
		} finally {
			setLoadingParticipants(false);
		}
	};

	const handleManualCheckIn = async (userId: string) => {
		setCheckingIn(true);
		try {
			const response = await fetch(`/api/events/${eventId}/checkin`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					eventId,
					userId,
				}),
			});

			if (response.ok) {
				const result = await response.json();
				const checkInTime = new Date();
				const statusPrefix =
					eventStatus === "UPCOMING" ? `${t("preEvent")} ` : "";
				toast.success(
					t("checkInSuccess", {
						name: result.data?.user?.name || t("user"),
						statusPrefix,
						time: checkInTime.toLocaleTimeString(),
					}),
					{
						description: t("totalCheckIns", {
							count: checkIns.length + 1,
						}),
						duration: 5000,
					},
				);
				fetchCheckIns(); // Refresh the list
			} else {
				const error = await response.json();
				toast.error(error.error || t("checkInError"));
			}
		} catch (error) {
			console.error("Error checking in user:", error);
			toast.error(t("checkInError"));
		} finally {
			setCheckingIn(false);
		}
	};

	const handleQRScanSuccess = async (userId: string) => {
		await handleManualCheckIn(userId);
		setIsQRScannerOpen(false);
	};

	const handleCancelCheckIn = async (userId: string) => {
		setCancelingCheckIn(userId);
		try {
			const response = await fetch(`/api/events/${eventId}/checkin`, {
				method: "DELETE",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					eventId,
					userId,
				}),
			});

			const result = await response.json();

			if (result.success) {
				toast.success(t("cancelCheckInSuccess"));
				await fetchCheckIns();
			} else {
				toast.error(result.error || t("cancelCheckInError"));
			}
		} catch (error) {
			console.error("Error canceling check-in:", error);
			toast.error(t("cancelCheckInError"));
		} finally {
			setCancelingCheckIn(null);
		}
	};

	useEffect(() => {
		if (eventId) {
			fetchCheckIns();
			fetchRegisteredParticipants();
		}
	}, [eventId]);

	const filteredCheckIns = checkIns.filter(
		(checkIn) =>
			checkIn.user.name
				?.toLowerCase()
				.includes(searchTerm.toLowerCase()) ||
			checkIn.user.username
				?.toLowerCase()
				.includes(searchTerm.toLowerCase()),
	);

	// For management interface, always allow check-ins regardless of event timing
	const isEventActive = true;

	if (loading) {
		return (
			<div className="space-y-6">
				<div className="animate-pulse space-y-4">
					{[...Array(3)].map((_, i) => (
						<Card key={i} className={HH_CARD}>
							<CardContent className="p-0">
								<div className="flex items-center space-x-3">
									<div className="w-10 h-10 bg-hh-fill rounded-full" />
									<div className="space-y-2 flex-1">
										<div className="h-4 bg-hh-fill rounded w-1/3" />
										<div className="h-3 bg-hh-fill rounded w-1/4" />
									</div>
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			</div>
		);
	}

	return (
		<>
			<div className="space-y-6">
				{/* Check-in Stats */}
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<Card className={HH_CARD}>
						<CardContent className="p-0">
							<div className="flex items-center space-x-2">
								<CheckCircleIcon className="h-8 w-8 text-hh-orange-d" />
								<div>
									<p className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink tabular-nums">
										{checkIns.length}
									</p>
									<p className="text-[13px] leading-[1.6] text-hh-muted">
										{t("totalCheckInsLabel")}
									</p>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card className={HH_CARD}>
						<CardContent className="p-0">
							<div className="flex items-center space-x-2">
								<UserIcon className="h-8 w-8 text-hh-orange-d" />
								<div>
									<p className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink tabular-nums">
										{
											checkIns.filter(
												(c) =>
													new Date(c.checkedInAt) >
													new Date(
														Date.now() -
															60 * 60 * 1000,
													),
											).length
										}
									</p>
									<p className="text-[13px] leading-[1.6] text-hh-muted">
										{t("lastHour")}
									</p>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card className={HH_CARD}>
						<CardContent className="p-0">
							<div className="flex items-center space-x-2">
								<QrCodeIcon className="h-8 w-8 text-hh-orange-d" />
								<div>
									<p className="text-[15px] font-semibold text-hh-ink">
										{t("checkInStatus")}
									</p>
									<Badge
										variant={
											isEventActive
												? "default"
												: "secondary"
										}
										className={cn(
											"mt-1",
											isEventActive
												? HH_TAG_HOT
												: HH_TAG_MUTED,
										)}
									>
										{t("active")}
									</Badge>
									<p className="text-xs leading-[1.6] text-hh-muted mt-1">
										{t("adminCanCheckInAnytime")}
									</p>
									<p className="text-xs leading-[1.6] text-hh-muted">
										{t("userCanCheckInTwoHoursBefore")}
									</p>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>

				{/* Check-in Management */}
				<Card className={HH_CARD}>
					<CardHeader className={HH_CARD_HEAD}>
						<CardTitle className={HH_H3}>
							{t("checkInManagement")}
						</CardTitle>
						<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{t("checkInManagementDesc")}
						</CardDescription>
					</CardHeader>
					<CardContent className="px-4 py-6 md:px-6">
						<div className="space-y-4">
							<div className="flex gap-2">
								<div className="relative flex-1">
									<MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-hh-muted" />
									<Input
										placeholder={t("searchParticipants")}
										value={searchTerm}
										onChange={(e) =>
											setSearchTerm(e.target.value)
										}
										className="pl-10"
									/>
								</div>
								<Button
									onClick={() =>
										fetchRegisteredParticipants()
									}
									className={cn(
										HH_BTN_GHOST,
										"flex items-center space-x-2",
									)}
								>
									<span>{t("refreshParticipants")}</span>
								</Button>
							</div>

							{/* Checked-in Participants */}
							<div className="border-t border-hh-line pt-4">
								<h3 className={cn(HH_H3, "mb-3")}>
									{t("checkedInList", {
										count: filteredCheckIns.length,
									})}
								</h3>
								{filteredCheckIns.length === 0 ? (
									<div className={cn(HH_CARD_DASHED, "py-6")}>
										<UserIcon className="mx-auto h-8 w-8 text-hh-muted" />
										<p className="mt-2 text-[13px] leading-[1.6] text-hh-muted">
											{t("noCheckInsYet")}
										</p>
									</div>
								) : (
									<div className="space-y-2">
										{filteredCheckIns.map((checkIn) => (
											<div
												key={checkIn.id}
												className="flex items-center justify-between rounded-[14px] border border-hh-line bg-hh-surface p-3"
											>
												<div className="flex items-center space-x-3">
													<Avatar className="h-10 w-10">
														<AvatarImage
															src={
																checkIn.user
																	.image
															}
														/>
														<AvatarFallback>
															{checkIn.user.name?.charAt(
																0,
															) || "U"}
														</AvatarFallback>
													</Avatar>
													<div>
														<p className="text-[15px] font-semibold text-hh-ink">
															{checkIn.user.name}
														</p>
														<p className="text-[13px] leading-[1.6] text-hh-muted">
															{t("checkedInAt", {
																time: new Date(
																	checkIn.checkedInAt,
																).toLocaleString(),
															})}
														</p>
													</div>
												</div>
												<div className="flex items-center space-x-2">
													<CheckCircleIcon className="h-5 w-5 text-hh-orange-d" />
													<Button
														onClick={() =>
															handleCancelCheckIn(
																checkIn.user.id,
															)
														}
														disabled={
															cancelingCheckIn ===
															checkIn.user.id
														}
														className={cn(
															HH_BTN_GHOST,
															HH_DANGER_TEXT,
															HH_BTN_SM,
														)}
													>
														<XMarkIcon className="h-4 w-4" />
													</Button>
												</div>
											</div>
										))}
									</div>
								)}

								{/* Pending Check-ins */}
								{registeredParticipants.length > 0 && (
									<div className="border-t border-hh-line pt-4">
										<h3 className={cn(HH_H3, "mb-3")}>
											{t("pendingCheckIn", {
												count: registeredParticipants.filter(
													(p) =>
														!checkIns.some(
															(c) =>
																c.user.id ===
																p.user.id,
														),
												).length,
											})}
										</h3>
										<div className="space-y-2">
											{registeredParticipants
												.filter(
													(participant) =>
														!checkIns.some(
															(checkIn) =>
																checkIn.user
																	.id ===
																participant.user
																	.id,
														) &&
														(participant.user.name
															.toLowerCase()
															.includes(
																searchTerm.toLowerCase(),
															) ||
															participant.user.email
																.toLowerCase()
																.includes(
																	searchTerm.toLowerCase(),
																)),
												)
												.map((participant) => (
													<div
														key={participant.id}
														className="flex items-center justify-between rounded-[14px] border border-hh-line bg-hh-surface p-3 hover:bg-hh-fill"
													>
														<div className="flex items-center space-x-3">
															<Avatar className="h-10 w-10">
																<AvatarImage
																	src={
																		participant
																			.user
																			.image
																	}
																/>
																<AvatarFallback>
																	{participant.user.name?.charAt(
																		0,
																	) || "U"}
																</AvatarFallback>
															</Avatar>
															<div>
																<p className="text-[15px] font-semibold text-hh-ink">
																	{
																		participant
																			.user
																			.name
																	}
																</p>
																<p className="text-[13px] leading-[1.6] text-hh-muted">
																	{
																		participant
																			.user
																			.email
																	}
																</p>
															</div>
														</div>
														<Button
															onClick={() =>
																handleManualCheckIn(
																	participant
																		.user
																		.id,
																)
															}
															disabled={
																checkingIn
															}
															className={cn(
																HH_BTN_PRIMARY,
																HH_BTN_SM,
															)}
														>
															{checkingIn
																? t("checking")
																: t("checkIn")}
														</Button>
													</div>
												))}
										</div>
									</div>
								)}
							</div>
						</div>
					</CardContent>
				</Card>
			</div>

			{/* QR Scanner Modal */}
			<QRScanner
				isOpen={isQRScannerOpen}
				onClose={() => setIsQRScannerOpen(false)}
				onScanSuccess={handleQRScanSuccess}
				eventId={eventId}
			/>
		</>
	);
}

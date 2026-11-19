"use client";

import {
	HH_CARD_SOFT,
	HH_TAG_MUTED,
} from "@/modules/public/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	ChevronDown,
	Copy,
	Handshake,
	MailIcon,
	MessageSquareIcon,
	Phone,
} from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { UserProfile } from "../types";
import { getImageUrl } from "../types";

interface ProfileContactCardProps {
	user: UserProfile;
	currentUserId?: string;
}

export function ProfileContactCard({
	user,
	currentUserId,
}: ProfileContactCardProps) {
	const [showContactInfo, setShowContactInfo] = useState(false);
	const isSelfProfile = currentUserId === user.id;
	const contactInfoUnlocked = user.canViewContacts;
	const contactAvailability = user.contactAvailability || {
		email: false,
		phone: false,
		wechat: false,
	};

	const resolvedWechatQr = user.wechatQrCode
		? getImageUrl(user.wechatQrCode) || undefined
		: null;

	const unlockedContactLabels = [
		user.wechatId || user.wechatQrCode ? "微信" : null,
		user.email ? "邮箱" : null,
		user.phoneNumber ? "电话" : null,
	].filter((label): label is string => Boolean(label));
	const lockedContactLabels = [
		contactAvailability.wechat ? "微信" : null,
		contactAvailability.email ? "邮箱" : null,
		contactAvailability.phone ? "电话" : null,
	].filter((label): label is string => Boolean(label));
	const hasUnlockedContactInfo = unlockedContactLabels.length > 0;
	const hasLockedContactInfo = lockedContactLabels.length > 0;

	const copyToClipboard = useCallback((value: string, label: string) => {
		if (!value) return;
		if (typeof navigator === "undefined" || !navigator.clipboard) {
			toast.error(`复制${label}失败，请手动复制`);
			return;
		}
		navigator.clipboard
			.writeText(value)
			.then(() => toast.success(`${label}已复制`))
			.catch(() => toast.error(`复制${label}失败，请稍后重试`));
	}, []);

	if (isSelfProfile) return null;

	const CopyBtn = ({ value, label }: { value: string; label: string }) => (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			onClick={(e) => {
				e.preventDefault();
				e.stopPropagation();
				copyToClipboard(value, label);
			}}
			className="h-8 w-8 shrink-0 text-hh-muted shadow-none transition-colors duration-200 ease-hh hover:bg-transparent hover:text-hh-orange-d hover:shadow-none"
		>
			<Copy className="h-4 w-4" />
			<span className="sr-only">复制{label}</span>
		</Button>
	);

	return (
		<div className="mt-4">
			<div
				onClick={() =>
					contactInfoUnlocked && setShowContactInfo(!showContactInfo)
				}
				className={cn(
					"rounded-[18px] border p-3 transition-[box-shadow,transform] duration-[250ms] ease-hh",
					contactInfoUnlocked
						? "cursor-pointer border-hh-line bg-hh-surface hover:-translate-y-[2px] hover:shadow-hh-lg"
						: "cursor-not-allowed border-hh-line border-dashed bg-hh-fill",
				)}
			>
				<div className="flex items-center justify-between gap-2">
					<div className="flex items-center gap-2">
						<div
							className={cn(
								"grid size-7 place-items-center rounded-full",
								contactInfoUnlocked
									? "bg-hh-orange-soft text-hh-orange"
									: "bg-hh-fill text-hh-muted",
							)}
						>
							<Handshake className="h-3.5 w-3.5" />
						</div>
						<div>
							<p className="text-sm font-semibold text-hh-ink">
								{contactInfoUnlocked
									? "联系方式已解锁"
									: "互关可见联系方式"}
							</p>
							{contactInfoUnlocked && hasUnlockedContactInfo && (
								<p className="text-xs leading-[1.6] text-hh-muted">
									{showContactInfo ? "点击收起" : "点击查看"}{" "}
									{unlockedContactLabels.join("、")}
								</p>
							)}
						</div>
					</div>
					<div className="flex items-center gap-2">
						<span
							className={cn(
								HH_TAG_MUTED,
								contactInfoUnlocked &&
									"bg-hh-orange-soft text-hh-orange-d",
							)}
						>
							仅互关
						</span>
						{contactInfoUnlocked && hasUnlockedContactInfo && (
							<ChevronDown
								className={cn(
									"h-4 w-4 text-hh-muted transition-transform duration-200",
									showContactInfo ? "rotate-180" : "",
								)}
							/>
						)}
					</div>
				</div>

				<div
					className={`overflow-hidden transition-all duration-300 ${
						showContactInfo && contactInfoUnlocked
							? "max-h-96 opacity-100 mt-4"
							: "max-h-0 opacity-0"
					}`}
				>
					{contactInfoUnlocked && (
						<div className="space-y-3 border-t border-hh-line pt-4 text-sm text-hh-ink">
							{hasUnlockedContactInfo ? (
								<>
									{user.email && (
										<div
											className={cn(
												HH_CARD_SOFT,
												"rounded-[14px] px-3.5 py-2.5 shadow-none",
											)}
										>
											<a
												href={`mailto:${user.email}`}
												className="flex items-center gap-2 text-sm font-medium text-hh-ink transition-colors duration-200 ease-hh hover:text-hh-orange-d"
												onClick={(e) =>
													e.stopPropagation()
												}
											>
												<MailIcon className="h-4 w-4 text-hh-orange" />
												<span className="break-all">
													{user.email}
												</span>
											</a>
											<CopyBtn
												value={user.email}
												label="邮箱"
											/>
										</div>
									)}
									{user.phoneNumber && (
										<div
											className={cn(
												HH_CARD_SOFT,
												"rounded-[14px] px-3.5 py-2.5 shadow-none",
											)}
										>
											<a
												href={`tel:${user.phoneNumber}`}
												className="flex items-center gap-2 text-sm font-medium text-hh-ink transition-colors duration-200 ease-hh hover:text-hh-orange-d"
												onClick={(e) =>
													e.stopPropagation()
												}
											>
												<Phone className="h-4 w-4 text-hh-orange" />
												<span className="break-all">
													{user.phoneNumber}
												</span>
											</a>
											<CopyBtn
												value={user.phoneNumber}
												label="电话"
											/>
										</div>
									)}
									{(user.wechatId || resolvedWechatQr) && (
										<div
											className={cn(
												HH_CARD_SOFT,
												"space-y-2 rounded-[14px] px-3.5 py-3 shadow-none",
											)}
										>
											{user.wechatId && (
												<div className="flex items-center justify-between gap-2 text-sm">
													<div className="flex items-center gap-2">
														<MessageSquareIcon className="h-4 w-4 text-hh-orange" />
														<span className="break-all font-medium text-hh-ink">
															微信号：
															{user.wechatId}
														</span>
													</div>
													<CopyBtn
														value={user.wechatId!}
														label="微信号"
													/>
												</div>
											)}
											{resolvedWechatQr && (
												<div>
													<span className="text-xs text-hh-muted">
														微信二维码
													</span>
													<div className="mt-2 w-32 overflow-hidden rounded-[14px] border border-hh-line bg-hh-surface p-2">
														<img
															src={
																resolvedWechatQr
															}
															alt="微信二维码"
															className="h-28 w-full object-contain"
														/>
													</div>
												</div>
											)}
										</div>
									)}
									{!contactAvailability.wechat && (
										<p className="text-xs leading-[1.6] text-hh-muted">
											对方暂未填写微信。
										</p>
									)}
								</>
							) : (
								<p className="text-sm text-hh-muted">
									对方暂未填写联系方式。
								</p>
							)}
						</div>
					)}
				</div>

				{!contactInfoUnlocked && (
					<div className="mt-2">
						<p className="text-xs leading-[1.6] text-hh-muted">
							{user.isFollowed
								? `等待对方回关解锁${hasLockedContactInfo ? `：${lockedContactLabels.join("、")}` : ""}`
								: `关注后互相关注解锁${hasLockedContactInfo ? `：${lockedContactLabels.join("、")}` : ""}`}
						</p>
					</div>
				)}
			</div>
		</div>
	);
}

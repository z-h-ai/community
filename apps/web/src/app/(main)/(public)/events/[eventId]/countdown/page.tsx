"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_FIELD_HELP,
	HH_FIELD_LABEL,
} from "@/modules/account/events/components/huahuo-events";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import {
	ArrowLeft,
	Clock,
	Pause,
	Play,
	RotateCcw,
	Settings,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * P079 活动倒计时（花火形态）· 工单 IMPL-R1-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - 大屏画布对照花火现场大屏页 reference/huahuo/screen.html（值表 §1.1
 *   「--paper 米纸底：screen.html:8 body」）：body 用 --paper、内容为白色
 *   .panel（圆角约 24px、内距约 24-36px）+ `.big` 数字（800/1.15/-.02em）；
 *   全屏按钮 .fs（ghost sm 固定右下、opacity .4→1）。此处为页内大屏，画布
 *   取 HH_CANVAS（100vh-顶栏）+ paper 底 + 白 panel 承载。
 * - 顶栏（§9.2 topbar）：sticky 玻璃底 var(--glass-topbar)+blur、1px line 下边。
 * - 数字（§2.2 .num/var(--en)）：Manrope（font-brand）+ tabular-nums，走秒
 *   不跳宽；值表无 mono token，B08 P010 先例 = Manrope + tabular-nums，
 *   不自造 mono。
 * - 状态色（§1.1/§10.9）：无红色系——>60min = --ink、≤60min = --orange、
 *   ≤10min = --orange-d、≤1min = --orange-d + pulse、时间到/负 = --muted；
 *   「已暂停/最后一分钟」警示字用 --orange-d（§10.3 .notice 同源），
 *   不引入旧 red/blue/purple。
 * - 按钮（§10.1）：主操作橙胶囊（HH_BTN_PRIMARY）、次操作 ghost
 *   （HH_BTN_GHOST）；设置弹窗输入走 §10.3 .input（44px/圆角 14/1px line）。
 * - 倒计时计算、暂停/恢复、localStorage 标题持久化、弹窗预设零改动
 *   （时钟仍取真实 deadline，不随测试漂移的逻辑不变）。
 */

/** 值表 §10.3 .input（44px/圆角 14/1px line/focus 橙环）数字变体 */
const HH_FIELD_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-center text-lg font-bold text-hh-ink shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15";

/** 倒计时数字：Manrope + tabular-nums（值表 §2.2 .num/§2.1 --en） */
const HH_DIGIT = "font-brand font-extrabold leading-none tabular-nums";

export default function CountdownPage() {
	const router = useRouter();
	const params = useParams();
	const [eventId, setEventId] = useState("");
	const [countdownTitle, setCountdownTitle] = useState("倒计时");

	// Countdown state
	const [deadline, setDeadline] = useState<Date | null>(null);
	const [isRunning, setIsRunning] = useState(false);
	const [isPaused, setIsPaused] = useState(false);

	// Settings dialog state
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [hours, setHours] = useState("0");
	const [minutes, setMinutes] = useState("30");
	const [seconds, setSeconds] = useState("0");

	// Parse params
	useEffect(() => {
		const paramValue = params?.eventId;
		if (typeof paramValue === "string") {
			setEventId(paramValue);
		}
	}, [params]);

	useEffect(() => {
		if (!eventId) return;
		try {
			const savedTitle = localStorage.getItem(
				`eventCountdownTitle:${eventId}`,
			);
			if (savedTitle?.trim()) {
				setCountdownTitle(savedTitle);
			}
		} catch {
			// ignore
		}
	}, [eventId]);

	useEffect(() => {
		if (!eventId) return;
		try {
			const nextTitle = countdownTitle.trim();
			if (!nextTitle) {
				localStorage.removeItem(`eventCountdownTitle:${eventId}`);
				return;
			}
			localStorage.setItem(`eventCountdownTitle:${eventId}`, nextTitle);
		} catch {
			// ignore
		}
	}, [eventId, countdownTitle]);

	// Countdown logic
	const [timeLeft, setTimeLeft] = useState({
		days: 0,
		hours: 0,
		minutes: 0,
		seconds: 0,
		isNegative: false,
	});
	const [isTimeUp, setIsTimeUp] = useState(false);

	useEffect(() => {
		if (!deadline || isPaused) return;

		const calculateTimeLeft = () => {
			const now = new Date();
			const difference = deadline.getTime() - now.getTime();
			const isNegative = difference < 0;
			const absDifference = Math.abs(difference);

			const days = Math.floor(absDifference / (1000 * 60 * 60 * 24));
			const hours = Math.floor(
				(absDifference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
			);
			const minutes = Math.floor(
				(absDifference % (1000 * 60 * 60)) / (1000 * 60),
			);
			const seconds = Math.floor((absDifference % (1000 * 60)) / 1000);

			setTimeLeft({ days, hours, minutes, seconds, isNegative });

			// Auto stop when time is up
			if (isNegative && isRunning) {
				setIsRunning(false);
				setIsPaused(true);
				setIsTimeUp(true);
			}
		};

		calculateTimeLeft();
		const interval = setInterval(calculateTimeLeft, 1000);

		return () => clearInterval(interval);
	}, [deadline, isPaused, isRunning]);

	// Start countdown
	const handleStart = () => {
		const h = Number.parseInt(hours) || 0;
		const m = Number.parseInt(minutes) || 0;
		const s = Number.parseInt(seconds) || 0;

		if (h === 0 && m === 0 && s === 0) {
			return;
		}

		const now = new Date();
		const targetTime = new Date(
			now.getTime() + h * 3600000 + m * 60000 + s * 1000,
		);

		setDeadline(targetTime);
		setIsRunning(true);
		setIsPaused(false);
		setIsTimeUp(false);
		setSettingsOpen(false);
	};

	// Pause/Resume
	const handlePauseResume = () => {
		setIsPaused(!isPaused);
	};

	// Reset
	const handleReset = () => {
		setDeadline(null);
		setIsRunning(false);
		setIsPaused(false);
		setIsTimeUp(false);
		setTimeLeft({
			days: 0,
			hours: 0,
			minutes: 0,
			seconds: 0,
			isNegative: false,
		});
	};

	// Open settings dialog
	const handleOpenSettings = () => {
		setSettingsOpen(true);
	};

	// Determine color based on time left（值表：无红蓝，橙/墨/muted 分档）
	const getColorClass = () => {
		if (timeLeft.isNegative) return "text-hh-muted";

		const totalMinutes =
			timeLeft.days * 24 * 60 + timeLeft.hours * 60 + timeLeft.minutes;

		if (totalMinutes <= 1) {
			// Less than 1 minute - blinking（最紧迫档：--orange-d + pulse）
			return "text-hh-orange-d animate-pulse";
		}
		if (totalMinutes <= 10) {
			// Less than 10 minutes - deep orange
			return "text-hh-orange-d";
		}
		if (totalMinutes <= 60) {
			// Less than 1 hour - orange
			return "text-hh-orange";
		}
		return "text-hh-ink";
	};

	return (
		<div
			className={cn(
				HH_CANVAS,
				"flex min-h-[calc(100vh-56px)] flex-col bg-hh-paper lg:min-h-[calc(100vh-68px)]",
			)}
		>
			{/* Header（§9.2 玻璃吸顶条） */}
			<div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-hh-line bg-hh-glass-topbar px-4 py-2.5 backdrop-blur-xl lg:px-6">
				<Button
					onClick={() => router.back()}
					variant="ghost"
					size="sm"
					className={cn(HH_BTN_GHOST, HH_BTN_SM, "shadow-none")}
				>
					<ArrowLeft className="size-4" />
					返回
				</Button>
				<h1 className="min-w-0 flex-1 truncate text-center text-[15px] font-bold tracking-[-0.01em] text-hh-ink">
					{countdownTitle.trim() || "倒计时大屏"}
				</h1>
				<div className="w-[52px] sm:w-[72px]" /> {/* 居中配重 */}
			</div>

			{/* Main countdown display（paper 大屏 + 白 panel） */}
			<div className="flex flex-1 flex-col items-center justify-center px-4 py-6 sm:px-8 sm:py-10">
				{!isRunning && !isTimeUp ? (
					// Setup screen
					<div className="flex w-full max-w-[720px] flex-col items-center gap-8 text-center sm:gap-10">
						<div className="flex flex-col items-center gap-4">
							<Clock className="size-16 text-hh-primary sm:size-24" />
							<h2 className="text-[clamp(32px,4.2vw,48px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink">
								设置倒计时时间
							</h2>
							<p className="text-[22px] leading-[1.3] font-extrabold text-hh-orange-d">
								{countdownTitle.trim() || "倒计时"}
							</p>
							<p className="text-sm leading-[1.6] text-hh-muted">
								点击下方按钮开始设置倒计时
							</p>
						</div>

						<Button
							size="lg"
							className={cn(
								HH_BTN_PRIMARY,
								"h-[46px] px-8 text-base",
							)}
							onClick={handleOpenSettings}
						>
							<Settings className="size-5" />
							设置时间
						</Button>
					</div>
				) : isTimeUp ? (
					// Time up screen
					<div className="flex w-full max-w-[720px] flex-col items-center gap-8 text-center sm:gap-10">
						<div className="flex flex-col items-center gap-4">
							<div className="animate-pulse text-[clamp(48px,10vw,96px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-orange-d">
								时间到！
							</div>
							<p className="text-sm leading-[1.6] text-hh-muted sm:text-xl">
								倒计时已结束
							</p>
						</div>
						<Button
							size="lg"
							className={cn(
								HH_BTN_PRIMARY,
								"h-[46px] px-8 text-base",
							)}
							onClick={handleOpenSettings}
						>
							<Settings className="size-5" />
							重新设置时间
						</Button>
					</div>
				) : (
					// Countdown display（白 panel 大屏，screen.html .panel 语言）
					<div className="w-full max-w-[880px] rounded-[24px] border border-hh-line bg-hh-surface px-4 py-8 text-center shadow-hh sm:px-8 lg:px-12 lg:py-12">
						<div className="flex flex-col gap-6 sm:gap-10">
							<p className="text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em] break-words text-hh-ink">
								{countdownTitle.trim() || "倒计时"}
							</p>

							{/* Status text */}
							<div className="space-y-2">
								<h2
									className={cn(
										"text-[clamp(20px,2.4vw,30px)] leading-[1.3] font-extrabold",
										getColorClass(),
									)}
								>
									{timeLeft.isNegative
										? "时间到！"
										: "倒计时进行中"}
								</h2>
								{isPaused && !timeLeft.isNegative && (
									<p className="text-base font-bold text-hh-orange-d sm:text-2xl">
										已暂停
									</p>
								)}
							</div>

							{/* Countdown numbers（移动网格） */}
							<div
								className={cn(
									"grid gap-3 sm:hidden",
									timeLeft.days > 0
										? "grid-cols-4"
										: "grid-cols-3",
								)}
							>
								{timeLeft.days > 0 ? (
									<div className="flex flex-col items-center">
										<div
											className={cn(
												HH_DIGIT,
												"text-[clamp(2.25rem,12vw,4.25rem)]",
												getColorClass(),
											)}
										>
											{String(timeLeft.days).padStart(
												2,
												"0",
											)}
										</div>
										<div className="mt-2 text-xs text-hh-muted">
											天
										</div>
									</div>
								) : null}
								<div className="flex flex-col items-center">
									<div
										className={cn(
											HH_DIGIT,
											"text-[clamp(2.25rem,12vw,4.25rem)]",
											getColorClass(),
										)}
									>
										{String(timeLeft.hours).padStart(
											2,
											"0",
										)}
									</div>
									<div className="mt-2 text-xs text-hh-muted">
										时
									</div>
								</div>
								<div className="flex flex-col items-center">
									<div
										className={cn(
											HH_DIGIT,
											"text-[clamp(2.25rem,12vw,4.25rem)]",
											getColorClass(),
										)}
									>
										{String(timeLeft.minutes).padStart(
											2,
											"0",
										)}
									</div>
									<div className="mt-2 text-xs text-hh-muted">
										分
									</div>
								</div>
								<div className="flex flex-col items-center">
									<div
										className={cn(
											HH_DIGIT,
											"text-[clamp(2.25rem,12vw,4.25rem)]",
											getColorClass(),
										)}
									>
										{String(timeLeft.seconds).padStart(
											2,
											"0",
										)}
									</div>
									<div className="mt-2 text-xs text-hh-muted">
										秒
									</div>
								</div>
							</div>

							<div className="hidden items-center justify-center gap-6 sm:flex lg:gap-8">
								{/* Days */}
								{timeLeft.days > 0 && (
									<>
										<div className="flex flex-col items-center">
											<div
												className={cn(
													HH_DIGIT,
													"text-7xl md:text-8xl lg:text-9xl",
													getColorClass(),
												)}
											>
												{String(timeLeft.days).padStart(
													2,
													"0",
												)}
											</div>
											<div className="mt-4 text-xl text-hh-muted">
												天
											</div>
										</div>
										<div
											className={cn(
												HH_DIGIT,
												"text-6xl md:text-7xl lg:text-8xl",
												getColorClass(),
											)}
										>
											:
										</div>
									</>
								)}

								{/* Hours */}
								<div className="flex flex-col items-center">
									<div
										className={cn(
											HH_DIGIT,
											"text-7xl md:text-8xl lg:text-9xl",
											getColorClass(),
										)}
									>
										{String(timeLeft.hours).padStart(
											2,
											"0",
										)}
									</div>
									<div className="mt-4 text-xl text-hh-muted">
										时
									</div>
								</div>

								<div
									className={cn(
										HH_DIGIT,
										"text-6xl md:text-7xl lg:text-8xl",
										getColorClass(),
									)}
								>
									:
								</div>

								{/* Minutes */}
								<div className="flex flex-col items-center">
									<div
										className={cn(
											HH_DIGIT,
											"text-7xl md:text-8xl lg:text-9xl",
											getColorClass(),
										)}
									>
										{String(timeLeft.minutes).padStart(
											2,
											"0",
										)}
									</div>
									<div className="mt-4 text-xl text-hh-muted">
										分
									</div>
								</div>

								<div
									className={cn(
										HH_DIGIT,
										"text-6xl md:text-7xl lg:text-8xl",
										getColorClass(),
									)}
								>
									:
								</div>

								{/* Seconds */}
								<div className="flex flex-col items-center">
									<div
										className={cn(
											HH_DIGIT,
											"text-7xl md:text-8xl lg:text-9xl",
											getColorClass(),
										)}
									>
										{String(timeLeft.seconds).padStart(
											2,
											"0",
										)}
									</div>
									<div className="mt-4 text-xl text-hh-muted">
										秒
									</div>
								</div>
							</div>

							{/* Warning messages */}
							{!timeLeft.isNegative && !isPaused && (
								<div className="space-y-2 text-center">
									{timeLeft.days === 0 &&
										timeLeft.hours === 0 &&
										timeLeft.minutes <= 10 && (
											<p className="text-xl font-bold text-hh-orange-d sm:text-3xl">
												⚠️ 即将结束！
											</p>
										)}
									{timeLeft.days === 0 &&
										timeLeft.hours === 0 &&
										timeLeft.minutes <= 1 && (
											<p className="text-lg font-bold text-hh-warn-text sm:text-2xl">
												🚨 最后一分钟！
											</p>
										)}
								</div>
							)}

							{/* Control buttons */}
							<div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:gap-4">
								{!timeLeft.isNegative && (
									<Button
										onClick={handlePauseResume}
										size="lg"
										variant="outline"
										className={cn(
											HH_BTN_GHOST,
											"h-[46px] w-full px-8 text-base sm:w-auto",
										)}
									>
										{isPaused ? (
											<>
												<Play className="size-5" />
												继续
											</>
										) : (
											<>
												<Pause className="size-5" />
												暂停
											</>
										)}
									</Button>
								)}
								<Button
									onClick={handleReset}
									size="lg"
									variant="outline"
									className={cn(
										HH_BTN_GHOST,
										"h-[46px] w-full px-8 text-base sm:w-auto",
									)}
								>
									<RotateCcw className="size-5" />
									重新设置
								</Button>
							</div>
						</div>
					</div>
				)}
			</div>

			<Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
				<DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>设置倒计时时间</DialogTitle>
						<DialogDescription>
							设置倒计时标题与时长
						</DialogDescription>
					</DialogHeader>
					<div className="grid gap-6 py-4">
						<div className="space-y-2">
							<Label
								htmlFor="countdown-title"
								className={HH_FIELD_LABEL}
							>
								倒计时标题
							</Label>
							<Input
								id="countdown-title"
								value={countdownTitle}
								onChange={(e) =>
									setCountdownTitle(e.target.value)
								}
								placeholder="例如：提交作品倒计时"
								className="h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-[15px] text-hh-ink placeholder:text-hh-muted shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15"
							/>
							<div className="grid grid-cols-3 gap-2">
								<Button
									variant="outline"
									onClick={() =>
										setCountdownTitle("组队倒计时")
									}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									组队倒计时
								</Button>
								<Button
									variant="outline"
									onClick={() =>
										setCountdownTitle("提交作品倒计时")
									}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									提交作品
								</Button>
								<Button
									variant="outline"
									onClick={() =>
										setCountdownTitle("投票倒计时")
									}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									投票倒计时
								</Button>
								<Button
									variant="outline"
									onClick={() =>
										setCountdownTitle("路演倒计时")
									}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									路演倒计时
								</Button>
								<Button
									variant="outline"
									onClick={() =>
										setCountdownTitle("休息倒计时")
									}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									休息倒计时
								</Button>
								<Button
									variant="outline"
									onClick={() =>
										setCountdownTitle("开场倒计时")
									}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									开场倒计时
								</Button>
							</div>
						</div>

						<div className="grid grid-cols-3 gap-4">
							<div className="space-y-2">
								<Label
									htmlFor="hours"
									className={HH_FIELD_LABEL}
								>
									小时
								</Label>
								<Input
									id="hours"
									type="number"
									min="0"
									max="23"
									value={hours}
									onChange={(e) => setHours(e.target.value)}
									className={HH_FIELD_INPUT}
								/>
							</div>
							<div className="space-y-2">
								<Label
									htmlFor="minutes"
									className={HH_FIELD_LABEL}
								>
									分钟
								</Label>
								<Input
									id="minutes"
									type="number"
									min="0"
									max="59"
									value={minutes}
									onChange={(e) => setMinutes(e.target.value)}
									className={HH_FIELD_INPUT}
								/>
							</div>
							<div className="space-y-2">
								<Label
									htmlFor="seconds"
									className={HH_FIELD_LABEL}
								>
									秒
								</Label>
								<Input
									id="seconds"
									type="number"
									min="0"
									max="59"
									value={seconds}
									onChange={(e) => setSeconds(e.target.value)}
									className={HH_FIELD_INPUT}
								/>
							</div>
							<p className={cn(HH_FIELD_HELP, "col-span-3")}>
								倒计时按设备时钟走秒，暂停后可继续
							</p>
						</div>

						{/* Quick presets */}
						<div className="space-y-2">
							<Label className={HH_FIELD_LABEL}>快速设置</Label>
							<div className="grid grid-cols-4 gap-2">
								<Button
									variant="outline"
									onClick={() => {
										setHours("0");
										setMinutes("1");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									1分钟
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("0");
										setMinutes("5");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									5分钟
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("0");
										setMinutes("10");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									10分钟
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("0");
										setMinutes("30");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									30分钟
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("1");
										setMinutes("0");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									1小时
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("2");
										setMinutes("0");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									2小时
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("3");
										setMinutes("0");
										setSeconds("0");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									3小时
								</Button>
								<Button
									variant="outline"
									onClick={() => {
										setHours("0");
										setMinutes("0");
										setSeconds("10");
									}}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									10秒
								</Button>
							</div>
						</div>

						<Button
							onClick={handleStart}
							size="lg"
							className={cn(
								HH_BTN_PRIMARY,
								"h-[46px] w-full text-base",
							)}
						>
							<Play className="size-5" />
							开始倒计时
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}

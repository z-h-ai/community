"use client";

import { useCallback } from "react";

/**
 * 网页快照截取（add-event-submission-showcase §9）：屏幕共享接口取一帧。
 * getDisplayMedia 必须在用户点击的同步调用栈内触发；拿到流后挂隐藏 <video>，
 * 等第一帧可用后画到 canvas，立即 stop 所有轨道（任何分支都保证停止）。
 * 用户在浏览器弹窗点取消（NotAllowedError / AbortError）或点浏览器原生
 * 「停止共享」条（track ended）→ 视为取消，静默返回 null；其余错误向上抛
 * （上层 toast.error「截取失败，请重试」）。等待阶段有总超时兜底，超时按失败处理。
 */

export interface ScreenCaptureFrame {
	blob: Blob;
	width: number;
	height: number;
	capturedAt: Date;
}

const MAX_FRAME_WIDTH = 1920;
const JPEG_QUALITY = 0.9;
/** requestVideoFrameCallback 不可用时的兜底等待（ms） */
const FIRST_FRAME_FALLBACK_DELAY_MS = 120;
/** 取流成功后的等待总预算（metadata + play + 首帧）：超时按失败处理 */
const CAPTURE_WAIT_TIMEOUT_MS = 8000;

function stopAllTracks(stream: MediaStream) {
	for (const track of stream.getTracks()) {
		track.stop();
	}
}

/** 给等待链挂总超时；超时按失败抛错（finally 里保证轨道停止） */
function withWaitTimeout<T>(work: Promise<T>): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = window.setTimeout(() => {
			reject(new Error("截取超时，请重试"));
		}, CAPTURE_WAIT_TIMEOUT_MS);
		work.then(
			(value) => {
				window.clearTimeout(timer);
				resolve(value);
			},
			(error) => {
				window.clearTimeout(timer);
				reject(
					error instanceof Error ? error : new Error(String(error)),
				);
			},
		);
	});
}

/** 浏览器弹窗的取消类错误：NotAllowedError（拒绝授权）/ AbortError（弹窗关闭） */
function isDisplayMediaCancellation(error: unknown): boolean {
	const name = error instanceof Error ? error.name : "";
	return name === "NotAllowedError" || name === "AbortError";
}

interface DrawnFrame {
	blob: Blob;
	width: number;
	height: number;
}

function drawFrame(video: HTMLVideoElement): Promise<DrawnFrame> {
	const sourceWidth = video.videoWidth;
	const sourceHeight = video.videoHeight;
	// 等比例缩放到不超过 1920 宽（design §9：控制导出体积）
	const scale =
		sourceWidth > MAX_FRAME_WIDTH ? MAX_FRAME_WIDTH / sourceWidth : 1;
	const width = Math.max(1, Math.round(sourceWidth * scale));
	const height = Math.max(1, Math.round(sourceHeight * scale));

	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) {
		return Promise.reject(new Error("无法创建画布上下文"));
	}
	context.drawImage(video, 0, 0, width, height);

	return new Promise<DrawnFrame>((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (blob) {
					resolve({ blob, width, height });
					return;
				}
				// 少数浏览器对 image/jpeg 导出返回 null：回退 PNG
				canvas.toBlob((fallback) => {
					if (fallback) {
						resolve({ blob: fallback, width, height });
					} else {
						reject(new Error("无法导出快照图片"));
					}
				}, "image/png");
			},
			"image/jpeg",
			JPEG_QUALITY,
		);
	});
}

export function useScreenCapture() {
	const captureScreenFrame =
		useCallback(async (): Promise<ScreenCaptureFrame | null> => {
			const mediaDevices = navigator.mediaDevices;
			if (typeof mediaDevices?.getDisplayMedia !== "function") {
				return null;
			}

			// 关键：getDisplayMedia 不能出现在任何 await 之后，否则丢失用户
			// 手势，浏览器会直接拒绝（design §9「必须由用户手势触发」）。
			const streamPromise = mediaDevices.getDisplayMedia({
				video: { frameRate: 1 },
				audio: false,
			});

			let stream: MediaStream;
			try {
				stream = await streamPromise;
			} catch (error) {
				// 用户在浏览器选择弹窗点了取消（NotAllowedError / AbortError）：
				// 不报错、不弹提示，静默返回（spec 场景「提交者取消浏览器弹窗」）。
				// 其余错误（设备占用、接口异常等）向上抛，由上层提示失败。
				if (isDisplayMediaCancellation(error)) {
					return null;
				}
				throw error;
			}

			const video = document.createElement("video");
			video.muted = true;
			video.playsInline = true;
			video.style.display = "none";
			video.srcObject = stream;
			document.body.appendChild(video);

			// 用户点浏览器原生「停止共享」条 → track ended：视为取消，
			// 打断等待链并静默返回 null（与弹窗取消同口径，不报错）
			let shareEnded = false;
			const videoTrack = stream.getVideoTracks()[0];
			const endedPromise = new Promise<never>((_, reject) => {
				if (!videoTrack) return;
				videoTrack.onended = () => {
					shareEnded = true;
					reject(new Error("屏幕共享已被用户停止"));
				};
			});
			// race 已决后 ended 才触发时避免 unhandled rejection
			endedPromise.catch(() => {});

			try {
				const frame = await Promise.race([
					withWaitTimeout(
						(async () => {
							await new Promise<void>((resolve, reject) => {
								if (video.readyState >= 1) {
									resolve();
									return;
								}
								video.onloadedmetadata = () => resolve();
								video.onerror = () =>
									reject(new Error("无法读取屏幕共享画面"));
							});
							await video.play();

							// 等第一帧真正可用再绘制，避免画到黑帧
							await new Promise<void>((resolve) => {
								const withFrameCallback =
									video as HTMLVideoElement & {
										requestVideoFrameCallback?: (
											callback: () => void,
										) => number;
									};
								if (
									typeof withFrameCallback.requestVideoFrameCallback ===
									"function"
								) {
									withFrameCallback.requestVideoFrameCallback(
										() => resolve(),
									);
								} else {
									window.setTimeout(
										resolve,
										FIRST_FRAME_FALLBACK_DELAY_MS,
									);
								}
							});

							return drawFrame(video);
						})(),
					),
					endedPromise,
				]);
				return {
					blob: frame.blob,
					width: frame.width,
					height: frame.height,
					capturedAt: new Date(),
				};
			} catch (error) {
				if (shareEnded) {
					return null;
				}
				throw error;
			} finally {
				// 任何分支（含超时/中途出错）都立刻停止所有轨道，只保留这一帧
				if (videoTrack) {
					videoTrack.onended = null;
				}
				stopAllTracks(stream);
				video.srcObject = null;
				video.remove();
			}
		}, []);

	return { captureScreenFrame };
}

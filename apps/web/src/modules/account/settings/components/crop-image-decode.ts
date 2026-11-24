import { toast } from "sonner";

/**
 * DEF-ACCOUNT-008（B3）：HEIC 伪裁剪静默收口——裁剪链路共享反馈口径与
 * 解码状态机。
 *
 * 缺陷形态：源图不可解码（HEIC 在 Chromium/微信内核；或文件类型被
 * dropzone 静默拒绝）时，裁剪产物为空/动作为零——用户「点了没反应」或
 * 传了张空白图。头像链路（UserAvatarUpload.onCrop null 分支）已明确报错，
 * 本模块把该口径抽成共享常量供三处上传口（头像/组织 logo/组织封面）
 * 复用，并给 CropImageDialog 提供确定性的解码等待状态机：
 *  - 已解码 → 直接裁剪（快路径零变化）；
 *  - 已判加载失败（cropperjs onerror → stop() 置 image=null）→ 立即
 *    失败，不再等原 3s 超时，错误立刻透出；
 *  - 慢解码（iOS Safari 大 HEIC 可解码）→ 等待至多 deadlineMs 后正常
 *    裁剪，修掉原 3s race 对可解码图的误报；
 *  - 超时仍未就绪 → 失败，由 onCrop(null) 的明确报错兜底。
 */

/** 源图不可解码（如 HEIC 在不支持内核）时的统一用户文案 */
export const UNPARSABLE_IMAGE_MESSAGE =
	"图片格式无法解析，请换用 JPG 或 PNG 格式";

/** 组织 logo/封面仅收 JPG/PNG（HEIC 在多数桌面内核不可解码，不放宽 accept） */
export const UNSUPPORTED_IMAGE_MESSAGE_JPG_PNG =
	"仅支持 JPG 或 PNG 格式图片，请先在相册中转为 JPG/PNG 再上传";

/** 头像链路 accept 放行 HEIC/HEIF（iOS Safari 可解码），拒绝文案同步口径 */
export const UNSUPPORTED_IMAGE_MESSAGE_AVATAR =
	"仅支持 JPG、PNG 或 HEIC 格式图片";

export interface CropDecodeProbe {
	/** 源图是否已完成解码、可安全出画布 */
	isDecoded: () => boolean;
	/** 源图是否已确定加载失败（不可再等待） */
	hasFailed: () => boolean;
	/** 最长等待毫秒（慢解码上限，默认 5s） */
	deadlineMs?: number;
	/** 轮询间隔毫秒（默认 100ms） */
	pollIntervalMs?: number;
}

/**
 * 裁剪源图解码等待状态机。返回 true 表示已解码可裁剪；false 表示
 * 确定失败或超时（调用方走 null → 明确报错分支）。
 */
export const waitForCropDecode = ({
	isDecoded,
	hasFailed,
	deadlineMs = 5000,
	pollIntervalMs = 100,
}: CropDecodeProbe): Promise<boolean> =>
	new Promise<boolean>((resolve) => {
		const startedAt = Date.now();
		const poll = () => {
			if (isDecoded()) {
				resolve(true);
				return;
			}
			if (hasFailed() || Date.now() - startedAt >= deadlineMs) {
				resolve(false);
				return;
			}
			setTimeout(poll, pollIntervalMs);
		};
		poll();
	});

/** 裁剪产物为空（源图不可解码）时的统一用户反馈（三处上传口同口径） */
export const reportUnparsableCropImage = (): void => {
	toast.error(UNPARSABLE_IMAGE_MESSAGE);
};

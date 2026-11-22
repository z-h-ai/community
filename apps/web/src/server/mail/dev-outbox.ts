import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * T-ADMIN-V32-01 AD-3：dev 邮件捕获 provider（apps 侧，packages/lib-server/src/mail/**
 * 为红线不可改，此文件为白名单内新增 dev provider）。
 *
 * 判定口径与 packages/lib-server/src/mail/provider.ts 的 dev 分支完全一致：
 * 非 production 且未显式 ENABLE_EMAIL_IN_DEV=true 时，不触发外部 provider
 * （Plunk），改把邮件载荷写入本地 outbox 文件供 QA 检查；配置为真实发送时
 * 本模块完全旁路，行为不变。
 */
export function isDevEmailCapture(): boolean {
	return (
		process.env.NODE_ENV !== "production" &&
		process.env.ENABLE_EMAIL_IN_DEV !== "true"
	);
}

export interface DevOutboxEntry {
	to: string;
	subject: string;
	campaignId: string;
	jobId: string;
	templateId: string;
	locale?: string;
	context?: Record<string, unknown>;
	capturedAt: string;
}

/**
 * 把一封 dev 捕获邮件写入 .data/outbox/<ts>-<jobId>.json（文件内容不含渲染
 * HTML——渲染发生在 packages 的 sendEmail 内；此处落 QA 可核对的路由元数据）。
 * 写文件失败不阻断发送主链路，仅 console.error 留痕。
 */
export async function writeDevOutbox(entry: DevOutboxEntry): Promise<string> {
	const dir = join(process.cwd(), ".data", "outbox");
	const file = join(dir, `${Date.now()}-${entry.jobId}.json`);
	try {
		await mkdir(dir, { recursive: true });
		await writeFile(file, `${JSON.stringify(entry, null, 2)}\n`, "utf8");
		return file;
	} catch (error) {
		console.error("[dev-outbox] failed to write capture file:", error);
		return "";
	}
}

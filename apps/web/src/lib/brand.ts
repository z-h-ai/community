import { getBaseUrl } from "@community/lib-shared/utils";

/**
 * 花火品牌与站点 URL 基座（工单 T-SHELL-V32-04 SEOS-1/2）
 *
 * - 品牌词：原 root metadata 引 packages/config appName（"智回"）——packages/**
 *   禁改红线，品牌词改在 apps/web 侧 env 化（NEXT_PUBLIC_APP_NAME 兜底花火品牌词）。
 * - 站点 URL：复用 lib-shared getBaseUrl（NEXT_PUBLIC_SITE_URL 优先 → VERCEL_URL →
 *   localhost 兜底），与 auth baseURL 同源，不硬编码域名（原 og:url 硬编码
 *   z-h-ai.com 导致公网分享输出错误域）。
 */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "花火 COLLECTIVE";

export const SITE_URL = getBaseUrl();

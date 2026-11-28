import { pickSafeRedirectPath } from "@/lib/safe-redirect-path";
import { useSearchParams } from "next/navigation";

export interface UseSafeRedirectTargetOptions {
	/** 参数缺失或不合法时的回落目标：各页面自己的默认落点 */
	fallback: string;
	/** 依次尝试的参数名（取第一个安全值），默认 ["redirectTo"] */
	paramNames?: readonly string[];
}

const DEFAULT_PARAM_NAMES = ["redirectTo"] as const;

/**
 * 读取 URL 上的回跳参数并做站内白名单校验（TEAM-QR-01 安全跟进）。
 *
 * 登录 / 绑定手机 / 两因子 / 注册 / 引导 / 创建作品这些页面，登录或提交成功后
 * 都会 router.replace(redirectTo)。此前各表单直接把 URL 参数交给路由：匿名访客
 * 打开 /auth/login?redirectTo=https://evil.example，输完验证码或密码即被带离本站。
 * 这里是统一读取口——返回值已经过校验，调用方拿到的字符串可以原样交给
 * router.replace / router.push（校验规则见 lib/safe-redirect-path.ts，与 proxy 共用）。
 *
 * 规则：按 paramNames 顺序取第一个「以单个 / 开头的站内相对路径」；其余形态
 * （绝对地址、//host、/\host、反斜杠、控制字符、不以 / 开头）视同未传，回落
 * 调用方自己的默认落点，与该参数缺失时的行为完全一致。
 */
export function useSafeRedirectTarget(
	options: UseSafeRedirectTargetOptions,
): string {
	const searchParams = useSearchParams();
	const paramNames = options.paramNames ?? DEFAULT_PARAM_NAMES;
	return pickSafeRedirectPath(
		paramNames.map((name) => searchParams.get(name)),
		options.fallback,
	);
}

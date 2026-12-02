import { db } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";

/**
 * 微信跨端识别（WX-LAUNCH-01）。
 *
 * 电脑扫码走网站应用（provider wechat-pc），微信内授权走服务号（provider
 * wechat-mobile），better-auth 按「providerId + accountId」找老用户，两边对不上；
 * 按邮箱找也找不到——并入原账号后，原账号的邮箱不是微信的占位邮箱。结果是：
 * 一个人在电脑上扫码、验证手机号、并入原账号之后，换到微信里再登录会被当成
 * 新用户，又要验证一次短信。
 *
 * 两套应用绑在同一个微信开放平台账号下时，同一个微信人的 unionid 相同
 * （wechat-oauth-plugin.ts 把它作为 accountId）。这里按 accountId 反查另一个
 * provider 名下已经绑定过的用户，把该用户的邮箱交给 better-auth：它按邮箱找到
 * 用户后，会把当前 provider 的账号行关联过去（wechat-pc / wechat-mobile 在
 * trustedProviders 里），不再新建用户。
 *
 * 安全性：accountId 来自微信服务端刚签发的 access_token 换回的用户资料，
 * 不是请求方给的；unionid 相同即同一个微信人，关联到他已经绑定的账号是正确的。
 */
export const WECHAT_OAUTH_PROVIDER_IDS = [
	"wechat-pc",
	"wechat-mobile",
] as const;

export async function findLinkedWeChatUserEmail(
	accountId: string | null | undefined,
): Promise<string | null> {
	const id = typeof accountId === "string" ? accountId.trim() : "";
	if (!id) {
		return null;
	}
	try {
		const linked = await db.account.findFirst({
			where: {
				accountId: id,
				providerId: { in: [...WECHAT_OAUTH_PROVIDER_IDS] },
			},
			select: { user: { select: { email: true } } },
		});
		const email = linked?.user?.email;
		return typeof email === "string" && email ? email : null;
	} catch (error) {
		// 查不到就退回原行为（按占位邮箱找 / 新建临时账号），不能让登录中断
		logger.warn("[WECHAT_AUTH] cross-provider link lookup failed:", error);
		return null;
	}
}

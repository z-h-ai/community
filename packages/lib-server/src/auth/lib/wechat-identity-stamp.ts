import { db } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";

/**
 * 微信账号创建时的身份标记（WX-AUTH-01）。
 *
 * 背景：databaseHooks.account.create.before 原先承担「按 unionId 自动合并账号」——
 * 发现别的用户已有相同 wechatUnionId 时，把正在创建的账号行改指到那个用户
 * （直接改 account.userId；better-auth 随后用同一个对象落库，所以改写真实生效），
 * 再把原 userId 塞进 context，由 after 钩子 setTimeout 延迟 1 秒 db.user.delete。
 * 两条路径都会误伤真实数据：
 *  - 绑定路径：被删的是「当前登录的真实用户」，会话 / 组织成员 / 报名 / 订单
 *    全部级联消失；
 *  - 登录路径：刚建好的用户被删，而新签发的会话正属于它，用户以「已删除的
 *    幽灵」身份留在站内（cookie cache 期内不查库）。
 * 而且从没校验过「重复的那个」是不是新用户 / 空用户 / 当前会话用户。
 *
 * 现在 this hook 只做一件事：微信账号行创建时，给「该账号所属的用户」补上缺失
 * 的微信身份字段。不改指账号、不删除用户、也不去查别的用户——防重复账号的
 * 「手机号桥接 / 合并」是另一套设计，不在这里做。
 *
 * 调用时机（better-auth 1.4.18）：三条创建账号行的路径都经 createWithHooks →
 * before(data, context)：注册即建号 createOAuthUser、登录时的隐式关联
 * linkAccount、绑定 /oauth2/link 回调。本项目 Prisma adapter 没有开启
 * transaction（prismaAdapter 未传 transaction），工厂回落到
 * createAsIsTransaction，用户行在此之前已自动提交，能被独立连接读到。
 */

const WECHAT_PROVIDER_PREFIX = "wechat-";

/**
 * 服务号 provider。
 * user.wechatOpenId 是 JSAPI 支付的付款人 openid（events/orders.ts 与
 * payments/lib/wechat-prepare.ts 直接拿它下单），必须是服务号应用下的 openid；
 * 网站应用（wechat-pc）的 openid 属于另一个 appid，写进去 JSAPI 会失败。
 */
const WECHAT_SERVICE_ACCOUNT_PROVIDER_ID = "wechat-mobile";

/** better-auth 传给 account.create.before 的账号行（仅列本模块读取的字段） */
export interface WeChatAccountInput {
	providerId?: string | null;
	/** 微信账号标识；wechat-oauth-plugin 把它固定为 unionid */
	accountId?: string | null;
	userId?: string | null;
	/** 微信 openid。better-auth 1.4.18 不传此字段，见 resolveWeChatIdentityStamp */
	openid?: string | null;
	wechatOpenId?: string | null;
}

export interface WeChatIdentityTarget {
	id: string;
	wechatUnionId?: string | null;
	wechatOpenId?: string | null;
}

/** 需要写到用户上的字段；空对象表示无需写入 */
export interface WeChatIdentityStamp {
	wechatUnionId?: string;
	wechatOpenId?: string;
}

const clean = (value: string | null | undefined): string =>
	typeof value === "string" ? value.trim() : "";

export function isWeChatAccount(account: {
	providerId?: string | null;
}): boolean {
	return (
		typeof account?.providerId === "string" &&
		account.providerId.startsWith(WECHAT_PROVIDER_PREFIX)
	);
}

/**
 * 纯策略：这条账号行应该给用户补哪些微信身份字段。
 *
 * 规则：
 *  - 只处理微信 provider 的账号行；
 *  - 只标记该账号所属的用户（account.userId 必须等于 user.id）；
 *  - 只补空缺字段，绝不覆盖已有值。
 *
 * 关于 wechatOpenId：better-auth 1.4.18 创建账号行时只拷贝一组固定字段
 * （accessToken / refreshToken / idToken / 过期时间 / scope / providerId /
 * accountId），openid 并不在其中——微信的 openid 只以 `openid:<值>` 的形式被
 * 本项目的 token 代理塞在 scope 字符串里。所以这里只认账号行上显式的
 * openid 字段，且仅限服务号 provider；不从 scope 里解析，以免把别的作用域
 * 片段误当成付款人 openid 写进支付链路。在当前库版本下这个分支不会被触发。
 */
export function resolveWeChatIdentityStamp(
	account: WeChatAccountInput,
	user: WeChatIdentityTarget,
): WeChatIdentityStamp {
	if (!isWeChatAccount(account) || !account.userId) {
		return {};
	}
	// 只标记账号所属的用户；传入别的用户一律不写
	if (account.userId !== user.id) {
		return {};
	}

	const stamp: WeChatIdentityStamp = {};

	const unionId = clean(account.accountId);
	if (unionId && !clean(user.wechatUnionId)) {
		stamp.wechatUnionId = unionId;
	}

	if (account.providerId === WECHAT_SERVICE_ACCOUNT_PROVIDER_ID) {
		const openId = clean(account.openid ?? account.wechatOpenId);
		if (openId && !clean(user.wechatOpenId)) {
			stamp.wechatOpenId = openId;
		}
	}

	return stamp;
}

/**
 * better-auth `databaseHooks.account.create.before` 入口。
 *
 * 不返回值，也不修改入参 account：账号行按 better-auth 原本的 userId 落库。
 * 任何异常都吞掉并记日志——标记只是附带的身份信息，抛出会让账号行创建失败，
 * 等于把登录 / 绑定整个打断。
 */
export const stampWeChatIdentityOnAccountCreate = async (
	account: WeChatAccountInput,
): Promise<void> => {
	if (!isWeChatAccount(account) || !account.userId) {
		return;
	}
	const userId = account.userId;
	try {
		const user = await db.user.findUnique({
			where: { id: userId },
			select: { id: true, wechatUnionId: true, wechatOpenId: true },
		});
		if (!user) {
			return;
		}
		const stamp = resolveWeChatIdentityStamp(account, user);
		if (Object.keys(stamp).length === 0) {
			return;
		}
		await db.user.update({ where: { id: userId }, data: stamp });
	} catch (error) {
		logger.warn(
			`[WECHAT_AUTH] Failed to stamp wechat identity on user ${userId}:`,
			error,
		);
	}
};

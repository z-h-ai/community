import { db } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";
import {
	WECHAT_PLACEHOLDER_EMAIL_SUFFIX,
	isWeChatPlaceholderEmail,
} from "@community/lib-shared/auth/wechat-placeholder";
import { Prisma } from "@prisma/client";

/**
 * 微信首次登录的「临时账号」并入原账号（WX-LAUNCH-01）。
 *
 * 背景：better-auth 的 OAuth 回调对没绑定过的微信身份一律新建用户——邮箱是
 * `<hash>@wechat.app`、没有手机号，下称「临时账号」，随后被送到 /auth/bind-phone
 * 绑手机号。如果这个手机号已经有账号（现场绝大多数人都是手机号注册的），原生
 * 流程只会报「手机号已被使用」，微信账号和原账号从此是两个用户。
 *
 * 现在的做法：绑定接口先用原生「验证码登录」校验验证码并给原账号签发会话，
 * 再调用这里的 mergeWeChatPlaceholderInto 把临时账号并入原账号：
 *  - 临时账号名下的微信账号行改指到原账号；
 *  - 原账号缺 wechatUnionId 时补上；
 *  - 删除临时账号及其会话。
 * 之后同一个微信再登录，直接进原账号。
 *
 * 为什么必须先查「名下有没有业务数据」再删：user 的外键几乎全是
 * ON DELETE CASCADE（project、event_registration、event_order……），临时账号
 * 一旦有过业务数据，直接删用户行就会把这些数据一起删掉。正常流程下临时账号
 * 离不开绑定页、不会有数据；出现数据一律拒绝合并，由调用方给出退路。
 */

/** 占位邮箱判定在 lib-shared，客户端绑定页用的是同一份 */
export { isWeChatPlaceholderEmail, WECHAT_PLACEHOLDER_EMAIL_SUFFIX };

const WECHAT_PROVIDER_PREFIX = "wechat-";

type Tx = Prisma.TransactionClient;

export interface WeChatPlaceholderUser {
	email: string;
	phoneNumber: string | null;
}

export interface WeChatPlaceholderAccount {
	providerId: string;
	accountId: string;
}

export type WeChatPlaceholderRejectionCode =
	| "NOT_PLACEHOLDER"
	| "PLACEHOLDER_HAS_PHONE"
	| "PLACEHOLDER_HAS_NO_WECHAT_ACCOUNT"
	| "PLACEHOLDER_HAS_OTHER_LOGIN_METHODS";

export type WeChatPlaceholderAssessment =
	| { ok: true }
	| { ok: false; code: WeChatPlaceholderRejectionCode };

/**
 * 纯策略：这个登录用户是不是「可以并入别的账号」的微信临时账号。
 *
 * 四个条件缺一不可：占位邮箱、没有手机号、至少有一个微信账号行、除微信外没有
 * 别的登录方式（有密码 / 邮箱的账号是真实账号，不能当临时账号删）。
 */
export function assessWeChatPlaceholder(
	user: WeChatPlaceholderUser,
	accounts: ReadonlyArray<WeChatPlaceholderAccount>,
): WeChatPlaceholderAssessment {
	if (!isWeChatPlaceholderEmail(user.email)) {
		return { ok: false, code: "NOT_PLACEHOLDER" };
	}
	if (user.phoneNumber) {
		return { ok: false, code: "PLACEHOLDER_HAS_PHONE" };
	}
	if (
		!accounts.some((account) =>
			account.providerId.startsWith(WECHAT_PROVIDER_PREFIX),
		)
	) {
		return { ok: false, code: "PLACEHOLDER_HAS_NO_WECHAT_ACCOUNT" };
	}
	if (
		accounts.some(
			(account) => !account.providerId.startsWith(WECHAT_PROVIDER_PREFIX),
		)
	) {
		return { ok: false, code: "PLACEHOLDER_HAS_OTHER_LOGIN_METHODS" };
	}
	return { ok: true };
}

export interface WeChatPlaceholderProfile {
	name: string | null;
	image: string | null;
}

export interface WeChatTargetProfile {
	name: string | null;
	image: string | null;
}

/**
 * HH-ITER-R1-A6：手机号验证注册的默认名（auth.ts getTempName）——
 * 「用户」+ 手机号后 4 位。这是系统代起的占位名，不是用户自己起的名字。
 */
const PHONE_SIGNUP_DEFAULT_NAME_PATTERN = /^用户\d{4}$/;

/**
 * 纯策略（HH-ITER-R1-A6）：目标账号的 name 是不是「占位名」——合并时可以
 * 被临时账号的微信昵称覆盖。三种占位来源：
 *  - 空 / 纯空白；
 *  - 与临时账号占位邮箱的本地部分同源生成的默认名；
 *  - 手机号验证注册的默认名（`用户1234`，auth.ts getTempName 同源格式）。
 *
 * 现场主路径是「手机号先注册（名字被置为用户1234）→ 再扫码合并」，不把
 * 该默认名当占位的话，微信昵称永远迁移不过去。用户主动起过名的账号
 * （任何非上述模式的字符串）不覆盖。
 */
export function isWeChatPlaceholderUserName(
	name: string | null | undefined,
	placeholderEmail: string | null | undefined,
): boolean {
	const trimmed = (name ?? "").trim();
	if (!trimmed) {
		return true;
	}
	const emailLocal = placeholderEmail?.split("@")[0]?.trim().toLowerCase();
	if (emailLocal && trimmed.toLowerCase() === emailLocal) {
		return true;
	}
	return PHONE_SIGNUP_DEFAULT_NAME_PATTERN.test(trimmed);
}

/**
 * 纯策略（HH-ITER-R1-A6）：合并时临时账号资料怎么迁移到目标账号。
 *
 * 目标账号是占位名 → 把临时账号的微信昵称/头像迁移过去（临时账号侧有值
 * 才带上对应字段）；目标账号已有真实名 → 返回 null，一个字段都不覆盖，
 * name 与 image 绑定同一判定，避免出现「占了别人昵称却留着占位头像」的
 * 半迁移状态。
 */
export function resolveWeChatProfileMigration(
	target: WeChatTargetProfile,
	placeholder: WeChatPlaceholderProfile,
	placeholderEmail: string | null | undefined,
): { name?: string; image?: string } | null {
	if (!isWeChatPlaceholderUserName(target.name, placeholderEmail)) {
		return null;
	}
	const data: { name?: string; image?: string } = {};
	if (placeholder.name?.trim()) {
		data.name = placeholder.name;
	}
	if (placeholder.image?.trim()) {
		data.image = placeholder.image;
	}
	return Object.keys(data).length > 0 ? data : null;
}

export type WeChatMergeErrorCode =
	| WeChatPlaceholderRejectionCode
	| "SAME_ACCOUNT"
	| "PLACEHOLDER_GONE"
	| "TARGET_NOT_FOUND"
	| "PLACEHOLDER_HAS_DATA";

export class WeChatMergeError extends Error {
	readonly code: WeChatMergeErrorCode;

	constructor(code: WeChatMergeErrorCode, detail?: string) {
		super(`[WECHAT_MERGE] ${code}${detail ? `: ${detail}` : ""}`);
		this.name = "WeChatMergeError";
		this.code = code;
	}
}

export interface UserReference {
	table: string;
	column: string;
}

/**
 * 引用 user(id) 的外键列里，随合并显式处理、不算业务数据的表：
 *  - account / session：登录身份与会话本身；
 *  - notification_preference / user_email_preference：首次访问通知设置等只读接口
 *    就可能自动生成的默认偏好行，不含业务数据，合并时显式删除（后者无 ON DELETE CASCADE）。
 */
const MERGE_OWNED_REFERENCES: ReadonlySet<string> = new Set([
	"account.userId",
	"session.userId",
	"notification_preference.userId",
	"user_email_preference.userId",
]);

/**
 * 数据库里所有引用 user(id) 的外键列（业务表清单从数据库目录读，新增表自动覆盖）。
 * 标识符来自系统目录，不是用户输入。
 */
export async function listUserReferences(tx: Tx): Promise<UserReference[]> {
	const rows = await tx.$queryRaw<UserReference[]>`
		SELECT child.relname AS "table", att.attname AS "column"
		FROM pg_constraint c
		JOIN pg_class child ON child.oid = c.conrelid
		JOIN pg_attribute att
			ON att.attrelid = c.conrelid AND att.attnum = ANY (c.conkey)
		WHERE c.contype = 'f' AND c.confrelid = '"user"'::regclass`;
	return (rows ?? []).filter(
		(reference) =>
			!MERGE_OWNED_REFERENCES.has(
				`${reference.table}.${reference.column}`,
			),
	);
}

/** 标识符来自数据库目录（不是用户输入），按 SQL 规则加双引号，内部的引号翻倍 */
const quoteIdentifier = (identifier: string): string =>
	`"${identifier.replaceAll('"', '""')}"`;

/**
 * 该用户在业务表里的第一处引用（表名.列名），没有则返回 null。
 * 所有外键列拼成一条 UNION ALL 查询，一次往返。
 */
export async function findFirstUserReference(
	tx: Tx,
	userId: string,
	references: ReadonlyArray<UserReference>,
): Promise<UserReference | null> {
	if (references.length === 0) {
		return null;
	}
	const branches = references.map((reference) => {
		const label = `${reference.table}.${reference.column}`;
		return Prisma.sql`(SELECT CAST(${label} AS text) AS "ref"
			FROM ${Prisma.raw(quoteIdentifier(reference.table))}
			WHERE ${Prisma.raw(quoteIdentifier(reference.column))} = ${userId}
			LIMIT 1)`;
	});
	const rows = await tx.$queryRaw<Array<{ ref: string }>>`
		SELECT "ref" FROM (${Prisma.join(branches, " UNION ALL ")}) "refs"
		LIMIT 1`;
	if (!rows || rows.length === 0) {
		return null;
	}
	const separator = rows[0].ref.indexOf(".");
	return {
		table: rows[0].ref.slice(0, separator),
		column: rows[0].ref.slice(separator + 1),
	};
}

/** 原账号缺 wechatUnionId 时补上微信账号行的标识（插件把它固定为 unionid） */
async function stampUnionId(
	tx: Tx,
	targetUserId: string,
	accounts: ReadonlyArray<WeChatPlaceholderAccount>,
): Promise<void> {
	const unionId = accounts.find((account) => account.accountId)?.accountId;
	if (!unionId) {
		return;
	}
	const target = await tx.user.findUnique({
		where: { id: targetUserId },
		select: { wechatUnionId: true },
	});
	if (target?.wechatUnionId) {
		return;
	}
	await tx.user.update({
		where: { id: targetUserId },
		data: { wechatUnionId: unionId },
	});
}

export interface MergeWeChatPlaceholderResult {
	/** 改指到原账号的微信账号行数 */
	movedAccounts: number;
	/**
	 * 是否把临时账号的微信昵称/头像迁移到了目标账号（HH-ITER-R1-A6，
	 * 目标账号为占位名时才迁移）。
	 */
	profileMigrated: boolean;
}

/**
 * 把微信临时账号 placeholderId 并入 targetUserId，整段在一个事务里完成。
 *
 * 两行用户按 id 排序加 FOR UPDATE 行锁：同一个临时账号被并发合并两次时，
 * 后到的那个在锁释放后读不到临时账号，以 PLACEHOLDER_GONE 失败；所有前置条件
 * （仍是临时账号、原账号存在、名下无业务数据）都在锁后重读，不信任调用方
 * 在事务外看到的状态。
 */
export async function mergeWeChatPlaceholderInto(params: {
	placeholderId: string;
	targetUserId: string;
}): Promise<MergeWeChatPlaceholderResult> {
	const { placeholderId, targetUserId } = params;
	if (!placeholderId || !targetUserId || placeholderId === targetUserId) {
		throw new WeChatMergeError("SAME_ACCOUNT");
	}

	return db.$transaction(
		async (tx) => {
			const rows = await tx.$queryRaw<
				Array<{
					id: string;
					email: string;
					phoneNumber: string | null;
					name: string | null;
					image: string | null;
				}>
			>`
				SELECT "id", "email", "phoneNumber", "name", "image"
				FROM "user"
				WHERE "id" IN (${placeholderId}, ${targetUserId})
				ORDER BY "id"
				FOR UPDATE`;
			const placeholder = rows.find((row) => row.id === placeholderId);
			const target = rows.find((row) => row.id === targetUserId);
			if (!placeholder) {
				throw new WeChatMergeError("PLACEHOLDER_GONE");
			}
			if (!target) {
				throw new WeChatMergeError("TARGET_NOT_FOUND");
			}

			const accounts = await tx.account.findMany({
				where: { userId: placeholderId },
				select: { providerId: true, accountId: true },
			});
			const assessment = assessWeChatPlaceholder(placeholder, accounts);
			if (!assessment.ok) {
				throw new WeChatMergeError(assessment.code);
			}

			const references = await listUserReferences(tx);
			const conflict = await findFirstUserReference(
				tx,
				placeholderId,
				references,
			);
			if (conflict) {
				throw new WeChatMergeError(
					"PLACEHOLDER_HAS_DATA",
					`${conflict.table}.${conflict.column}`,
				);
			}

			const moved = await tx.account.updateMany({
				where: {
					userId: placeholderId,
					providerId: { startsWith: WECHAT_PROVIDER_PREFIX },
				},
				data: { userId: targetUserId },
			});
			await stampUnionId(tx, targetUserId, accounts);
			// HH-ITER-R1-A6：临时账号的微信昵称/头像删号即永久丢失，而它往往是
			// 目标账号唯一的真实资料来源（手机号注册的目标账号名是「用户1234」
			// 这类占位名）。在改指之后、删号之前迁移；目标账号已有真实名则不覆盖。
			const profileMigration = resolveWeChatProfileMigration(
				target,
				placeholder,
				placeholder.email,
			);
			if (profileMigration) {
				await tx.user.update({
					where: { id: targetUserId },
					data: profileMigration,
				});
			}
			await tx.notificationPreference.deleteMany({
				where: { userId: placeholderId },
			});
			await tx.userEmailPreference.deleteMany({
				where: { userId: placeholderId },
			});
			await tx.session.deleteMany({ where: { userId: placeholderId } });
			await tx.account.deleteMany({ where: { userId: placeholderId } });
			await tx.user.delete({ where: { id: placeholderId } });

			logger.info(
				`[WECHAT_AUTH] merged placeholder user into existing account: ${moved.count} wechat account(s) moved, profileMigrated=${Boolean(profileMigration)}`,
			);
			return {
				movedAccounts: moved.count,
				profileMigrated: Boolean(profileMigration),
			};
		},
		{ timeout: 15_000 },
	);
}

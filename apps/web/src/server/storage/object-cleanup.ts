/**
 * 存储对象引用解析与删除工具（DEF-SHELL-002 B3）。
 *
 * 删除链此前只清 DB 行不触对象存储，对象存储遗留孤儿文件只增不减
 * （FINAL-REPORT §五 DEP-4）。本模块统一三件事：
 *
 * 1. 把 DB 里落库的引用值（S3 绝对 URL / local driver 同源相对路径 / 裸
 *    storage path）还原为 bucket 内 storage path，供删除与属主比对共用；
 * 2. 按 driver 分支删除对象（S3 → deleteFileFromS3，local → deleteLocalUpload），
 *    供 uploads DELETE 端点与删除链后置清理共用；
 * 3. 查出一个对象还被哪些记录引用（findStorageObjectReferences）。引用值是
 *    客户端可写字段，自己伪造的引用不能当属主证明，也不能因为挂在待删记录上
 *    就把别人还在用的对象删掉——删除作品、通用删除端点、活动照片原图清理
 *    三条通道都以这份引用清单为准。
 *
 * 仅当引用值指向本站托管的存储对象（local 回读路由 / 已配置的存储 endpoint /
 * 裸 storage path）时才视为受管对象；外部链接（GitHub、飞书文档等）一律不删。
 */
import { config } from "@community/config";
import { db } from "@community/lib-server/database/prisma";
import { deleteFileFromS3 } from "@community/lib-server/storage";
import { Prisma } from "@prisma/client";
import { deleteLocalUpload, resolveUploadDriver } from "./local-storage";

// local driver 公开回读路由前缀（与 local-storage.ts localUploadUrl 对齐）
export const LOCAL_UPLOAD_PATH_MARKER = "/api/uploads/file/";

// 与 uploads.ts buildPublicUrl 同源的候选 endpoint，用于判定绝对 URL 是否
// 指向本站托管的对象存储
const managedUrlHosts = new Set<string>();
for (const candidate of [
	config.storage.endpoints.public,
	process.env.NEXT_PUBLIC_S3_ENDPOINT,
	process.env.S3_PUBLIC_ENDPOINT,
	process.env.S3_ENDPOINT,
]) {
	const trimmed = candidate?.trim();
	if (!trimmed) {
		continue;
	}
	try {
		managedUrlHosts.add(new URL(trimmed).host.toLowerCase());
	} catch {
		// 非法 endpoint 配置忽略（buildPublicUrl 同样容忍）
	}
}

const isManagedUrl = (value: string): boolean => {
	try {
		return managedUrlHosts.has(new URL(value).host.toLowerCase());
	} catch {
		return false;
	}
};

/**
 * 把 DB 落库的引用值还原为 bucket 内 storage path。
 *
 * - `https://endpoint/<bucket>/<path>` → `<path>`
 * - `/api/uploads/file/<bucket>/<path>` → `<path>`
 * - `<bucket>/<path>` / `<path>` → `<path>`
 *
 * 非受管对象（外部 URL、空值）返回 null。
 */
export const resolveStorageReference = (
	value: string | null | undefined,
	bucket: string,
): string | null => {
	const trimmed = value?.trim();
	if (!trimmed) {
		return null;
	}

	let candidate = trimmed;
	if (candidate.startsWith(LOCAL_UPLOAD_PATH_MARKER)) {
		candidate = candidate.slice(LOCAL_UPLOAD_PATH_MARKER.length);
	} else if (/^https?:\/\//i.test(candidate)) {
		if (!isManagedUrl(candidate)) {
			return null;
		}
		try {
			candidate = new URL(candidate).pathname;
		} catch {
			return null;
		}
	}

	const normalized = candidate.replace(/^\/+/, "");
	if (!normalized) {
		return null;
	}
	if (normalized.startsWith(`${bucket}/`)) {
		return normalized.slice(bucket.length + 1) || null;
	}
	return normalized;
};

/** DB 引用值是否指向 bucket 下的 storagePath */
export const storageReferenceMatches = (
	value: string | null | undefined,
	bucket: string,
	storagePath: string,
): boolean => resolveStorageReference(value, bucket) === storagePath;

// 与 storage/upload-paths isValidObjectKey 同一字符集：合法上传路径只会有这些字符
const VALID_STORAGE_PATH = /^[a-zA-Z0-9._/-]+$/;

/**
 * 客户端传来的「对象地址」能否当作本站托管的对象使用（服务端去拉取、处理完后清理）。
 *
 * resolveStorageReference 是给 DB 落库值用的宽松解析，裸字符串也会当成 storage path；
 * 这里只认两种明确写法——站内回读路径 `/api/uploads/file/<bucket>/<key>`，或受管存储
 * 域名上的绝对地址——并且还原出的 key 必须是合法上传路径（不含 `..`、连续斜杠、
 * 查询串、片段、百分号编码）。不满足一律返回 null：地址不设限的话，服务端会被当成
 * 任意地址的拉取代理，清理时也会按它去删。
 */
export const resolveStrictStorageReference = (
	value: string | null | undefined,
	bucket: string,
): string | null => {
	const trimmed = value?.trim();
	if (!trimmed) {
		return null;
	}
	const isLocalReadPath = trimmed.startsWith(LOCAL_UPLOAD_PATH_MARKER);
	const isAbsoluteUrl = /^https?:\/\//i.test(trimmed);
	if (!isLocalReadPath && !isAbsoluteUrl) {
		return null;
	}
	if (/[?#%]|\.\./.test(trimmed)) {
		return null;
	}
	const withoutScheme = isAbsoluteUrl
		? trimmed.replace(/^https?:\/\//i, "")
		: trimmed;
	if (withoutScheme.includes("//")) {
		return null;
	}
	// 必须落在当前桶里：站内回读路径的桶段、绝对地址的路径首段都要等于 bucket
	let candidate: string;
	if (isLocalReadPath) {
		candidate = trimmed.slice(LOCAL_UPLOAD_PATH_MARKER.length);
	} else {
		if (!isManagedUrl(trimmed)) {
			return null;
		}
		candidate = new URL(trimmed).pathname.replace(/^\/+/, "");
	}
	if (!candidate.startsWith(`${bucket}/`)) {
		return null;
	}
	const storagePath = candidate.slice(bucket.length + 1);
	return VALID_STORAGE_PATH.test(storagePath) ? storagePath : null;
};

/**
 * 活动对象目录前缀：活动 id 与短链 id 各一个。前端经短链进入提交页时，上传会落在
 * events/<短链 id>/ 下，两种目录都要认。
 */
export const eventObjectDirPrefixes = (
	eventIds: Array<string | null | undefined>,
): string[] => [
	...new Set(
		eventIds
			.filter((eventId): eventId is string => Boolean(eventId))
			.map((eventId) => `events/${eventId}/`),
	),
];

/**
 * own 里落在任一活动目录前缀下的引用 → storage path → 首次出现的引用值。
 * 同一对象可能以不同写法重复出现，取首次出现的引用值去删。
 */
function collectEventObjectCandidates(
	own: Array<string | null | undefined>,
	prefixes: string[],
	bucket: string,
): Map<string, string> {
	const candidates = new Map<string, string>();
	for (const value of own) {
		const storagePath = value
			? resolveStorageReference(value, bucket)
			: null;
		if (
			!storagePath ||
			!prefixes.some((prefix) => storagePath.startsWith(prefix))
		) {
			continue;
		}
		if (!candidates.has(storagePath)) {
			candidates.set(storagePath, value as string);
		}
	}
	return candidates;
}

/**
 * 从「本提交记录上的引用」里筛出可以物理删除的对象。
 *
 * own 是删除请求处理时从库里读到的、挂在该提交作品上的引用（不是请求体里的值）；
 * others 是其它项目 / 提交记录上落库的引用原文（JSON 字段取其文本）。引用值是
 * 客户端可写字段：同活动的队长可以把自己作品的附件改成别人的附件地址再删作品，
 * 不查引用就会把别人的文件删掉。所以一个对象只要仍被其它记录引用就保留。
 *
 * others 里的值可能是任意写法（站内回读路径 / 受管域名绝对地址 / 裸 path），但能
 * 还原出某个 storage path 的原文必然包含该 path 本身，故按「原文是否包含 storage
 * path」判定——宁可多留孤儿（交给 scripts/storage-orphan-audit.ts 盘点），不误删。
 *
 * 返回值按对象去重（同一对象的多种写法取首次出现的引用值），顺序同 own；活动
 * 目录外与外部链接不在返回值里。
 */
export const filterUnreferencedStorageRefs = (
	own: Array<string | null | undefined>,
	others: Array<string | null | undefined>,
	options: { prefixes: string[]; bucket: string },
): string[] => {
	const candidates = collectEventObjectCandidates(
		own,
		options.prefixes,
		options.bucket,
	);
	const deletable: string[] = [];
	for (const [storagePath, value] of candidates) {
		if (!others.some((text) => text?.includes(storagePath))) {
			deletable.push(value);
		}
	}
	return deletable;
};

// ---------------------------------------------------------------------------
// 对象引用清单
//
// 对象地址散落在多张表里，三条删除通道都先查「还有哪些记录引用着它」：
// - 删除作品：除本提交自己的记录外只要还有引用，对象就保留；
// - 通用删除端点（非管理员）：引用它的记录必须全部归请求者管理——单看「我
//   管理的某条记录引用了它」不够，因为引用值可以伪造。
//
// 列清单分两类：能判定归谁管理的（MANAGED_REFERENCE_COLUMNS），和一律视为
// 「他人还在用」的（GUARDED_REFERENCE_COLUMNS，如活动封面、奖项图标）。富文本 /
// Markdown 正文能内嵌对象地址，也算引用来源。新增存对象地址的列（含富文本列）时
// 必须归入其中一类，storage-reference-inventory.test.ts 会从 Prisma 模型里核对。
// ---------------------------------------------------------------------------

export type StorageReferenceKind =
	| "user"
	| "organization"
	| "project"
	| "submission"
	| "photo"
	| "guarded";

export interface StorageObjectReference {
	kind: StorageReferenceKind;
	/** <表>.<列> */
	column: string;
	recordId: string | null;
	/** 落库的引用原文 */
	ref: string;
	/** 记录的直接属主：用户本人 / 作品属主 / 提交者 / 照片上传者 */
	ownerId: string | null;
	/** 提交所属作品的属主（kind = submission） */
	projectOwnerId: string | null;
	/** 作品成员（kind = project） */
	projectMemberIds: string[];
	/** 组织的 owner / admin 成员（kind = organization / submission） */
	organizationAdminIds: string[];
	/** 活动组织者（kind = submission） */
	organizerId: string | null;
}

/** 能判定归谁管理的列：<表>.<列> → 引用记录的种类 */
const MANAGED_REFERENCE_COLUMNS: Readonly<
	Record<string, StorageReferenceKind>
> = {
	"user.image": "user",
	"user.wechatQrCode": "user",
	"organization.logo": "organization",
	"organization.coverImage": "organization",
	"organization.memberQrCode": "organization",
	"organization.audienceQrCode": "organization",
	"project_attachment.fileUrl": "project",
	"project.screenshots": "project",
	"project.customFields": "project",
	"event_project_submission.pageSnapshotUrl": "submission",
	"event_project_submission.projectSnapshot": "submission",
	"event_photo.imageUrl": "photo",
	"event_photo.watermarkedUrl": "photo",
	// 富文本 / Markdown 正文里可以内嵌对象地址（编辑器图片传到 event-content/）
	"organization.description": "organization",
	"organization.membershipRequirements": "organization",
	"project.description": "project",
	"project.creationExperience": "project",
	"event_project_submission.description": "submission",
};

/**
 * 一律视为「他人还在用」的列：活动封面、奖项图标、帖子图片，以及没有「归谁管理」
 * 判定的富文本正文。event_order.codeUrl 是微信支付码，不是存储对象，不在清单里。
 */
const GUARDED_REFERENCE_COLUMNS: ReadonlyArray<{
	table: string;
	column: string;
}> = [
	{ table: "event", column: "coverImage" },
	{ table: "event", column: "contentImages" },
	{ table: "event", column: "registrationPendingImage" },
	{ table: "event", column: "registrationSuccessImage" },
	{ table: "event", column: "volunteerWechatQrCode" },
	{ table: "event", column: "richContent" },
	{ table: "event_series", column: "coverImage" },
	{ table: "event_series", column: "logoImage" },
	{ table: "event_series", column: "richContent" },
	{ table: "award", column: "badgeUrl" },
	{ table: "award", column: "iconUrl" },
	{ table: "award", column: "certificateTemplate" },
	{ table: "badge", column: "iconUrl" },
	{ table: "project_award", column: "certificateUrl" },
	{ table: "post", column: "images" },
	{ table: "post", column: "content" },
	{ table: "community_task", column: "description" },
	{ table: "community_task", column: "evidenceUrls" },
	{ table: "contribution", column: "evidence" },
	{ table: "volunteer_role", column: "iconUrl" },
	{ table: "volunteer_role", column: "detailDescription" },
	{ table: "website", column: "favicon" },
	{ table: "website", column: "screenshot" },
];

/** 字符串数组列：按元素逐一比对 */
const ARRAY_REFERENCE_COLUMNS = new Set([
	"project.screenshots",
	"event.contentImages",
	"post.images",
	"community_task.evidenceUrls",
]);

/** JSON 列：引用藏在里面的字符串值里，取回文本后再展开 */
const JSON_REFERENCE_COLUMNS = new Set([
	"project.customFields",
	"event_project_submission.projectSnapshot",
]);

/** 仅供清单守卫测试核对，运行时不要依赖它的形状 */
export const STORAGE_OBJECT_REFERENCE_COLUMNS = {
	managed: MANAGED_REFERENCE_COLUMNS,
	guarded: GUARDED_REFERENCE_COLUMNS,
	array: ARRAY_REFERENCE_COLUMNS,
	json: JSON_REFERENCE_COLUMNS,
};

interface RawReferenceRow {
	kind: string;
	column: string;
	recordId: string | null;
	ref: string | null;
	ownerId: string | null;
	projectOwnerId: string | null;
	projectMembers: string | null;
	organizationAdmins: string | null;
	organizerId: string | null;
}

const splitIds = (value: string | null) =>
	(value ?? "").split(",").filter(Boolean);

function collectStrings(value: unknown, out: string[]): void {
	if (typeof value === "string") {
		out.push(value);
		return;
	}
	if (Array.isArray(value)) {
		for (const item of value) {
			collectStrings(item, out);
		}
		return;
	}
	if (value && typeof value === "object") {
		for (const item of Object.values(value)) {
			collectStrings(item, out);
		}
	}
}

// 表名 / 列名来自上面的常量清单（非用户输入），拼进 SQL 前仍校验一次标识符字符集
const sqlIdentifier = (name: string) => {
	if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
		throw new Error(`Invalid SQL identifier: ${name}`);
	}
	return Prisma.raw(`"${name}"`);
};

const memberIdsOfProject = Prisma.sql`array_to_string(ARRAY(SELECT pm."userId" FROM "project_member" pm WHERE pm."projectId" = p."id"), ',')`;
// 组织的 owner / admin 成员；入参是该行所属组织的 id 表达式
const adminIdsOfOrganization = (organizationId: Prisma.Sql) =>
	Prisma.sql`array_to_string(ARRAY(SELECT m."userId" FROM "member" m WHERE m."organizationId" = ${organizationId} AND m."role" IN ('owner', 'admin')), ',')`;
const organizationItself = Prisma.sql`o."id"`;
const eventOrganization = Prisma.sql`e."organizationId"`;

/**
 * 查出落库引用原文里包含 needle 的记录，覆盖上面清单里的每一列。
 *
 * 引用可能是站内路径 / 绝对地址 / 裸 path 任意写法，无法按值精确查，这里按
 * 「原文包含 needle」取回超集：能还原出某个 storage path 的原文必然包含该
 * path 本身，调用方再按 storage path 精确判定。JSON 列取回的是整段文本，
 * 里面的字符串值会展开成独立的引用。
 */
export const findStorageObjectReferences = async (
	needle: string,
): Promise<StorageObjectReference[]> => {
	if (!needle) {
		return [];
	}

	const managedQuery = Prisma.sql`
		SELECT 'user'::text AS "kind", 'user.image'::text AS "column", u."id" AS "recordId", u."image" AS "ref",
			u."id" AS "ownerId", NULL::text AS "projectOwnerId", NULL::text AS "projectMembers", NULL::text AS "organizationAdmins", NULL::text AS "organizerId"
		FROM "user" u WHERE strpos(u."image", ${needle}) > 0
		UNION ALL
		SELECT 'user'::text, 'user.wechatQrCode'::text, u."id", u."wechatQrCode",
			u."id", NULL::text, NULL::text, NULL::text, NULL::text
		FROM "user" u WHERE strpos(u."wechatQrCode", ${needle}) > 0
		UNION ALL
		SELECT 'organization'::text AS "kind", 'organization.logo'::text AS "column", o."id" AS "recordId", o."logo" AS "ref",
			NULL::text AS "ownerId", NULL::text AS "projectOwnerId", NULL::text AS "projectMembers", ${adminIdsOfOrganization(organizationItself)} AS "organizationAdmins", NULL::text AS "organizerId"
		FROM "organization" o WHERE strpos(o."logo", ${needle}) > 0
		UNION ALL
		SELECT 'organization'::text, 'organization.coverImage'::text, o."id", o."coverImage",
			NULL::text, NULL::text, NULL::text, ${adminIdsOfOrganization(organizationItself)}, NULL::text
		FROM "organization" o WHERE strpos(o."coverImage", ${needle}) > 0
		UNION ALL
		SELECT 'organization'::text, 'organization.memberQrCode'::text, o."id", o."memberQrCode",
			NULL::text, NULL::text, NULL::text, ${adminIdsOfOrganization(organizationItself)}, NULL::text
		FROM "organization" o WHERE strpos(o."memberQrCode", ${needle}) > 0
		UNION ALL
		SELECT 'organization'::text, 'organization.audienceQrCode'::text, o."id", o."audienceQrCode",
			NULL::text, NULL::text, NULL::text, ${adminIdsOfOrganization(organizationItself)}, NULL::text
		FROM "organization" o WHERE strpos(o."audienceQrCode", ${needle}) > 0
		UNION ALL
		SELECT 'organization'::text, 'organization.description'::text, o."id", o."description",
			NULL::text, NULL::text, NULL::text, ${adminIdsOfOrganization(organizationItself)}, NULL::text
		FROM "organization" o WHERE strpos(o."description", ${needle}) > 0
		UNION ALL
		SELECT 'organization'::text, 'organization.membershipRequirements'::text, o."id", o."membershipRequirements",
			NULL::text, NULL::text, NULL::text, ${adminIdsOfOrganization(organizationItself)}, NULL::text
		FROM "organization" o WHERE strpos(o."membershipRequirements", ${needle}) > 0
		UNION ALL
		SELECT 'project'::text AS "kind", 'project_attachment.fileUrl'::text AS "column", p."id" AS "recordId", a."fileUrl" AS "ref",
			p."userId" AS "ownerId", p."userId" AS "projectOwnerId", ${memberIdsOfProject} AS "projectMembers", NULL::text AS "organizationAdmins", NULL::text AS "organizerId"
		FROM "project_attachment" a JOIN "project" p ON p."id" = a."projectId" WHERE strpos(a."fileUrl", ${needle}) > 0
		UNION ALL
		SELECT 'project'::text, 'project.screenshots'::text, p."id", shot,
			p."userId", p."userId", ${memberIdsOfProject}, NULL::text, NULL::text
		FROM "project" p, unnest(p."screenshots") AS shot WHERE strpos(shot, ${needle}) > 0
		UNION ALL
		SELECT 'project'::text, 'project.customFields'::text, p."id", p."customFields"::text,
			p."userId", p."userId", ${memberIdsOfProject}, NULL::text, NULL::text
		FROM "project" p WHERE strpos(p."customFields"::text, ${needle}) > 0
		UNION ALL
		SELECT 'project'::text, 'project.description'::text, p."id", p."description",
			p."userId", p."userId", ${memberIdsOfProject}, NULL::text, NULL::text
		FROM "project" p WHERE strpos(p."description", ${needle}) > 0
		UNION ALL
		SELECT 'project'::text, 'project.creationExperience'::text, p."id", p."creationExperience",
			p."userId", p."userId", ${memberIdsOfProject}, NULL::text, NULL::text
		FROM "project" p WHERE strpos(p."creationExperience", ${needle}) > 0
		UNION ALL
		SELECT 'submission'::text AS "kind", 'event_project_submission.pageSnapshotUrl'::text AS "column", s."id" AS "recordId", s."pageSnapshotUrl" AS "ref",
			s."userId" AS "ownerId", p."userId" AS "projectOwnerId", NULL::text AS "projectMembers", ${adminIdsOfOrganization(eventOrganization)} AS "organizationAdmins", e."organizerId" AS "organizerId"
		FROM "event_project_submission" s JOIN "project" p ON p."id" = s."projectId" JOIN "event" e ON e."id" = s."eventId"
		WHERE strpos(s."pageSnapshotUrl", ${needle}) > 0
		UNION ALL
		SELECT 'submission'::text, 'event_project_submission.projectSnapshot'::text, s."id", s."projectSnapshot"::text,
			s."userId", p."userId", NULL::text, ${adminIdsOfOrganization(eventOrganization)}, e."organizerId"
		FROM "event_project_submission" s JOIN "project" p ON p."id" = s."projectId" JOIN "event" e ON e."id" = s."eventId"
		WHERE strpos(s."projectSnapshot"::text, ${needle}) > 0
		UNION ALL
		SELECT 'submission'::text, 'event_project_submission.description'::text, s."id", s."description",
			s."userId", p."userId", NULL::text, ${adminIdsOfOrganization(eventOrganization)}, e."organizerId"
		FROM "event_project_submission" s JOIN "project" p ON p."id" = s."projectId" JOIN "event" e ON e."id" = s."eventId"
		WHERE strpos(s."description", ${needle}) > 0
		UNION ALL
		SELECT 'photo'::text AS "kind", 'event_photo.imageUrl'::text AS "column", ph."id" AS "recordId", ph."imageUrl" AS "ref",
			ph."userId" AS "ownerId", NULL::text AS "projectOwnerId", NULL::text AS "projectMembers", NULL::text AS "organizationAdmins", NULL::text AS "organizerId"
		FROM "event_photo" ph WHERE strpos(ph."imageUrl", ${needle}) > 0
		UNION ALL
		SELECT 'photo'::text, 'event_photo.watermarkedUrl'::text, ph."id", ph."watermarkedUrl",
			ph."userId", NULL::text, NULL::text, NULL::text, NULL::text
		FROM "event_photo" ph WHERE strpos(ph."watermarkedUrl", ${needle}) > 0
	`;

	const guardedQueries = GUARDED_REFERENCE_COLUMNS.map(
		({ table, column }) => {
			const label = `${table}.${column}`;
			const identity = Prisma.sql`NULL::text AS "ownerId", NULL::text AS "projectOwnerId", NULL::text AS "projectMembers", NULL::text AS "organizationAdmins", NULL::text AS "organizerId"`;
			if (ARRAY_REFERENCE_COLUMNS.has(label)) {
				return Prisma.sql`
					SELECT 'guarded'::text AS "kind", ${label}::text AS "column", NULL::text AS "recordId", item AS "ref", ${identity}
					FROM ${sqlIdentifier(table)} t, unnest(t.${sqlIdentifier(column)}) AS item WHERE strpos(item, ${needle}) > 0
				`;
			}
			return Prisma.sql`
				SELECT 'guarded'::text AS "kind", ${label}::text AS "column", NULL::text AS "recordId", t.${sqlIdentifier(column)} AS "ref", ${identity}
				FROM ${sqlIdentifier(table)} t WHERE strpos(t.${sqlIdentifier(column)}, ${needle}) > 0
			`;
		},
	);

	const rows = await db.$queryRaw<RawReferenceRow[]>(
		Prisma.join([managedQuery, ...guardedQueries], " UNION ALL "),
	);

	return rows.flatMap((row): StorageObjectReference[] => {
		const base = {
			kind: row.kind as StorageReferenceKind,
			column: row.column,
			recordId: row.recordId,
			ownerId: row.ownerId,
			projectOwnerId: row.projectOwnerId,
			projectMemberIds: splitIds(row.projectMembers),
			organizationAdminIds: splitIds(row.organizationAdmins),
			organizerId: row.organizerId,
		};
		if (row.ref === null || row.ref === undefined) {
			return [];
		}
		if (!JSON_REFERENCE_COLUMNS.has(row.column)) {
			return [{ ...base, ref: row.ref }];
		}
		// JSON 文本：取出里面的字符串值；解析不了就按整段文本算一个引用
		const strings: string[] = [];
		try {
			collectStrings(JSON.parse(row.ref), strings);
		} catch {
			strings.push(row.ref);
		}
		return strings.map((ref) => ({ ...base, ref }));
	});
};

/**
 * 删除提交链用：算出可以物理删除的对象引用。
 *
 * 只看挂在本提交记录上、落在本活动目录（events/<活动 id>/ 或 events/<短链 id>/）下
 * 的引用；逐个目录查「还有谁引用着」，除本提交自己的 project / submission 行外只要
 * 还有引用就保留。没有任何候选对象时不发查询。
 *
 * 查询失败返回 null：调用方据此跳过物理清理（多留孤儿也不冒险误删）。
 */
export const findDeletableSubmissionObjectRefs = async (
	submission: {
		id: string;
		projectId: string;
		refs: Array<string | null | undefined>;
		eventIds: Array<string | null | undefined>;
	},
	bucket: string,
): Promise<string[] | null> => {
	const prefixes = eventObjectDirPrefixes(submission.eventIds);
	const candidates = collectEventObjectCandidates(
		submission.refs,
		prefixes,
		bucket,
	);
	if (candidates.size === 0) {
		return [];
	}
	// 只查候选对象实际所在的目录
	const usedPrefixes = [
		...new Set(
			[...candidates.keys()].map((storagePath) =>
				storagePath.slice(
					0,
					storagePath.indexOf("/", "events/".length) + 1,
				),
			),
		),
	];

	const others: string[] = [];
	try {
		for (const prefix of usedPrefixes) {
			const references = await findStorageObjectReferences(prefix);
			for (const reference of references) {
				const isSelf =
					(reference.kind === "project" &&
						reference.recordId === submission.projectId) ||
					(reference.kind === "submission" &&
						reference.recordId === submission.id);
				if (!isSelf) {
					others.push(reference.ref);
				}
			}
		}
	} catch (error) {
		console.warn(
			"Failed to look up storage references before submission cleanup",
			{ submissionId: submission.id, error },
		);
		return null;
	}

	return filterUnreferencedStorageRefs([...candidates.values()], others, {
		prefixes,
		bucket,
	});
};

/**
 * 引用记录是否归用户管理（与 canManageSubmission / canAdministerEvent 同口径：
 * 普通队员不算提交的管理者）。guarded 类记录一律不算。
 */
export const isStorageReferenceManagedBy = (
	reference: StorageObjectReference,
	userId: string,
): boolean => {
	switch (reference.kind) {
		case "user":
			return reference.ownerId === userId;
		case "organization":
			return reference.organizationAdminIds.includes(userId);
		case "project":
			return (
				reference.ownerId === userId ||
				reference.projectMemberIds.includes(userId)
			);
		case "submission":
			return (
				reference.ownerId === userId ||
				reference.projectOwnerId === userId ||
				reference.organizerId === userId ||
				reference.organizationAdminIds.includes(userId)
			);
		case "photo":
			return reference.ownerId === userId;
		default:
			return false;
	}
};

/**
 * 按引用值删除存储对象。返回 false 表示引用非受管对象或 local 文件不存在；
 * S3 分支删除失败会抛错由调用方决定是否吞掉。
 */
export const deleteStoredObject = async (
	value: string | null | undefined,
	options: { bucket: string },
): Promise<boolean> => {
	const storagePath = resolveStorageReference(value, options.bucket);
	if (!storagePath) {
		return false;
	}

	if (resolveUploadDriver() === "local") {
		return (await deleteLocalUpload(options.bucket, storagePath)) === true;
	}

	await deleteFileFromS3(storagePath, { bucket: options.bucket });
	return true;
};

/**
 * 删除一个「没有任何记录引用」的受管对象，返回是否删除。
 *
 * 客户端传来的对象地址不能直接当删除目标（活动照片的原图就是这种情况：地址由
 * 客户端传、处理后再按它删）。先查引用清单，超集里有任何一行就保留；查询或删除
 * 出错也保留，只记日志。
 */
export const deleteStoredObjectIfUnreferenced = async (
	storagePath: string,
	options: { bucket: string },
): Promise<boolean> => {
	try {
		if ((await findStorageObjectReferences(storagePath)).length > 0) {
			return false;
		}
		return await deleteStoredObject(storagePath, options);
	} catch (error) {
		console.warn("Failed to clean up unreferenced stored object", {
			storagePath,
			error,
		});
		return false;
	}
};

export interface BestEffortCleanupResult {
	deleted: number;
	failed: number;
	skipped: number;
}

/**
 * 删除链后置批量清理：DB 事务已提交后的对象回收，失败只记日志不回滚业务
 * （对象残留可由盘点脚本兜底，业务删除不能因存储抖动而失败）。
 */
export const deleteStoredObjectsBestEffort = async (
	values: Array<string | null | undefined>,
	options: { bucket: string },
	log: {
		warn: (message: string, details?: unknown) => void;
	},
): Promise<BestEffortCleanupResult> => {
	const result: BestEffortCleanupResult = {
		deleted: 0,
		failed: 0,
		skipped: 0,
	};

	for (const value of values) {
		if (!value) {
			continue;
		}
		try {
			if (await deleteStoredObject(value, { bucket: options.bucket })) {
				result.deleted += 1;
			} else {
				result.skipped += 1;
			}
		} catch (error) {
			result.failed += 1;
			log.warn("Failed to clean up storage object", { value, error });
		}
	}

	return result;
};

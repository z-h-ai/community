/**
 * 存量对象存储孤儿盘点脚本（DEF-SHELL-002 B3 / FINAL-REPORT §五 DEP-4）。
 *
 * 只读盘点：列出对象存储桶内全部对象，对照数据库中仍被引用的对象路径，
 * 输出「孤儿对象」（桶内存在但无任何 DB 引用）与「悬空引用」（DB 引用但
 * 桶内不存在）两类报告。脚本不具备任何删除能力（无 Delete 调用），供
 * MAIN 部署阶段在测试环境演练后按报告人工处置。
 *
 * 生产桶零接触（硬约束，四重门）：
 * 1. 必须显式传 --confirm-test-env 才会执行；
 * 2. NODE_ENV=production 直接拒绝；
 * 3. 解析出的桶名等于生产默认桶（hackweek-public-1303088253）直接拒绝，
 *    测试环境必须注入 NEXT_PUBLIC_BUCKET_NAME（如 MinIO 测试桶）；
 * 4. DATABASE_URL 含 prod/production 字样直接拒绝。
 *
 * 运行方式（在 apps/web 目录下，workspace 依赖可解析）：
 *   cd apps/web
 *   NEXT_PUBLIC_BUCKET_NAME=<测试桶> \
 *   S3_ENDPOINT=<测试endpoint> \
 *   S3_ACCESS_KEY_ID=<key> S3_SECRET_ACCESS_KEY=<secret> \
 *   DATABASE_URL=<测试库> \
 *   npx tsx scripts/storage-orphan-audit.ts --confirm-test-env [--out report.json]
 */
import {
	ListObjectsV2Command,
	S3Client,
	type _Object,
} from "@aws-sdk/client-s3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { config } from "@community/config";
import { writeFileSync } from "node:fs";
import { Pool } from "pg";

// 生产默认桶名（packages/config storage.bucketNames.public 的兜底值）。
// 盘点目标桶解析出该名字时硬拒绝，保证生产桶零接触。
const PRODUCTION_BUCKET_NAME = "hackweek-public-1303088253";

// 与 apps/web/src/server/storage/object-cleanup.ts 同源的引用解析语义
//（脚本侧无法走 @/ 别名，独立维护一份镜像实现，改动需两边同步）
const LOCAL_UPLOAD_PATH_MARKER = "/api/uploads/file/";

const args = process.argv.slice(2);

if (!args.includes("--confirm-test-env")) {
	console.error(
		"[storage-orphan-audit] 拒绝执行：未显式声明测试环境。请携带 --confirm-test-env 重试。",
	);
	console.error(
		"[storage-orphan-audit] 本脚本只读盘点、无删除能力，目标桶与数据库均应指向测试环境。",
	);
	process.exit(1);
}

if (process.env.NODE_ENV === "production") {
	console.error("[storage-orphan-audit] 拒绝执行：NODE_ENV=production。");
	process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL ?? "";
if (/prod|production/i.test(databaseUrl)) {
	console.error(
		"[storage-orphan-audit] 拒绝执行：DATABASE_URL 疑似指向生产库。",
	);
	process.exit(1);
}

const targetBucket = process.env.NEXT_PUBLIC_BUCKET_NAME?.trim() || "";
if (!targetBucket) {
	console.error(
		"[storage-orphan-audit] 拒绝执行：必须显式注入 NEXT_PUBLIC_BUCKET_NAME 指向测试桶。",
	);
	process.exit(1);
}
if (targetBucket === PRODUCTION_BUCKET_NAME) {
	console.error(
		`[storage-orphan-audit] 拒绝执行：目标桶为生产默认桶 ${PRODUCTION_BUCKET_NAME}（生产桶零接触）。`,
	);
	process.exit(1);
}

const managedUrlHosts = new Set<string>();
for (const candidate of [
	config.storage.endpoints.public,
	process.env.NEXT_PUBLIC_S3_ENDPOINT,
	process.env.S3_PUBLIC_ENDPOINT,
	process.env.S3_ENDPOINT,
]) {
	const trimmed = candidate?.trim();
	if (!trimmed) continue;
	try {
		managedUrlHosts.add(new URL(trimmed).host.toLowerCase());
	} catch {
		// 非法 endpoint 忽略
	}
}

interface ReferenceRow {
	source: string;
	value: string;
}

/**
 * DB 引用值 → 对象 key。DB URL 可能带旧桶前缀（community-dev-public，
 * DEF-SHELL-005 错位遗留），因此首段命中任一已知桶名都剥掉——孤儿判定
 * 只关心 key 本身是否被引用，桶错位本身由 005 盘点脚本负责。
 */
function resolveReferenceKey(value: string | null | undefined): string | null {
	const trimmed = value?.trim();
	if (!trimmed) return null;

	let candidate = trimmed;
	if (candidate.startsWith(LOCAL_UPLOAD_PATH_MARKER)) {
		candidate = candidate.slice(LOCAL_UPLOAD_PATH_MARKER.length);
	} else if (/^https?:\/\//i.test(candidate)) {
		try {
			if (!managedUrlHosts.has(new URL(candidate).host.toLowerCase())) {
				return null; // 外部链接，非本站托管对象
			}
			candidate = new URL(candidate).pathname;
		} catch {
			return null;
		}
	}

	const normalized = candidate.replace(/^\/+/, "");
	if (!normalized) return null;
	const firstSegment = normalized.split("/")[0];
	if (
		firstSegment === config.storage.bucketNames.public ||
		firstSegment === PRODUCTION_BUCKET_NAME ||
		firstSegment === "community-dev-public"
	) {
		return normalized.slice(firstSegment.length + 1) || null;
	}
	return normalized;
}

async function main() {
	const pool = new Pool({ connectionString: databaseUrl });
	const adapter = new PrismaPg(pool);
	const db = new PrismaClient({ adapter });

	const references: ReferenceRow[] = [];
	try {
		console.log(
			`[storage-orphan-audit] 目标桶=${targetBucket}（只读盘点，无删除能力）`,
		);

		// ---- 收集 DB 引用（与 uploads/object-cleanup 属主证明同一批字段）----
		const users = await db.user.findMany({
			select: { image: true, wechatQrCode: true },
		});
		for (const user of users) {
			if (user.image) {
				references.push({ source: "user.image", value: user.image });
			}
			if (user.wechatQrCode) {
				references.push({
					source: "user.wechatQrCode",
					value: user.wechatQrCode,
				});
			}
		}

		const organizations = await db.organization.findMany({
			select: {
				logo: true,
				coverImage: true,
				memberQrCode: true,
				audienceQrCode: true,
			},
		});
		for (const org of organizations) {
			for (const [field, value] of Object.entries(org)) {
				if (value) {
					references.push({
						source: `organization.${field}`,
						value,
					});
				}
			}
		}

		const attachments = await db.projectAttachment.findMany({
			select: { fileUrl: true },
		});
		for (const attachment of attachments) {
			references.push({
				source: "projectAttachment.fileUrl",
				value: attachment.fileUrl,
			});
		}

		const projects = await db.project.findMany({
			select: { screenshots: true },
		});
		for (const project of projects) {
			for (const screenshot of project.screenshots) {
				references.push({
					source: "project.screenshots",
					value: screenshot,
				});
			}
		}

		const photos = await db.eventPhoto.findMany({
			select: { imageUrl: true, watermarkedUrl: true },
		});
		for (const photo of photos) {
			if (photo.imageUrl) {
				references.push({
					source: "eventPhoto.imageUrl",
					value: photo.imageUrl,
				});
			}
			if (photo.watermarkedUrl) {
				references.push({
					source: "eventPhoto.watermarkedUrl",
					value: photo.watermarkedUrl,
				});
			}
		}

		const events = await db.event.findMany({
			select: {
				coverImage: true,
				contentImages: true,
				registrationSuccessImage: true,
				registrationPendingImage: true,
				volunteerWechatQrCode: true,
			},
		});
		for (const event of events) {
			for (const [field, value] of Object.entries(event)) {
				if (typeof value === "string" && value) {
					references.push({ source: `event.${field}`, value });
				} else if (Array.isArray(value)) {
					for (const item of value) {
						references.push({ source: `event.${field}`, value: item });
					}
				}
			}
		}

		const referencedKeys = new Map<string, Set<string>>();
		let externalRefs = 0;
		for (const reference of references) {
			const key = resolveReferenceKey(reference.value);
			if (!key) {
				externalRefs += 1;
				continue;
			}
			const sources = referencedKeys.get(key) ?? new Set<string>();
			sources.add(reference.source);
			referencedKeys.set(key, sources);
		}
		console.log(
			`[storage-orphan-audit] DB 引用值 ${references.length} 条（外部链接 ${externalRefs} 条，对象引用 ${referencedKeys.size} 个 key）`,
		);

		// ---- 列举桶内对象（只读 ListObjectsV2）----
		const missingS3EnvKey = ["S3_ENDPOINT", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"].find(
			(key) => !process.env[key]?.trim(),
		);
		if (missingS3EnvKey) {
			console.error(
				`[storage-orphan-audit] 拒绝执行：S3 环境变量缺失 ${missingS3EnvKey}。`,
			);
			process.exit(1);
		}

		const s3 = new S3Client({
			region: process.env.S3_REGION ?? "auto",
			endpoint: process.env.S3_ENDPOINT,
			credentials: {
				accessKeyId: process.env.S3_ACCESS_KEY_ID as string,
				secretAccessKey: process.env.S3_SECRET_ACCESS_KEY as string,
			},
			forcePathStyle: true,
		});

		const objects: _Object[] = [];
		let token: string | undefined;
		do {
			const page = await s3.send(
				new ListObjectsV2Command({
					Bucket: targetBucket,
					ContinuationToken: token,
				}),
			);
			objects.push(...(page.Contents ?? []));
			token = page.IsTruncated ? page.NextContinuationToken : undefined;
		} while (token);

		console.log(`[storage-orphan-audit] 桶内对象 ${objects.length} 个`);

		// ---- 比对 ----
		const orphans = objects.filter(
			(object) => !referencedKeys.has(object.Key ?? ""),
		);
		const dangling = [...referencedKeys.keys()].filter(
			(key) => !objects.some((object) => object.Key === key),
		);

		const report = {
			generatedAt: new Date().toISOString(),
			bucket: targetBucket,
			objectCount: objects.length,
			referencedKeyCount: referencedKeys.size,
			externalReferenceCount: externalRefs,
			orphanCount: orphans.length,
			danglingCount: dangling.length,
			// 孤儿对象：桶内存在、无任何 DB 引用（候选回收对象，人工处置）
			orphans: orphans.map((object) => ({
				key: object.Key,
				size: object.Size ?? 0,
				lastModified: object.LastModified?.toISOString() ?? null,
			})),
			// 悬空引用：DB 引用、桶内不存在（含桶名错位遗留，详见 DEF-SHELL-005）
			danglingReferences: dangling.map((key) => ({
				key,
				sources: [...(referencedKeys.get(key) ?? [])],
			})),
		};

		const summary = `[storage-orphan-audit] 盘点完成：对象 ${report.objectCount} / 引用 key ${report.referencedKeyCount} / 孤儿 ${report.orphanCount} / 悬空引用 ${report.danglingCount}`;
		console.log(summary);
		if (report.orphanCount > 0) {
			console.log("[storage-orphan-audit] 孤儿样例（最多 20 条）：");
			for (const orphan of orphans.slice(0, 20)) {
				console.log(`  - ${orphan.Key} (${orphan.Size ?? 0} bytes)`);
			}
		}

		const outIndex = args.indexOf("--out");
		const outPath = outIndex >= 0 ? args[outIndex + 1] : undefined;
		if (outPath) {
			writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
			console.log(`[storage-orphan-audit] 报告已写入 ${outPath}`);
		} else {
			console.log(
				"[storage-orphan-audit] 提示：--out <path> 可导出完整 JSON 报告。",
			);
		}
	} finally {
		await db.$disconnect();
		await pool.end();
	}
}

main().catch((error) => {
	console.error("[storage-orphan-audit] 执行失败：", error);
	process.exit(1);
});

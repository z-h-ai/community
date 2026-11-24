/**
 * 桶名错位历史数据盘点/迁移脚本（DEF-SHELL-005 B3 / FINAL-REPORT §五
 * DEP-ACCT-CROSS-01 桶收口遗留）。
 *
 * 背景：历史上传对象的落库 URL 带旧桶名 community-dev-public，桶名收口后
 * 这些 URL 指向不存在的桶 → 404。
 *
 * 两种模式：
 * 1. 默认（只读盘点）：扫描 DB 引用值，按「当前桶 / 旧桶（需改写）/ 其他桶
 *    （需人工复核）/ 外部链接 / 相对路径」分类，输出 JSON 报告；对旧桶引用
 *    逐条 HeadObject 检查对象在当前桶是否存在（不存在 = 还需对象迁移）。
 * 2. --rewrite-refs（引用改写，测试环境演练用）：把 DB 引用值里的旧桶
 *    URL 改写为当前桶 URL。不改对象存储实体；实体复制由 MAIN 部署阶段
 *    按盘点报告人工处置（生产桶零接触）。
 *
 * 生产防护（与 storage-orphan-audit.ts 同款四重门，外加旧桶名等于当前桶时
 * 跳过改写）：
 * 1. 必须显式传 --confirm-test-env；
 * 2. NODE_ENV=production 拒绝；
 * 3. NEXT_PUBLIC_BUCKET_NAME 缺失或等于生产默认桶（hackweek-public-1303088253）
 *    拒绝——测试环境必须显式指向测试桶；
 * 4. DATABASE_URL 含 prod/production 字样拒绝。
 *
 * 运行方式（在 apps/web 目录下）：
 *   npx tsx scripts/storage-bucket-mismatch-audit.ts --confirm-test-env [--rewrite-refs] [--out report.json]
 */
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { config } from "@community/config";
import { writeFileSync } from "node:fs";
import { Pool } from "pg";

const PRODUCTION_BUCKET_NAME = "hackweek-public-1303088253";
// FINAL-REPORT §五：存量错位桶名
const LEGACY_BUCKET_NAME = "community-dev-public";

const args = process.argv.slice(2);
const rewriteRefs = args.includes("--rewrite-refs");

if (!args.includes("--confirm-test-env")) {
	console.error(
		"[bucket-mismatch] 拒绝执行：未显式声明测试环境。请携带 --confirm-test-env 重试。",
	);
	process.exit(1);
}
if (process.env.NODE_ENV === "production") {
	console.error("[bucket-mismatch] 拒绝执行：NODE_ENV=production。");
	process.exit(1);
}
const databaseUrl = process.env.DATABASE_URL ?? "";
if (/prod|production/i.test(databaseUrl)) {
	console.error("[bucket-mismatch] 拒绝执行：DATABASE_URL 疑似指向生产库。");
	process.exit(1);
}
const currentBucket = process.env.NEXT_PUBLIC_BUCKET_NAME?.trim() || "";
if (!currentBucket) {
	console.error(
		"[bucket-mismatch] 拒绝执行：必须显式注入 NEXT_PUBLIC_BUCKET_NAME 指向测试桶。",
	);
	process.exit(1);
}
if (currentBucket === PRODUCTION_BUCKET_NAME) {
	console.error(
		`[bucket-mismatch] 拒绝执行：目标桶为生产默认桶 ${PRODUCTION_BUCKET_NAME}（生产桶零接触）。`,
	);
	process.exit(1);
}

// 与 uploads.ts LEGACY_BUCKET_ALIASES 保持一致；当前桶已换成旧桶名时跳过改写
const legacyAliases =
	LEGACY_BUCKET_NAME === currentBucket ? [] : [LEGACY_BUCKET_NAME];

// 受管 endpoint host 集合（与 object-cleanup.ts 同源语义）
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

type ReferenceClass =
	| "current-bucket"
	| "legacy-bucket"
	| "unknown-bucket"
	| "external"
	| "local-relative"
	| "bare-path";

interface ClassifiedReference {
	source: string;
	value: string;
	class: ReferenceClass;
	// legacy/unknown-bucket 时的对象 key（去掉桶前缀）
	key?: string;
}

/** DB 引用值分类：判定其桶前缀与当前桶的关系 */
function classifyReference(
	value: string | null | undefined,
	source: string,
): ClassifiedReference | null {
	const trimmed = value?.trim();
	if (!trimmed) return null;

	const source_ = source;
	if (trimmed.startsWith("/api/uploads/file/")) {
		return {
			source: source_,
			value: trimmed,
			class: "local-relative",
		};
	}

	if (/^https?:\/\//i.test(trimmed)) {
		let host = "";
		let pathname = "";
		try {
			const url = new URL(trimmed);
			host = url.host.toLowerCase();
			pathname = decodeURIComponent(url.pathname).replace(/^\/+/, "");
		} catch {
			return { source: source_, value: trimmed, class: "external" };
		}
		if (!managedUrlHosts.has(host)) {
			return { source: source_, value: trimmed, class: "external" };
		}
		const firstSegment = pathname.split("/")[0];
		if (firstSegment === currentBucket) {
			return {
				source: source_,
				value: trimmed,
				class: "current-bucket",
				key: pathname.slice(currentBucket.length + 1),
			};
		}
		if (legacyAliases.includes(firstSegment)) {
			return {
				source: source_,
				value: trimmed,
				class: "legacy-bucket",
				key: pathname.slice(firstSegment.length + 1),
			};
		}
		return {
			source: source_,
			value: trimmed,
			class: "unknown-bucket",
			key: pathname,
		};
	}

	// 裸 path / 本地相对路径
	return { source: source_, value: trimmed, class: "bare-path" };
}

async function main() {
	const pool = new Pool({ connectionString: databaseUrl });
	const adapter = new PrismaPg(pool);
	const db = new PrismaClient({ adapter });

	const classified: ClassifiedReference[] = [];
	try {
		console.log(
			`[bucket-mismatch] 当前桶=${currentBucket} 旧桶=${legacyAliases.join(",") || "（无，当前桶即旧桶名，跳过改写）"} 模式=${rewriteRefs ? "REWRITE-REFS" : "AUDIT-ONLY"}`,
		);

		const collect = (source: string, value: string | null | undefined) => {
			const item = classifyReference(value, source);
			if (item) classified.push(item);
		};

		const users = await db.user.findMany({
			select: { id: true, image: true, wechatQrCode: true },
		});
		for (const user of users) {
			collect(`user:${user.id}.image`, user.image);
			collect(`user:${user.id}.wechatQrCode`, user.wechatQrCode);
		}

		const organizations = await db.organization.findMany({
			select: {
				id: true,
				logo: true,
				coverImage: true,
				memberQrCode: true,
				audienceQrCode: true,
			},
		});
		for (const org of organizations) {
			collect(`organization:${org.id}.logo`, org.logo);
			collect(`organization:${org.id}.coverImage`, org.coverImage);
			collect(`organization:${org.id}.memberQrCode`, org.memberQrCode);
			collect(
				`organization:${org.id}.audienceQrCode`,
				org.audienceQrCode,
			);
		}

		const attachments = await db.projectAttachment.findMany({
			select: { id: true, fileUrl: true },
		});
		for (const attachment of attachments) {
			collect(
				`projectAttachment:${attachment.id}.fileUrl`,
				attachment.fileUrl,
			);
		}

		const projects = await db.project.findMany({
			select: { id: true, screenshots: true },
		});
		for (const project of projects) {
			for (const [index, screenshot] of project.screenshots.entries()) {
				collect(
					`project:${project.id}.screenshots[${index}]`,
					screenshot,
				);
			}
		}

		const photos = await db.eventPhoto.findMany({
			select: {
				id: true,
				imageUrl: true,
				watermarkedUrl: true,
			},
		});
		for (const photo of photos) {
			collect(`eventPhoto:${photo.id}.imageUrl`, photo.imageUrl);
			collect(
				`eventPhoto:${photo.id}.watermarkedUrl`,
				photo.watermarkedUrl,
			);
		}

		const events = await db.event.findMany({
			select: {
				id: true,
				coverImage: true,
				contentImages: true,
				registrationSuccessImage: true,
				registrationPendingImage: true,
				volunteerWechatQrCode: true,
			},
		});
		for (const event of events) {
			collect(`event:${event.id}.coverImage`, event.coverImage);
			for (const [index, image] of event.contentImages.entries()) {
				collect(`event:${event.id}.contentImages[${index}]`, image);
			}
			collect(
				`event:${event.id}.registrationSuccessImage`,
				event.registrationSuccessImage,
			);
			collect(
				`event:${event.id}.registrationPendingImage`,
				event.registrationPendingImage,
			);
			collect(
				`event:${event.id}.volunteerWechatQrCode`,
				event.volunteerWechatQrCode,
			);
		}

		const byClass = (cls: ReferenceClass) =>
			classified.filter((item) => item.class === cls);
		const legacyRefs = byClass("legacy-bucket");

		console.log(
			`[bucket-mismatch] 引用分类：当前桶 ${byClass("current-bucket").length} / 旧桶 ${legacyRefs.length} / 其他桶 ${byClass("unknown-bucket").length} / 外部 ${byClass("external").length} / 本地相对 ${byClass("local-relative").length} / 裸 path ${byClass("bare-path").length}`,
		);

		// 旧桶引用 → 对象在当前桶是否存在（HeadObject 逐条核查，上限 200 条）
		const legacyExistence: Array<{
			key: string;
			existsInCurrentBucket: boolean;
		}> = [];
		if (legacyRefs.length > 0) {
			const missingS3EnvKey = [
				"S3_ENDPOINT",
				"S3_ACCESS_KEY_ID",
				"S3_SECRET_ACCESS_KEY",
			].find((key) => !process.env[key]?.trim());
			if (missingS3EnvKey) {
				console.warn(
					`[bucket-mismatch] S3 env 缺失 ${missingS3EnvKey}，跳过对象存在性核查（仅盘点引用）。`,
				);
			} else {
				const s3 = new S3Client({
					region: process.env.S3_REGION ?? "auto",
					endpoint: process.env.S3_ENDPOINT,
					credentials: {
						accessKeyId: process.env.S3_ACCESS_KEY_ID as string,
						secretAccessKey: process.env
							.S3_SECRET_ACCESS_KEY as string,
					},
					forcePathStyle: true,
				});
				for (const ref of legacyRefs.slice(0, 200)) {
					if (!ref.key) continue;
					try {
						await s3.send(
							new HeadObjectCommand({
								Bucket: currentBucket,
								Key: ref.key,
							}),
						);
						legacyExistence.push({ key: ref.key, existsInCurrentBucket: true });
					} catch {
						legacyExistence.push({ key: ref.key, existsInCurrentBucket: false });
					}
				}
			}
		}

		// ---- 引用改写（测试环境演练）----
		let rewritten = 0;
		const rewriteLog: string[] = [];
		if (rewriteRefs && legacyRefs.length > 0) {
			const rewriteValue = (value: string): string => {
				let next = value;
				for (const legacyBucket of legacyAliases) {
					next = next.replaceAll(
						`/${legacyBucket}/`,
						`/${currentBucket}/`,
					);
					next = next.replaceAll(
						`${legacyBucket}.`,
						`${currentBucket}.`,
					);
				}
				return next;
			};
			const changedValues = new Map<string, string>();
			for (const ref of legacyRefs) {
				const next = rewriteValue(ref.value);
				if (next !== ref.value) {
					changedValues.set(ref.value, next);
				}
			}
			for (const [oldValue, newValue] of changedValues) {
				// 字段级改写：逐表逐字段精确替换（等值匹配），避免误伤子串
				const ops: Array<Promise<unknown>> = [];
				ops.push(
					db.$executeRawUnsafe(
						`UPDATE "user" SET image = $1 WHERE image = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE "user" SET "wechatQrCode" = $1 WHERE "wechatQrCode" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE organization SET logo = $1 WHERE logo = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE organization SET "coverImage" = $1 WHERE "coverImage" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE organization SET "memberQrCode" = $1 WHERE "memberQrCode" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE organization SET "audienceQrCode" = $1 WHERE "audienceQrCode" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE project_attachment SET "fileUrl" = $1 WHERE "fileUrl" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE project SET screenshots = array_replace(screenshots, $2, $1) WHERE $2 = ANY(screenshots)`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event_photo SET "imageUrl" = $1 WHERE "imageUrl" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event_photo SET "watermarkedUrl" = $1 WHERE "watermarkedUrl" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event SET "coverImage" = $1 WHERE "coverImage" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event SET "contentImages" = array_replace("contentImages", $2, $1) WHERE $2 = ANY("contentImages")`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event SET "registrationSuccessImage" = $1 WHERE "registrationSuccessImage" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event SET "registrationPendingImage" = $1 WHERE "registrationPendingImage" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
					db.$executeRawUnsafe(
						`UPDATE event SET "volunteerWechatQrCode" = $1 WHERE "volunteerWechatQrCode" = $2`,
						newValue,
						oldValue,
					).catch(() => 0),
				);
				const settled = await Promise.all(ops);
				const rows = settled.reduce(
					(sum, result) => sum + (typeof result === "number" ? result : 0),
					0,
				);
				if (rows > 0) {
					rewritten += rows;
					rewriteLog.push(`${oldValue} -> ${newValue} (${rows} 行)`);
				}
			}
			console.log(
				`[bucket-mismatch] 改写完成：${rewritten} 行（旧桶 ${legacyRefs.length} 条引用，去重后 ${changedValues.size} 个值）`,
			);
		} else if (rewriteRefs) {
			console.log(
				"[bucket-mismatch] 无旧桶引用，未执行改写。",
			);
		}

		const report = {
			generatedAt: new Date().toISOString(),
			currentBucket,
			legacyBucket: LEGACY_BUCKET_NAME,
			mode: rewriteRefs ? "rewrite-refs" : "audit-only",
			classCounts: {
				"current-bucket": byClass("current-bucket").length,
				"legacy-bucket": legacyRefs.length,
				"unknown-bucket": byClass("unknown-bucket").length,
				external: byClass("external").length,
				"local-relative": byClass("local-relative").length,
				"bare-path": byClass("bare-path").length,
			},
			legacyReferences: legacyRefs,
			unknownBucketReferences: byClass("unknown-bucket"),
			legacyExistence,
			rewrittenRows: rewritten,
			rewriteLog: rewriteLog.slice(0, 50),
		};

		console.log(
			`[bucket-mismatch] 完成：旧桶引用 ${legacyRefs.length} 条 / 改写 ${rewritten} 行 / 对象存在核查 ${legacyExistence.filter((e) => e.existsInCurrentBucket).length}/${legacyExistence.length}`,
		);

		const outIndex = args.indexOf("--out");
		const outPath = outIndex >= 0 ? args[outIndex + 1] : undefined;
		if (outPath) {
			writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
			console.log(`[bucket-mismatch] 报告已写入 ${outPath}`);
		}
	} finally {
		await db.$disconnect();
		await pool.end();
	}
}

main().catch((error) => {
	console.error("[bucket-mismatch] 执行失败：", error);
	process.exit(1);
});

#!/usr/bin/env node
/**
 * 上传浏览器端 sourcemap 到腾讯云 RUM（MON-03），让 RUM 控制台把压缩堆栈
 * 还原到源码行。零依赖，只用 Node 内置模块（fetch / crypto / fs）。
 *
 * 三步式（官方最佳实践 https://cloud.tencent.com/document/product/248/97909）：
 *   1. DescribeFileCertificate：传数字项目 ID，取按项目前缀授权的临时密钥和桶地址
 *   2. 把 .map 传到 COS，对象键以 `<项目ID>-` 开头：`<项目ID>-<版本>-<文件名>`
 *   3. CreateReleaseFile：登记文件记录（版本 / 文件名 / 对象键 / md5）
 *
 * 命名：RUM 按堆栈里的 JS 文件名找 map，但没公开匹配规则；Turbopack 产出的 map
 * 与 JS 文件名又不同名（a.js 的映射叫 b.js.map）。所以每个 map 登记两次：
 * 真实文件名 b.js.map，以及按 JS 名推导的 a.js.map，两种规则都能命中。
 *
 * 输入是镜像里打包的 /opt/community-sourcemaps.tgz 解开后的目录：
 *   version        构建时写进去的 BUILD_VERSION（与 SDK 上报的 version 一致）
 *   manifest.json  [{ "js": "<相对路径>", "map": "<相对路径>" }]，js 可为 null（孤儿 map）
 *   maps/<相对路径>.js.map
 * 也接受直接指向 next 的 .next/static 目录（此时现场推导映射关系）。
 *
 * 环境变量：
 *   TENCENT_SECRET_ID / TENCENT_SECRET_KEY  调云 API 的密钥
 *   RUM_APP_ID                              RUM 应用的数字项目 ID（OpenAPI 用；
 *                                           注意 SDK 侧的 NEXT_PUBLIC_RUM_ID 是 18 位应用 Key）
 *
 * 用法：node scripts/upload-rum-sourcemaps.mjs --dir <目录> [--version <版本>]
 */

import { createHash, createHmac } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

const args = process.argv.slice(2);
const argOf = (name) => {
	const i = args.indexOf(name);
	return i >= 0 ? args[i + 1] : undefined;
};

const SECRET_ID = process.env.TENCENT_SECRET_ID;
const SECRET_KEY = process.env.TENCENT_SECRET_KEY;
const PROJECT_ID = Number(process.env.RUM_APP_ID);
const DIR = argOf("--dir");
const VERSION_ARG = argOf("--version");
const RUM_HOST = "rum.tencentcloudapi.com";
const RUM_API_VERSION = "2021-06-22";
const UPLOAD_CONCURRENCY = 24;

function sha256(value) {
	return createHash("sha256").update(value).digest("hex");
}

function hmacSha256(key, value, encoding) {
	return createHmac("sha256", key).update(value).digest(encoding);
}

/** Tencent Cloud API 3.0 的 TC3-HMAC-SHA256 签名调用 */
async function tc3(action, payload) {
	const timestamp = Math.floor(Date.now() / 1000);
	const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
	const body = JSON.stringify(payload);
	const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${RUM_HOST}\nx-tc-action:${action.toLowerCase()}\n`;
	const signedHeaders = "content-type;host;x-tc-action";
	const canonicalRequest = `POST\n/\n\n${canonicalHeaders}\n${signedHeaders}\n${sha256(body)}`;
	const credentialScope = `${date}/rum/tc3_request`;
	const stringToSign = `TC3-HMAC-SHA256\n${timestamp}\n${credentialScope}\n${sha256(canonicalRequest)}`;
	const signingKey = hmacSha256(
		hmacSha256(hmacSha256(`TC3${SECRET_KEY}`, date), "rum"),
		"tc3_request",
	);
	const signature = hmacSha256(signingKey, stringToSign, "hex");
	const response = await fetch(`https://${RUM_HOST}/`, {
		method: "POST",
		headers: {
			Authorization: `TC3-HMAC-SHA256 Credential=${SECRET_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
			"Content-Type": "application/json; charset=utf-8",
			"X-TC-Action": action,
			"X-TC-Timestamp": String(timestamp),
			"X-TC-Version": RUM_API_VERSION,
		},
		body,
	});
	const data = (await response.json()).Response;
	if (data?.Error) {
		throw new Error(`${action}: ${data.Error.Code} ${data.Error.Message}`);
	}
	return data;
}

/** COS PUT Object，签名 v5；临时密钥通过 x-cos-security-token 头传递 */
async function cosPutObject({ certificate, key, body }) {
	const [region, bucket] = certificate.BucketAddress.split(":");
	const now = Math.floor(Date.now() / 1000);
	const keyTime = `${now};${now + 600}`;
	const host = `${bucket}.cos.${region}.myqcloud.com`;
	const pathname = `/${key.split("/").map(encodeURIComponent).join("/")}`;
	const httpString = `put\n${pathname}\n\nhost=${host}\n`;
	const stringToSign = `sha1\n${keyTime}\n${createHash("sha1").update(httpString).digest("hex")}\n`;
	const signKey = createHmac("sha1", certificate.SecretKey).update(keyTime).digest("hex");
	const signature = createHmac("sha1", signKey).update(stringToSign).digest("hex");
	const authorization =
		`q-sign-algorithm=sha1&q-ak=${certificate.SecretID}` +
		`&q-sign-time=${keyTime}&q-key-time=${keyTime}` +
		`&q-header-list=host&q-url-param-list=&q-signature=${signature}`;
	const response = await fetch(`https://${host}${pathname}`, {
		method: "PUT",
		headers: {
			Host: host,
			Authorization: authorization,
			"x-cos-security-token": certificate.SessionToken,
			"Content-Type": "application/json",
		},
		body,
	});
	if (!response.ok) {
		throw new Error(`COS PUT ${key}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
	}
}

function walk(dir, acc = []) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) walk(full, acc);
		else acc.push(full);
	}
	return acc;
}

/** 没有 manifest.json 时，从 JS 文件末尾的 sourceMappingURL 注释现场推导；map 就在各 JS 旁边 */
function deriveManifest(staticDir) {
	const manifest = [];
	for (const file of walk(staticDir)) {
		if (!file.endsWith(".js")) continue;
		const tail = readFileSync(file, "utf8").slice(-400);
		const referenced = (tail.match(/sourceMappingURL=([^\s]+\.map)\s*$/) || [])[1];
		if (!referenced) continue;
		const mapPath = join(dirname(file), referenced);
		if (!existsSync(mapPath)) continue;
		manifest.push({
			js: relative(staticDir, file),
			map: relative(staticDir, mapPath),
		});
	}
	return { manifest, mapsDir: staticDir };
}

async function mapPool(items, worker) {
	const results = [];
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(UPLOAD_CONCURRENCY, items.length) }, async () => {
			while (next < items.length) {
				const index = next++;
				results[index] = await worker(items[index], index);
			}
		}),
	);
	return results;
}

async function main() {
	if (!SECRET_ID || !SECRET_KEY || !PROJECT_ID) {
		console.error(
			"[rum-sourcemaps] 缺少 TENCENT_SECRET_ID / TENCENT_SECRET_KEY / RUM_APP_ID，跳过上传",
		);
		process.exitCode = 1;
		return;
	}
	if (!DIR || !existsSync(DIR)) {
		console.error("[rum-sourcemaps] --dir 指向的目录不存在");
		process.exitCode = 1;
		return;
	}

	// 镜像打包：manifest.json + maps/ + version；否则按 .next/static 目录处理
	let manifest;
	let mapsDir;
	const manifestPath = join(DIR, "manifest.json");
	if (existsSync(manifestPath)) {
		manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
		mapsDir = join(DIR, "maps");
	} else {
		({ manifest, mapsDir } = deriveManifest(DIR));
	}
	if (manifest.length === 0) {
		console.error("[rum-sourcemaps] 没有找到 sourcemap，先执行 next build");
		process.exitCode = 1;
		return;
	}

	const versionFile = join(DIR, "version");
	const version =
		(existsSync(versionFile) && readFileSync(versionFile, "utf8").trim()) ||
		VERSION_ARG ||
		"";
	if (!version) {
		console.error("[rum-sourcemaps] 缺少版本：包里没有 version 文件，也没传 --version");
		process.exitCode = 1;
		return;
	}
	if (VERSION_ARG && VERSION_ARG !== version) {
		// SDK 上报的是镜像里烘焙的 version，登记必须跟它一致，否则 RUM 匹配不到 map
		console.warn(
			`[rum-sourcemaps] 镜像里的版本 ${version} 与 workflow 的 ${VERSION_ARG} 不一致，按镜像里的登记`,
		);
	}

	// 每个 map 登记两次：真实文件名 + 按 JS 名推导的名字。推导名若与某个真实 map
	// 文件同名（两个不同 chunk 撞名），会覆盖别人的映射，这种只保留真实文件名。
	const realNames = new Set(manifest.map((entry) => basename(entry.map)));
	const plans = [];
	for (const entry of manifest) {
		const mapPath = join(mapsDir, entry.map);
		if (!existsSync(mapPath)) {
			console.error(`[rum-sourcemaps] manifest 指向的文件不存在: ${entry.map}`);
			process.exitCode = 1;
			return;
		}
		const realName = basename(entry.map);
		plans.push({ fileName: realName, mapPath });
		const derivedName = entry.js ? `${basename(entry.js)}.map` : null;
		if (derivedName && derivedName !== realName) {
			if (realNames.has(derivedName)) {
				console.warn(
					`[rum-sourcemaps] ${derivedName} 已是另一个 map 的真实文件名，${entry.js} 只登记真实文件名`,
				);
			} else {
				plans.push({ fileName: derivedName, mapPath });
			}
		}
	}

	console.log(
		`[rum-sourcemaps] 项目 ${PROJECT_ID} 版本 ${version}：${manifest.length} 个 map，登记 ${plans.length} 条记录`,
	);

	const certificate = await tc3("DescribeFileCertificate", {
		ID: PROJECT_ID,
		Timeout: 1800,
	});
	if (!certificate.BucketAddress) {
		throw new Error(`DescribeFileCertificate 没有返回桶地址: ${JSON.stringify(certificate)}`);
	}

	const records = await mapPool(plans, async ({ fileName, mapPath }) => {
		const body = readFileSync(mapPath);
		const key = `${PROJECT_ID}-${version}-${fileName}`;
		await cosPutObject({ certificate, key, body });
		return {
			Version: version,
			FileName: fileName,
			FileKey: key,
			FileHash: createHash("md5").update(body).digest("hex"),
		};
	});

	// 接口限频 20 次/秒，分批登记
	for (let i = 0; i < records.length; i += 100) {
		await tc3("CreateReleaseFile", { ProjectID: PROJECT_ID, Files: records.slice(i, i + 100) });
	}
	console.log(`[rum-sourcemaps] 完成：上传并登记 ${records.length} 条（版本 ${version}）`);
}

main().catch((error) => {
	console.error(`[rum-sourcemaps] 上传失败: ${error instanceof Error ? error.message : error}`);
	process.exitCode = 1;
});

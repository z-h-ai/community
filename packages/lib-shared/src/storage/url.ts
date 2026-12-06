import { config } from "@community/config";

const isAbsoluteUrl = (value: string) =>
	/^https?:\/\//i.test(value) ||
	value.startsWith("//") ||
	value.startsWith("data:");

const trimSlashes = (value: string) => value.replace(/^\/+|\/+$/g, "");

export function getPublicStorageUrl(
	value: string | null | undefined,
): string | null {
	if (!value) {
		return null;
	}

	if (isAbsoluteUrl(value)) {
		return value;
	}

	// 同源完整路径直接回读（T-ORG-E2E-S3-01 S3ORG-1）：local driver 的
	// publicUrl=/api/uploads/file/<bucket>/<path> 与 buildPublicUrl 兜底产物
	// 都以 / 开头，是可直接回读的完整路径而非 bucket 相对 key。落库 key 由
	// 服务端分配（storage/upload-paths isValidObjectKey 禁止以 / 开头），故
	// 以 / 开头的落库值不可能是裸 key；再拼 endpoint 会产出外网断链（COS
	// 域名下无此文件）。
	if (value.startsWith("/")) {
		return value;
	}

	const endpoint = config.storage.endpoints.public;

	if (!endpoint) {
		return value;
	}

	const normalizedEndpoint = endpoint.replace(/\/+$/, "");
	const normalizedValue = trimSlashes(value);

	return `${normalizedEndpoint}/${normalizedValue}`;
}

export function mapPublicStorageUrls<T extends Record<string, any>>(
	record: T,
	keys: Array<keyof T>,
): T {
	const result = { ...record } as T;

	for (const key of keys) {
		const currentValue = result[key];
		result[key] = getPublicStorageUrl(
			currentValue as string | null | undefined,
		) as T[typeof key];
	}

	return result;
}

const ORGANIZATION_STORAGE_KEYS = [
	"logo",
	"coverImage",
	"audienceQrCode",
	"memberQrCode",
] as const;

export function withOrganizationPublicUrls<T extends Record<string, any>>(
	organization: T,
): T {
	const keys = ORGANIZATION_STORAGE_KEYS.filter((key) => key in organization);
	return mapPublicStorageUrls(organization, keys as Array<keyof T>);
}

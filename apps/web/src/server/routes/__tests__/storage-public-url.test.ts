import { config } from "@community/config";
import {
	getPublicStorageUrl,
	mapPublicStorageUrls,
	withOrganizationPublicUrls,
} from "@community/lib-shared/storage/url";

describe("getPublicStorageUrl", () => {
	test("null/undefined/空串返回 null", () => {
		expect(getPublicStorageUrl(null)).toBeNull();
		expect(getPublicStorageUrl(undefined)).toBeNull();
		expect(getPublicStorageUrl("")).toBeNull();
	});

	test("http(s)/协议相对/data URL 原样直通", () => {
		expect(getPublicStorageUrl("https://cdn.example.com/a.png")).toBe(
			"https://cdn.example.com/a.png",
		);
		expect(getPublicStorageUrl("//cdn.example.com/a.png")).toBe(
			"//cdn.example.com/a.png",
		);
		expect(getPublicStorageUrl("data:image/png;base64,AAAA")).toBe(
			"data:image/png;base64,AAAA",
		);
	});

	test("S3ORG-1：同源完整路径（/ 开头）直通，不拼 endpoint", () => {
		const localUrl =
			"/api/uploads/file/hackweek-public-1303088253/public/1.png";
		expect(getPublicStorageUrl(localUrl)).toBe(localUrl);
		expect(getPublicStorageUrl("/fallback/path.png")).toBe(
			"/fallback/path.png",
		);
	});

	test("裸 key（S3 相对路径）拼公开 endpoint", () => {
		const endpoint = config.storage.endpoints.public;
		expect(getPublicStorageUrl("org-1/logo.png")).toBe(
			`${endpoint}/org-1/logo.png`,
		);
		expect(getPublicStorageUrl("cover-org-1-x.png")).toBe(
			`${endpoint}/cover-org-1-x.png`,
		);
	});
});

describe("withOrganizationPublicUrls", () => {
	test("local driver 落库的相对 URL 四字段直通", () => {
		const org = {
			id: "org-1",
			logo: "/api/uploads/file/bucket/public/logo.png",
			coverImage: "/api/uploads/file/bucket/public/cover.png",
			audienceQrCode: "/api/uploads/file/bucket/public/qr.png",
			memberQrCode: "/api/uploads/file/bucket/public/mqr.png",
		};
		const mapped = withOrganizationPublicUrls(org);
		expect(mapped.logo).toBe(org.logo);
		expect(mapped.coverImage).toBe(org.coverImage);
		expect(mapped.audienceQrCode).toBe(org.audienceQrCode);
		expect(mapped.memberQrCode).toBe(org.memberQrCode);
	});

	test("裸 path 四字段拼 endpoint，无值字段不动", () => {
		const endpoint = config.storage.endpoints.public;
		const mapped = withOrganizationPublicUrls({
			id: "org-2",
			logo: "org-2-logo.png",
			summary: "文案字段不受影响",
		});
		expect(mapped.logo).toBe(`${endpoint}/org-2-logo.png`);
		expect((mapped as any).summary).toBe("文案字段不受影响");
	});

	test("mapPublicStorageUrls 复用同一语义", () => {
		expect(mapPublicStorageUrls({ v: "/x/y.png" }, ["v"]).v).toBe(
			"/x/y.png",
		);
	});
});

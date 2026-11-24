import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserAvatarUpload, extractErrorDetail } from "../UserAvatarUpload";

/**
 * T-ACCT-V5-02：头像上传失败原因透出与状态收敛。
 *
 * D-诊断：Origin 非 trusted（127.0.0.1/局域网 IP/端口转发域）时
 * signed-url 200 → PUT 200 → POST /api/auth/update-user 403 INVALID_ORIGIN，
 * UI 只弹通用「无法更新头像」——根因是 better-auth client（better-fetch
 * 非抛出路径）返回的 error 是普通对象 { ...body, status, statusText }，
 * 不是 Error 实例，`throw error` 后 `instanceof Error` 判不出。
 *
 * 本文件用 factory mock 打通模块图（vitest.config alias 不含 @account
 * 与 @shared 前缀，但 vi.mock factory 可按裸说明符拦截），直接驱动组件的
 * onCrop 链路验证：错误文案映射、fileUploaded 阶段文案、成功链路不回归。
 */
const mocks = vi.hoisted(() => ({
	reloadSession: vi.fn(async () => {}),
	updateUser: vi.fn(),
	mutateAsync: vi.fn(),
	moderation: vi.fn(async () => {}),
}));

vi.mock("@/modules/shared/components/UserAvatar", () => ({
	UserAvatar: () => null,
}));
vi.mock("@account/auth/hooks/use-session", () => ({
	useSession: () => ({
		user: { id: "user-1", name: "Tester", image: null },
		reloadSession: mocks.reloadSession,
	}),
}));
vi.mock("@account/shared/lib/api", () => ({
	useSignedUploadUrlMutation: () => ({ mutateAsync: mocks.mutateAsync }),
}));
vi.mock("@community/lib-client/auth/client", () => ({
	authClient: { updateUser: mocks.updateUser },
}));
vi.mock("@community/lib-client/content-moderation/client", () => ({
	requestImageModeration: mocks.moderation,
}));
vi.mock("@community/ui/shared/Spinner", () => ({ Spinner: () => null }));
vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) =>
		key === "settings.account.avatar.notifications.error"
			? "无法更新头像"
			: key,
}));
// 捕获 CropImageDialog 的 onCrop：mock 工厂把 props.onCrop 存进槽位，
// 测试直接驱动完整上传链路（签名 → PUT → 审核 → update-user）
const cropSlot = vi.hoisted(() => ({
	onCrop: null as null | ((b: Blob | null) => Promise<void>),
}));

vi.mock("../CropImageDialog", () => ({
	CropImageDialog: (props: {
		open: boolean;
		onCrop: (blob: Blob | null) => Promise<void>;
	}) => {
		cropSlot.onCrop = props.onCrop;
		return React.createElement(
			"div",
			{ "data-testid": "crop-dialog-capture" },
			"capture",
		);
	},
}));

const render = () => {
	const onError = vi.fn();
	renderToStaticMarkup(
		<UserAvatarUpload onSuccess={() => {}} onError={onError} />,
	);
	return { onError };
};

const pngBlob = () => new Blob(["png"], { type: "image/png" });

describe("extractErrorDetail（T-ACCT-V5-02 错误形态解析）", () => {
	it("better-auth 普通对象错误：message · code · HTTP status 拼接", () => {
		expect(
			extractErrorDetail({
				code: "INVALID_ORIGIN",
				message: "Invalid origin",
				status: 403,
				statusText: "FORBIDDEN",
			}),
		).toBe("Invalid origin · INVALID_ORIGIN · HTTP 403");
	});

	it("Error 实例：取 message", () => {
		expect(extractErrorDetail(new Error("Failed to upload image"))).toBe(
			"Failed to upload image",
		);
	});

	it("字符串错误：原样", () => {
		expect(extractErrorDetail("网络中断")).toBe("网络中断");
	});

	it("空对象/空串/对象无可用字段：null（走通用文案兜底）", () => {
		expect(extractErrorDetail({})).toBeNull();
		expect(extractErrorDetail("   ")).toBeNull();
		expect(extractErrorDetail({ statusText: "FORBIDDEN", body: {} })).toBe(
			null,
		);
		expect(extractErrorDetail(null)).toBeNull();
		expect(extractErrorDetail(undefined)).toBeNull();
	});

	it("重复信息去重：message 与 code 相同只保留一份", () => {
		expect(
			extractErrorDetail({ message: "boom", code: "boom", status: 500 }),
		).toBe("boom · HTTP 500");
	});
});

describe("onCrop 失败文案映射（T-ACCT-V5-02）", () => {
	beforeEach(() => {
		mocks.mutateAsync.mockReset();
		mocks.updateUser.mockReset();
		mocks.moderation.mockReset().mockResolvedValue(undefined);
		mocks.reloadSession.mockClear();
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ ok: true })),
		);
	});

	it("update-user 403 INVALID_ORIGIN：文案=已上传但保存失败+真实原因", async () => {
		mocks.mutateAsync.mockResolvedValue({
			signedUrl: "http://127.0.0.1:19000/signed",
			publicUrl: "/api/uploads/file/bucket/p.png",
		});
		mocks.updateUser.mockResolvedValue({
			data: null,
			error: {
				code: "INVALID_ORIGIN",
				message: "Invalid origin",
				status: 403,
				statusText: "FORBIDDEN",
			},
		});

		const { onError } = render();
		await cropSlot.onCrop?.(pngBlob());

		expect(onError).toHaveBeenCalledWith(
			"头像文件已上传但保存失败：Invalid origin · INVALID_ORIGIN · HTTP 403",
		);
		// 成功链路不得误触发
		expect(mocks.reloadSession).not.toHaveBeenCalled();
	});

	it("PUT 前失败（签名/审核/未知）：文案=通用文案+真实 message", async () => {
		mocks.mutateAsync.mockRejectedValue(new Error("quota exceeded"));

		const { onError } = render();
		await cropSlot.onCrop?.(pngBlob());

		expect(onError).toHaveBeenCalledWith("无法更新头像：quota exceeded");
	});

	it("完全无信息：onError(undefined)（上层落通用文案，不捏造原因）", async () => {
		mocks.mutateAsync.mockRejectedValue(undefined);

		const { onError } = render();
		await cropSlot.onCrop?.(pngBlob());

		expect(onError).toHaveBeenCalledWith(undefined);
	});

	it("审核失败（fileUploaded 阶段）：文案=已上传但保存失败+审核 message", async () => {
		mocks.mutateAsync.mockResolvedValue({
			signedUrl: "http://127.0.0.1:19000/signed",
			publicUrl: "/api/uploads/file/bucket/p2.png",
		});
		mocks.moderation.mockRejectedValue(
			new Error("图片安全审核失败，请稍后重试"),
		);

		const { onError } = render();
		await cropSlot.onCrop?.(pngBlob());

		expect(onError).toHaveBeenCalledWith(
			"头像文件已上传但保存失败：图片安全审核失败，请稍后重试",
		);
	});
});

describe("成功链路不回归（session 链即时更新）", () => {
	beforeEach(() => {
		mocks.mutateAsync.mockReset();
		mocks.updateUser.mockReset();
		mocks.moderation.mockReset().mockResolvedValue(undefined);
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ ok: true })),
		);
	});

	it("全链路成功：reloadSession → onSuccess，错误回调不触发", async () => {
		mocks.mutateAsync.mockResolvedValue({
			signedUrl: "http://signed",
			publicUrl: "/api/uploads/file/bucket/p3.png",
		});
		mocks.updateUser.mockResolvedValue({
			data: { id: "user-1" },
			error: null,
		});

		const onSuccess = vi.fn();
		const onError = vi.fn();
		renderToStaticMarkup(
			<UserAvatarUpload onSuccess={onSuccess} onError={onError} />,
		);
		await cropSlot.onCrop?.(pngBlob());

		// 86ab66a 既有行为：update-user 成功后 reloadSession 同步 session 链
		//（顶栏头像立即更新），再 onSuccess 弹成功 toast
		expect(mocks.updateUser).toHaveBeenCalledWith({
			image: expect.any(String),
		});
		expect(mocks.reloadSession).toHaveBeenCalledTimes(1);
		expect(onSuccess).toHaveBeenCalledTimes(1);
		expect(onError).not.toHaveBeenCalled();
	});
});

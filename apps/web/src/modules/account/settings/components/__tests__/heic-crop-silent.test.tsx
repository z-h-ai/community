import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// DEF-ACCOUNT-008（B3）：TC-ACCOUNT-012 —— HEIC 伪裁剪静默收口断言。
// 仓内无 jsdom/testing-library，沿用 renderToStaticMarkup + 轻量桩模式：
//  1. 解码状态机 waitForCropDecode（纯函数，注入探针）；
//  2. 三处上传口（组织 logo/组织封面/头像）裁剪产物为 null 时必须明确
//     报错（此前组织两处静默 return——「点了没反应」）；
//  3. 不支持类型被 dropzone 拒绝时必须明确提示（此前无 onDropRejected，
//     HEIC 在仅收 JPG/PNG 的组织两处同样「选了没反应」）。

vi.mock("sonner", () => ({
	toast: {
		error: vi.fn(),
		success: vi.fn(),
	},
}));

// 捕获 useDropzone 配置，便于直接触发 onDropRejected（无浏览器环境）
let dropzoneConfig: {
	onDrop?: (files: File[]) => void;
	onDropRejected?: () => void;
} | null = null;

vi.mock("react-dropzone", () => ({
	useDropzone: (config: {
		onDrop?: (files: File[]) => void;
		onDropRejected?: () => void;
	}) => {
		dropzoneConfig = config;
		return {
			getRootProps: () => ({}),
			getInputProps: () => ({}),
			isDragActive: false,
		};
	},
}));

// 裁剪框桩：渲染时立即以「源图不可解码 → 产物 null」回调（HEIC@Chromium 形态）
vi.mock("../CropImageDialog", () => ({
	CropImageDialog: ({
		onCrop,
	}: {
		onCrop: (croppedImage: Blob | null) => void;
	}) => {
		onCrop(null);
		return null;
	},
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("@tanstack/react-query", () => ({
	useQueryClient: () => ({
		setQueryData: vi.fn(),
		invalidateQueries: vi.fn(),
	}),
}));

const mockOrg = {
	id: "org-id-heic-1",
	slug: "org-heic",
	name: "HEIC 测试组织",
	logo: null,
	coverImage: null,
};

vi.mock("@account/organizations/hooks/use-active-organization", () => ({
	useActiveOrganization: () => ({
		activeOrganization: mockOrg,
		refetchActiveOrganization: vi.fn(),
	}),
}));

// vitest.config 的 alias 未映射 @account/*（既有基建缺口）：按源码内原始
// specifier 字符串拦截，打通组件加载（见 organization-tabbed-page 测试注）
vi.mock("@account/organizations/components/huahuo-org-settings", () => ({
	HH_CARD: "",
	HH_H3: "",
	HH_META: "",
	HH_MUTED_TEXT: "",
}));

vi.mock("@account/organizations/lib/api", () => ({
	activeOrganizationQueryKey: (slug: string) => ["org", slug],
	extractOrganizationApiError: () => null,
	organizationListQueryKey: ["orgs"],
}));

vi.mock("@account/shared/lib/api", () => ({
	useSignedUploadUrlMutation: () => ({
		mutateAsync: vi.fn(),
	}),
}));

vi.mock("@community/lib-client/content-moderation/client", () => ({
	requestImageModeration: vi.fn(),
}));

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: {
		updateUser: vi.fn(async () => ({ error: null })),
	},
}));

vi.mock("@account/auth/hooks/use-session", () => ({
	useSession: () => ({
		user: { id: "user-heic-1", name: "HEIC Tester", image: null },
		reloadSession: vi.fn(),
	}),
}));

vi.mock("@/modules/shared/components/UserAvatar", () => ({
	UserAvatar: () => null,
}));

vi.mock("@shared/organizations/components/OrganizationLogo", () => ({
	OrganizationLogo: () => null,
}));

vi.mock("@community/ui/shared/Spinner", () => ({
	Spinner: () => null,
}));

import { toast } from "sonner";

import { OrganizationCoverImageForm } from "../../../organizations/components/OrganizationCoverImageForm";
import { OrganizationLogoForm } from "../../../organizations/components/OrganizationLogoForm";
import { UserAvatarUpload } from "../UserAvatarUpload";
import {
	UNPARSABLE_IMAGE_MESSAGE,
	UNSUPPORTED_IMAGE_MESSAGE_AVATAR,
	UNSUPPORTED_IMAGE_MESSAGE_JPG_PNG,
	waitForCropDecode,
} from "../crop-image-decode";

const toastError = vi.mocked(toast.error);

describe("waitForCropDecode 解码状态机（DEF-ACCOUNT-008）", () => {
	it("已解码 → 立即 true（快路径）", async () => {
		const result = await waitForCropDecode({
			isDecoded: () => true,
			hasFailed: () => false,
		});
		expect(result).toBe(true);
	});

	it("已判加载失败 → 立即 false（不再干等超时）", async () => {
		const result = await waitForCropDecode({
			isDecoded: () => false,
			hasFailed: () => true,
		});
		expect(result).toBe(false);
	});

	it("慢解码（100ms 后就绪）→ 等待后 true（可解码图不再被误报）", async () => {
		let decoded = false;
		setTimeout(() => {
			decoded = true;
		}, 100);
		const result = await waitForCropDecode({
			isDecoded: () => decoded,
			hasFailed: () => false,
			deadlineMs: 5000,
			pollIntervalMs: 20,
		});
		expect(result).toBe(true);
	});

	it("始终不解码 → 到 deadline 返回 false（走明确报错分支）", async () => {
		const result = await waitForCropDecode({
			isDecoded: () => false,
			hasFailed: () => false,
			deadlineMs: 120,
			pollIntervalMs: 20,
		});
		expect(result).toBe(false);
	});
});

describe("上传口静默收口（TC-ACCOUNT-012）", () => {
	it("组织 logo：裁剪产物 null → 明确报错而非静默 return", () => {
		toastError.mockClear();
		dropzoneConfig = null;
		renderToStaticMarkup(<OrganizationLogoForm />);
		expect(toastError).toHaveBeenCalledWith(UNPARSABLE_IMAGE_MESSAGE);
	});

	it("组织封面：裁剪产物 null → 明确报错而非静默 return", () => {
		toastError.mockClear();
		dropzoneConfig = null;
		renderToStaticMarkup(<OrganizationCoverImageForm />);
		expect(toastError).toHaveBeenCalledWith(UNPARSABLE_IMAGE_MESSAGE);
	});

	it("组织 logo：不支持类型被 dropzone 拒绝 → 明确提示（HEIC 于 JPG/PNG 白名单）", () => {
		toastError.mockClear();
		dropzoneConfig = null;
		renderToStaticMarkup(<OrganizationLogoForm />);
		expect(dropzoneConfig?.onDropRejected).toBeTypeOf("function");
		dropzoneConfig?.onDropRejected?.();
		expect(toastError).toHaveBeenCalledWith(
			UNSUPPORTED_IMAGE_MESSAGE_JPG_PNG,
		);
	});

	it("头像：不支持类型被 dropzone 拒绝 → 明确提示（accept 放行 HEIC 口径）", () => {
		toastError.mockClear();
		dropzoneConfig = null;
		const onError = vi.fn();
		renderToStaticMarkup(
			<UserAvatarUpload onSuccess={() => {}} onError={onError} />,
		);
		expect(dropzoneConfig?.onDropRejected).toBeTypeOf("function");
		dropzoneConfig?.onDropRejected?.();
		expect(onError).toHaveBeenCalledWith(UNSUPPORTED_IMAGE_MESSAGE_AVATAR);
	});

	it("头像：裁剪产物 null → onError 明确报错（回归守卫，98c098e 口径不变）", () => {
		toastError.mockClear();
		dropzoneConfig = null;
		const onError = vi.fn();
		renderToStaticMarkup(
			<UserAvatarUpload onSuccess={() => {}} onError={onError} />,
		);
		expect(onError).toHaveBeenCalledWith(UNPARSABLE_IMAGE_MESSAGE);
	});
});

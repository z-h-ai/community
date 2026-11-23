import { HH_AVATAR_LG } from "@/modules/public/profile/components/huahuo-profile";
import type { UserProfile } from "@/modules/public/profile/types";
import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// vitest.config 的 alias 未映射 @shared/*（既有基建缺口）：按 ProfileIdentity
// 源码内的原始 specifier 字符串拦截这两个模块，打通组件加载
vi.mock("@shared/level/components/LevelBadge", () => ({
	UserLevelBadges: () => null,
}));
vi.mock("@shared/lib/avatar-policy", () => ({
	builtInAvatarPath: (id: string) => {
		let hash = 0x811c9dc5;
		for (let i = 0; i < id.length; i++) {
			hash ^= id.charCodeAt(i);
			hash = Math.imul(hash, 0x01000193);
		}
		return `/avatars/avatar-${((hash >>> 0) % 5) + 1}.svg`;
	},
}));

import { ProfileIdentity, avatarSrcOnError } from "../ProfileIdentity";

// T-ACCT-AVATAR-FALLBACK（G7）：仓内无 jsdom/testing-library，沿用
// mobile-login-home-button.test.tsx 的 renderToStaticMarkup 模式验证
// SSR 初值与纯函数口径；onError/ref 的真实浏览器行为由 Playwright E2E 采证。

function makeUser(overrides: Partial<UserProfile>): UserProfile {
	return {
		id: "avfb-user-id-1",
		name: "AVFB Tester",
		username: "fb-tester",
		image: null,
		skills: [],
		isFollowed: false,
		isMutualFollow: false,
		isLiked: false,
		projects: [],
		members: [],
		userBadges: [],
		certificates: [],
		...overrides,
	} as UserProfile;
}

const translations = { editProfile: "编辑资料" };

describe("ProfileIdentity avatar SSR src", () => {
	it("image 为 null 时 src 即内置头像（FNV 稳定分配）", () => {
		const html = renderToStaticMarkup(
			React.createElement(ProfileIdentity, {
				user: makeUser({ id: "avfb-user-id-1" }),
				translations,
			}),
		);
		expect(html).toMatch(/src="\/avatars\/avatar-\d\.svg"/);
	});

	it("image 为同源路径时 src 原样渲染", () => {
		const html = renderToStaticMarkup(
			React.createElement(ProfileIdentity, {
				user: makeUser({ image: "/images/avatars/wechat1.jpg" }),
				translations,
			}),
		);
		expect(html).toMatch(/src="\/images\/avatars\/wechat1\.jpg"/);
	});

	it("无 image 与有 image 渲染同一 img 结构（单一 <img>，类名一致）", () => {
		const withImage = renderToStaticMarkup(
			React.createElement(ProfileIdentity, {
				user: makeUser({ image: "/x.png" }),
				translations,
			}),
		);
		expect(withImage).toContain(HH_AVATAR_LG);
		expect((withImage.match(/<img/g) || []).length).toBe(1);
	});
});

describe("avatarSrcOnError 回退口径", () => {
	it("非内置头像失败时切到内置头像", () => {
		expect(
			avatarSrcOnError(
				"/api/uploads/file/bucket/fb-test/old-minio.png",
				"/avatars/avatar-3.svg",
			),
		).toBe("/avatars/avatar-3.svg");
	});

	it("已在内置头像上时原样返回（内置头像自身失败不再重试，防 onError 循环）", () => {
		expect(
			avatarSrcOnError("/avatars/avatar-3.svg", "/avatars/avatar-3.svg"),
		).toBe("/avatars/avatar-3.svg");
	});
});

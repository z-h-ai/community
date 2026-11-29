import { config } from "@community/config";
import { db } from "@community/lib-server/database";
import { describe, expect, test, vi } from "vitest";
import { ProfileHeader } from "../../../../../../modules/public/profile/components/ProfileHeader";

// T-ACCT-AVATAR-FALLBACK（G1）：/u/[username] server 出口的 user.image 归一。
// page.tsx 依赖 db/getSession/next-intl 与三个重组件段块，这里全部以最小 mock
// 替身打通模块加载，仅验证出口数据的 src 形态（local driver 归一 / S3 透传）。
vi.mock(
	"../../../../../../modules/public/profile/components/ProfileHeader",
	() => ({
		ProfileHeader: () => null,
	}),
);
vi.mock("@community/lib-server/database", () => ({
	db: {
		user: {
			findFirst: vi.fn(),
			update: vi.fn(() => ({ catch: () => {} })),
		},
		project: { findMany: vi.fn(async () => []) },
		member: { findMany: vi.fn(async () => []) },
		userBadge: { findMany: vi.fn(async () => []) },
		projectAward: { findMany: vi.fn(async () => []) },
	},
}));
vi.mock("@shared/auth/lib/server", () => ({
	getSession: vi.fn(async () => null),
}));
vi.mock("next-intl/server", () => ({
	getLocale: async () => "zh",
	getTranslations: async () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
	notFound: () => {
		throw new Error("notFound");
	},
}));
vi.mock(
	"../../../../../../modules/public/profile/components/ProjectsSection",
	() => ({
		ProjectsSection: () => null,
	}),
);
vi.mock(
	"../../../../../../modules/public/profile/components/OrganizationsSection",
	() => ({
		OrganizationsSection: () => null,
	}),
);
vi.mock(
	"../../../../../../modules/public/profile/components/AchievementsSection",
	() => ({
		AchievementsSection: () => null,
	}),
);
vi.mock(
	"../../../../../../modules/public/shared/components/UserSlideDeck",
	() => ({
		UserSlideDeckModal: () => null,
	}),
);
vi.mock(
	"../../../../../../modules/public/shared/components/UserSlideDeckUtils",
	() => ({
		UserSlideDeckUtils: () => null,
	}),
);

import PublicProfilePage from "../page";

const endpoint = config.storage.endpoints.public;
const bucket = config.storage.bucketNames.public;
const endpointHost = new URL(endpoint).hostname;

const DB_USER = {
	id: "avfb-user-id-1",
	name: "AVFB Tester",
	email: "avfb@test.local",
	username: "fb-oldminio",
	bio: null,
	region: null,
	phoneNumber: null,
	gender: "NOT_SPECIFIED",
	userRoleString: null,
	currentWorkOn: null,
	skills: [],
	whatICanOffer: null,
	whatIAmLookingFor: null,
	lifeStatus: null,
	lastProfileUpdate: null,
	githubUrl: null,
	twitterUrl: null,
	websiteUrl: null,
	wechatId: null,
	wechatQrCode: null,
	profilePublic: true,
	showEmail: false,
	showWechat: false,
	cpValue: 0,
	joinedAt: new Date("2026-01-01"),
	profileViews: 0,
	membershipLevel: null,
};

const findFirstMock = vi.mocked(db.user.findFirst);

/** 在页面返回的元素树里找 ProfileHeader 节点，取其 user props */
function findProfileHeaderUser(root: unknown): Record<string, unknown> {
	const stack: unknown[] = [root];
	while (stack.length > 0) {
		const node = stack.pop();
		if (Array.isArray(node)) {
			stack.push(...node);
			continue;
		}
		if (!node || typeof node !== "object") continue;
		const el = node as {
			type?: unknown;
			props?: { children?: unknown; user?: unknown };
		};
		if (el.type === ProfileHeader) {
			return el.props as { user: Record<string, unknown> };
		}
		if (el.props && typeof el.props === "object") {
			stack.push((el.props as { children?: unknown }).children);
		}
	}
	throw new Error("ProfileHeader not found in page element tree");
}

async function pageImageFor(
	username: string,
	image: string | null,
): Promise<string | null> {
	findFirstMock.mockResolvedValue({
		...DB_USER,
		username,
		image,
	});
	const tree = await PublicProfilePage({
		params: Promise.resolve({ username }),
	});
	const props = findProfileHeaderUser(tree);
	return ((props.user as { image?: string | null }).image ?? null) as
		| string
		| null;
}

describe("/u/[username] page exit user.image normalization", () => {
	test("local driver：minio 绝对 URL 归一为同源回读路径", async () => {
		process.env.UPLOAD_DRIVER = "local";
		expect(
			await pageImageFor(
				"fb-oldminio",
				`http://${endpointHost}:19000/${bucket}/fb-test/old-minio.png`,
			),
		).toBe(`/api/uploads/file/${bucket}/fb-test/old-minio.png`);
	});

	test("local driver：裸存储 path 归一为同源回读路径", async () => {
		process.env.UPLOAD_DRIVER = "local";
		expect(
			await pageImageFor("fb-barekey", "FBareKey1234567890-test.png"),
		).toBe(`/api/uploads/file/${bucket}/FBareKey1234567890-test.png`);
	});

	test("local driver：合法内置路径（/ 开头）原样保留", async () => {
		process.env.UPLOAD_DRIVER = "local";
		expect(
			await pageImageFor("fb-builtin", "/images/avatars/wechat1.jpg"),
		).toBe("/images/avatars/wechat1.jpg");
	});

	test("local driver：null image 保持 null（内置头像分支不受影响）", async () => {
		process.env.UPLOAD_DRIVER = "local";
		expect(await pageImageFor("fb-null", null)).toBeNull();
	});

	test("S3 driver：绝对 URL 原样透传（部署行为零变化）", async () => {
		process.env.UPLOAD_DRIVER = "s3";
		const raw = `http://${endpointHost}:19000/${bucket}/fb-test/old-minio.png`;
		expect(await pageImageFor("fb-oldminio", raw)).toBe(raw);
	});

	test("S3 driver：裸存储 path 原样透传", async () => {
		process.env.UPLOAD_DRIVER = "s3";
		expect(
			await pageImageFor("fb-barekey", "FBareKey1234567890-test.png"),
		).toBe("FBareKey1234567890-test.png");
		process.env.UPLOAD_DRIVER = "local";
	});
});

// 作品隔离（F2）：公开名片是「个人作品」的展示面。活动投稿流创建的作品
// （project.isSubmission=true）只属于活动，不应出现在作者名片的 作品 区块。
describe("/u/[username] page 作品隔离", () => {
	test("名片作品列表 where 带 isSubmission=false", async () => {
		findFirstMock.mockResolvedValue({
			...DB_USER,
			username: "fb-works",
		});

		await PublicProfilePage({
			params: Promise.resolve({ username: "fb-works" }),
		});

		expect(db.project.findMany).toHaveBeenCalledTimes(1);
		expect(
			vi.mocked(db.project.findMany).mock.calls[0][0]?.where,
		).toStrictEqual({
			userId: DB_USER.id,
			isComplete: true,
			isSubmission: false,
		});
	});
});

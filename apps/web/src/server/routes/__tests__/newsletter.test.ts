import { beforeEach, describe, expect, it, vi } from "vitest";
import { newsletterRouter } from "../newsletter";

/**
 * newsletter 路由单测（router.request 模式，风格对齐 profile-update.test.ts）。
 * db / sendEmail / localeMiddleware 全部 mock：
 * - DEF-SHELL-003（B3）：订阅落库断言——已注册邮箱 upsert UserEmailPreference
 *   （subscribeNewsletter=true）；未注册邮箱不写库（userId 唯一键无宿主），
 *   维持邮件服务商侧存储；写库失败不阻塞发信（204）
 */
const dbMock = vi.hoisted(() => ({
	user: {
		findFirst: vi.fn(),
	},
	userEmailPreference: {
		upsert: vi.fn(),
	},
}));

const mailMock = vi.hoisted(() => ({
	sendEmail: vi.fn(),
}));

vi.mock("@community/lib-server/database/prisma", () => ({ db: dbMock }));
vi.mock("@community/lib-server/mail", () => mailMock);

vi.mock("../../middleware/locale", () => ({
	localeMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("locale", "zh");
		await next();
	},
}));

const postSignup = (email: string) =>
	newsletterRouter.request("/newsletter/signup", {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ email }).toString(),
	});

beforeEach(() => {
	dbMock.user.findFirst.mockReset();
	dbMock.userEmailPreference.upsert.mockReset();
	dbMock.userEmailPreference.upsert.mockResolvedValue({});
	mailMock.sendEmail.mockReset();
	mailMock.sendEmail.mockResolvedValue(undefined);
});

describe("newsletter signup 落库（DEF-SHELL-003）", () => {
	it("已注册邮箱：upsert UserEmailPreference（subscribeNewsletter=true）并发确认邮件", async () => {
		dbMock.user.findFirst.mockResolvedValue({ id: "user-1" });

		const response = await postSignup("member@community.test");
		expect(response.status).toBe(204);

		expect(dbMock.user.findFirst).toHaveBeenCalledWith(
			expect.objectContaining({
				where: expect.objectContaining({
					email: expect.objectContaining({
						equals: "member@community.test",
					}),
				}),
			}),
		);
		expect(dbMock.userEmailPreference.upsert).toHaveBeenCalledTimes(1);
		expect(dbMock.userEmailPreference.upsert).toHaveBeenCalledWith({
			where: { userId: "user-1" },
			create: { userId: "user-1", subscribeNewsletter: true },
			update: { subscribeNewsletter: true },
		});
		expect(mailMock.sendEmail).toHaveBeenCalledTimes(1);
		expect(mailMock.sendEmail).toHaveBeenCalledWith(
			expect.objectContaining({
				to: "member@community.test",
				templateId: "newsletterSignup",
			}),
		);
	});

	it("未注册邮箱：不写 UserEmailPreference，仍发确认邮件（邮件服务商侧存储）", async () => {
		dbMock.user.findFirst.mockResolvedValue(null);

		const response = await postSignup("stranger@community.test");
		expect(response.status).toBe(204);

		expect(dbMock.userEmailPreference.upsert).not.toHaveBeenCalled();
		expect(mailMock.sendEmail).toHaveBeenCalledTimes(1);
	});

	it("偏好写库失败：不阻塞发信，仍返回 204", async () => {
		dbMock.user.findFirst.mockResolvedValue({ id: "user-1" });
		dbMock.userEmailPreference.upsert.mockRejectedValue(
			new Error("db unavailable"),
		);

		const response = await postSignup("member@community.test");
		expect(response.status).toBe(204);
		expect(mailMock.sendEmail).toHaveBeenCalledTimes(1);
	});

	it("发信失败：维持既有 500 语义", async () => {
		dbMock.user.findFirst.mockResolvedValue(null);
		mailMock.sendEmail.mockRejectedValue(new Error("smtp down"));

		const response = await postSignup("stranger@community.test");
		expect(response.status).toBe(500);
	});
});

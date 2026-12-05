import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
	type Creds,
	DEMO_HOST,
	STAMP,
	addSessionCookie,
	createVotingEvent,
	findSubmissionByName,
	imageCenterColor,
	register,
	sessionCookie,
	signUp,
	snapshotLikePng,
} from "./helpers/showcase-fixture";

/**
 * 「一键截取页面快照」端到端验收（真实后端 + 假屏幕采集设备）。
 *
 * 截取依赖浏览器的屏幕共享选择弹窗，这里用 Chromium 的假采集设备自动化：
 * 弹窗自动通过、固定采到一帧绿色画面，于是可以验证「保存的确实是采到的那一帧」。
 *
 * 覆盖：一键截取 → 预览确认 → 重新截取 → 使用 → 随作品保存（来源 capture、
 * 宽度不超过 1920、画面是采到的那一帧）；浏览器弹窗取消时静默返回且仍可上传。
 * 只在显式注入 E2E_BASE_URL 时运行（同 submission-showcase.e2e.spec.ts）。
 * 单独成文件：它需要不同的浏览器启动参数，而模块级造数状态无法跨 worker 传递。
 */

test.skip(
	!process.env.E2E_BASE_URL,
	"本验收需要真实后端与数据库：请注入 E2E_BASE_URL 后运行",
);

const NAME_CAPTURE = `作品U2 一键截取-${STAMP}`;
const DEMO_URL = `https://${DEMO_HOST}/captured`;

const state = {
	eventId: "",
	participant: null as Creds | null,
	participantCookie: "",
	organizerCookie: "",
};

test.use({
	// 假屏幕采集设备：自动通过选择弹窗，固定输出一帧绿色画面
	launchOptions: {
		args: [
			"--use-fake-ui-for-media-stream",
			"--use-fake-device-for-media-stream",
			"--auto-select-desktop-capture-source=Entire screen",
		],
	},
	viewport: { width: 1440, height: 900 },
});

async function openNewForm(page: Page) {
	await page.goto(`/events/${state.eventId}/submissions/new`);
	const captureButton = page.getByRole("button", {
		name: "一键截取页面快照",
	});
	await expect(captureButton).toBeVisible({ timeout: 30000 });
	await page.getByLabel("作品名称").fill(NAME_CAPTURE);
	await page.getByLabel("项目链接").fill(DEMO_URL);
	return captureButton;
}

test.describe
	.serial("提交表单 · 一键截取", () => {
		test.beforeAll(async ({ request }) => {
			const organizer = await signUp(
				request,
				"cap-org",
				"截取验收组织者",
			);
			const participant = await signUp(
				request,
				"cap-pa",
				"截取验收提交者",
			);
			state.organizerCookie = await sessionCookie(request, organizer);
			state.participant = participant;
			state.participantCookie = await sessionCookie(request, participant);
			state.eventId = await createVotingEvent(
				request,
				state.organizerCookie,
				`截取验收黑客松-${STAMP}`,
			);
			await register(
				request,
				state.participantCookie,
				state.eventId,
				"提交者",
			);
		});

		test("一键截取 → 预览 → 重新截取 → 使用：截到的画面随作品保存", async ({
			page,
			context,
			request,
		}) => {
			await addSessionCookie(context, state.participantCookie);
			const captureButton = await openNewForm(page);

			await captureButton.click();
			let dialog = page.getByRole("dialog");
			await expect(dialog.getByText("使用这张快照？")).toBeVisible({
				timeout: 15000,
			});
			const firstPreviewSrc = await dialog
				.getByAltText("快照预览")
				.getAttribute("src");
			expect(firstPreviewSrc, "预览图应有地址").toBeTruthy();

			// 重新截取：弹窗先关后开，并换成新的一帧（预览地址变化）
			await dialog.getByRole("button", { name: "重新截取" }).click();
			dialog = page.getByRole("dialog");
			await expect(dialog.getByText("使用这张快照？")).toBeVisible({
				timeout: 15000,
			});
			await expect(dialog.getByAltText("快照预览")).not.toHaveAttribute(
				"src",
				firstPreviewSrc ?? "",
				{ timeout: 15000 },
			);

			await dialog.getByRole("button", { name: "使用这张快照" }).click();
			const card = page.locator("[data-testid=page-snapshot-card]");
			await expect(card).toBeVisible({ timeout: 15000 });
			await expect(card).toContainText("截取于");
			// 假采集设备的画面尺寸跟着视口走：1440×900 视口 → 1440×810
			await expect(card).toContainText("1440 × 810");

			await page.getByRole("button", { name: "提交作品" }).click();
			await page.waitForURL(`/events/${state.eventId}/submissions`, {
				timeout: 30000,
			});

			const created = await findSubmissionByName(
				request,
				state.organizerCookie,
				state.eventId,
				NAME_CAPTURE,
			);
			expect(created.demoUrl).toBe(DEMO_URL);
			const snapshot = created.pageSnapshot;
			expect(snapshot, "快照应随作品保存").not.toBeNull();
			if (!snapshot) return;
			expect(snapshot.source).toBe("capture");
			expect(snapshot.capturedAt).toBeTruthy();
			expect(snapshot.width).toBe(1440);
			expect(snapshot.height).toBe(810);
			// 假采集设备输出的是绿色画面：保存下来的就是采到的那一帧
			expect(await imageCenterColor(page, snapshot.url)).toBe("green");

			// 再次打开编辑页：卡片上既能「重新截取」也能「重新选择」
			await page.goto(
				`/events/${state.eventId}/submissions/${created.id}/edit`,
			);
			const editCard = page.locator("[data-testid=page-snapshot-card]");
			await expect(editCard).toBeVisible({ timeout: 30000 });
			await expect(
				editCard.getByRole("button", { name: "重新选择" }),
			).toBeVisible();
			await editCard.getByRole("button", { name: "重新截取" }).click();
			await expect(page.getByText("使用这张快照？")).toBeVisible({
				timeout: 15000,
			});
		});

		test("浏览器弹窗取消：不保存、不报错，之后仍可上传", async ({
			page,
			context,
		}) => {
			await page.addInitScript(() => {
				navigator.mediaDevices.getDisplayMedia = () =>
					Promise.reject(
						new DOMException(
							"Permission denied",
							"NotAllowedError",
						),
					);
			});
			await addSessionCookie(context, state.participantCookie);
			const captureButton = await openNewForm(page);

			await captureButton.click();
			await expect(captureButton).toBeEnabled({ timeout: 15000 });
			await page.waitForTimeout(500);
			await expect(page.getByRole("dialog")).toHaveCount(0);
			await expect(page.getByText("截取失败，请重试")).toHaveCount(0);
			await expect(
				page.locator("[data-testid=page-snapshot-card]"),
			).toHaveCount(0);
			// 取消之后「一键截取」入口依然可用
			await expect(captureButton).toBeEnabled();

			const input = page.locator(
				'input[data-testid="page-snapshot-input"]',
			);
			await input.setInputFiles({
				name: "fallback.png",
				mimeType: "image/png",
				buffer: snapshotLikePng(),
			});
			await page
				.getByRole("dialog")
				.getByRole("button", { name: "使用这张快照" })
				.click();
			await expect(
				page.locator("[data-testid=page-snapshot-card]"),
			).toBeVisible({
				timeout: 15000,
			});
			await expect(page.getByRole("dialog")).toHaveCount(0);
		});
	});

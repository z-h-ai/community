import { describe, it, expect } from "vitest";
import {
	PHOTO_ALBUM_SHARE_OPTIONS,
	buildPhotoAlbumShareText,
} from "../share-options";

describe("photo album share options", () => {
	it("should keep required order for share options", () => {
		expect(PHOTO_ALBUM_SHARE_OPTIONS.map((option) => option.id)).toEqual([
			"qr",
			"native",
			"copyLink",
		]);
		expect(PHOTO_ALBUM_SHARE_OPTIONS.map((option) => option.label)).toEqual(
			["分享二维码", "原生分享", "复制链接"],
		);
	});

	it("should use event title and fallback for share text", () => {
		expect(buildPhotoAlbumShareText("AI 创业周")).toBe(
			"活动【AI 创业周】现场照片来啦！",
		);
		expect(buildPhotoAlbumShareText("")).toBe("活动【活动】现场照片来啦！");
	});
});

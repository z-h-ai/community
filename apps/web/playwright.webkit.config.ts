import { devices } from "@playwright/test";
import base from "./playwright.config";

// iPhone 模拟（WebKit 引擎）补测：验证 iOS Safari 下的上传兜底、竖屏投屏与手机端
// 页面。微信内置浏览器与真机无法在这里覆盖，仍需人工验证。
// 前置：./node_modules/.bin/playwright install webkit
// 运行（cwd = apps/web，复用已启动的实例）：
//   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://127.0.0.1:8997 \
//   E2E_UPLOAD_BUCKET=<实例的公开桶> \
//   ./node_modules/.bin/playwright test submission-showcase \
//     --config=playwright.webkit.config.ts --workers=1 --retries=0 \
//     --grep "不支持截取的环境|粘贴系统截图|竖屏|手机 390|编辑作品|组织者"
export default {
	...base,
	retries: 0,
	projects: [
		{
			name: "iphone-13-webkit",
			use: { ...base.use, ...devices["iPhone 13"] },
		},
	],
};

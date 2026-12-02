import { timingSafeEqual } from "crypto";
import { rateLimit } from "@/server/middleware/rate-limit";
import { resolveUploadDriver } from "@/server/storage/local-storage";
import { toLocalDisplayUrl } from "@/server/storage/public-url";
import { auth } from "@community/lib-server/auth";
import { resolveWeChatApiBaseUrl } from "@community/lib-server/auth/plugins/wechat-oauth-plugin";
import { Hono } from "hono";
import { wechatBindRouter } from "./auth/wechat-bind";

// DEF-ACCOUNT-004（B3）：wechat token 代理的合法调用方只有 Better Auth
// 服务端自身（genericOAuth tokenUrl 回环，authentication: "post"），其
// client_id/client_secret 恒等于进程内已配置的微信应用凭据。此前的端点
// 对任意凭据照单转发微信接口，匿名可探测/刷 token（SSRF/滥用面）。这里
// 改为 OAuth 标准的 client 凭据校验：不匹配配置对 → 401 invalid_client。
// 常量时间比较避免逐字节探测。
const timingSafeStringEquals = (a: string, b: string): boolean => {
	const ab = Buffer.from(a, "utf8");
	const bb = Buffer.from(b, "utf8");
	if (ab.length !== bb.length) {
		return false;
	}
	return timingSafeEqual(ab, bb);
};

const getConfiguredWeChatCredentials = (): Array<[string, string]> => {
	const pairs: Array<[string, string]> = [];
	const websiteAppId = process.env.WECHAT_WEBSITE_APP_ID;
	const websiteAppSecret = process.env.WECHAT_WEBSITE_APP_SECRET;
	if (websiteAppId && websiteAppSecret) {
		pairs.push([websiteAppId, websiteAppSecret]);
	}
	const serviceAccountAppId = process.env.WECHAT_SERVICE_ACCOUNT_APP_ID;
	const serviceAccountAppSecret =
		process.env.WECHAT_SERVICE_ACCOUNT_APP_SECRET;
	if (serviceAccountAppId && serviceAccountAppSecret) {
		pairs.push([serviceAccountAppId, serviceAccountAppSecret]);
	}
	return pairs;
};

// 与 wechatOAuth() 的取值口径一致：网站应用 + 服务号两套凭据任一匹配即放行
//（双 provider 配置下 Better Auth 按当前登录端发送对应一对）。
const isAuthorizedWeChatClient = (
	clientId: string | null,
	clientSecret: string | null,
): boolean => {
	if (!clientId || !clientSecret) {
		return false;
	}
	const pairs = getConfiguredWeChatCredentials();
	if (pairs.length === 0) {
		return false;
	}
	return pairs.some(
		([appId, appSecret]) =>
			timingSafeStringEquals(clientId, appId) &&
			timingSafeStringEquals(clientSecret, appSecret),
	);
};

// 限速（生产生效，development 跳过）：合法流程一次微信登录仅 1-2 次交换，
// 60 次/15 分钟按来源 IP 收敛匿名刷 token 面；凭据校验在其后串行。
const wechatTokenRateLimit = rateLimit({
	windowMs: 15 * 60 * 1000,
	maxRequests: 60,
	keyGenerator: (c) =>
		`wechat-token:${
			c.req.header("x-forwarded-for") ||
			c.req.header("cf-connecting-ip") ||
			"anonymous"
		}`,
});

export const authRouter = new Hono()
	// 🔧 微信Token代理端点 - 在Better Auth处理之前拦截
	.post("/auth/wechat/token", wechatTokenRateLimit, async (c) => {
		try {
			// 获取Better Auth发送的参数
			const body = await c.req.text();
			const params = new URLSearchParams(body);

			const code = params.get("code");
			const clientId = params.get("client_id"); // Better Auth发送的是client_id
			const clientSecret = params.get("client_secret"); // Better Auth发送的是client_secret
			const redirectUri = params.get("redirect_uri");
			const grantType = params.get("grant_type");

			// DEF-ACCOUNT-004：凭据闸门先于业务校验——匿名/伪造凭据一律 401
			//（!clientId/!clientSecret 同时为 TS 收窄，闸门后两者必为非空串）
			if (
				!clientId ||
				!clientSecret ||
				!isAuthorizedWeChatClient(clientId, clientSecret)
			) {
				return c.json(
					{
						error: "invalid_client",
						error_description: "Client authentication failed",
					},
					401,
					{
						"Cache-Control": "no-store",
						Pragma: "no-cache",
					},
				);
			}

			if (!code) {
				return c.json({ error: "Missing required parameters" }, 400);
			}

			// 构建微信token请求URL（微信使用GET请求和不同的参数名）
			const wechatTokenUrl = new URL(
				"/sns/oauth2/access_token",
				resolveWeChatApiBaseUrl(),
			);
			wechatTokenUrl.searchParams.set("appid", clientId); // 转换为微信的appid
			wechatTokenUrl.searchParams.set("secret", clientSecret); // 转换为微信的secret
			wechatTokenUrl.searchParams.set("code", code);
			wechatTokenUrl.searchParams.set("grant_type", "authorization_code");

			// 调用微信token接口（使用GET请求）
			const wechatResponse = await fetch(wechatTokenUrl.toString(), {
				method: "GET",
			});

			const wechatTokenData = await wechatResponse.json();

			// 检查微信是否返回错误
			if (wechatTokenData.errcode) {
				return c.json(
					{
						error: "invalid_grant",
						error_description: "Authentication failed",
					},
					400,
				);
			}

			// 检查必要的字段是否存在
			if (!wechatTokenData.access_token || !wechatTokenData.openid) {
				return c.json(
					{
						error: "invalid_grant",
						error_description: "Authentication failed",
					},
					400,
				);
			}

			// 将微信响应转换为标准OAuth格式，并将openid和unionid嵌入scope
			const scopeParts = [wechatTokenData.scope || ""];
			if (wechatTokenData.openid) {
				scopeParts.push(`openid:${wechatTokenData.openid}`);
			}
			if (wechatTokenData.unionid) {
				scopeParts.push(`unionid:${wechatTokenData.unionid}`);
			}

			const standardTokenResponse = {
				access_token: wechatTokenData.access_token,
				token_type: "Bearer",
				expires_in: wechatTokenData.expires_in || 7200,
				refresh_token: wechatTokenData.refresh_token,
				scope: scopeParts.join(" ").trim(),
			};

			return c.json(standardTokenResponse, {
				headers: {
					"Content-Type": "application/json",
					"Cache-Control": "no-store",
					Pragma: "no-cache",
				},
			});
		} catch (error) {
			return c.json(
				{
					error: "server_error",
					error_description:
						"Internal server error during token exchange",
				},
				500,
			);
		}
	})
	// WX-LAUNCH-01：微信首次登录的账号绑定接口，必须排在下面的 /auth/* 兜底之前
	.route("/", wechatBindRouter)
	// ✅ 所有认证路由（包括微信OAuth和手机号验证）都由Better Auth原生处理
	.all("/auth/*", async (c) => {
		const response = await auth.handler(c.req.raw);

		// S3ACCT-2：local driver 下 session 出口的 user.image 是 DB 裸 path，
		// 前端展示组件会拼 COS 域导致头像断链；归一为同源回读相对路径。
		// S3 driver 原样透传。仅拦截 get-session 成功响应。
		if (
			resolveUploadDriver() === "local" &&
			c.req.path.endsWith("get-session") &&
			response.ok
		) {
			try {
				const body = await response.json();
				const image = body?.user?.image;
				const mapped =
					typeof image === "string"
						? toLocalDisplayUrl(image)
						: image;
				// S3ACCT-5：body 已被 json() 消费，必须始终以 c.json 重建响应——
				// 原实现「无变化时 return response」返回断流 body，image 为
				// null（未上传头像）或已是归一路径时 get-session 500
				if (mapped !== image) {
					body.user = { ...body.user, image: mapped };
				}
				const rebuilt = c.json(body);
				// 透传 better-auth 原响应的 set-cookie（session 刷新/cookieCache），
				// 重建响应不能丢认证态
				for (const sc of response.headers.getSetCookie?.() ?? []) {
					rebuilt.headers.append("set-cookie", sc);
				}
				return rebuilt;
			} catch {
				// 非 JSON 响应原样返回（此时 body 未消费成功）
			}
		}

		return response;
	});

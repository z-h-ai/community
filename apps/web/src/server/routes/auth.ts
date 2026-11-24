import { auth } from "@community/lib-server/auth";
import { toLocalDisplayUrl } from "@/server/storage/public-url";
import { resolveUploadDriver } from "@/server/storage/local-storage";
import { Hono } from "hono";

export const authRouter = new Hono()
	// 🔧 微信Token代理端点 - 在Better Auth处理之前拦截
	.post("/auth/wechat/token", async (c) => {
		try {
			// 获取Better Auth发送的参数
			const body = await c.req.text();
			const params = new URLSearchParams(body);

			const code = params.get("code");
			const clientId = params.get("client_id"); // Better Auth发送的是client_id
			const clientSecret = params.get("client_secret"); // Better Auth发送的是client_secret
			const redirectUri = params.get("redirect_uri");
			const grantType = params.get("grant_type");

			if (!code || !clientId || !clientSecret) {
				return c.json({ error: "Missing required parameters" }, 400);
			}

			// 构建微信token请求URL（微信使用GET请求和不同的参数名）
			const wechatTokenUrl = new URL(
				"https://api.weixin.qq.com/sns/oauth2/access_token",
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

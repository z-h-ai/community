import { config } from "@community/config";
import { db, getInvitationById } from "@community/lib-server/database";
import { getUserByEmail } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";
import { sendEmail } from "@community/lib-server/mail";
import { isPlaceholderInvitationEmail } from "@community/lib-shared/auth/invitations";
import type { Locale } from "@community/lib-shared/i18n";
import { getBaseUrl } from "@community/lib-shared/utils";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import {
	admin,
	createAuthMiddleware,
	magicLink,
	openAPI,
	organization,
	phoneNumber,
	twoFactor,
	username,
} from "better-auth/plugins";
import { parse as parseCookies } from "cookie";
import { nanoid } from "nanoid";
import { updateSeatsInOrganizationSubscription } from "./lib/organization";
import { organizationDirectTrackGuard } from "./lib/organization-direct-track-guard";
import {
	buildPhoneTempEmail,
	phoneTempEmailDomainGuard,
} from "./lib/phone-email-verification-policy";
import {
	AUTH_GLOBAL_RATE_LIMIT,
	PHONE_OTP_RATE_LIMIT_RULES,
} from "./lib/phone-otp-rate-limit";
import { invitationOnlyPlugin } from "./plugins/invitation-only";
import { wechatOAuth } from "./plugins/wechat-oauth-plugin";

const getLocaleFromRequest = (
	request?:
		| Request
		| { headers?: { get: (name: string) => string | null } }
		| { request?: Request }
		| null,
) => {
	const headers =
		(request as { headers?: { get: (name: string) => string | null } })
			?.headers ?? (request as { request?: Request })?.request?.headers;
	const cookies = parseCookies(headers?.get?.("cookie") ?? "");
	return (
		(cookies[config.i18n.localeCookieName] as Locale) ??
		config.i18n.defaultLocale
	);
};

const appUrl = getBaseUrl();

const twoFactorPlugin = (() => {
	if (!config.auth.enableTwoFactor) {
		return null;
	}

	try {
		return twoFactor();
	} catch (error) {
		logger.error(
			"[AUTH] Failed to initialize two-factor plugin. Continuing without 2FA.",
			error,
		);
		return null;
	}
})();

export const auth = betterAuth({
	baseURL: appUrl,
	// DEP-1 根治（2026-11-24）：better-auth 1.4.18 支持函数形态（getTrustedOrigins 会 await）。
	// 仅当请求 Origin 与请求自身 Host（X-Forwarded-Host 优先，兼容反代）同源时动态放行，
	// 跨站伪造 Origin 仍被 origin-check 中间件拒绝；保留 appUrl 与 TRUSTED_ORIGINS env 静态项。
	// 修复前：非 localhost:PORT 的同源访问（127.0.0.1、局域网 IP、公网 IP:8998）所有带 cookie 的
	// auth 写操作（sign-in/update-user/sign-out）全部 403 INVALID_ORIGIN，用户头像上传失败即此根因。
	trustedOrigins: (request?: {
		headers?: { get: (name: string) => string | null };
	}) => {
		const list = [
			appUrl,
			...(process.env.TRUSTED_ORIGINS?.split(",") || []),
		].filter(Boolean);
		const forwardedHost = request?.headers?.get("x-forwarded-host");
		const host = forwardedHost
			? forwardedHost.split(",")[0]?.trim()
			: request?.headers?.get("host");
		const originHeader = request?.headers?.get("origin") ?? "";
		if (!host || !originHeader || originHeader === "null") {
			return list;
		}
		try {
			const origin = new URL(originHeader);
			if (origin.host === host) {
				list.push(origin.origin);
			}
		} catch {
			// 非法 Origin 不加白，交回 origin-check 中间件按既有口径拒绝
		}
		return list;
	},
	appName: config.appName,
	// 跨子域名 Cookie 配置（用于单点登录）
	advanced: process.env.COOKIE_DOMAIN
		? {
				cookiePrefix: "app-session",
				crossSubdomainCookies: {
					enabled: true,
					domain: process.env.COOKIE_DOMAIN, // 例如：.example.com
				},
			}
		: undefined,
	// 添加登录成功和失败的重定向处理
	successRedirectTo: async (context: any) => {
		// 检查是否有来自活动页面的 redirectTo 参数
		const searchParams = new URLSearchParams(context.searchParams || "");
		const redirectTo = searchParams.get("redirectTo");

		// 🔧 微信登录后检查是否需要绑定手机号
		// 检查当前登录方式是否为微信（通过 providerId 判断）
		const isWeChatLogin =
			context.user?.accounts?.some((acc: any) =>
				acc.providerId?.startsWith("wechat-"),
			) || context.account?.providerId?.startsWith("wechat-");

		if (isWeChatLogin) {
			// 如果是微信登录，检查用户是否已绑定手机号
			const user = await db.user.findUnique({
				where: { id: context.user?.id || context.userId },
				select: {
					createdAt: true,
					phoneNumber: true,
					phoneNumberVerified: true,
				},
			});

			const isNewlyRegistered =
				user?.createdAt &&
				Date.now() - user.createdAt.getTime() < 10 * 60 * 1000;

			// 首次注册（或刚注册不久）的微信用户：优先引导到绑定页面（允许跳过）
			if (
				isNewlyRegistered &&
				(!user?.phoneNumber || !user?.phoneNumberVerified)
			) {
				const bindPhoneUrl = redirectTo
					? `/auth/bind-phone?redirectTo=${encodeURIComponent(redirectTo)}`
					: "/auth/bind-phone";
				return bindPhoneUrl;
			}
		}

		// 如果有 redirectTo 参数，跳转到指定页面
		if (redirectTo) {
			return redirectTo;
		}

		// 默认跳转到应用首页
		return config.auth.redirectAfterSignIn;
	},
	errorRedirectTo: (context: any) => {
		// 检查是否有来自活动页面的 redirectTo 参数
		const searchParams = new URLSearchParams(context.searchParams || "");
		const redirectTo = searchParams.get("redirectTo");

		// 如果有 redirectTo 参数，说明用户是从某个页面跳转到登录页的
		// 登录失败时应该回到登录页，而不是活动页面
		if (redirectTo) {
			// 保留 redirectTo 参数，让用户可以重新登录
			return `/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`;
		}

		// 默认回到登录页
		return "/auth/login";
	},
	database: prismaAdapter(db, {
		provider: "postgresql",
	}),
	session: {
		expiresIn: config.auth.sessionCookieMaxAge,
		freshAge: 0,
		cookieCache: {
			enabled: true,
			// 缓存期必须远短于会话期：cookie 命中期间不查库，封禁/降权/登出吊销
			// 在缓存窗口内不生效。原值与 expiresIn 同为 30 天，导致封禁后旧会话
			// 最长 30 天仍可写数据（VFY-ADMIN-02/03）。收敛为 5 分钟。
			maxAge: 300,
		},
	},
	account: {
		accountLinking: {
			enabled: true, // 启用账户链接以支持微信多端登录绑定
			trustedProviders: ["wechat-pc", "wechat-mobile"], // 微信 PC 和移动端相互信任
			allowDifferentEmails: true, // 🔧 关键配置：允许不同邮箱地址的账户关联
			updateUserInfoOnLink: false, // 关联时不更新用户信息，保持原有信息
		},
	},
	// OTP-RL（2026-11-28）：覆盖 phoneNumber 插件内置的按 IP 限流——库内
	// `window: 60 * 1e3` 的单位是秒，即 10 次/约 16.7 小时，共用出口 IP 的
	// 第 11 人起全部 429 且窗口顺延。全局按 IP 限流同步放宽（库默认 10 秒 100 次 /
	// IP 在共用出口 IP 下会被 get-session 打满），sign-in 等按端点规则不变。
	// 规则与实测记录见 ./lib/phone-otp-rate-limit.ts
	rateLimit: {
		...AUTH_GLOBAL_RATE_LIMIT,
		customRules: PHONE_OTP_RATE_LIMIT_RULES,
	},
	hooks: {
		// T-ACCT-GAP13-01：封堵 better-auth 组织管理端点双轨直调绕过。
		// 受信 Origin 会话直调 /organization/update（绕过 Hono 长度/审核）与
		// /organization/update-member-role（admin 非 owner 越权授 admin，GAP-13）
		// 在此按 Hono 同口径收紧；其余认证端点零行为变化。见
		// ./lib/organization-direct-track-guard.ts
		// DEF-ACCOUNT-003（B3）：手机通道临时邮箱保留域守卫——邮箱注册/换绑
		// 不得声明 @sms.www.z-h-ai.com 地址，防两通道身份混淆。见
		// ./lib/phone-email-verification-policy.ts
		before: createAuthMiddleware(async (ctx) => {
			await phoneTempEmailDomainGuard(ctx as any);
			await organizationDirectTrackGuard(ctx as any);
		}),
		after: createAuthMiddleware(async (ctx) => {
			if (ctx.path.startsWith("/organization/accept-invitation")) {
				const { invitationId } = ctx.body;

				if (!invitationId) {
					return;
				}

				const invitation = await getInvitationById(invitationId);

				if (!invitation) {
					return;
				}

				await updateSeatsInOrganizationSubscription(
					invitation.organizationId,
				);
			} else if (ctx.path.startsWith("/organization/remove-member")) {
				const { organizationId } = ctx.body;

				if (!organizationId) {
					return;
				}

				await updateSeatsInOrganizationSubscription(organizationId);
			}
		}),
	},
	databaseHooks: {
		user: {
			create: {
				before: async (user: any, context: any) => {
					// 🔧 检查微信账户关联 - 如果存在相同 unionId 的用户，阻止创建新用户
					logger.info(
						"[WECHAT_AUTH] User creation hook - checking for account linking opportunity",
					);

					// 🔧 检查手机号用户是否已存在
					if (
						user.phoneNumber &&
						typeof user.phoneNumber === "string"
					) {
						logger.info(
							`[PHONE_AUTH] Checking for existing user with phone number: ${user.phoneNumber}`,
						);

						try {
							const existingUser = await db.user.findUnique({
								where: { phoneNumber: user.phoneNumber },
								select: {
									id: true,
									email: true,
									phoneNumberVerified: true,
								},
							});

							if (existingUser) {
								logger.info(
									`[PHONE_AUTH] Found existing user ${existingUser.id} with phone number, should reuse instead of creating new user`,
								);
								// Better Auth 应该自动处理重复手机号登录，但这里添加日志记录
							}
						} catch (error) {
							logger.warn(
								`[PHONE_AUTH] Error checking existing phone number: ${error}`,
							);
						}
					}
				},
				after: async (user: any) => {
					// 使用nanoid生成短的、唯一的用户名
					logger.info(
						`[USERNAME_DEBUG] Generating unique username for user ${user.id}`,
					);

					try {
						let username = "";
						let isUnique = false;
						let attempts = 0;
						const maxAttempts = 10;

						// 使用nanoid生成唯一的短用户名
						while (!isUnique && attempts < maxAttempts) {
							// 生成8位的nanoid，使用URL安全字符
							username = nanoid(8);

							// 检查用户名是否已存在
							const existingUser = await db.user.findUnique({
								where: { username },
								select: { id: true },
							});

							if (!existingUser) {
								isUnique = true;
							}
							attempts++;
						}

						if (!isUnique) {
							// 如果多次尝试都不成功，使用更长的nanoid确保唯一性
							username = `u${nanoid(10)}`;
							logger.warn(
								`Failed to generate unique 8-char username after ${maxAttempts} attempts, using longer fallback: ${username}`,
							);
						}

						// 更新用户的用户名
						await db.user.update({
							where: { id: user.id },
							data: { username },
						});

						logger.info(
							`Set username to '${username}' for user ${user.id}`,
						);
					} catch (error) {
						logger.error(
							`Error setting username for user ${user.id}:`,
							error,
						);
					}
				},
			},
		},
		account: {
			create: {
				before: async (account: any, context: any) => {
					// 🔧 微信账户关联逻辑：检查是否存在相同 unionId 的用户来关联账户
					if (
						account.providerId?.startsWith("wechat-") &&
						account.accountId
					) {
						logger.info(
							`[WECHAT_AUTH] Checking for account linking with unionId: ${account.accountId}`,
						);

						try {
							// 查找是否存在相同 unionId 的现有用户
							const existingUser = await db.user.findFirst({
								where: {
									wechatUnionId: account.accountId,
								},
								include: {
									accounts: {
										where: {
											providerId: {
												startsWith: "wechat-",
											},
										},
									},
								},
							});

							if (existingUser) {
								logger.info(
									`[WECHAT_AUTH] Found existing user ${existingUser.id} with same unionId, linking account`,
								);

								// 保存原始用户 ID
								const originalUserId = account.userId;

								// 关联到现有用户
								account.userId = existingUser.id;

								// 🔧 修复：不在 before 钩子中删除用户，因为 Better Auth 后续流程仍需要用户对象
								// 改为在 after 钩子中异步清理重复用户
								if (originalUserId !== existingUser.id) {
									// 将需要删除的用户 ID 存储在 context 中，供 after 钩子使用
									(context as any)._duplicateUserIdToDelete =
										originalUserId;
									logger.info(
										`[WECHAT_AUTH] Marked duplicate user ${originalUserId} for deletion after account creation`,
									);
								}

								return;
							}

							// 如果没有找到现有用户，为新用户设置 wechatUnionId
							await db.user.update({
								where: { id: account.userId },
								data: { wechatUnionId: account.accountId },
							});
							logger.info(
								`[WECHAT_AUTH] Set wechatUnionId for new user: ${account.userId}`,
							);
						} catch (error) {
							logger.warn(
								`[WECHAT_AUTH] Error in account linking: ${error}`,
							);
						}
					}
				},
				after: async (account: any, context: any) => {
					// 🔧 清理在 before 钩子中标记的重复用户
					const duplicateUserId = (context as any)
						._duplicateUserIdToDelete;
					if (duplicateUserId) {
						try {
							// 延迟删除，确保 Better Auth 的 session 创建流程已完成
							setTimeout(async () => {
								try {
									await db.user.delete({
										where: { id: duplicateUserId },
									});
									logger.info(
										`[WECHAT_AUTH] Deleted duplicate user ${duplicateUserId}`,
									);
								} catch (error) {
									logger.warn(
										`[WECHAT_AUTH] Could not delete duplicate user: ${error}`,
									);
								}
							}, 1000);
						} catch (error) {
							logger.warn(
								`[WECHAT_AUTH] Error scheduling duplicate user deletion: ${error}`,
							);
						}
					}
				},
			},
		},
	},
	user: {
		// DEF-CROSS-01（B1）：additionalFields 补 `input: false` 堵 update-user 自助写入。
		// better-auth 1.4.18 语义（dist/db/schema.mjs parseInputData）：update-user/sign-up
		// 收到 input:false 字段的真值 → 400 "X is not allowed to be set"；假值 → 静默剥离。
		// 服务端直写（自定义 Hono 路由 / databaseHooks 走 Prisma 与 internalAdapter，
		// 不经 parseInputData）不受影响；output 侧只看 returned，session 返回字段不变。
		// 保留可写的 5 个资料字段（username/onboardingComplete/locale/bio/userRoleString）
		// 有合法客户端写入路径：OnboardingForm.tsx:136/281（完善资料黄金链 TC-GOLD-003）、
		// UserLanguageForm.tsx:38（语言设置）——标 input:false 会直接打断正常注册/资料编辑流程。
		additionalFields: {
			username: {
				type: "string",
				required: false,
			},
			onboardingComplete: {
				type: "boolean",
				required: false,
			},
			locale: {
				type: "string",
				required: false,
			},
			bio: {
				type: "string",
				required: false,
			},
			userRoleString: {
				type: "string",
				required: false,
			},
			whatICanOffer: {
				type: "string",
				required: false,
				input: false,
			},
			whatIAmLookingFor: {
				type: "string",
				required: false,
				input: false,
			},
			skills: {
				type: "string[]",
				required: false,
				input: false,
			},
			// Level system fields
			membershipLevel: {
				type: "string",
				required: false,
				input: false,
			},
			// 🔧 添加微信相关字段
			wechatId: {
				type: "string",
				required: false,
				input: false,
			},
			wechatOpenId: {
				type: "string",
				required: false,
				input: false,
			},
			wechatMiniOpenId: {
				type: "string",
				required: false,
				input: false,
			},
			wechatUnionId: {
				type: "string",
				required: false,
				input: false,
			},
			preferredContact: {
				type: "string",
				required: false,
				input: false,
			},
			// 手机号字段（自定义API实现，非Better Auth插件）
			phoneNumber: {
				type: "string",
				required: false,
				input: false,
			},
			phoneNumberVerified: {
				type: "boolean",
				required: false,
				input: false,
			},
			pendingInvitationId: {
				type: "string",
				required: false,
				input: false,
			},
			// 角色字段用于权限管理
			role: {
				type: "string",
				required: false,
				input: false,
			},
		},
		deleteUser: {
			enabled: true,
		},
		changeEmail: {
			enabled: true,
			sendChangeEmailVerification: async (
				{ user, newEmail, url }: any,
				request: any,
			) => {
				const locale = getLocaleFromRequest(request);

				// 为邮箱变更验证URL添加自定义回调参数
				const verificationUrl = new URL(url);
				const callbackUrl = `${getBaseUrl()}/auth/email-verified`;
				verificationUrl.searchParams.set("callbackURL", callbackUrl);

				await sendEmail({
					to: newEmail,
					templateId: "emailVerification",
					context: {
						url: verificationUrl.toString(),
						name: user.name,
					},
					locale,
				});
			},
		},
	},
	emailAndPassword: {
		enabled: true,
		// If signup is disabled, the only way to sign up is via an invitation. So in this case we can auto sign in the user, as the email is already verified by the invitation.
		// If signup is enabled, we can't auto sign in the user, as the email is not verified yet.
		autoSignIn: !config.auth.enableSignup,
		// Enable email verification for security - users must verify their email before signing in
		requireEmailVerification: config.auth.enableSignup,
		sendResetPassword: async ({ user, url }: any, request: any) => {
			const locale = getLocaleFromRequest(request);
			await sendEmail({
				to: user.email,
				templateId: "forgotPassword",
				context: {
					url,
					name: user.name,
				},
				locale,
			});
		},
	},
	emailVerification: {
		sendOnSignUp: config.auth.enableSignup,
		sendVerificationEmail: async ({ user, url }: any, request: any) => {
			// dev 无真实邮件通道：注册即自动标记已验证，保证邮箱注册→登录全流程可用
			if (process.env.NODE_ENV !== "production" && user?.id) {
				try {
					await db.user.update({
						where: { id: user.id },
						data: { emailVerified: true },
					});
					logger.info(
						`[DEV_MAIL] auto-verified email for user ${user.id} (${user.email})`,
					);
				} catch (e) {
					logger.warn(
						`[DEV_MAIL] auto-verify failed for user ${user?.id}:`,
						e,
					);
				}
				return;
			}
			const { email, name } = user;
			const locale = getLocaleFromRequest(request);

			// 为验证URL添加自定义回调参数，指向邮箱验证成功页面
			const verificationUrl = new URL(url);
			const callbackUrl = `${getBaseUrl()}/auth/email-verified`;
			verificationUrl.searchParams.set("callbackURL", callbackUrl);

			await sendEmail({
				to: email,
				templateId: "emailVerification",
				context: {
					url: verificationUrl.toString(),
					name,
				},
				locale,
			});
		},
	},
	// socialProviders: {
	// 	已移除 Google 和 GitHub 登录
	// },
	plugins: [
		admin(),
		magicLink({
			disableSignUp: true,
			sendMagicLink: async ({ email, url }, request) => {
				const locale = getLocaleFromRequest(request);
				await sendEmail({
					to: email,
					templateId: "magicLink",
					context: {
						url,
					},
					locale,
				});
			},
		}),
		organization({
			invitationExpiresIn: 60 * 60 * 24 * 7,
			requireEmailVerificationOnInvitation: false,
			schema: {
				organization: {
					additionalFields: {
						logo: {
							type: "string",
							required: false,
						},
						summary: {
							type: "string",
							required: false,
						},
						description: {
							type: "string",
							required: false,
						},
						location: {
							type: "string",
							required: false,
						},
						tags: {
							type: "string[]",
							required: false,
						},
						audienceQrCode: {
							type: "string",
							required: false,
						},
						memberQrCode: {
							type: "string",
							required: false,
						},
						contactInfo: {
							type: "string",
							required: false,
						},
						coverImage: {
							type: "string",
							required: false,
						},
						isPublic: {
							type: "boolean",
							required: false,
						},
						membershipRequirements: {
							type: "string",
							required: false,
						},
					},
				},
				invitation: {
					additionalFields: {
						targetUserId: {
							type: "string",
							required: false,
						},
					},
				},
			},
			sendInvitationEmail: async (
				{ email, id, organization },
				request,
			) => {
				const locale = getLocaleFromRequest(request);
				const existingUser = await getUserByEmail(email);

				const url = new URL(
					existingUser ? "/auth/login" : "/auth/signup",
					getBaseUrl(),
				);

				url.searchParams.set("invitationId", id);
				url.searchParams.set("email", email);

				// Invitations generated without a target email use a placeholder domain and should not trigger email sending
				if (!isPlaceholderInvitationEmail(email)) {
					await sendEmail({
						to: email,
						templateId: "organizationInvitation",
						locale,
						context: {
							organizationName: organization.name,
							url: url.toString(),
						},
					});
				}
			},
		}),
		openAPI(),
		invitationOnlyPlugin(),
		...(twoFactorPlugin ? [twoFactorPlugin] : []),
		username(), // 允许用户使用用户名而不是邮箱登录
		// 手机号验证插件 - 替代自定义实现
		// DEF-ACCOUNT-003（B3）：手机通道与邮箱验证的口径收口——手机 OTP
		// 注册/登录以「OTP 证明手机号占有」为身份验证依据（插件建号即置
		// phoneNumberVerified=true），明确豁免邮箱验证硬闸（强制补验会打断
		// 存量手机用户重复登录且临时邮箱域不可达）；豁免不伪造 emailVerified。
		// 策略与保留域守卫见 ./lib/phone-email-verification-policy.ts
		phoneNumber({
			sendOTP: async ({ phoneNumber, code }, request) => {
				// dev 无真实短信通道：验证码写入 dev 存储，经 /api/dev-auth/otp 查询
				if (process.env.NODE_ENV !== "production") {
					const { rememberDevOtp } = await import("./dev-otp-store");
					rememberDevOtp(phoneNumber, code);
					return;
				}
				const { sendVerificationCodeSMS } = await import(
					"@community/lib-server/sms"
				);
				const result = await sendVerificationCodeSMS(phoneNumber, code);
				if (!result.success) {
					throw new Error(result.message || "发送验证码失败");
				}
			},
			sendPasswordResetOTP: async ({ phoneNumber, code }, request) => {
				// dev 无真实短信通道：同上写入 dev 存储
				if (process.env.NODE_ENV !== "production") {
					const { rememberDevOtp } = await import("./dev-otp-store");
					rememberDevOtp(phoneNumber, code);
					return;
				}
				const { sendVerificationCodeSMS } = await import(
					"@community/lib-server/sms"
				);
				const result = await sendVerificationCodeSMS(phoneNumber, code);
				if (!result.success) {
					throw new Error(result.message || "发送验证码失败");
				}
			},
			signUpOnVerification: {
				// DEF-ACCOUNT-003（B3）：临时邮箱口径收敛到策略模块
				// （./lib/phone-email-verification-policy），格式逐字节不变
				getTempEmail: (phoneNumber) => buildPhoneTempEmail(phoneNumber),
				getTempName: (phoneNumber) => `用户${phoneNumber.slice(-4)}`,
			},
			phoneNumberValidator: async (phoneNumber) => {
				const { validateFullPhoneNumber } = await import(
					"@community/lib-shared/utils/phone-validation"
				);
				const { normalizePhoneNumber } = await import(
					"@community/lib-shared/utils/phone-format"
				);
				const normalizedPhone = normalizePhoneNumber(phoneNumber);
				const validation = validateFullPhoneNumber(normalizedPhone);
				return validation.isValid;
			},
			otpLength: 6,
			// DEF-PHONE-MSG：300s→600s。生产无 dev 一键填入，用户切应用抄码普遍超过
			// 5 分钟导致 "OTP expired"；10 分钟窗口覆盖人工切换时延，安全裕度仍足。
			expiresIn: 600, // 10 minutes
			allowedAttempts: 3,
			requireVerification: false, // 允许未验证手机号登录，以支持重复登录场景
			callbackOnVerification: async ({ phoneNumber, user }, request) => {
				// DEF-ACCOUNT-003（B3）：手机通道豁免邮箱验证为显式政策——
				// 身份验证态以 phoneNumberVerified=true 为准（插件建号即置位），
				// emailVerified 保持 false 不伪造；豁免口径与审计锚点见
				// ./lib/phone-email-verification-policy.ts
				logger.info(
					`[PHONE_AUTH] Phone number ${phoneNumber} verified for user ${user.id} (email verification exempted by policy)`,
				);
			},
		}),
		// 微信登录插件
		...(process.env.WECHAT_WEBSITE_APP_ID &&
		process.env.WECHAT_WEBSITE_APP_SECRET
			? [wechatOAuth()]
			: []),
	],
	onAPIError: {
		onError(error: any, ctx: any) {
			// 🔧 处理数据库唯一性约束错误
			if (
				error &&
				typeof error === "object" &&
				"code" in error &&
				error.code === "P2002" &&
				"meta" in error &&
				error.meta &&
				typeof error.meta === "object" &&
				"target" in error.meta &&
				Array.isArray(error.meta.target)
			) {
				const prismaError = error as any;

				// 微信 UnionId 冲突
				if (error.meta.target.includes("wechatUnionId")) {
					logger.warn(
						`[WECHAT_AUTH] Database constraint violation for wechatUnionId: ${prismaError.meta.target}`,
					);
					return;
				}

				// 邮箱冲突 - 手机号登录时临时邮箱重复
				if (error.meta.target.includes("email")) {
					logger.warn(
						`[PHONE_AUTH] Email constraint violation during phone auth, likely duplicate temp email: ${prismaError.meta.target}`,
					);
					return;
				}
			}

			// 🔧 处理状态不匹配错误（State Mismatch）
			if (
				error &&
				typeof error === "object" &&
				"message" in error &&
				typeof error.message === "string" &&
				error.message.includes("State Mismatch")
			) {
				logger.warn(
					"[WECHAT_AUTH] OAuth state mismatch error, likely expired session or invalid request",
					{ ctx },
				);
				return;
			}

			// 默认错误处理
			logger.error(error, { ctx });
		},
	},
} as any) as any;

export * from "./lib/organization";

export type Session = typeof auth.$Infer.Session;

// Manually define User type with additional fields to fix Better Auth type inference
export type User = {
	id: string;
	email: string;
	emailVerified: boolean;
	name: string;
	createdAt: Date;
	updatedAt: Date;
	image?: string | null;
	// Additional fields from auth configuration
	username?: string | null;
	onboardingComplete?: boolean | null;
	locale?: string | null;
	bio?: string | null;
	userRoleString?: string | null;
	whatICanOffer?: string | null;
	whatIAmLookingFor?: string | null;
	skills?: string[] | null;
	membershipLevel?: string | null;
	wechatId?: string | null;
	wechatOpenId?: string | null;
	wechatMiniOpenId?: string | null;
	wechatUnionId?: string | null;
	preferredContact?: string | null;
	phoneNumber?: string | null;
	phoneNumberVerified?: boolean | null;
	pendingInvitationId?: string | null;
	role?: string | null;
	twoFactorEnabled: boolean;
	// Additional Better Auth fields - using Session type inferred fields
	banned: boolean;
	// Additional fields that might be required by some components
	displayUsername?: string | null;
	[key: string]: any; // Add index signature for compatibility
};

// Helper type to transform null to undefined for optional fields
type NullToUndefined<T> = T extends null | undefined ? undefined : T;

type TransformNullableFields<T> = {
	[K in keyof T]: NullToUndefined<T[K]>;
};

export type ActiveOrganization =
	| TransformNullableFields<
			NonNullable<
				Awaited<ReturnType<typeof auth.api.getFullOrganization>>
			>
	  >
	| any; // Temporary workaround for Better Auth type inference issue

export type Organization = typeof auth.$Infer.Organization | any; // Temporary workaround

export type OrganizationMemberRole =
	| ActiveOrganization["members"][number]["role"]
	| string;

export type OrganizationInvitationStatus = string; // Temporary workaround

export type OrganizationMetadata = Record<string, unknown> | undefined;

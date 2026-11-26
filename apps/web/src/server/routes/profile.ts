import { toLocalDisplayUrl } from "@/server/storage/public-url";
import {
	ContentType,
	createContentValidator,
} from "@community/lib-server/content-moderation";
import { db } from "@community/lib-server/database";
import { generateUsername, isValidUsername } from "@community/lib-shared/utils";
import { PROFILE_LIMITS } from "@community/lib-shared/utils/profile-limits";
import { Hono } from "hono";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";

const updateProfileSchema = z.object({
	name: z.string().min(1, "Name is required").optional(),
	username: z
		.string()
		.min(2, "Username must be at least 2 characters")
		.max(20, "Username must be less than 20 characters")
		.regex(
			/^[a-zA-Z0-9][a-zA-Z0-9_]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/,
			"Username can only contain letters, numbers, and underscores. Cannot start or end with underscore.",
		)
		.optional()
		// 空串 = 未设置用户名（表单默认值序列化产物），放行到 handler 后按
		// 真值跳过更新，避免未设置用户名的用户保存其他字段被 min(2) 拦成 400
		.or(z.literal("")),
	bio: z
		.string()
		.max(500, "Bio must be less than 500 characters")
		.optional()
		.nullable(),
	region: z.string().optional().nullable(),
	phoneNumber: z
		.string()
		.transform((val) => {
			if (!val) return val;
			const {
				normalizePhoneNumber,
			} = require("@community/lib-shared/utils/phone-format");
			return normalizePhoneNumber(val);
		})
		.optional()
		.nullable(),
	gender: z.enum(["MALE", "FEMALE", "OTHER", "NOT_SPECIFIED"]).optional(),
	userRoleString: z
		.string()
		.max(PROFILE_LIMITS.userRoleStringMax, "个人角色不能超过7个字")
		.optional()
		.nullable(),
	currentWorkOn: z
		.string()
		.max(PROFILE_LIMITS.currentWorkOnMax, "个人状态不能超过10个字")
		.optional()
		.nullable(),
	skills: z.array(z.string()).optional(),
	whatICanOffer: z.string().optional().nullable(),
	whatIAmLookingFor: z.string().optional().nullable(),
	lifeStatus: z.string().optional().nullable(),
	githubUrl: z
		.string()
		.url("Invalid URL")
		.optional()
		.nullable()
		.or(z.literal("")),
	twitterUrl: z
		.string()
		.url("Invalid URL")
		.optional()
		.nullable()
		.or(z.literal("")),
	websiteUrl: z
		.string()
		.url("Invalid URL")
		.optional()
		.nullable()
		.or(z.literal("")),
	wechatId: z.string().optional().nullable(),
	wechatQrCode: z.string().optional().nullable(),
	// 邮箱变更必须走 Better Auth changeEmail（带验证邮件），profile/update 不接受
	// email：旧 schema 虽自注释 "read-only"，但写库路径实际会覆盖 email 列并置
	// emailVerified=false 且不发验证邮件，未验证的新邮箱会把账号锁死
	profilePublic: z.boolean().optional(),
	showEmail: z.boolean().optional(),
	showWechat: z.boolean().optional(),
	// 身份验证字段
	realName: z
		.string()
		.max(50, "Real name must be less than 50 characters")
		.optional()
		.nullable(),
	idCard: z
		.string()
		.regex(/^[0-9X]{18}$|^$/, "Invalid ID card format")
		.optional()
		.nullable()
		.or(z.literal("")),
	shippingAddress: z
		.string()
		.max(200, "Shipping address must be less than 200 characters")
		.optional()
		.nullable(),
	shippingName: z
		.string()
		.max(50, "Shipping name must be less than 50 characters")
		.optional()
		.nullable(),
	shippingPhone: z
		.string()
		.regex(
			/^(\+?[1-9]\d{1,14}|1[3-9]\d{9})$|^$/,
			"Invalid phone number format",
		)
		.optional()
		.nullable()
		.or(z.literal("")),
});

const validateProfileContent = createContentValidator({
	name: { type: ContentType.USER_NAME, skipIfEmpty: false },
	bio: { type: ContentType.USER_BIO },
	username: { type: ContentType.USER_USERNAME, skipIfEmpty: false },
	region: { type: ContentType.USER_REGION },
	userRoleString: { type: ContentType.USER_ROLE },
	currentWorkOn: { type: ContentType.USER_CURRENT_WORK },
	whatICanOffer: { type: ContentType.USER_OFFER },
	whatIAmLookingFor: { type: ContentType.USER_LOOKING_FOR },
	lifeStatus: { type: ContentType.USER_LIFE_STATUS },
	wechatId: { type: ContentType.USER_WECHAT_ID },
	realName: { type: ContentType.USER_REAL_NAME },
	idCard: { type: ContentType.USER_ID_CARD },
	shippingName: { type: ContentType.USER_SHIPPING_NAME },
	shippingAddress: { type: ContentType.USER_SHIPPING_ADDRESS },
	shippingPhone: { type: ContentType.USER_SHIPPING_PHONE },
});

export const profileRouter = new Hono()
	.use(authMiddleware)
	.get("/profile/check-username", async (c) => {
		try {
			const { username } = c.req.query();
			const currentUser = c.get("user");

			if (!username) {
				return c.json({ error: "Username is required" }, 400);
			}

			// Check if username is valid format and not reserved
			if (!isValidUsername(username)) {
				return c.json({
					available: false,
					message: "Invalid username format or reserved username",
				});
			}

			// Check if username is already taken（排除自己：保持原用户名不误报 taken）
			const existingUser = await db.user.findFirst({
				where: {
					username: {
						equals: username,
						mode: "insensitive",
					},
					id: {
						not: currentUser.id,
					},
				},
			});

			return c.json({
				available: !existingUser,
				message: existingUser
					? "Username is already taken"
					: "Username is available",
			});
		} catch (error) {
			console.error("Error checking username:", error);
			return c.json({ error: "Failed to check username" }, 500);
		}
	})
	.post("/profile/generate-username", async (c) => {
		try {
			const sessionUser = c.get("user");

			// Get current user data to check existing username
			const currentUser = await db.user.findUnique({
				where: { id: sessionUser.id },
				select: {
					id: true,
					name: true,
					username: true,
				},
			});

			if (!currentUser) {
				return c.json({ error: "User not found" }, 404);
			}

			// Check if user already has a username
			if (currentUser.username) {
				return c.json({
					success: true,
					username: currentUser.username,
					message: "Username already exists",
				});
			}

			// Get existing usernames to avoid conflicts
			const existingUsernames = await db.user.findMany({
				where: {
					username: {
						not: null,
					},
				},
				select: {
					username: true,
				},
			});

			const usernameList = existingUsernames
				.map((u) => u.username)
				.filter(Boolean) as string[];

			const generatedUsername = generateUsername(
				currentUser.name,
				usernameList,
			);

			// Update user with generated username
			const updatedUser = await db.user.update({
				where: { id: currentUser.id },
				data: { username: generatedUsername },
			});

			return c.json({
				success: true,
				username: updatedUser.username,
				message: "Username generated successfully",
			});
		} catch (error) {
			console.error("Error generating username:", error);
			return c.json({ error: "Failed to generate username" }, 500);
		}
	})
	.post("/profile/update", async (c) => {
		try {
			const sessionUser = c.get("user");

			const body = await c.req.json();
			const validatedData = updateProfileSchema.parse(body);

			// 内容安全审核
			const moderationResult = await validateProfileContent({
				name: validatedData.name,
				bio: validatedData.bio || undefined,
				username: validatedData.username || undefined,
				region: validatedData.region,
				userRoleString: validatedData.userRoleString,
				currentWorkOn: validatedData.currentWorkOn,
				whatICanOffer: validatedData.whatICanOffer,
				whatIAmLookingFor: validatedData.whatIAmLookingFor,
				lifeStatus: validatedData.lifeStatus,
				wechatId: validatedData.wechatId,
				realName: validatedData.realName,
				idCard: validatedData.idCard,
				shippingName: validatedData.shippingName,
				shippingAddress: validatedData.shippingAddress,
				shippingPhone: validatedData.shippingPhone,
			});

			if (!moderationResult.isValid) {
				console.warn("User profile content moderation failed:", {
					userData: {
						name: validatedData.name,
						username: validatedData.username,
					},
					errors: moderationResult.errors,
					userId: sessionUser.id,
				});
				const violationMessage = "发布内容含违规信息，请修改后重试";
				return c.json(
					{
						error: violationMessage,
						message: violationMessage,
						details: moderationResult.errors,
					},
					400,
				);
			}

			// Get current user data with all fields needed for validation
			const currentUser = await db.user.findUnique({
				where: { id: sessionUser.id },
				select: {
					id: true,
					email: true,
					username: true,
					phoneNumber: true,
					idCard: true,
				},
			});

			if (!currentUser) {
				return c.json({ error: "User not found" }, 404);
			}

			// Check if username is valid and not reserved (only if username is provided)
			if (
				validatedData.username &&
				!isValidUsername(validatedData.username)
			) {
				return c.json(
					{
						error: "Invalid username format or reserved username",
					},
					400,
				);
			}

			// Check if username is already taken by another user (only if username is provided)
			if (
				validatedData.username &&
				validatedData.username.toLowerCase() !==
					currentUser.username?.toLowerCase()
			) {
				const existingUser = await db.user.findFirst({
					where: {
						username: {
							equals: validatedData.username,
							mode: "insensitive",
						},
						id: {
							not: currentUser.id,
						},
					},
				});

				if (existingUser) {
					return c.json(
						{
							error: "Username is already taken",
						},
						400,
					);
				}
			}

			// Check if phone number is already taken by another user (only if phone number is provided)
			if (
				validatedData.phoneNumber &&
				validatedData.phoneNumber !== currentUser.phoneNumber
			) {
				const existingUser = await db.user.findFirst({
					where: {
						phoneNumber: validatedData.phoneNumber,
						id: {
							not: currentUser.id,
						},
					},
				});

				if (existingUser) {
					return c.json(
						{
							error: "该手机号已被其他用户使用",
						},
						400,
					);
				}
			}

			// Build update data object with only provided fields
			const updateData: any = {};

			if (validatedData.name !== undefined) {
				updateData.name = validatedData.name;
			}
			if (validatedData.username) {
				// 真值判断：空串（未设置用户名）不写库，与上方查重/格式校验的
				// `validatedData.username && ...` 口径一致
				updateData.username = validatedData.username;
			}
			if (validatedData.bio !== undefined) {
				updateData.bio = validatedData.bio || null;
			}
			if (validatedData.region !== undefined) {
				updateData.region = validatedData.region || null;
			}
			if (validatedData.phoneNumber !== undefined) {
				updateData.phoneNumber = validatedData.phoneNumber || null;
				// 如果设置手机号为 null（解绑），同时重置验证状态
				if (
					validatedData.phoneNumber === null ||
					validatedData.phoneNumber === ""
				) {
					updateData.phoneNumberVerified = false;
				}
			}
			if (validatedData.gender !== undefined) {
				updateData.gender = validatedData.gender;
			}
			if (validatedData.userRoleString !== undefined) {
				updateData.userRoleString =
					validatedData.userRoleString || null;
			}
			if (validatedData.currentWorkOn !== undefined) {
				updateData.currentWorkOn = validatedData.currentWorkOn || null;
			}
			if (validatedData.skills !== undefined) {
				updateData.skills = validatedData.skills;
			}
			if (validatedData.whatICanOffer !== undefined) {
				updateData.whatICanOffer = validatedData.whatICanOffer || null;
			}
			if (validatedData.whatIAmLookingFor !== undefined) {
				updateData.whatIAmLookingFor =
					validatedData.whatIAmLookingFor || null;
			}
			if (validatedData.lifeStatus !== undefined) {
				updateData.lifeStatus = validatedData.lifeStatus || null;
			}
			if (validatedData.githubUrl !== undefined) {
				updateData.githubUrl = validatedData.githubUrl || null;
			}
			if (validatedData.twitterUrl !== undefined) {
				updateData.twitterUrl = validatedData.twitterUrl || null;
			}
			if (validatedData.websiteUrl !== undefined) {
				updateData.websiteUrl = validatedData.websiteUrl || null;
			}
			if (validatedData.wechatId !== undefined) {
				updateData.wechatId = validatedData.wechatId || null;
			}
			if (validatedData.wechatQrCode !== undefined) {
				updateData.wechatQrCode = validatedData.wechatQrCode || null;
			}
			// email / emailVerified 不接受本端点写入（见 updateProfileSchema 注释）
			if (validatedData.profilePublic !== undefined) {
				updateData.profilePublic = validatedData.profilePublic;
			}
			if (validatedData.showEmail !== undefined) {
				updateData.showEmail = validatedData.showEmail;
			}
			if (validatedData.showWechat !== undefined) {
				updateData.showWechat = validatedData.showWechat;
			}

			// 身份验证字段
			if (validatedData.realName !== undefined) {
				updateData.realName = validatedData.realName || null;
			}
			if (validatedData.idCard !== undefined) {
				updateData.idCard = validatedData.idCard || null;
				// 如果身份证号发生变化，重置验证状态
				if (
					validatedData.idCard &&
					validatedData.idCard !== currentUser?.idCard
				) {
					updateData.idCardVerified = false;
					updateData.identityVerifiedAt = null;
				}
			}
			if (validatedData.shippingAddress !== undefined) {
				updateData.shippingAddress =
					validatedData.shippingAddress || null;
			}
			if (validatedData.shippingName !== undefined) {
				updateData.shippingName = validatedData.shippingName || null;
			}
			if (validatedData.shippingPhone !== undefined) {
				updateData.shippingPhone = validatedData.shippingPhone || null;
			}

			// Update user profile
			const updatedUser = await db.user.update({
				where: {
					id: currentUser.id,
				},
				data: updateData,
			});

			return c.json({
				success: true,
				user: {
					id: updatedUser.id,
					name: updatedUser.name,
					username: updatedUser.username,
					bio: updatedUser.bio,
					region: updatedUser.region,
					email: updatedUser.email,
					emailVerified: updatedUser.emailVerified,
					phoneNumber: updatedUser.phoneNumber,
					gender: updatedUser.gender,
					userRoleString: updatedUser.userRoleString,
					currentWorkOn: updatedUser.currentWorkOn,
					skills: updatedUser.skills,
					whatICanOffer: updatedUser.whatICanOffer,
					whatIAmLookingFor: updatedUser.whatIAmLookingFor,
					lifeStatus: updatedUser.lifeStatus,
					githubUrl: updatedUser.githubUrl,
					twitterUrl: updatedUser.twitterUrl,
					websiteUrl: updatedUser.websiteUrl,
					wechatId: updatedUser.wechatId,
					wechatQrCode: toLocalDisplayUrl(updatedUser.wechatQrCode),
					profilePublic: updatedUser.profilePublic,
					showEmail: updatedUser.showEmail,
					showWechat: updatedUser.showWechat,
					realName: updatedUser.realName,
					// 明文身份证号不回传更新响应（前端不消费该响应字段）；本人回读/
					// 身份弹窗预填仍走 GET /api/profile
					idCardVerified: updatedUser.idCardVerified,
					shippingAddress: updatedUser.shippingAddress,
					shippingName: updatedUser.shippingName,
					shippingPhone: updatedUser.shippingPhone,
					identityVerifiedAt: updatedUser.identityVerifiedAt,
				},
			});
		} catch (error) {
			console.error("Error updating profile:", error);

			if (error instanceof z.ZodError) {
				return c.json(
					{
						error: "Invalid data",
						details: error.issues,
					},
					400,
				);
			}

			// Handle Prisma unique constraint errors
			if (
				error &&
				typeof error === "object" &&
				"code" in error &&
				(error as any).code === "P2002"
			) {
				const prismaError = error as any;
				const target = prismaError.meta?.target;
				if (Array.isArray(target) && target.includes("phoneNumber")) {
					return c.json(
						{
							error: "该手机号已被其他用户使用",
						},
						400,
					);
				}
				if (Array.isArray(target) && target.includes("username")) {
					return c.json(
						{
							error: "用户名已被使用",
						},
						400,
					);
				}
				if (Array.isArray(target) && target.includes("email")) {
					return c.json(
						{
							error: "邮箱已被使用",
						},
						400,
					);
				}
				return c.json(
					{
						error: "数据重复，请检查输入信息",
					},
					400,
				);
			}

			return c.json({ error: "Internal server error" }, 500);
		}
	})
	.get("/profile", async (c) => {
		try {
			const currentUser = c.get("user");

			const user = await db.user.findUnique({
				where: {
					id: currentUser.id,
				},
				select: {
					id: true,
					name: true,
					email: true,
					emailVerified: true,
					username: true,
					// T-ACCT-V5-01 缺口 B：补 image，/me 头像不再 100% 依赖
					// session 链兜底（userProfile?.image || user?.image）
					image: true,
					bio: true,
					region: true,
					phoneNumber: true,
					gender: true,
					userRoleString: true,
					currentWorkOn: true,
					skills: true,
					whatICanOffer: true,
					whatIAmLookingFor: true,
					lifeStatus: true,
					githubUrl: true,
					twitterUrl: true,
					websiteUrl: true,
					wechatId: true,
					wechatQrCode: true,
					cpValue: true,
					joinedAt: true,
					profileViews: true,
					profilePublic: true,
					showEmail: true,
					showWechat: true,
					realName: true,
					idCard: true,
					idCardVerified: true,
					shippingAddress: true,
					shippingName: true,
					shippingPhone: true,
					identityVerifiedAt: true,
					// 身份字段
					membershipLevel: true,
				},
			});

			if (!user) {
				return c.json({ error: "User not found" }, 404);
			}

			// S3ACCT-2：local driver 下裸 path 存储字段归一为同源回读相对路径；
			// T-ACCT-V5-01 缺口 B：image 同款归一（对齐 GET /api/auth/get-session
			// 的出口口径），未上传头像时归一为 null（区分于字段缺失）
			return c.json({
				user: {
					...user,
					image: toLocalDisplayUrl(user.image) ?? null,
					wechatQrCode: toLocalDisplayUrl(user.wechatQrCode),
				},
			});
		} catch (error) {
			console.error("Error fetching profile:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})
	.get("/members", async (c) => {
		try {
			// 分页参数：limit 默认 50、上限 200，非法值返回 400（VFY-ACCOUNT-13）
			const limitParam = c.req.query("limit");
			const offsetParam = c.req.query("offset");
			const pageParam = c.req.query("page");
			const searchParam = c.req.query("search");

			let limit = 50;
			if (limitParam !== undefined && limitParam !== "") {
				const parsedLimit = Number(limitParam);
				if (
					!Number.isInteger(parsedLimit) ||
					parsedLimit < 1 ||
					parsedLimit > 200
				) {
					return c.json(
						{
							error: "Invalid limit: must be an integer between 1 and 200",
						},
						400,
					);
				}
				limit = parsedLimit;
			}

			let offset = 0;
			if (offsetParam !== undefined && offsetParam !== "") {
				const parsedOffset = Number(offsetParam);
				if (!Number.isInteger(parsedOffset) || parsedOffset < 0) {
					return c.json(
						{
							error: "Invalid offset: must be a non-negative integer",
						},
						400,
					);
				}
				offset = parsedOffset;
			} else if (pageParam !== undefined && pageParam !== "") {
				// DEF-ACCOUNT-006（B4）：UserCardList 消费面按 page/limit 翻页——
				// 未显式传 offset 时由 page 推导，存量 offset 调用方语义不变
				const parsedPage = Number(pageParam);
				if (!Number.isInteger(parsedPage) || parsedPage < 1) {
					return c.json(
						{ error: "Invalid page: must be a positive integer" },
						400,
					);
				}
				offset = (parsedPage - 1) * limit;
			}

			// DEF-ACCOUNT-006（B4）：名录搜索（name/bio/skills，口径对齐
			// user/follows.ts 同款搜索条件）
			const search = searchParam?.trim();
			const searchCondition = search
				? {
						OR: [
							{
								name: {
									contains: search,
									mode: "insensitive" as const,
								},
							},
							{
								bio: {
									contains: search,
									mode: "insensitive" as const,
								},
							},
							{
								skills: {
									hasSome: [search],
								},
							},
						],
					}
				: {};

			const memberWhere = {
				profilePublic: true, // Only show public profiles
				...searchCondition,
			};

			const members = await db.user.findMany({
				where: memberWhere,
				select: {
					id: true,
					name: true,
					username: true,
					bio: true,
					region: true,
					userRoleString: true,
					currentWorkOn: true,
					skills: true,
					whatICanOffer: true,
					whatIAmLookingFor: true,
					lifeStatus: true,
					githubUrl: true,
					twitterUrl: true,
					websiteUrl: true,
					wechatId: true,
					showEmail: true,
					showWechat: true,
					email: true,
					profileViews: true,
					joinedAt: true,
					// 身份字段
					membershipLevel: true,
					projects: {
						select: {
							id: true,
							title: true,
							stage: true,
							featured: true,
						},
						orderBy: [{ featured: "desc" }, { order: "asc" }],
					},
				},
				orderBy: [{ joinedAt: "desc" }],
				take: limit,
				skip: offset,
			});

			// 隐私裁剪（VFY-ACCOUNT-13）：showEmail=false 剔除 email，
			// showWechat=false 同口径剔除 wechatId——此前仅剔 email，
			// showWechat=false 的成员微信号仍被任何登录用户拿到（P0 泄露）
			const sanitizedMembers = members.map((member) => {
				const { email, wechatId, ...memberWithoutContacts } = member;
				return {
					...memberWithoutContacts,
					...(member.showEmail ? { email } : {}),
					...(member.showWechat ? { wechatId } : {}),
				};
			});

			// DEF-ACCOUNT-006（B4）：补 UserCardList 兼容分页面
			//（data.users + data.pagination，page/limit/total/totalPages），
			// `members` 键原样保留——存量契约（privacy-trim VFY-ACCOUNT-13
			// 断言）不破坏。count 结果缺省（mock/极端场景）按 0 处理。
			const totalRows = await db.user.count({ where: memberWhere });
			const total = typeof totalRows === "number" ? totalRows : 0;
			const page = offsetParam
				? Math.floor(offset / limit) + 1
				: Number.parseInt(pageParam ?? "1") || 1;

			return c.json({
				success: true,
				data: {
					users: sanitizedMembers,
					pagination: {
						page,
						limit,
						total,
						totalPages: Math.ceil(total / limit),
					},
				},
				members: sanitizedMembers,
			});
		} catch (error) {
			console.error("Error fetching members:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	});

import type { Config } from "./types";

// 解析正整数型配置值：未设置、为空或非法时回退到默认值。
// 构建参数未传入时是空串，Number("") 会得到 0，所以不能只用 ?? 兜底
const positiveInt = (raw: string | undefined, fallback: number): number => {
	const trimmed = raw?.trim();
	if (!trimmed) {
		return fallback;
	}
	const value = Number(trimmed);
	return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const config = {
	appName: "智回",
	// 国际化设置
	i18n: {
		// 是否启用多语言支持（关闭后仍需指定默认语言）
		enabled: true,
		// 应用支持的语言列表配置
		// 需要为每个语言指定显示名称和对应的货币单位
		locales: {
			zh: {
				currency: "CNY",
				label: "简体中文",
			},
			en: {
				currency: "USD",
				label: "English",
			},
		},
		// 未提供语言参数时使用的语言
		defaultLocale: "zh",
		// 价格展示时未指定货币的默认选项
		defaultCurrency: "CNY",
		// 用于存储语言偏好的 Cookie 键名
		localeCookieName: "NEXT_LOCALE",
	},
	// 组织管理
	organizations: {
		// 全局组织功能开关
		enable: true,
		// 是否对用户隐藏组织信息（多租户场景使用）
		hideOrganization: false,
		// 允许普通用户创建组织（关闭后仅管理员可创建）
		enableUsersToCreateOrganizations: true,
		// 强制用户必须加入组织（登录后自动跳转到组织页）
		requireOrganization: false,
		// 组织标识符黑名单，防止与路由路径冲突
		// 需包含 /app/... 下的所有一级路由以及品牌保护名称
		forbiddenOrganizationSlugs: [
			"new-organization",
			"admin",
			"zhihui",
			"hackathonweekly",
			"WeeklyHackathon",
			"hackweek",
			"01mvp",
			"settings",
			"ai-demo",
			"organization-invitation",
		],
	},
	// 用户设置
	users: {
		// 新用户注册后是否展示引导流程
		enableOnboarding: false,
	},
	// 身份验证
	auth: {
		// 允许用户自主注册（关闭后仅管理员可创建账户）
		enableSignup: true,
		// 支持魔法链接登录方式
		enableMagicLink: true,
		// 支持第三方社交平台登录
		enableSocialLogin: true,
		// 支持通行密钥（Passkey）登录
		enablePasskeys: false,
		// 支持传统密码登录
		enablePasswordLogin: true,
		// 支持手机号登录
		enablePhoneLogin: true,
		// 允许用户启用双因素认证
		enableTwoFactor: true,
		// 手机验证相关设置
		// 强制非短信登录用户完成手机绑定（如 OAuth 微信登录等）
		requirePhoneVerification: false,
		// 允许跳过手机验证（仅当 requirePhoneVerification 为 true 时生效）
		allowSkipPhoneVerification: true,
		// 在设置页面显示手机绑定选项（即使非强制）
		enablePhoneBinding: true,
		// 登录成功后的跳转路径
		redirectAfterSignIn: "/events",
		// 退出登录后的跳转路径
		redirectAfterLogout: "/auth/login",
		// 会话有效期（秒）
		sessionCookieMaxAge: 60 * 60 * 24 * 30,
	},
	// 邮件配置
	mails: {
		// 发送邮件的发件人地址
		from: "contact@z-h-ai.com",
	},
	// 前端界面
	ui: {
		// 可用的主题模式列表
		enabledThemes: ["light", "dark"],
		// 默认主题模式
		defaultTheme: "light",
		// 应用功能区配置
		saas: {
			// 启用应用功能区（关闭时所有路由重定向到公开页面）
			enabled: true,
			// 使用侧边栏布局
			useSidebarLayout: true,
		},
		// 公开页面配置
		public: {
			// 启用公开页面功能（关闭时所有路由重定向到应用功能区）
			enabled: true,
		},
	},
	// 文件存储
	storage: {
		// 各用途的存储桶名称定义
		bucketNames: {
			// 仅在显式注入 NEXT_PUBLIC_BUCKET_NAME 时改用测试桶（如 MinIO），
			// 未配置时保持原 COS 桶，生产行为不变；上传 allowlist 随本值派生
			public:
				process.env.NEXT_PUBLIC_BUCKET_NAME?.trim() ||
				"hackweek-public-1303088253",
		},
		// 直接访问文件的服务端点
		endpoints: {
			// 优先使用前端公开变量，其次回退到后端 S3_ENDPOINT（防止构建时未注入导致前端拿到相对路径）
			public:
				process.env.NEXT_PUBLIC_S3_ENDPOINT ||
				process.env.S3_PUBLIC_ENDPOINT ||
				process.env.S3_ENDPOINT ||
				"https://hackweek-public-1303088253.cos.ap-guangzhou.myqcloud.com",
		},
		// 上传限制。构建期由 NEXT_PUBLIC_MAX_FILE_SIZE / NEXT_PUBLIC_UPLOAD_TIMEOUT_MS 覆盖：
		// 必须写成 process.env.XXX 的静态形式，Next 才会在构建期替换成值，
		// process.env[name] 这类动态取值在浏览器里读不到。
		// 服务端运行期另可用 MAX_FILE_SIZE（字节）覆盖（uploads.ts /
		// event-projects.ts）。网关 nginx 的 client_max_body_size 需不小于该上限
		maxFileSizeBytes: positiveInt(
			process.env.NEXT_PUBLIC_MAX_FILE_SIZE,
			500 * 1024 * 1024,
		),
		uploadTimeoutMs: positiveInt(
			process.env.NEXT_PUBLIC_UPLOAD_TIMEOUT_MS,
			10 * 60 * 1000,
		),
	},
	// 联系表单
	contactForm: {
		// 启用联系表单功能
		enabled: true,
		// 表单提交内容发送到的邮箱
		to: "contact@z-h-ai.com",
		// 邮件主题行
		subject: "Contact form message from z-h-ai.com Contact Form",
	},
	// 权限控制
	permissions: {
		visitor: {
			// L0 级别访客可发表评论
			allowComments: true,
			// L0 级别访客可创建活动
			allowEventCreation: true,
			// L0 级别访客可创建组织
			allowOrganizationCreation: false,
		},
	},
	// Payments - Focused on event ticketing
	// Subscription billing features have been removed
	payments: {
		// Payment providers configuration
		// Stripe and WeChat Pay are available for event ticket sales
		providers: {
			stripe: {
				enabled: true,
			},
			wechatpay: {
				enabled: true,
				orderExpireMinutes: 30,
			},
		},
	},
} as const satisfies Config;

export type { Config };

import { createHmac, timingSafeEqual } from "crypto";
import { createPurchase } from "@community/lib-server/database/prisma/queries/purchases";
import { markEventOrderPaid } from "@community/lib-server/events/event-orders";
import { logger } from "@community/lib-server/logs";
import { setCustomerIdToEntity } from "@community/lib-server/payments";

/**
 * PAYMENT_DRIVER=mock · T-SHELL-V32-01 SH-2
 *
 * dev/离线环境的支付 mock driver：网关 env 缺失时消除 STRIPE/微信 503，
 * 让「创建订单 → 模拟回调 → 订单 paid」全链可在本地流转。
 *
 * 语义对齐真实网关（packages/lib-server payments provider）：
 * - checkout：mock session 创建（内存态、15 分钟 TTL），复刻 stripe
 *   checkout.session.completed 的落库——createPurchase(ONE_TIME) +
 *   setCustomerIdToEntity；
 * - 事件订单回调：复刻微信 TRANSACTION.SUCCESS 的 markEventOrderPaid
 *   状态机（PENDING→PAID + 报名状态联动）；
 * - 回调验签：HMAC-SHA256 over payload，密钥取 PAYMENT_MOCK_SECRET
 *   （缺省用 dev 占位值），防伪造回调。
 *
 * 护栏：NODE_ENV=production 下一律禁用（isMockPaymentDriver 恒 false），
 * 未设置 PAYMENT_DRIVER=mock 时全部走真实网关分支，行为不变。
 */

const MOCK_CHECKOUT_TTL_MS = 15 * 60 * 1000;

const mockCheckoutSessions = new Map<
	string,
	{
		type: "one-time" | "subscription";
		productId: string;
		userId: string;
		organizationId?: string;
		email: string;
		name: string;
		redirectUrl?: string;
		expiresAt: number;
	}
>();

export const isMockPaymentDriver = (): boolean =>
	process.env.NODE_ENV !== "production" &&
	process.env.PAYMENT_DRIVER === "mock";

const getMockSecret = (): string =>
	process.env.PAYMENT_MOCK_SECRET || "payment-mock-dev-secret";

const hmacHex = (payload: string): string =>
	createHmac("sha256", getMockSecret()).update(payload).digest("hex");

export const signMockCallback = (payload: string): string => hmacHex(payload);

export const verifyMockCallback = (
	payload: string,
	signature: string,
): boolean => {
	if (!signature) return false;
	const expected = Buffer.from(hmacHex(payload), "utf8");
	const given = Buffer.from(signature, "utf8");
	if (expected.length !== given.length) return false;
	return timingSafeEqual(expected, given);
};

const cleanupExpiredSessions = () => {
	const now = Date.now();
	for (const [token, session] of mockCheckoutSessions.entries()) {
		if (session.expiresAt <= now) {
			mockCheckoutSessions.delete(token);
		}
	}
};

export interface MockCheckoutSessionParams {
	type: "one-time" | "subscription";
	productId: string;
	userId: string;
	organizationId?: string;
	email: string;
	name: string;
	redirectUrl?: string;
}

/** 创建 mock checkout session，返回站内模拟支付 URL（GET 即触发回调落库） */
export const createMockCheckoutSession = (
	params: MockCheckoutSessionParams,
): string => {
	cleanupExpiredSessions();
	const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	mockCheckoutSessions.set(token, {
		...params,
		expiresAt: Date.now() + MOCK_CHECKOUT_TTL_MS,
	});
	const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
	return `${base}/api/payments/mock/checkout/${token}`;
};

export type MockCheckoutCompletion =
	| { ok: true; purchaseId: string }
	| { ok: false; status: 404 | 410; error: string };

/**
 * 完成 mock checkout：复刻 stripe webhook checkout.session.completed
 * （one-time）的落库语义——不外呼、不真实扣款。
 */
export const completeMockCheckout = async (
	token: string,
): Promise<MockCheckoutCompletion> => {
	cleanupExpiredSessions();
	const session = mockCheckoutSessions.get(token);
	if (!session) {
		return {
			ok: false,
			status: 404,
			error: "Mock checkout session not found",
		};
	}
	mockCheckoutSessions.delete(token);

	const customerId = `mock-cus-${session.organizationId ?? session.userId}`;
	const purchase = await createPurchase({
		organizationId: session.organizationId ?? null,
		userId: session.organizationId ? null : session.userId,
		customerId,
		type: session.type === "subscription" ? "SUBSCRIPTION" : "ONE_TIME",
		productId: session.productId,
		status: session.type === "subscription" ? "active" : "PAID",
	});

	logger.info("[PAYMENT_MOCK] checkout completed", {
		purchaseId: purchase?.id,
		productId: session.productId,
		type: session.type,
	});

	await setCustomerIdToEntity(customerId, {
		...(session.organizationId
			? { organizationId: session.organizationId }
			: { userId: session.userId }),
	});

	return { ok: true, purchaseId: purchase?.id ?? "" };
};

export interface MockOrderCallbackParams {
	orderNo: string;
	transactionId: string;
	paidAt?: Date;
}

/**
 * mock 网关下单（wechat-prepare 的 createWechatNative/JsapiOrder 替身）：
 * 返回与真实网关同形的 { prepayId, codeUrl? }，不外呼微信。
 * NATIVE 渠道的 codeUrl 指向站内模拟扫码支付端点（GET 即回调 paid）。
 */
export const createMockWechatOrder = (params: {
	orderNo: string;
	channel: "NATIVE" | "JSAPI";
}): { prepayId: string; codeUrl: string | null } => {
	const prepayId = `mock-prepay-${Math.random().toString(36).slice(2, 12)}`;
	if (params.channel === "NATIVE") {
		const base =
			process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
		const payload = `${params.orderNo}|${prepayId}`;
		const signature = signMockCallback(payload);
		const query = new URLSearchParams({
			orderNo: params.orderNo,
			prepayId,
			signature,
		}).toString();
		return {
			prepayId,
			codeUrl: `${base}/api/payments/mock/native-pay?${query}`,
		};
	}
	return { prepayId, codeUrl: null };
};

/**
 * 模拟微信 TRANSACTION.SUCCESS 回调的订单状态机（不外呼）。
 * 签名由调用方先经 verifyMockCallback 校验。
 */
export const completeMockEventOrder = async (
	params: MockOrderCallbackParams,
) => {
	const updated = await markEventOrderPaid({
		orderNo: params.orderNo,
		transactionId: params.transactionId,
		paidAt: params.paidAt ?? new Date(),
	});
	logger.info("[PAYMENT_MOCK] event order callback", {
		orderNo: params.orderNo,
		transactionId: params.transactionId,
		paid: Boolean(updated),
	});
	return updated;
};

import { z } from "zod";

const INVALID_DEADLINE_MESSAGE = "Registration deadline must be a valid date";
const isValidDate = (date: Date) => !Number.isNaN(date.getTime());

/**
 * 报名截止时间可以是活动开始或结束之后的任意时间，只要求是合法日期。
 * 空字符串或 null 表示未设置截止时间。
 */

/** 创建活动：不传、空字符串或 null 都表示不设置截止时间 */
export const optionalRegistrationDeadlineSchema = z
	.string()
	.nullable()
	.optional()
	.transform((val) => (val ? new Date(val) : undefined))
	.refine((date) => date === undefined || isValidDate(date), {
		message: INVALID_DEADLINE_MESSAGE,
	});

/** 更新活动：不传（undefined）则保持不变，空字符串或 null 表示取消截止时间 */
export const registrationDeadlineSchema = z
	.string()
	.nullable()
	.optional()
	.transform((val) => {
		// 必须保留 undefined，否则不带该字段的请求会误清空截止时间
		if (val === undefined) return undefined;
		return val ? new Date(val) : null;
	})
	.refine(
		(date) => date === undefined || date === null || isValidDate(date),
		{
			message: INVALID_DEADLINE_MESSAGE,
		},
	);

import { format } from "date-fns";
import { enUS, zhCN } from "date-fns/locale";

/**
 * 业务时区（FIX-R1-03 F-NEW-1）。
 *
 * 口径来源（docs/design-system/data/contracts.md「时间与图片」）：
 * “以固定时钟 2026-11-17T12:00:00+08:00 与同一业务时区计算状态”。
 * demo fixture（community-demo.json）clock/startTime/endTime 皆为 +08:00 ISO，
 * P081 demo-view.ts 亦声明 `timezone: "Asia/Shanghai"`，三者一致。
 *
 * 服务端与客户端运行时区不同（如 server PST vs client +08:00）时，
 * date-fns `format` 读 Date 的本地分量会差一天 → SSR/CSR 水合不一致。
 * 因此先取业务时区的墙上时钟分量，再交给 format 渲染：
 * 同一输入（同一时刻）在任何运行时区下输出逐字符一致。
 */
const BUSINESS_TIME_ZONE = "Asia/Shanghai";

/**
 * Intl formatter 构造成本高且无状态，按 timeZone 缓存复用。
 * formatToParts 无内部可变状态，跨调用安全。
 */
const wallClockFormatters = new Map<string, Intl.DateTimeFormat>();

function getWallClockFormatter(timeZone: string): Intl.DateTimeFormat {
	let formatter = wallClockFormatters.get(timeZone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("en-US", {
			timeZone,
			// h23：0-23 计时，避免 midnight/noon 的 "24:xx" 变体
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			fractionalSecondDigits: 3,
		});
		wallClockFormatters.set(timeZone, formatter);
	}
	return formatter;
}

/**
 * 将时刻（Date）投影为业务时区的墙上时钟：返回一个新 Date，
 * 其**本地分量**（getFullYear/getHours/…）恰为该时刻在业务时区的年月日时分秒。
 *
 * 已知局限：若业务墙上时钟恰落在*运行时区*的 DST 跳变空档（如美西 3 月第二个
 * 周日 02:00-03:00），本地构造器会被引擎向前平移，输出随之偏移；Asia/Shanghai
 * 无 DST 且活动时间均为日间整点，实际数据不受影响。
 */
function toWallClockInTimeZone(date: Date, timeZone: string): Date {
	const parts = getWallClockFormatter(timeZone).formatToParts(date);
	const partValue = (type: Intl.DateTimeFormatPartTypes): number => {
		const part = parts.find((p) => p.type === type);
		if (!part) {
			throw new RangeError(
				`missing ${type} part for wall clock projection`,
			);
		}
		return Number(part.value);
	};

	const year = partValue("year");
	const month = partValue("month");
	const day = partValue("day");
	const hour = partValue("hour");
	const minute = partValue("minute");
	const second = partValue("second");
	const millisecond = partValue("fractionalSecond");

	// 本地构造器：产出 Date 的本地分量 === 业务墙上时钟
	return new Date(year, month - 1, day, hour, minute, second, millisecond);
}

/**
 * 解析活动时间并投影为业务时区墙上时钟。
 * 非法输入保持与原实现同类的 RangeError（"Invalid time value"），
 * 供调用方（如 load-home-data）按原 try/catch 降级。
 */
function toBusinessWallClock(dateString: string): Date {
	return toWallClockInTimeZone(new Date(dateString), BUSINESS_TIME_ZONE);
}

/**
 * 格式化活动日期（卡片列表用，短格式）
 * zh: "3月15日 14:00"  en: "Mar 15, 14:00"
 */
export function formatEventDateShort(
	dateString: string,
	locale: string,
): string {
	const date = toBusinessWallClock(dateString);
	const dateLocale = locale === "zh" ? zhCN : enUS;

	if (locale === "zh") {
		return format(date, "M月d日 HH:mm", { locale: dateLocale });
	}
	return format(date, "MMM d, HH:mm", { locale: dateLocale });
}

/**
 * 格式化活动日期（详情页用，长格式，含星期）
 * zh: "3月15日星期六"  en: "March 15, Saturday"
 */
export function formatEventDateLong(
	dateString: string,
	locale: string,
): string {
	const date = toBusinessWallClock(dateString);
	const dateLocale = locale === "zh" ? zhCN : enUS;

	if (locale === "zh") {
		return format(date, "M月d日EEEE", { locale: dateLocale });
	}
	return format(date, "MMMM d, EEEE", { locale: dateLocale });
}

/**
 * 格式化时间部分
 * zh: "14:00"  en: "2:00 PM"
 */
export function formatEventTime(dateString: string, locale: string): string {
	const date = toBusinessWallClock(dateString);
	const dateLocale = locale === "zh" ? zhCN : enUS;

	if (locale === "zh") {
		return format(date, "H:mm", { locale: dateLocale });
	}
	return format(date, "h:mm a", { locale: dateLocale });
}

export interface EventWallClock {
	year: number;
	/** 1-12 */
	month: number;
	day: number;
	/** 0=周日 … 6=周六（Date#getDay 口径） */
	weekday: number;
}

/**
 * 活动时刻 → 业务时区（Asia/Shanghai）墙上时钟分量。
 * 供时间线月份分组/日期行使用：同一输入在任何运行时区下输出一致（SSR 水合安全）。
 */
export function getEventWallClock(dateString: string): EventWallClock {
	const wall = toBusinessWallClock(dateString);
	return {
		year: wall.getFullYear(),
		month: wall.getMonth() + 1,
		day: wall.getDate(),
		weekday: wall.getDay(),
	};
}

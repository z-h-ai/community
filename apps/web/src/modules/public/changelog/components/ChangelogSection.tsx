import { formatDate, formatDistance, parseISO } from "date-fns";
import type { ChangelogItem } from "../types";
import {
	HH_CARD,
	HH_CHANGE_LIST,
	HH_READING_COLUMN,
	HH_TAG_DATE,
} from "./huahuo-changelog";

/**
 * P075 /changelog 条目区（工单 IMPL-R1-13：reading 版型，检查日期、文本层级
 * 与阅读宽度）。
 *
 * 派生版型（花火无 changelog 参考页）：日期条目卡 = §10.2 `.card`（24px 圆角/
 * 1px line/surface/`--shadow`），日期 = §10.5 `.tag` 默认族胶囊（fill 底 muted
 * 字 + tabular 数字），变更列表 = 15px/1.6 ink + muted 圆点（§2.2 body），
 * 阅读宽度 = §11.2 长文正文列 720px 居中。
 *
 * 行为零变化：items 数据、formatDistance 相对时间文案、title 绝对日期
 * （formatDate yyyy-MM-dd）、key={i}/{j} 与列表结构逐字零改动；emoji 前缀
 * 属内容原样保留。
 */
export function ChangelogSection({ items }: { items: ChangelogItem[] }) {
	return (
		<section id="changelog" className={HH_READING_COLUMN}>
			<div className="grid w-full grid-cols-1 gap-4 text-left">
				{items?.map((item, i) => (
					<article key={i} className={HH_CARD}>
						<small
							className={HH_TAG_DATE}
							title={formatDate(
								parseISO(item.date),
								"yyyy-MM-dd",
							)}
						>
							{formatDistance(parseISO(item.date), new Date(), {
								addSuffix: true,
							})}
						</small>
						<ul className={HH_CHANGE_LIST}>
							{item.changes.map((change, j) => (
								<li key={j}>{change}</li>
							))}
						</ul>
					</article>
				))}
			</div>
		</section>
	);
}

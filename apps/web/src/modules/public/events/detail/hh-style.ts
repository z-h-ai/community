/**
 * P081 专属花火样式常量（docs/design-system/rules/huahuo-derived-v1.md）。
 * 全部走 hh token 工具类，禁止硬编码色值。
 */

/** 卡片（§10.1 .card）：surface 底 + line 边 + 24px 圆角 + shadow-hh */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface shadow-hh";
/** 软卡片（§10.1 .card.soft）：fill 底 + line 边 + 16px 圆角 */
export const HH_CARD_SOFT = "rounded-[16px] border border-hh-line bg-hh-fill";
/** 作品卡（§11 .work）：20px 圆角 */
export const HH_CARD_WORK =
	"rounded-[20px] border border-hh-line bg-hh-surface shadow-hh";

/** 标签（§10.2 .tag）：24px 高、圆角全、12px/600，fill 底 muted 字 */
export const HH_TAG =
	"!h-6 !rounded-full !border-none !bg-hh-fill !px-2.5 !py-0 !text-xs !font-semibold !text-hh-muted";
/** 热标签（§10.2 .tag.hot）：orange-soft 底 orange-d 字 */
export const HH_TAG_HOT =
	"!h-6 !rounded-full !border-none !bg-hh-orange-soft !px-2.5 !py-0 !text-xs !font-semibold !text-hh-orange-d";
/** 警示标签（§10.2 .tag.warn） */
export const HH_TAG_WARN =
	"!h-6 !rounded-full !border-none !bg-hh-warn-bg !px-2.5 !py-0 !text-xs !font-semibold !text-hh-warn-text";

/** 主按钮（§10.3 .btn.primary）：40px、圆角全、orange 底白字 + shadow-hh-primary；hover 只加深投影不换底色（style.css:61） */
export const HH_BTN_PRIMARY =
	"!h-10 !rounded-full !border-transparent !bg-none !bg-hh-primary !px-[18px] !text-sm !font-semibold !text-hh-white !shadow-hh hover:!text-hh-white hover:!shadow-[var(--hh-shadow-primary-hover)]";
/** 次按钮（§10.3 .btn.ghost）：40px、surface 底 ink 字 + shadow-hh，hover 只升 shadow-hh-lg（style.css:65） */
export const HH_BTN_GHOST =
	"!h-10 !rounded-full !border-transparent !bg-hh-surface !px-[18px] !text-sm !font-semibold !text-hh-ink !shadow-hh hover:!text-hh-ink hover:!shadow-hh-lg";
/** 小按钮（§10.3 .btn-sm）：32px、13px 字；hover 同 ghost 只升投影 */
export const HH_BTN_GHOST_SM =
	"!h-8 !rounded-full !border-transparent !bg-hh-surface !px-3.5 !text-[13px] !font-semibold !text-hh-ink !shadow-hh hover:!shadow-hh-lg";
/** 图标按钮（§10.3）：40px 圆形 ghost */
export const HH_BTN_ICON =
	"!size-10 !rounded-full !border-transparent !bg-transparent !text-hh-muted !shadow-none hover:!bg-hh-fill hover:!text-hh-ink";
/** 小图标按钮（32px 圆形） */
export const HH_BTN_ICON_SM =
	"!size-8 !rounded-full !border-transparent !bg-transparent !text-hh-muted !shadow-none hover:!bg-hh-fill hover:!text-hh-ink";

/** 标签页触发器（§10.4 .tabs pill）：36px、圆角全，选中 = ink 底白字 */
export const HH_TAB_TRIGGER =
	"!h-9 !rounded-full !border-none !bg-transparent !px-4 !py-0 !shadow-none flex-none items-center !text-sm !font-semibold !text-hh-muted transition-colors duration-200 ease-hh hover:!bg-hh-fill hover:!text-hh-ink data-[state=active]:!bg-hh-selected data-[state=active]:!text-hh-white";
/** 计数徽标（§10.2）：ink 底白字小圆片 */
export const HH_TAB_COUNT =
	"ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-hh-selected px-1.5 font-brand text-[11px] font-bold leading-none text-hh-white";

/** 顶栏玻璃（§9 .glass）：glass-tabs 底 + tabs 投影 */
export const HH_GLASS_PANEL =
	"border border-hh-line bg-hh-glass-topbar shadow-hh backdrop-blur-xl";
/** 弹层触发式粘性条（标签页吸顶） */
export const HH_STICKY_TABS_BG = "bg-hh-glass-tabs backdrop-blur-xl";

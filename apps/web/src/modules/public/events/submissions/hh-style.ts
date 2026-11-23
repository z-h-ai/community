/**
 * P086 / P084 专属花火样式常量（docs/design-system/rules/huahuo-derived-v1.md）。
 * 全部走 hh token 工具类，禁止硬编码色值。
 */

/** 卡片（§10.1 .card）：surface 底 + line 边 + 24px 圆角 + shadow-hh */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface shadow-hh";
/** 作品卡（§11 .work）：20px 圆角，hover 抬升 */
export const HH_CARD_WORK =
	"rounded-[20px] border border-hh-line bg-hh-surface shadow-hh";
/** 软卡片（§10.1 .card.soft） */
export const HH_CARD_SOFT = "rounded-[16px] border border-hh-line bg-hh-fill";

/** 主按钮（§10.3 .btn.primary）：40px orange 底白字 + shadow-hh-primary；hover 只加深投影不换底色（style.css:61） */
export const HH_BTN_PRIMARY =
	"!h-10 !rounded-full !border-transparent !bg-none !bg-hh-primary !px-[18px] !text-sm !font-semibold !text-hh-white !shadow-hh hover:!text-hh-white hover:!shadow-[var(--hh-shadow-primary-hover)]";
/** 次按钮（§10.3 .btn.ghost）：40px surface 底 ink 字；hover 只升 shadow-hh-lg（style.css:65） */
export const HH_BTN_GHOST =
	"!h-10 !rounded-full !border-transparent !bg-hh-surface !px-[18px] !text-sm !font-semibold !text-hh-ink !shadow-hh hover:!text-hh-ink hover:!shadow-hh-lg";
/** 小按钮（§10.3 .btn-sm）：32px；hover 同 ghost 只升投影 */
export const HH_BTN_GHOST_SM =
	"!h-8 !rounded-full !border-transparent !bg-hh-surface !px-3.5 !text-[13px] !font-semibold !text-hh-ink !shadow-hh hover:!shadow-hh-lg";
/** 图标按钮（32px 圆形 ghost） */
export const HH_BTN_ICON_SM =
	"!size-8 !rounded-full !border-transparent !bg-transparent !text-hh-muted !shadow-none hover:!bg-hh-fill hover:!text-hh-ink";

/** 筛选 pill（§10.4 .pill）：32px，选中 = ink 底白字 */
export const HH_PILL =
	"!h-8 !rounded-full !border-transparent !bg-hh-surface !px-3.5 !text-[13px] !font-semibold !text-hh-muted !shadow-hh hover:!bg-hh-fill hover:!text-hh-ink data-[state=on]:!bg-hh-selected data-[state=on]:!text-hh-white data-[state=active]:!bg-hh-selected data-[state=active]:!text-hh-white";

/** 投票按钮（§10.5 .vote）：32px gap 4px、13px/800 en 字、fill 底，hover orange-soft/orange-d，已投 = orange 底白字 */
export const HH_VOTE =
	"!h-8 !rounded-full !border-transparent !bg-hh-fill !px-3.5 !text-[13px] !font-brand !font-extrabold !text-hh-ink !shadow-none hover:!bg-hh-orange-soft hover:!text-hh-orange-d";
export const HH_VOTE_ON =
	"!h-8 !rounded-full !border-transparent !bg-hh-primary !px-3.5 !text-[13px] !font-brand !font-extrabold !text-hh-white !shadow-hh-primary hover:!bg-hh-orange-d hover:!text-hh-white";
export const HH_VOTE_MUTED =
	"!h-8 !rounded-full !border-transparent !bg-hh-fill !px-3.5 !text-[13px] !font-brand !font-extrabold !text-hh-muted !shadow-none";
/** 大投票按钮（§10.5 .vote.big）：48px、padding 0 24px、16px 字（详情投票卡用） */
export const HH_VOTE_BIG =
	"!h-12 !rounded-full !border-transparent !bg-hh-fill !px-6 !text-base !font-brand !font-extrabold !text-hh-ink !shadow-none hover:!bg-hh-orange-soft hover:!text-hh-orange-d";
export const HH_VOTE_ON_BIG =
	"!h-12 !rounded-full !border-transparent !bg-hh-primary !px-6 !text-base !font-brand !font-extrabold !text-hh-white !shadow-hh-primary hover:!bg-hh-orange-d hover:!text-hh-white";

/** 标签（§10.2 .tag） */
export const HH_TAG =
	"!h-6 !rounded-full !border-none !bg-hh-fill !px-2.5 !py-0 !text-xs !font-semibold !text-hh-muted";
export const HH_TAG_HOT =
	"!h-6 !rounded-full !border-none !bg-hh-orange-soft !px-2.5 !py-0 !text-xs !font-semibold !text-hh-orange-d";
export const HH_TAG_INK =
	"!h-6 !rounded-full !border-none !bg-hh-selected !px-2.5 !py-0 !text-xs !font-semibold !text-hh-white";
export const HH_TAG_WARN =
	"!h-6 !rounded-full !border-none !bg-hh-warn-bg !px-2.5 !py-0 !text-xs !font-semibold !text-hh-warn-text";

/** 弹层（§10.6）：scrim + 24px 圆角 + 30px 内距 */
export const HH_MODAL_CONTENT =
	"!gap-0 !rounded-[24px] !border-hh-line !bg-hh-surface !p-[30px] !shadow-hh-lg";
export const HH_MODAL_HEADER = "!space-y-1.5 !text-left";
export const HH_MODAL_TITLE =
	"font-brand !text-[20px] !leading-[1.3] !font-extrabold !tracking-[-0.01em] !text-hh-ink";
export const HH_MODAL_DESC = "!text-[13px] !leading-[1.6] !text-hh-muted";

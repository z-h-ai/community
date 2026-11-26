import { ContactForm } from "@/modules/public/home/components/ContactForm";
import { getContactFormConfig } from "@community/lib-server/system-config/contact-form";
import { cn } from "@community/lib-shared/utils";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

/**
 * P076 /contact · 工单 IMPL-R1-14（B21）花火化
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）
 * - §1.1 画布 #FAFAF8（(main) 壳 body 走旧 --bg-main，页内自挂，B13/B17 批内口径）；
 *   §3 `.main/.page` 版心 1040px，表单列再收窄 max-w-xl（原口径保留）；
 *   §2.2 `.page-head`（h1 30/800/-.01em + 14px muted 副文，容器下距 24px）。
 * - 表单区 §11.3 form 版型：一张 `.card`（圆角 24/1px line/surface/内距 24）。
 * - 业务组件 ContactForm（modules/public/home，禁改域）零触碰：表单语言通过
 *   外层 data-slot 作用域选择器整体迁移（先例：auth 域 huahuo-form.tsx
 *   HH_PHONE_FIELD 与 events/series/[slug]/page.tsx 页内 button 作用域），
 *   特异性 (0,2,0)/(0,3,0) 高于原语基类；错误语言由共享 ui/form 已花火化的
 *   FormLabel data-error / FormMessage / Input aria-invalid 橙系承接（D-7 零红）。
 * - 行为零变化：`getContactFormConfig` 读取、`!config.enabled → redirect("/")`
 *   既有跳转规则、ContactForm 提交链（POST /api/contact）零改动；
 *   写动作红线：真实提交零点击取证、零新增能力。
 */

/** 值表 §1.1 画布 + §3 版心（HH_PAGE_CANVAS/HH_PAGE_SHELL 同值，页内内联避免跨批 import） */
const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";
const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.page-head`：h1 30/800/-.01em；副文 14px muted、上 6px */
const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";
const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/**
 * 联系表单作用域（值表 §10.2 .card + §10.3 .input/.textarea/.field label +
 * §10.1 .btn-primary）。ContactForm 在 modules/public/home（他批域，禁改），
 * 通过 data-slot 作用域选择器在页面层整体迁移，避免触碰组件本体。
 */
const HH_CONTACT_FORM_SCOPE = cn(
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh",
	// §10.3 `.field label`：13px/700（错误态随共享 FormLabel data-error 换橙深）
	"[&_[data-slot=form-label]]:text-[13px] [&_[data-slot=form-label]]:font-bold [&_[data-slot=form-label]]:text-hh-ink",
	// §10.3 `.input`：44px/圆角 14/1px line/底 bg；focus 橙边 + 0 0 0 3px 橙 15% 环。
	// 注意：FormControl 的 radix Slot 把 data-slot="form-control" 合并到原语上，
	// 原语自身 data-slot="input" 被覆盖，故此处用裸元素选择器 input/textarea。
	"[&_input]:h-11 [&_input]:rounded-[14px] [&_input]:border-hh-line [&_input]:bg-hh-bg [&_input]:px-3.5 [&_input]:text-sm [&_input]:text-hh-ink [&_input]:shadow-none [&_input]:transition-[border-color,box-shadow] [&_input]:duration-150",
	"[&_input:focus-visible]:border-hh-orange [&_input:focus-visible]:bg-hh-surface [&_input:focus-visible]:shadow-[var(--hh-focus-ring)] [&_input:focus-visible]:ring-[3px] [&_input:focus-visible]:ring-hh-orange/15 [&_input:focus-visible]:ring-offset-0",
	// §10.3 `.input.err`：错误态橙边 + orange-soft 底（特异性 (0,2,1) 高于
	// Input 原生 aria-invalid:border-hh-orange 的旧底色，D-7 零红）
	"[&_input[aria-invalid=true]]:border-hh-orange [&_input[aria-invalid=true]]:bg-hh-orange-soft [&_input[aria-invalid=true]]:shadow-none",
	// §10.3 `.textarea`：高 96px、padding 12px 14px、圆角 14；focus 同输入族
	"[&_textarea]:min-h-24 [&_textarea]:rounded-[14px] [&_textarea]:border-hh-line [&_textarea]:bg-hh-bg [&_textarea]:px-3.5 [&_textarea]:py-3 [&_textarea]:text-sm [&_textarea]:leading-[1.6] [&_textarea]:text-hh-ink [&_textarea]:shadow-none [&_textarea]:transition-[border-color,box-shadow] [&_textarea]:duration-150",
	"[&_textarea:focus-visible]:border-hh-orange [&_textarea:focus-visible]:bg-hh-surface [&_textarea:focus-visible]:shadow-[var(--hh-focus-ring)] [&_textarea:focus-visible]:ring-[3px] [&_textarea:focus-visible]:ring-hh-orange/15 [&_textarea:focus-visible]:ring-offset-0",
	"[&_textarea[aria-invalid=true]]:border-hh-orange [&_textarea[aria-invalid=true]]:bg-hh-orange-soft [&_textarea[aria-invalid=true]]:shadow-none",
	// §10.1 `.btn-primary`（bg-none 压掉共享 Button default 变体的品牌渐变，
	// D-8 语义链不改本体）：40px 胶囊 + 两档橙投影 + active scale .97
	"[&_[data-slot=button]]:h-10 [&_[data-slot=button]]:rounded-full [&_[data-slot=button]]:border-transparent [&_[data-slot=button]]:bg-none [&_[data-slot=button]]:bg-hh-primary [&_[data-slot=button]]:text-sm [&_[data-slot=button]]:font-semibold [&_[data-slot=button]]:text-hh-white [&_[data-slot=button]]:shadow-hh-primary [&_[data-slot=button]]:transition-[box-shadow,transform,opacity] [&_[data-slot=button]]:duration-200 [&_[data-slot=button]]:ease-hh [&_[data-slot=button]]:outline-none [&_[data-slot=button]:hover]:bg-hh-primary [&_[data-slot=button]:hover]:shadow-[var(--hh-shadow-primary-hover)] [&_[data-slot=button]:active]:scale-[0.97] [&_[data-slot=button]:focus-visible]:shadow-none [&_[data-slot=button]:focus-visible]:ring-[3px] [&_[data-slot=button]:focus-visible]:ring-hh-orange/40 [&_[data-slot=button]:disabled]:pointer-events-auto [&_[data-slot=button]:disabled]:cursor-not-allowed [&_[data-slot=button]:disabled]:opacity-40 [&_[data-slot=button]:disabled]:shadow-none [&_[data-slot=button]_svg]:size-4",
);

export async function generateMetadata() {
	const t = await getTranslations();
	return {
		title: t("contact.title"),
	};
}

export default async function ContactPage() {
	const config = await getContactFormConfig();

	if (!config.enabled) {
		redirect("/");
	}

	const t = await getTranslations();
	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mx-auto flex w-full max-w-[720px] flex-col lg:max-w-[880px]">
					<div className="mb-6">
						<h1 className={HH_PAGE_TITLE}>{t("contact.title")}</h1>
						<p className={HH_PAGE_SUB}>
							{t("contact.description")}
						</p>
					</div>

					<div className={HH_CONTACT_FORM_SCOPE}>
						<ContactForm />
					</div>
				</div>
			</div>
		</div>
	);
}

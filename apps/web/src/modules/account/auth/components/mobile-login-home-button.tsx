import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

/**
 * P005 登录入口 · 移动端返回链接（工单 IMPL-R1-02 任务 3）
 * 花火化：去按钮壳，改为 13px/600 muted 返回链接（hover ink），
 * 仅移动端显示。目的地与文案不变（/，测试断言锁定）。
 */
export function MobileLoginHomeButton() {
	return (
		<Link
			href="/"
			className="mb-4 inline-flex h-8 items-center gap-1 rounded-full text-[13px] font-semibold text-hh-muted transition-colors duration-150 hover:text-hh-ink lg:hidden"
		>
			<ArrowLeftIcon className="size-4" />
			返回首页
		</Link>
	);
}

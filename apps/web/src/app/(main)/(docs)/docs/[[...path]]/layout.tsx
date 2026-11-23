import { TabBar } from "@/modules/public/shared/components/TabBar";
import { config } from "@community/config";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { getLocale } from "next-intl/server";
import Image from "next/image";
import type { CSSProperties, PropsWithChildren } from "react";
import { docsSource } from "../../../../docs-source";
import {
	HH_DOCS_CANVAS,
	HH_DOCS_CHROME,
	HH_DOCS_FD_VARS,
} from "../huahuo-docs";

/**
 * P069 /docs 路由组壳（工单 IMPL-R1-13：页壳 + 目录侧栏花火化）。
 *
 * fumadocs-ui 的 DocsLayout（侧栏/顶栏/网格）在 node_modules（白名单外），
 * 其视觉全部走 `--color-fd-*` 语义变量——本布局在 (docs) 子树根以 style
 * 注入 HH_DOCS_FD_VARS（fd → 花火映射，见 huahuo-docs.ts），并把画布
 * #FAFAF8 与壳层修整（HH_DOCS_CHROME 代码块壳）挂在本包装元素上：消费侧
 * className/结构零改动，仅样式层生效域收在本路由组。
 *
 * 行为零变化：docsSource 页树解析（locale fallback）、DocsLayout 的
 * nav/sidebar/githubUrl 配置、TabBar 挂载逐字零改动。
 */
export default async function DocumentationLayout({
	children,
}: PropsWithChildren) {
	const locale = await getLocale();
	const tree =
		docsSource.pageTree[locale] ??
		docsSource.pageTree[config.i18n.defaultLocale];

	if (!tree) {
		throw new Error(`Missing docs page tree for locale: ${locale}`);
	}

	if (!tree.$id) {
		tree.$id = `docs-${locale}`;
	}

	return (
		<>
			<div
				className={`${HH_DOCS_CANVAS} ${HH_DOCS_CHROME}`}
				style={HH_DOCS_FD_VARS as CSSProperties}
			>
				<div className="pb-20 lg:pb-0">
					<DocsLayout
						tree={tree}
						i18n={false}
						githubUrl="https://github.com/hackathonweekly/community"
						nav={{
							title: (
								<>
									<Image
										src="/images/logo-huahuo-light.svg"
										alt="花火 Collective"
										width={120}
										height={32}
										className="dark:hidden"
									/>
									<Image
										src="/images/logo-huahuo-dark.svg"
										alt="花火 Collective"
										width={120}
										height={32}
										className="hidden dark:block"
									/>
								</>
							),
							url: "/",
						}}
						sidebar={{
							defaultOpenLevel: 0,
							collapsible: true,
							tabs: false,
						}}
					>
						{children}
					</DocsLayout>
				</div>
			</div>
			<TabBar />
		</>
	);
}

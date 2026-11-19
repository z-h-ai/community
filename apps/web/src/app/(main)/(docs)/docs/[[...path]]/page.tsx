import { MDXContent } from "@content-collections/mdx/react";
import { Card, Cards } from "fumadocs-ui/components/card";
import { File, Files, Folder } from "fumadocs-ui/components/files";
import { ImageZoom } from "fumadocs-ui/components/image-zoom";
import { Step, Steps } from "fumadocs-ui/components/steps";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";

import defaultMdxComponents from "fumadocs-ui/mdx";
import { DocsBody, DocsPage } from "fumadocs-ui/page";
import { getLocale, getTranslations } from "next-intl/server";

import { notFound } from "next/navigation";
import { docsSource } from "../../../../docs-source";
import { HH_DOCS_BODY_PROSE, HH_DOCS_SUB, HH_DOCS_TITLE } from "../huahuo-docs";

/**
 * P069 /docs/[[...path]] 文档页（工单 IMPL-R1-13：reading 版型，
 * 保留目录、正文、失效页面处理）。
 *
 * 视觉：文档标题 = 值表 §2.2 .h1（30/800/-.01em ink），描述 = 14px muted；
 * 正文排版 = HH_DOCS_BODY_PROSE（huahuo-docs.ts，与 PostContent 同一套花火
 * 字阶/色板），fumadocs 壳/侧栏/目录颜色由 (docs) layout 的 fd 变量覆写统一。
 *
 * 渲染链红线（工单边界）：MDX 自定义组件渲染行为零改动——defaultMdxComponents
 * 与 Cards/Card/Tabs/Steps/Files/ImageZoom 既有映射逐字零改动（仅 img 的
 * className 原样保留），content/** 数据文件与 content-collections 配置零触碰；
 * `!page → notFound()` 失效路径回退逐字零改动。
 */
export default async function DocumentationPage(props: {
	params: Promise<{ path?: string[] }>;
}) {
	const params = await props.params;
	const locale = await getLocale();
	const page = docsSource.getPage(params.path, locale);

	if (!page) {
		notFound();
	}

	return (
		<DocsPage
			breadcrumb={{
				enabled: true,
				includePage: true,
				includeSeparator: true,
			}}
			tableOfContent={{
				enabled: true,
			}}
			toc={page.data.toc ?? []}
		>
			{/* 标题/描述置于 DocsBody（.prose）外：#nd-page 为 flex-col gap-4，
			    16px 统一韵律，且不被 prose-p / prose-h1 高特异性选择器覆盖样式。 */}
			<h1 className={HH_DOCS_TITLE}>{page.data.title}</h1>
			{page.data.description && (
				<p className={HH_DOCS_SUB}>{page.data.description}</p>
			)}
			<DocsBody className={HH_DOCS_BODY_PROSE}>
				<MDXContent
					code={page.data.mdx}
					// @ts-expect-error
					components={{
						...defaultMdxComponents,
						Cards,
						Card,
						Tabs,
						Tab,
						Steps,
						Step,
						File,
						Folder,
						Files,
						img: (props) => (
							<ImageZoom
								{...(props as any)}
								className="rounded-lg border-4 border-secondary/10"
							/>
						),
					}}
				/>
			</DocsBody>
		</DocsPage>
	);
}

export async function generateMetadata(props: {
	params: Promise<{ path?: string[] }>;
}) {
	const t = await getTranslations();
	const params = await props.params;
	const locale = await getLocale();
	const page = docsSource.getPage(params.path, locale);

	if (!page) {
		notFound();
	}

	return {
		title: `${page.data.title} | ${t("documentation.title")}`,
		description: page.data.description,
	};
}

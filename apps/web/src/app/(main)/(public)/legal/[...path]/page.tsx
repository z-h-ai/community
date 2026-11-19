import { PostContent } from "@/modules/public/blog/components/PostContent";
import {
	getActivePathFromUrlParam,
	getLocalizedDocumentWithFallback,
} from "@community/lib-shared/content";
import { allLegalPages } from "content-collections";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
	HH_READING_COLUMN,
} from "../huahuo-legal";

// Enable ISR: Revalidate every 7 days for legal pages (content changes very rarely)
export const revalidate = 604800;

type Params = {
	path: string;
};

export async function generateMetadata(props: {
	params: Promise<Params>;
}) {
	const params = await props.params;

	const { path } = params;

	const locale = await getLocale();
	const activePath = getActivePathFromUrlParam(path);
	const page = getLocalizedDocumentWithFallback(
		allLegalPages,
		activePath,
		locale,
	);

	return {
		title: page?.title,
		openGraph: {
			title: page?.title,
		},
	};
}

/**
 * P093 /legal/[...path] 法律文档（工单 IMPL-R1-13：reading 版型）。
 * 视觉：值表 §2.2 .h1 文档标题（页头下 24px）+ §11.2 阅读列 720px；
 * 正文排版全部经 PostContent（blog 模块 HH_PROSE）复用生效——
 * PostContent 本体零改动受益页，改一处两页生效（工单注释）。
 * 行为零变化：getLocalizedDocumentWithFallback（含 locale fallback）、
 * `!page → redirect("/")` 无效路径回退、generateMetadata、
 * revalidate=604800 逐字零改动。
 */
export default async function BlogPostPage(props: {
	params: Promise<Params>;
}) {
	const params = await props.params;

	const { path } = params;

	const locale = await getLocale();
	const activePath = getActivePathFromUrlParam(path);
	const page = getLocalizedDocumentWithFallback(
		allLegalPages,
		activePath,
		locale,
	);

	if (!page) {
		redirect("/");
	}

	const { title, mdx } = page;

	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className={HH_READING_COLUMN}>
					<h1 className={HH_PAGE_TITLE}>{title}</h1>

					<PostContent content={mdx} />
				</div>
			</div>
		</div>
	);
}

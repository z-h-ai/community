"use client";

import { MDXContent } from "@content-collections/mdx/react";
import { mdxComponents } from "../utils/mdx-components";
import { HH_PROSE } from "./huahuo-blog";

/**
 * P073 /blog/[...path] 与 P093 /legal/[...path] 共用的 MDX 正文壳
 * （工单 IMPL-R1-13：PostContent 本体在白名单内，改一处两页生效）。
 *
 * 渲染链红线（工单边界）：MDX 自定义组件渲染行为零改动——
 * `components={{ a: mdxComponents.a }}` 既有映射逐字零改动，content-collections
 * 编译产物直接消费；本组件只把旧 `prose prose-*:text-foreground` 旧视觉类
 * 换成花火排版常量 HH_PROSE（huahuo-blog.ts，色板/字阶层），元素树与行为不变。
 */
export function PostContent({ content }: { content: string }) {
	return (
		<div className={HH_PROSE}>
			<MDXContent
				code={content}
				components={{
					a: mdxComponents.a,
				}}
			/>
		</div>
	);
}

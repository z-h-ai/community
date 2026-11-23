import { cn } from "@community/lib-shared/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { HH_SEC_TITLE } from "../../components/huahuo-projects";

interface CreationExperienceProps {
	creationExperience?: string | null;
}

/** P102 创作经验区块：§2.2 `.sec-title` 区块头 + 1px line 分隔 */
export function CreationExperience({
	creationExperience,
}: CreationExperienceProps) {
	if (!creationExperience) {
		return null;
	}

	return (
		<div>
			{/* Section Divider */}
			<div className="mb-4 flex items-center gap-3">
				<h3 className={cn(HH_SEC_TITLE, "text-[17px]")}>创作经验</h3>
				<div className="h-px flex-1 bg-hh-line" />
			</div>
			<div className="prose prose-sm prose-gray dark:prose-invert max-w-none font-sans leading-7 prose-pre:overflow-x-auto prose-pre:max-w-full prose-code:break-words prose-p:break-words">
				<ReactMarkdown remarkPlugins={[remarkGfm]}>
					{creationExperience}
				</ReactMarkdown>
			</div>
		</div>
	);
}

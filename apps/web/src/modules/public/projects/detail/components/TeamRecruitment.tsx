import { cn } from "@community/lib-shared/utils";
import { UsersIcon } from "lucide-react";
import {
	HH_CARD_SOFT,
	HH_SEC_TITLE,
	HH_TAG,
	HH_TAG_HOT,
	HH_TAG_MUTED,
} from "../../components/huahuo-projects";

interface TeamRecruitmentProps {
	isRecruiting: boolean;
	teamDescription?: string | null;
	teamSkills: string[];
	teamSize?: number | null;
	contactInfo?: string | null;
}

/** P102 招募队友区块：§2.2 区块头 + §10.2 `.card.soft`（fill 底）承载 */
export function TeamRecruitment({
	isRecruiting,
	teamDescription,
	teamSkills,
	teamSize,
	contactInfo,
}: TeamRecruitmentProps) {
	if (!isRecruiting || !teamDescription) {
		return null;
	}

	return (
		<div>
			{/* Section Divider */}
			<div className="mb-4 flex items-center gap-3">
				<h3 className={cn(HH_SEC_TITLE, "text-[17px]")}>
					<span className="inline-flex items-center gap-1.5">
						<UsersIcon className="h-4 w-4" />
						招募队友
					</span>
				</h3>
				<span className={cn(HH_TAG, HH_TAG_HOT)}>招募中</span>
				<div className="h-px flex-1 bg-hh-line" />
			</div>

			<div className={cn(HH_CARD_SOFT, "space-y-4")}>
				<div>
					<div className="mb-1.5 text-[13px] font-bold text-hh-ink">
						我们在寻找
					</div>
					<p className="text-sm leading-[1.7] whitespace-pre-line text-hh-muted">
						{teamDescription}
					</p>
				</div>

				{teamSkills.length > 0 && (
					<div>
						<div className="mb-1.5 text-[13px] font-bold text-hh-ink">
							技能要求
						</div>
						<div className="flex flex-wrap gap-1.5">
							{teamSkills.map((skill, index) => (
								<span key={index} className={HH_TAG_MUTED}>
									{skill}
								</span>
							))}
						</div>
					</div>
				)}

				{teamSize && (
					<div>
						<div className="mb-1.5 text-[13px] font-bold text-hh-ink">
							团队规模
						</div>
						<p className="text-sm text-hh-muted">
							希望招募 {teamSize} 名成员
						</p>
					</div>
				)}

				{contactInfo && (
					<div>
						<div className="mb-1.5 text-[13px] font-bold text-hh-ink">
							联系方式
						</div>
						<p className="break-all rounded-[14px] border border-hh-line bg-hh-bg px-3 py-2 text-sm text-hh-ink">
							{contactInfo}
						</p>
					</div>
				)}
			</div>
		</div>
	);
}

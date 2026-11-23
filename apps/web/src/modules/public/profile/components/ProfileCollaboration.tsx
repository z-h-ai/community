"use client";

import { HH_CARD_SOFT } from "@/modules/public/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { TruncatedText } from "@community/ui/ui/truncated-text";
import { ChevronDown, Lightbulb, Search } from "lucide-react";
import { useState } from "react";
import type { UserProfile } from "../types";

interface ProfileCollaborationProps {
	user: UserProfile;
	translations: {
		collaborationInfo: string;
		whatICanOffer: string;
		whatIAmLookingFor: string;
	};
}

export function ProfileCollaboration({
	user,
	translations,
}: ProfileCollaborationProps) {
	const { whatICanOffer, whatIAmLookingFor } = user;
	const [isOpen, setIsOpen] = useState(false);

	if (!whatICanOffer && !whatIAmLookingFor) {
		return null;
	}

	return (
		<div className="mt-4">
			<button
				type="button"
				onClick={() => setIsOpen(!isOpen)}
				className="flex w-full items-center gap-2 text-sm text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
			>
				<span className="font-brand text-xs font-bold uppercase tracking-[0.14em] text-hh-orange">
					{translations.collaborationInfo}
				</span>
				<div className="h-px flex-1 bg-hh-line" />
				<ChevronDown
					className={cn(
						"h-4 w-4 transition-transform duration-200",
						isOpen ? "rotate-180" : "",
					)}
				/>
			</button>

			<div
				className={`overflow-hidden transition-all duration-300 ${
					isOpen
						? "max-h-[600px] opacity-100 mt-3"
						: "max-h-0 opacity-0"
				}`}
			>
				<div className="space-y-3">
					{whatICanOffer && (
						<div className={cn(HH_CARD_SOFT, "p-3.5 shadow-none")}>
							<div className="flex items-center gap-2 mb-2">
								<div className="flex size-6 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
									<Lightbulb className="h-3 w-3" />
								</div>
								<h4 className="font-brand text-xs font-bold uppercase tracking-[0.14em] text-hh-ink">
									{translations.whatICanOffer}
								</h4>
							</div>
							<TruncatedText
								text={whatICanOffer}
								maxLines={6}
								maxLength={300}
								className="pl-8 text-sm leading-[1.7] text-hh-muted"
							/>
						</div>
					)}
					{whatIAmLookingFor && (
						<div className={cn(HH_CARD_SOFT, "p-3.5 shadow-none")}>
							<div className="flex items-center gap-2 mb-2">
								<div className="flex size-6 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
									<Search className="h-3 w-3" />
								</div>
								<h4 className="font-brand text-xs font-bold uppercase tracking-[0.14em] text-hh-ink">
									{translations.whatIAmLookingFor}
								</h4>
							</div>
							<TruncatedText
								text={whatIAmLookingFor}
								maxLines={6}
								maxLength={300}
								className="pl-8 text-sm leading-[1.7] text-hh-muted"
							/>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

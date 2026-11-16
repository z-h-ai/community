import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@community/ui/ui/accordion";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { HhButton, HhTag } from "@community/ui/huahuo";

export function FAQ() {
	const t = useTranslations("faq");

	interface FAQItem {
		question: string;
		answer: ReactNode;
		category: string;
	}

	const faqs: FAQItem[] = [
		{
			question: t("questions.what.question"),
			answer: (
				<span>
					{t("questions.what.answer")}
					<Link
						href="/docs/hackathon-guide"
						className="ml-2 font-bold text-hh-orange-d transition-colors ease-hh hover:text-hh-orange"
					>
						{t("viewGuideLink")}
					</Link>
				</span>
			),
			category: t("categories.basic"),
		},
		{
			question: t("questions.nonTech.question"),
			answer: t("questions.nonTech.answer"),
			category: t("categories.friendly"),
		},
		{
			question: t("questions.mvp.question"),
			answer: t("questions.mvp.answer"),
			category: t("categories.concept"),
		},
		{
			question: t("questions.activities.question"),
			answer: t("questions.activities.answer"),
			category: t("categories.activities"),
		},
		{
			question: t("questions.collaborate.question"),
			answer: t("questions.collaborate.answer"),
			category: t("categories.collaboration"),
		},
		{
			question: t("questions.fee.question"),
			answer: t("questions.fee.answer"),
			category: t("categories.cost"),
		},
	];

	return (
		<section className="mx-auto w-full max-w-[1120px] px-6 py-14 lg:py-20">
			<div className="text-center">
				<div className="mb-3 flex justify-center">
					<HhTag variant="default">{t("badge")}</HhTag>
				</div>
				<p className="hh-kicker">faq</p>
				<h2 className="mt-1 font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink">
					{t("title.part1")}
					<span className="block text-hh-muted">
						{t("title.part2")}
					</span>
				</h2>
				<p className="mx-auto mt-3 max-w-2xl text-hh-body text-hh-muted">
					{t("description")}
				</p>
			</div>

			<div className="mx-auto mt-10 max-w-3xl">
				<Accordion
					type="single"
					collapsible
					className="border-y border-hh-line"
				>
					{faqs.map((faq, index) => (
						<AccordionItem
							key={`faq-${index}`}
							value={`faq-${index}`}
							className="border-b border-hh-line last:border-b-0"
						>
							<AccordionTrigger
								className="text-left hover:no-underline"
								aria-label={t("expandQuestion", {
									question: faq.question,
								})}
							>
								<div className="flex min-h-14 items-center gap-3 py-2 text-left">
									<HhTag variant="default">
										{faq.category}
									</HhTag>
									<span className="font-semibold text-hh-ink">
										{faq.question}
									</span>
								</div>
							</AccordionTrigger>
							<AccordionContent className="pb-5 text-hh-body text-hh-muted">
								{faq.answer}
							</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			</div>

			<div className="mx-auto mt-12 max-w-2xl text-center">
				<h3 className="font-hh-display text-xl font-extrabold tracking-hh-tight text-hh-ink">
					{t("moreQuestions.title")}
				</h3>
				<p className="mt-2 text-hh-body text-hh-muted">
					{t("moreQuestions.description")}
				</p>

				<div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
					<HhButton asChild className="w-full sm:w-auto">
						<Link href="/events">
							{t("moreQuestions.joinEvent")}
							<ArrowRightIcon className="size-4" />
						</Link>
					</HhButton>
					<HhButton
						variant="ghost"
						asChild
						className="w-full sm:w-auto"
					>
						<Link href="mailto:contact@z-h-ai.com">
							{t("moreQuestions.emailConsult")}
						</Link>
					</HhButton>
				</div>
			</div>
		</section>
	);
}

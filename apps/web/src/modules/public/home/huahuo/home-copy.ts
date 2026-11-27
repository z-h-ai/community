/**
 * P070 首页新数据面的界面文案（工单 IMPL-R1-01 任务 2/10）。
 *
 * 登记说明：站点共用词表在 packages/lib-shared/src/i18n/translations/*.json，
 * 不在本单白名单内，故「近期活动 / 作品墙 / 往期活动 / 怎么加入」等新增区块标题
 * 先以本表双语落地（随 locale 切换），已登记到交付「依赖登记」，由主 Agent
 * 派单合入正式词表后替换。
 *
 * 营销主文案（首帧标题/副题/FAQ/加入说明）复用既有词表：hero.* / warmCommunity.*
 * / faq.* / joinCommunity.*（组件内经 next-intl 读取），不在本表。
 */

export interface HomeCopy {
	/** 区块眉题（kicker 语言） */
	sectionKicker: string;
	whyTitle: string;
	statsLabels: { members: string; projects: string; events: string };
	recentTitle: string;
	recentAll: string;
	wallTitle: string;
	wallAll: string;
	wallEmptyTitle: string;
	wallEmptyDescription: string;
	pastTitle: string;
	/** 往期列表末尾 `.card.soft` 说明卡（GAP-12，reference index.html 往期尾卡） */
	pastCardTitle: string;
	pastCardDescription: string;
	joinTitle: string;
	joinSteps: Array<{ title: string; description: string }>;
	faqTitle: string;
	votesLabel: string;
	rankLabel: string;
	registeredLabel: string;
	/** PV-ORG-013：近期活动卡进行中阶段 chip（已开始未结束场次） */
	ongoingLabel: string;
	endedLabel: string;
	slideLabels: {
		prev: string;
		next: string;
		/** aria-label 模板：`{n}` = 目标张序号，`{total}` = 总张数（函数不可过 RSC 边界） */
		goTo: string;
		slideOf: string;
	};
	recentCta: string;
	allEventsCta: string;
	wallCta: string;
	membersCta: string;
	orgsCta: string;
	kickerIntro: string;
	kickerRecent: string;
	kickerWall: string;
	kickerMembers: string;
	dataUnavailableTitle: string;
	dataUnavailableDescription: string;
	dataUnavailableCta: string;
}

const ZH: HomeCopy = {
	sectionKicker: "社区",
	whyTitle: "在花火，你会得到",
	statsLabels: { members: "位成员", projects: "个作品", events: "场活动" },
	recentTitle: "近期活动",
	recentAll: "全部活动",
	wallTitle: "作品墙",
	wallAll: "查看本场全部作品",
	wallEmptyTitle: "作品墙正在等待第一件作品",
	wallEmptyDescription:
		"报名一场开放投稿的活动，把你的原型提交到作品墙，让社区看见你的想法。",
	pastTitle: "往期活动",
	pastCardTitle: "每月 4 场活动",
	pastCardDescription:
		"现在主要办 Build Hour（1 小时 AI 黑客松），下一场的题目由大家投票决定。",
	joinTitle: "怎么加入",
	joinSteps: [
		{
			title: "报名一场活动",
			description: "在活动页点「报名」，线下到场或线上参加都可以。",
		},
		{
			title: "现场组队创造",
			description: "和同行现场组队，把想法做成能跑的原型。",
		},
		{
			title: "提交你的作品",
			// 2026-11-27 作品墙整块隐藏后文案同步去掉「作品墙」提法
			description: "在活动页提交作品，公开后进入社区画廊。",
		},
		{
			title: "投票与复盘",
			description: "为喜欢的作品投票，复盘收获，准备下一场。",
		},
	],
	faqTitle: "常见问题",
	votesLabel: "票",
	rankLabel: "第",
	registeredLabel: "报名中",
	ongoingLabel: "进行中",
	endedLabel: "已结束",
	slideLabels: {
		prev: "上一张",
		next: "下一张",
		goTo: "第 {n} 张",
		slideOf: "第 {n} / {total} 张",
	},
	recentCta: "查看这场活动",
	allEventsCta: "全部活动",
	wallCta: "看全部作品",
	membersCta: "看最近一场",
	orgsCta: "发现组织",
	kickerIntro: "创造者社区",
	kickerRecent: "近期活动",
	kickerWall: "作品墙",
	kickerMembers: "成员与组织",
	dataUnavailableTitle: "社区数据正在准备中",
	dataUnavailableDescription:
		"首页的活动与作品墙数据暂时取不到。你可以先去活动页看看正在进行的场次。",
	dataUnavailableCta: "去活动页看看",
};

const EN: HomeCopy = {
	sectionKicker: "Community",
	whyTitle: "What you get here",
	statsLabels: { members: "members", projects: "projects", events: "events" },
	recentTitle: "Recent events",
	recentAll: "All events",
	wallTitle: "Submission wall",
	wallAll: "Open this event's gallery",
	wallEmptyTitle: "The wall is waiting for its first submission",
	wallEmptyDescription:
		"Register for an event with submissions open and publish your prototype to the community wall.",
	pastTitle: "Past events",
	pastCardTitle: "4 events every month",
	pastCardDescription:
		"We mostly run Build Hour (a 1-hour AI hackathon); the next theme is voted by the community.",
	joinTitle: "How to join",
	joinSteps: [
		{
			title: "Register for an event",
			description: "Hit “Register” on an event page, on-site or online.",
		},
		{
			title: "Team up and build",
			description:
				"Form a team on site and turn the idea into a prototype.",
		},
		{
			title: "Submit your work",
			description: "Submit on the event page to enter the gallery.",
		},
		{
			title: "Vote and review",
			description:
				"Vote for the work you like, review, and join the next one.",
		},
	],
	faqTitle: "FAQ",
	votesLabel: "votes",
	rankLabel: "No.",
	registeredLabel: "Open",
	ongoingLabel: "Ongoing",
	endedLabel: "Ended",
	slideLabels: {
		prev: "Previous slide",
		next: "Next slide",
		goTo: "Slide {n}",
		slideOf: "Slide {n} of {total}",
	},
	recentCta: "View this event",
	allEventsCta: "All events",
	wallCta: "Browse the wall",
	membersCta: "See the latest event",
	orgsCta: "Discover organizations",
	kickerIntro: "Creator community",
	kickerRecent: "Recent events",
	kickerWall: "Submission wall",
	kickerMembers: "Members & organizations",
	dataUnavailableTitle: "Community data is warming up",
	dataUnavailableDescription:
		"Events and the submission wall are unavailable right now. You can still browse what's coming up next.",
	dataUnavailableCta: "Go to events",
};

export function getHomeCopy(locale: string): HomeCopy {
	return locale.toLowerCase().startsWith("zh") ? ZH : EN;
}

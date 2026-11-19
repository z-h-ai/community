import {
	GraduationCap,
	Megaphone,
	MessageCircle,
	Sparkles,
	Users,
} from "lucide-react";

/**
 * 频道图标色（工单 IMPL-R2-12 花火迁移，D-7 全批零红零靛蓝）：
 * 原 amber/blue/green/red/purple-500 五档 Tailwind 原色族全部退出，
 * 改挂花火值表 §1.1/§1.2 色板五档（与 B15 HH_CHART_SERIES 同源）：
 * 主橙 #D97757（text-hh-orange）/ 深橙 #B95E40（text-hh-orange-d）/
 * muted #71706B（text-hh-muted）/ ink #141413（text-hh-ink）/
 * 浅橙 #E89878（§1.2 .cover.c1 .shape，B15 图表序列第 4 档先例）。
 */
export const POST_CHANNELS = {
	SHOWCASE: {
		label: "作品展示",
		labelEn: "Showcase",
		icon: Sparkles,
		color: "text-hh-orange",
	},
	LEARNING: {
		label: "学习笔记",
		labelEn: "Learning",
		icon: GraduationCap,
		color: "text-hh-orange-d",
	},
	TEAM_UP: {
		label: "组队招人",
		labelEn: "Team Up",
		icon: Users,
		color: "text-hh-muted",
	},
	ANNOUNCEMENT: {
		label: "公告",
		labelEn: "Announcement",
		icon: Megaphone,
		color: "text-hh-ink",
	},
	CHAT: {
		label: "闲聊",
		labelEn: "Chat",
		icon: MessageCircle,
		color: "text-[#e89878]",
	},
} as const;

export type PostChannelKey = keyof typeof POST_CHANNELS;

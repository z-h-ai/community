import { MAX_TEAM_SIZE_LIMIT } from "@/features/hackathon/config";
import { z } from "zod";

export const submissionFormSchema = z.object({
	name: z.string().min(1, "请输入作品名称").max(50),
	tagline: z.string().max(100, "一句话介绍不能超过 100 个字符").optional(),
	description: z.string().max(5000).optional().or(z.literal("")),
	demoUrl: z.string().url("请输入合法的链接").optional().or(z.literal("")),
	teamLeaderId: z.string().optional(),
	// 宽松外层兜底（队伍总人数上限 − 队长）；真实容量按活动配置由
	// TeamSection 的 maxMembers 与服务端校验（TEAM-QR-01 评审修正）
	teamMemberIds: z
		.array(z.string())
		.max(MAX_TEAM_SIZE_LIMIT - 1)
		.default([]),
	attachments: z
		.array(
			z.object({
				fileName: z.string().min(1),
				// local driver（S3 mock）下 fileUrl 是同源回读相对路径
				// /api/uploads/file/...，z.string().url() 会拒绝并拦截整个表单提交（S3EV-5）
				fileUrl: z
					.string()
					.min(1)
					.refine((v) => v.startsWith("/") || URL.canParse(v)),
				fileType: z.string().min(1),
				mimeType: z.string().optional(),
				fileSize: z.number().min(0),
				order: z.number().optional(),
			}),
		)
		.default([]),
	// 网页快照（add-event-submission-showcase §11）：与服务端请求体 zod
	// 口径一致。url 放行两类地址——以单个 / 开头的站内绝对路径（//host 这种
	// 协议相对地址会跨站，拒绝）或 http/https 绝对地址（javascript: 等
	// 一律拒绝）。local 上传驱动返回的就是 /api/uploads/file/...，只认完整
	// 网址会拦下整个表单（附件 S3EV-5 同坑）
	pageSnapshot: z
		.object({
			url: z
				.string()
				.min(1)
				.max(2048)
				.refine((value) => {
					if (value.startsWith("/")) {
						return !value.startsWith("//");
					}
					return (
						URL.canParse(value) &&
						/^https?:$/.test(new URL(value).protocol)
					);
				}),
			capturedAt: z.string().nullable(),
			width: z.number().int().positive().nullable(),
			height: z.number().int().positive().nullable(),
			source: z.enum(["capture", "upload"]).nullable(),
		})
		.nullable()
		.optional(),
	communityUseAuthorization: z.boolean(),
	customFields: z.record(z.string(), z.any()).optional(),
});

export type SubmissionFormSchema = z.infer<typeof submissionFormSchema>;

import { z } from "zod";

export const submissionFormSchema = z.object({
	name: z.string().min(1, "请输入作品名称").max(50),
	tagline: z.string().max(100, "一句话介绍不能超过 100 个字符").optional(),
	description: z.string().max(5000).optional().or(z.literal("")),
	demoUrl: z.string().url("请输入合法的链接").optional().or(z.literal("")),
	teamLeaderId: z.string().optional(),
	teamMemberIds: z.array(z.string()).max(10).default([]),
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
	communityUseAuthorization: z.boolean(),
	customFields: z.record(z.string(), z.any()).optional(),
});

export type SubmissionFormSchema = z.infer<typeof submissionFormSchema>;

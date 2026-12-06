/**
 * 上传用途。
 *
 * 对象 key 由服务端按用途分配（`apps/web/src/server/storage/upload-paths.ts`），
 * 客户端只声明用途，不再自报 path：自报 path 让任何登录用户都能拿到指向已有对象的
 * 上传地址，原地覆盖别人的文件。
 */
export const UPLOAD_PURPOSES = [
	"avatar",
	"organization-logo",
	"organization-cover",
	"wechat-qr",
	"project-screenshot",
	"image",
	"gallery-image",
	"rich-text",
	"submission-attachment",
	"custom-field-file",
	"page-snapshot",
	"event-photo",
] as const;

export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

/** key 落在活动目录下的用途，必须带 eventId */
export const EVENT_UPLOAD_PURPOSES: readonly UploadPurpose[] = [
	"submission-attachment",
	"custom-field-file",
	"page-snapshot",
	"event-photo",
];

/** key 带组织 id 的用途，必须带 organizationId */
export const ORGANIZATION_UPLOAD_PURPOSES: readonly UploadPurpose[] = [
	"organization-logo",
	"organization-cover",
];

/** 向服务端申请上传位置时的请求 */
export interface UploadAllocationRequest {
	purpose: UploadPurpose;
	/** 与 filename 二选一：有值时扩展名由它决定 */
	contentType?: string;
	/** 原文件名，只用来取扩展名 */
	filename?: string;
	eventId?: string;
	organizationId?: string;
}

/** 服务端分配的上传位置 */
export interface UploadAllocation {
	/** 上传用地址：S3 是带签名的 PUT 地址；local driver 是带令牌的同源地址 */
	signedUrl: string;
	/** 回读地址 */
	publicUrl: string;
	/** 服务端分配的对象 key */
	path: string;
}

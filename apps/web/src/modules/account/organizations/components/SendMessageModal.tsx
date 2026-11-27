"use client";

import { HH_FIELD_ERROR } from "@/modules/public/organizations/components/huahuo-org-forms";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_GROUP_TITLE,
	HH_INPUT,
	HH_NOTICE,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
	HH_TEXTAREA,
} from "@account/organizations/components/huahuo-org-settings";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@community/ui/ui/tabs";
import { Textarea } from "@community/ui/ui/textarea";
import { useState } from "react";

interface SendMessageModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSendMessage: (
		type: "EMAIL" | "SMS",
		subject: string,
		content: string,
	) => void;
	selectedCount: number;
	totalCount: number;
}

export function SendMessageModal({
	open,
	onOpenChange,
	onSendMessage,
	selectedCount,
	totalCount,
}: SendMessageModalProps) {
	const [messageType, setMessageType] = useState<"EMAIL" | "SMS">("EMAIL");
	const [subject, setSubject] = useState("");
	const [content, setContent] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	// GAP-18：错误反馈开关——只在尝试提交后亮橙（必填判定 disabled 逻辑零改动）
	const [submitAttempted, setSubmitAttempted] = useState(false);

	const subjectMissing = submitAttempted && !subject.trim();
	const contentMissing = submitAttempted && !content.trim();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setSubmitAttempted(true);
		if (!subject.trim() || !content.trim()) return;

		setIsLoading(true);
		try {
			await onSendMessage(messageType, subject, content);
			setSubject("");
			setContent("");
			setSubmitAttempted(false);
		} finally {
			setIsLoading(false);
		}
	};

	const recipientText =
		selectedCount > 0
			? `发送给选中的 ${selectedCount} 个成员`
			: `发送给所有 ${totalCount} 个成员`;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* MODAL-FIT-R1 D2：表单档 sm:max-w-2xl（正文 textarea 属长字段，
				单列通栏即可，无需两列栅格）；移动端回落共享全宽档 */}
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>群发消息</DialogTitle>
					<DialogDescription>{recipientText}</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="space-y-2">
						<label className={HH_GROUP_TITLE}>消息类型</label>
						<Tabs
							value={messageType}
							onValueChange={(value) =>
								setMessageType(value as "EMAIL" | "SMS")
							}
						>
							<TabsList
								className={cn(
									HH_TABS_LIST,
									"grid w-full grid-cols-2",
								)}
							>
								<TabsTrigger
									value="EMAIL"
									className={HH_TABS_TRIGGER}
								>
									邮件
								</TabsTrigger>
								<TabsTrigger
									value="SMS"
									className={HH_TABS_TRIGGER}
								>
									短信
								</TabsTrigger>
							</TabsList>
						</Tabs>
					</div>

					<div className="space-y-2">
						<label htmlFor="subject" className={HH_GROUP_TITLE}>
							{messageType === "EMAIL" ? "邮件主题" : "消息标题"}
						</label>
						<Input
							id="subject"
							value={subject}
							onChange={(e) => setSubject(e.target.value)}
							aria-invalid={subjectMissing || undefined}
							aria-describedby={
								subjectMissing ? "subject-error" : undefined
							}
							placeholder={
								messageType === "EMAIL"
									? "输入邮件主题..."
									: "输入消息标题..."
							}
							className={HH_INPUT}
							required
						/>
						{subjectMissing && (
							<p
								id="subject-error"
								className={HH_FIELD_ERROR}
								role="alert"
							>
								请输入
								{messageType === "EMAIL"
									? "邮件主题"
									: "消息标题"}
							</p>
						)}
					</div>

					<div className="space-y-2">
						<label htmlFor="content" className={HH_GROUP_TITLE}>
							消息内容
						</label>
						<Textarea
							id="content"
							value={content}
							onChange={(e) => setContent(e.target.value)}
							aria-invalid={contentMissing || undefined}
							aria-describedby={
								contentMissing ? "content-error" : undefined
							}
							placeholder="输入消息内容..."
							rows={6}
							className={HH_TEXTAREA}
							required
						/>
						{contentMissing && (
							<p
								id="content-error"
								className={HH_FIELD_ERROR}
								role="alert"
							>
								请输入消息内容
							</p>
						)}
					</div>

					{/* 值表 §10.3 .notice：橙浅底提示条 */}
					<div className={HH_NOTICE}>
						<p className="text-[13px] leading-[1.6]">
							<strong>提醒：</strong>
							{messageType === "EMAIL"
								? "邮件将发送给所有有邮箱地址的成员"
								: "短信将发送给所有有手机号的成员"}
						</p>
					</div>

					<div className="flex justify-end space-x-2 pt-4">
						<Button
							type="button"
							variant="outline"
							className={HH_BTN_GHOST}
							onClick={() => onOpenChange(false)}
							disabled={isLoading}
						>
							取消
						</Button>
						<Button
							type="submit"
							className={HH_BTN_PRIMARY}
							disabled={
								isLoading || !subject.trim() || !content.trim()
							}
						>
							{isLoading
								? "发送中..."
								: `发送${messageType === "EMAIL" ? "邮件" : "短信"}`}
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}

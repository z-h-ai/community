"use client";

import { useKeyboardDetection } from "@community/lib-client/hooks/use-keyboard-detection";
import { cn } from "@community/lib-shared/utils";
import { Heart, Share2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface OrganizationMobileBottomToolbarProps {
	organizationId: string;
	organizationName: string;
	organizationSlug: string;
	isApplicationOpen: boolean;
	isLoggedIn: boolean;
	userMembership: any;
}

/**
 * 组织移动端底部操作条 · 工单 IMPL-R1-09（花火形态，值表 §9.4/.mbar
 * style.css:377：ink 底白字、圆角 20px、0 12px 30px rgba(0,0,0,.25)）。
 *
 * 原容器为通栏白条，迁移为 .mbar 悬浮条语言（inset-x-3 + bottom + 内距
 * 10px 10px 10px 18px；主操作橙胶囊 = §10.1 .btn-primary；分享 = ink 上
 * 半透明白 chip，§1.2 --hh-on-ink-chip/.12 语言）；键盘弹出隐藏、跳转去向
 * （成员 ?from=community-home / apply / 登录 redirect）全部零变化。
 * 注：当前无页面消费（消费者 OrganizationPublicHomepage 为未被引用的历史
 * 组件），本批按工单任务 5 完成视觉迁移，不新增消费点。
 */
export function OrganizationMobileBottomToolbar({
	organizationId,
	organizationName,
	organizationSlug,
	isApplicationOpen,
	isLoggedIn,
	userMembership,
}: OrganizationMobileBottomToolbarProps) {
	const router = useRouter();
	const isKeyboardVisible = useKeyboardDetection();

	const handleShare = async () => {
		if (navigator.share) {
			try {
				await navigator.share({
					title: organizationName,
					text: `了解组织：${organizationName}`,
					url: window.location.href,
				});
			} catch (error) {
				console.error("Error sharing:", error);
			}
		} else {
			navigator.clipboard.writeText(window.location.href);
			toast.success("链接已复制");
		}
	};

	const handlePrimaryAction = () => {
		if (userMembership) {
			router.push(
				`/orgs/${organizationSlug}/members?from=community-home`,
			);
			return;
		}

		if (!isApplicationOpen) {
			return;
		}

		if (isLoggedIn) {
			router.push(`/orgs/${organizationSlug}/apply`);
		} else {
			router.push(
				`/auth/login?redirectTo=/orgs/${organizationSlug}/apply`,
			);
		}
	};
	const showPrimaryAction = Boolean(userMembership) || isApplicationOpen;

	return (
		<div
			className={cn(
				"fixed inset-x-3 bottom-3 z-[45] flex items-center justify-center rounded-[20px] bg-hh-ink px-[10px] py-2.5 pl-[18px] shadow-hh-mbar transition-transform duration-300 ease-hh lg:hidden",
				isKeyboardVisible ? "translate-y-full" : "translate-y-0",
			)}
		>
			<div className="flex w-full max-w-sm items-center gap-2.5">
				{showPrimaryAction && (
					<button
						type="button"
						onClick={handlePrimaryAction}
						className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-hh-primary text-sm font-semibold text-hh-white shadow-hh-primary transition-shadow duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97]"
					>
						{userMembership ? (
							<>
								<Users className="h-3.5 w-3.5" />
								查看成员
							</>
						) : isLoggedIn ? (
							<>
								<Heart className="h-3.5 w-3.5" />
								申请加入
							</>
						) : (
							<>
								<Heart className="h-3.5 w-3.5" />
								登录申请
							</>
						)}
					</button>
				)}
				<button
					type="button"
					onClick={handleShare}
					className={cn(
						"flex h-10 items-center justify-center gap-1.5 rounded-full bg-hh-on-ink-chip px-3.5 text-[13px] font-semibold text-hh-on-ink-label transition-colors duration-200 ease-hh hover:bg-hh-on-ink-track active:scale-[0.97]",
						!showPrimaryAction && "flex-1",
					)}
				>
					<Share2 className="h-3.5 w-3.5" />
					分享
				</button>
			</div>
		</div>
	);
}

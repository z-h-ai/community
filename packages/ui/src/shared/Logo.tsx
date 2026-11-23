import { cn } from "../lib/utils";
import Image from "next/image";

export function Logo({
	className,
}: {
	className?: string;
	withLabel?: boolean;
}) {
	return (
		<span
			className={cn(
				"flex items-center font-semibold text-foreground leading-none",
				className,
			)}
		>
			<div className="relative mr-4 md:mr-8">
				{/* T-SHELL-V31-02 SH-2：品牌 logo 花火化（HD-3 更新：以花火为准）。
				    亮色 logo-huahuo-light / dark: logo-huahuo-dark，alt=花火 Collective；
				    尺寸类与布局保持不动。 */}
				<Image
					src="/images/logo-huahuo-light.svg"
					alt="花火 Collective"
					className="h-10 md:h-12 w-auto object-contain dark:hidden"
					width={120}
					height={48}
					priority
				/>
				<Image
					src="/images/logo-huahuo-dark.svg"
					alt="花火 Collective"
					className="h-10 md:h-12 w-auto object-contain hidden dark:block"
					width={120}
					height={48}
					priority
				/>
			</div>
			{/* {withLabel && (
				<span className="ml-3 hidden text-lg md:block">Zhihui</span>
			)} */}
		</span>
	);
}

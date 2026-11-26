import * as React from "react";

// SHELL-S3（D-12）：与全站唯一 CSS 断点对齐（globals.css --breakpoint-lg:
// 901px）。旧值 1024 使 901–1023px 区间 JS 判「移动」（Drawer）而 CSS 渲染
// 桌面形态，同一视口两套断点。
const MOBILE_BREAKPOINT = 901;

export function useIsMobile() {
	const [isMobile, setIsMobile] = React.useState<boolean | undefined>(
		undefined,
	);

	React.useEffect(() => {
		const mql = window.matchMedia(
			`(max-width: ${MOBILE_BREAKPOINT - 1}px)`,
		);
		const onChange = () => {
			setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
		};
		mql.addEventListener("change", onChange);
		setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
		return () => mql.removeEventListener("change", onChange);
	}, []);

	return !!isMobile;
}

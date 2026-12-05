import { useEffect, useState } from "react";

/** 竖屏布局断点（design.md 决策 6）：竖屏或宽度 < 640px，与原型媒体查询一致 */
const PORTRAIT_QUERY = "(max-aspect-ratio: 1/1), (max-width: 639px)";

/**
 * 投屏页是否用竖屏布局。
 *
 * 服务端渲染与浏览器首帧必须一致，所以初始值固定按横屏渲染，挂载后再读取
 * matchMedia（写法同 apps/web/src/hooks/use-mobile.ts）。首帧直接读 matchMedia
 * 会让竖屏设备上的首帧与服务端 HTML 不同，React 报 hydration 不一致并整棵树
 * 重建（真实环境验收发现）。切换前横屏画布由样式表在竖屏视口下隐藏，不会闪
 * 一下横向版式。
 */
export function useSlideLayout() {
	const [isPortrait, setIsPortrait] = useState<boolean | undefined>(
		undefined,
	);

	useEffect(() => {
		const query = window.matchMedia(PORTRAIT_QUERY);
		const onChange = (event: MediaQueryListEvent) => {
			setIsPortrait(event.matches);
		};
		setIsPortrait(query.matches);
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, []);

	return Boolean(isPortrait);
}

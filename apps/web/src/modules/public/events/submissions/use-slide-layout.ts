import { useEffect, useState } from "react";

/** 竖屏布局断点（design.md 决策 6）：竖屏或宽度 < 640px，与原型媒体查询一致 */
const PORTRAIT_QUERY = "(max-aspect-ratio: 1/1), (max-width: 639px)";

/**
 * 投屏页是否用竖屏布局。
 * 服务端渲染与首次渲染返回 false；客户端在浏览器里首次渲染时直接用
 * matchMedia 结果作为初始值，避免「先横屏再竖屏」的闪动。写法参考
 * apps/web/src/hooks/use-mobile.ts。
 */
export function useSlideLayout() {
	const [isPortrait, setIsPortrait] = useState(() => {
		if (typeof window === "undefined") {
			return false;
		}
		return window.matchMedia(PORTRAIT_QUERY).matches;
	});

	useEffect(() => {
		const query = window.matchMedia(PORTRAIT_QUERY);
		const onChange = (event: MediaQueryListEvent) => {
			setIsPortrait(event.matches);
		};
		// 首帧渲染到 effect 之间视口可能已变化，同步一次
		setIsPortrait(query.matches);
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, []);

	return isPortrait;
}

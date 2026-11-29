/**
 * jsdom 真实渲染测试工具（TEAM-QR-01 安全跟进 · 客户端回跳白名单）
 *
 * vitest 默认 node 环境无 DOM。需要驱动 useEffect / 点击 / 表单提交的组件行为
 * 测试，在文件级 docblock 写 `// @vitest-environment jsdom` 启用 jsdom 后使用
 * 本工具。写法沿用 notification-click-read.test.tsx：react-dom/client 的
 * createRoot + React.act 真实挂载，派发真实 DOM 事件驱动完整链路（仓内无 RTL）。
 */

import { type ReactElement, act } from "react";
import { type Root, createRoot } from "react-dom/client";

export interface MountedClient {
	container: HTMLDivElement;
	unmount: () => Promise<void>;
}

/** 挂载到 document.body 上的独立容器；每个用例结束务必 unmount（清掉定时器 / 订阅） */
export async function mountClient(
	element: ReactElement,
): Promise<MountedClient> {
	const container = document.createElement("div");
	document.body.appendChild(container);
	let root: Root | null = null;
	await act(async () => {
		root = createRoot(container);
		root.render(element);
	});
	return {
		container,
		unmount: async () => {
			await act(async () => {
				root?.unmount();
			});
			container.remove();
		},
	};
}

export async function clickElement(target: Element) {
	await act(async () => {
		target.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
	});
}

export async function submitForm(form: HTMLFormElement) {
	await act(async () => {
		form.dispatchEvent(
			new Event("submit", { bubbles: true, cancelable: true }),
		);
	});
}

/**
 * 往受控输入框打字：React 只在「原生 value setter 改值 + input 事件」时才触发
 * onChange，直接赋值 input.value 会被值追踪器判成未变化。
 */
export async function typeInto(input: Element, value: string) {
	const descriptor = Object.getOwnPropertyDescriptor(
		Object.getPrototypeOf(input),
		"value",
	);
	await act(async () => {
		descriptor?.set?.call(input, value);
		input.dispatchEvent(new Event("input", { bubbles: true }));
	});
}

/** 按文本定位元素（取最内层匹配，避免命中外层 wrapper） */
export function findElementByText(
	container: HTMLElement,
	selector: string,
	text: string,
): HTMLElement {
	const targets = Array.from(
		container.querySelectorAll<HTMLElement>(selector),
	).filter((element) => element.textContent?.includes(text));
	const target = targets.at(-1);
	if (!target) {
		throw new Error(`element <${selector}> with text "${text}" not found`);
	}
	return target;
}

/**
 * jsdom 未实现 ResizeObserver；input-otp 等组件挂载即实例化它。
 * 返回还原函数，在 afterEach 调用。
 */
export function stubResizeObserver(): () => void {
	const original = globalThis.ResizeObserver;
	class ResizeObserverStub {
		observe() {}
		unobserve() {}
		disconnect() {}
	}
	globalThis.ResizeObserver =
		ResizeObserverStub as unknown as typeof ResizeObserver;
	return () => {
		globalThis.ResizeObserver = original;
	};
}

/** React act 环境开关（见 notification-click-read.test.tsx） */
export function enableReactActEnvironment(): () => void {
	const previous = globalThis.IS_REACT_ACT_ENVIRONMENT;
	globalThis.IS_REACT_ACT_ENVIRONMENT = true;
	return () => {
		globalThis.IS_REACT_ACT_ENVIRONMENT = previous;
	};
}

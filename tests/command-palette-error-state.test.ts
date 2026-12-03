/**
 * 文件：tests/command-palette-error-state.test.ts
 * 描述：命令面板错误状态：请求失败与空结果分离，网络/400/未知错误可访问提示，AbortError 保持静默
 * 作者：张磊
 * 创建日期：2026-11-27
 * 修改记录：
 * - 2026-11-27: ERR-RISK-04 初始创建；TSX、React hooks、导航、图标、计时器与 fetch 使用内存替身
 * - 2026-12-03: 修复 CI(Node 24.22+)栈溢出——require.resolve 移出 registerHooks 的 resolve 钩子，
 *               改为注册前解析并缓存；native 解析不再经自定义钩子，避免递归。断言口径未动
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

await import("react/jsx-runtime");
const require = createRequire(import.meta.url);

const state = {
  states: [] as unknown[],
  stateIndex: 0,
  effects: [] as Array<() => void>,
  timers: [] as Array<() => Promise<void>>,
  initialQuery: "synthetic",
};
(globalThis as typeof globalThis & { __laityCommandPaletteState?: typeof state }).__laityCommandPaletteState = state;

const fakeReactUrl = `data:text/javascript,${encodeURIComponent(`
  export function useState(initial) {
    const s = globalThis.__laityCommandPaletteState;
    const index = s.stateIndex++;
    if (!(index in s.states)) s.states[index] = index === 0 ? s.initialQuery : initial;
    return [s.states[index], (next) => { s.states[index] = typeof next === "function" ? next(s.states[index]) : next; }];
  }
  export const useRef = (value) => ({ current: value });
  export const useEffect = (effect) => { globalThis.__laityCommandPaletteState.effects.push(effect); };
`)}`;
const fakeNavigationUrl = `data:text/javascript,${encodeURIComponent(`
  export const useRouter = () => ({ push() {}, replace() {} });
`)}`;
const fakeIconsUrl = `data:text/javascript,${encodeURIComponent(`export const IconSearch = () => null;`)}`;

type ResolveContext = { conditions?: string[]; parentURL?: string };
type ResolveResult = { url: string; shortCircuit?: boolean };
type ResolveHook = (
  specifier: string,
  context: ResolveContext,
  nextResolve: (specifier: string, context: ResolveContext) => ResolveResult,
) => ResolveResult;

const { registerHooks } = require("node:module") as {
  registerHooks: (hooks: { resolve: ResolveHook }) => void;
};
// 必须在 registerHooks 之前解析：Node 24.22+ 起 require.resolve 也经过自定义 resolve 钩子，
// 放在钩子内部会因解析 react/jsx-runtime 再次触发本钩子而无限递归（Maximum call stack size exceeded）。
const jsxRuntimeUrl = pathToFileURL(require.resolve("react/jsx-runtime")).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "react") return { url: fakeReactUrl, shortCircuit: true };
    if (specifier === "react/jsx-runtime") return { url: jsxRuntimeUrl, shortCircuit: true };
    if (specifier === "next/navigation") return { url: fakeNavigationUrl, shortCircuit: true };
    if (specifier === "@/components/ui/icons") return { url: fakeIconsUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const sourcePath = path.resolve(process.cwd(), "src/components/site/CommandPalette.tsx");
const compiled = ts.transpileModule(readFileSync(sourcePath, "utf8"), {
  compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const componentUrl = `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`;
const { CommandPalette } = await import(componentUrl);

const browserGlobal = globalThis as unknown as {
  window?: {
    setTimeout: (callback: () => Promise<void>) => number;
    clearTimeout: (id: number) => void;
  };
  document?: { getElementById: () => { focus: () => void; scrollIntoView: () => void } | null };
};

async function renderScenario(mode: "success" | "400" | "unknown" | "network" | "abort") {
  state.states = [];
  state.stateIndex = 0;
  state.effects = [];
  state.timers = [];
  state.initialQuery = "synthetic";
  browserGlobal.window = {
    setTimeout: (callback) => { state.timers.push(callback); return state.timers.length; },
    clearTimeout: () => undefined,
  };
  browserGlobal.document = {
    getElementById: () => ({ focus: () => undefined, scrollIntoView: () => undefined }),
  };
  globalThis.fetch = async () => {
    if (mode === "network") throw new Error("ERR_SYNTHETIC_NETWORK");
    if (mode === "abort") {
      const error = new Error("ERR_SYNTHETIC_ABORT");
      error.name = "AbortError";
      throw error;
    }
    if (mode === "400") return new Response(JSON.stringify({ error: "SEARCH_001" }), { status: 400 });
    if (mode === "unknown") return new Response(JSON.stringify({ ok: false, error: { code: "UNKNOWN_999", message: "UNKNOWN_999" } }), { status: 400 });
    return new Response(JSON.stringify({ logs: [], projects: [], tags: [] }), { status: 200 });
  };

  renderToStaticMarkup(CommandPalette({ onClose: () => undefined }));
  for (const effect of state.effects) effect();
  for (const timer of state.timers) await timer();
  state.stateIndex = 0;
  state.effects = [];
  return renderToStaticMarkup(CommandPalette({ onClose: () => undefined }));
}

test("命令面板区分请求失败与空结果并保持 AbortError 静默", async () => {
  const success = await renderScenario("success");
  assert.match(success, /没有匹配结果/);
  assert.doesNotMatch(success, /搜索失败，请稍后重试。/);

  for (const mode of ["400", "unknown", "network"] as const) {
    const html = await renderScenario(mode);
    assert.match(html, /role="alert"/);
    assert.match(html, /搜索失败，请稍后重试。/);
    assert.doesNotMatch(html, /没有匹配结果/);
  }

  const aborted = await renderScenario("abort");
  assert.doesNotMatch(aborted, /role="alert"/);
  assert.doesNotMatch(aborted, /搜索失败，请稍后重试。/);
});

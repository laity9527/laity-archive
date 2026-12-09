/**
 * 文件：tests/settings-error-rendering.test.ts
 * 描述：设置页字段错误回归：消费 error/field，渲染可访问的显示名错误提示
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-10 初始创建；TSX 编译后以 React 服务端渲染，IO 使用内存替身
 * - 2026-12-01: 设置页改双栏工作台后新增 next/link「查看前台」入口，补 Link 替身保持纯逻辑测试可独立运行
 * - 2026-12-03: 修复 CI(Node 24.22+)栈溢出——require.resolve 移出 registerHooks 的 resolve 钩子，
 *               改为注册前解析并缓存；native 解析不再经自定义钩子，避免递归。断言口径未动
 * - 2026-12-08: V21 设置页页头接入 AdminPageHeader，补对应模块替身保持纯 SSR 测试可独立运行；断言口径未动
 * - 2026-12-09: T07 设置页挂载 FieldErrorFocus，补空替身（与 AppearanceEditor/AdminPageHeader 同口径）；断言口径未动
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const fakeNavigationUrl = `data:text/javascript,${encodeURIComponent(`
  export function redirect(url) { throw new Error("unexpected redirect: " + url); }
`)}`;
const fakeNextServerUrl = `data:text/javascript,${encodeURIComponent(`
  export async function connection() {}
`)}`;
// 设置页顶栏的「查看前台」用 next/link；本测试只断言字段级错误契约，链接本身不参与断言
const fakeNextLinkUrl = `data:text/javascript,${encodeURIComponent(`
  function StubLink() { return null; }
  export { StubLink as Link };
  export default StubLink;
`)}`;
const fakeAuthUrl = `data:text/javascript,${encodeURIComponent(`
  export async function requireAdminSession() { return { userId: "admin-1", role: "OWNER", active: true, authMethod: "password", permissions: ["content:write","media:write","users:manage","settings:write","audit:read"] }; }
`)}`;
// V8 外观编辑器是客户端组件（useState）；本测试只断言显示名字段错误契约，
// 用 stub 渲染一个等价的隐藏字段，避免把客户端 hooks 拉进纯 SSR 测试。
const fakeAppearanceEditorUrl = `data:text/javascript,${encodeURIComponent(`
  const s = JSON.stringify;
  function AppearanceEditor() { return null; }
  export { AppearanceEditor };
`)}`;
const fakeAdminPageHeaderUrl = `data:text/javascript,${encodeURIComponent(`
  function AdminPageHeader() { return null; }
  export { AdminPageHeader };
`)}`;
// T07（2026-12-09）：设置页挂载 FieldErrorFocus（客户端组件）；本测试只断言字段级错误契约，
// 定位组件给空替身即可，与 AppearanceEditor/AdminPageHeader 同口径
const fakeFieldErrorFocusUrl = `data:text/javascript,${encodeURIComponent(`
  function FieldErrorFocus() { return null; }
  export { FieldErrorFocus };
`)}`;
const fakeSettingsActionsUrl = `data:text/javascript,${encodeURIComponent(`
  export async function updateDisplayNameAction() {}
  export async function updateSiteConfigAction() {}
  export async function updateAppearanceAction() {}
`)}`;
const fakeDbUrl = `data:text/javascript,${encodeURIComponent(`
  export const db = {
    user: {
      async findUnique() {
        return {
          name: "张磊",
          handle: "zhanglei",
          email: "synthetic@example.com",
          githubId: "synthetic-github-id",
          githubAccessToken: "synthetic-encrypted-token",
        };
      },
    },
  };
`)}`;
const fakeSiteUrl = `data:text/javascript,${encodeURIComponent(`
  export const siteName = "Laity 项目档案库";
  export const siteDescription = "合成站点描述";
  export function siteUrl() { return "http://localhost:3000"; }
  export function siteContactEmail() { return "synthetic@example.com"; }
`)}`;
// 设置页改为读 DB 驱动的站点配置；测试替身返回一份完整配置，避免渲染期访问真实数据库
const fakeSiteConfigUrl = `data:text/javascript,${encodeURIComponent(`
  export async function getSiteConfig() {
    return {
      siteName: "Laity 项目档案库",
      siteDescription: "合成站点描述",
      brandMark: "LAITY",
      heroTitle: "数字档案，记录每一次工程决策。",
      heroSubtitle: "合成首屏副标题",
      contactEmail: "synthetic@example.com",
      icp: null,
      policeIcp: null,
      authorName: "张磊",
      authorTitle: null,
      authorBio: null,
      authorLocation: null,
      githubUrl: null,
      repoUrl: null,
      appearance: {
        nav: [], heroActions: [], quickIndex: [],
        sections: {}, footer: [], pageIntros: {},
        accentColor: "#7a5a3a", announcement: "",
      },
    };
  }
`)}`;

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
    if (specifier === "next/navigation") return { url: fakeNavigationUrl, shortCircuit: true };
    if (specifier === "next/server") return { url: fakeNextServerUrl, shortCircuit: true };
    if (specifier === "next/link") return { url: fakeNextLinkUrl, shortCircuit: true };
    if (specifier === "@/auth") return { url: fakeAuthUrl, shortCircuit: true };
    if (specifier === "@/components/admin/AppearanceEditor") return { url: fakeAppearanceEditorUrl, shortCircuit: true };
    if (specifier === "@/components/admin/AdminPageHeader") return { url: fakeAdminPageHeaderUrl, shortCircuit: true };
    if (specifier === "@/components/admin/FieldErrorFocus") return { url: fakeFieldErrorFocusUrl, shortCircuit: true };
    if (specifier === "@/app/admin/settings-actions") return { url: fakeSettingsActionsUrl, shortCircuit: true };
    if (specifier === "@/lib/db") return { url: fakeDbUrl, shortCircuit: true };
    if (specifier === "@/lib/site") return { url: fakeSiteUrl, shortCircuit: true };
    if (specifier === "@/lib/site-config") return { url: fakeSiteConfigUrl, shortCircuit: true };
    if (specifier === "react/jsx-runtime") return { url: jsxRuntimeUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const sourcePath = path.resolve(process.cwd(), "src/app/admin/settings/page.tsx");
const compiled = ts.transpileModule(readFileSync(sourcePath, "utf8"), {
  compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const pageUrl = `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`;
const { default: AdminSettingsPage } = await import(pageUrl);

test("设置页把显示名校验错误渲染为字段级可访问提示", async () => {
  const element = await AdminSettingsPage({
    searchParams: Promise.resolve({ error: "VAL_001", field: "name" }),
  });
  const html = renderToStaticMarkup(element);

  assert.match(html, /role="alert"/);
  assert.match(html, /id="display-name-error"/);
  assert.match(html, /显示名不能为空，且不超过 40 字。/);
  assert.match(html, /aria-describedby="display-name-error"/);
  assert.match(html, /aria-invalid="true"/);
});

test("设置页没有错误参数时不渲染字段错误", async () => {
  const element = await AdminSettingsPage({ searchParams: Promise.resolve({}) });
  const html = renderToStaticMarkup(element);

  assert.doesNotMatch(html, /role="alert"/);
  assert.doesNotMatch(html, /aria-invalid="true"/);
});

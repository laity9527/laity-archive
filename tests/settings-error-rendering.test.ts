/**
 * 文件：tests/settings-error-rendering.test.ts
 * 描述：设置页字段错误回归：消费 error/field，渲染可访问的显示名错误提示
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-10 初始创建；TSX 编译后以 React 服务端渲染，IO 使用内存替身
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
const fakeAuthUrl = `data:text/javascript,${encodeURIComponent(`
  export async function requireAdminSession() { return { userId: "admin-1" }; }
`)}`;
const fakeSettingsActionsUrl = `data:text/javascript,${encodeURIComponent(`
  export async function updateDisplayNameAction() {}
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

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/navigation") return { url: fakeNavigationUrl, shortCircuit: true };
    if (specifier === "next/server") return { url: fakeNextServerUrl, shortCircuit: true };
    if (specifier === "@/auth") return { url: fakeAuthUrl, shortCircuit: true };
    if (specifier === "@/app/admin/settings-actions") return { url: fakeSettingsActionsUrl, shortCircuit: true };
    if (specifier === "@/lib/db") return { url: fakeDbUrl, shortCircuit: true };
    if (specifier === "@/lib/site") return { url: fakeSiteUrl, shortCircuit: true };
    if (specifier === "react/jsx-runtime") {
      return { url: pathToFileURL(require.resolve("react/jsx-runtime")).href, shortCircuit: true };
    }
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

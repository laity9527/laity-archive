/**
 * 文件：tests/series-action-attribution.test.ts
 * 描述：系列校验归因：DAL 返回具体字段，Action redirect 携带 field 参数
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-04 初始创建；会话、数据库、审计与导航使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state: { saveResult: unknown } = {
  saveResult: { ok: false, code: "SERIES_002", field: "name" },
};
(globalThis as typeof globalThis & { __laitySeriesActionState?: typeof state }).__laitySeriesActionState = state;

const fakeAuthUrl = `data:text/javascript,${encodeURIComponent(`
  export async function requireAdminSession() { return { userId: "admin-1" }; }
`)}`;
const fakeCacheUrl = `data:text/javascript,${encodeURIComponent(`
  export function revalidatePath() {}
`)}`;
const fakeNavigationUrl = `data:text/javascript,${encodeURIComponent(`
  export function redirect(url) {
    const error = new Error("redirect");
    error.url = String(url);
    throw error;
  }
`)}`;
const fakeDbUrl = `data:text/javascript,${encodeURIComponent(`export const db = {};`)}`;
const fakeAuditUrl = `data:text/javascript,${encodeURIComponent(`
  export async function recordAudit() {}
`)}`;
const fakeSeriesAdminUrl = `data:text/javascript,${encodeURIComponent(`
  export async function saveSeries() { return globalThis.__laitySeriesActionState.saveResult; }
  export async function deleteSeries() { return { ok: true }; }
`)}`;

type ResolveContext = { conditions?: string[]; parentURL?: string };
type ResolveResult = { url: string; shortCircuit?: boolean };
type ResolveHook = (
  specifier: string,
  context: ResolveContext,
  nextResolve: (specifier: string, context: ResolveContext) => ResolveResult,
) => ResolveResult;

const { registerHooks } = createRequire(import.meta.url)("node:module") as {
  registerHooks: (hooks: { resolve: ResolveHook }) => void;
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/auth") return { url: fakeAuthUrl, shortCircuit: true };
    if (specifier === "next/cache") return { url: fakeCacheUrl, shortCircuit: true };
    if (specifier === "next/navigation") return { url: fakeNavigationUrl, shortCircuit: true };
    if (specifier === "@/lib/db") return { url: fakeDbUrl, shortCircuit: true };
    if (specifier === "@/lib/audit") return { url: fakeAuditUrl, shortCircuit: true };
    if (specifier === "@/lib/series-admin") return { url: fakeSeriesAdminUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { saveSeries } = await import("../src/lib/series-admin.ts");
const { saveSeriesAction } = await import("../src/app/admin/series-actions.ts");

test("系列 DAL 校验失败返回具体字段", async () => {
  assert.deepEqual(await saveSeries({ name: "", summary: "" }, "admin-1"), {
    ok: false,
    code: "SERIES_002",
    field: "name",
  });
  assert.deepEqual(await saveSeries({ name: "合法名称", summary: "x".repeat(121) }, "admin-1"), {
    ok: false,
    code: "SERIES_002",
    field: "summary",
  });
});

test("系列 Action redirect 携带校验字段", async () => {
  for (const field of ["name", "summary"]) {
    state.saveResult = { ok: false, code: "SERIES_002", field };
    const formData = new FormData();
    formData.set("name", field === "name" ? "" : "合法名称");
    formData.set("summary", field === "summary" ? "x".repeat(121) : "");

    await assert.rejects(saveSeriesAction(formData), (error: unknown) => {
      return error instanceof Error &&
        "url" in error &&
        error.url === `/admin/series?error=SERIES_002&field=${field}`;
    });
  }
});

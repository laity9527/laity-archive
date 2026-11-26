/**
 * 文件：tests/service-action-attribution.test.ts
 * 描述：服务校验归因：DAL 返回具体字段，Action redirect 携带 field 参数
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-06 初始创建；会话、数据库、审计与导航使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state: { saveResult: unknown } = {
  saveResult: { ok: false, code: "SERVICE_002", field: "title" },
};
(globalThis as typeof globalThis & { __laityServiceActionState?: typeof state }).__laityServiceActionState = state;

const fakeAuthUrl = `data:text/javascript,${encodeURIComponent(`
  export async function requireAdminSession() { return { userId: "admin-1" }; }
`)}`;
const fakeCacheUrl = `data:text/javascript,${encodeURIComponent(`export function revalidatePath() {}`)}`;
const fakeNavigationUrl = `data:text/javascript,${encodeURIComponent(`
  export function redirect(url) {
    const error = new Error("redirect");
    error.url = String(url);
    throw error;
  }
`)}`;
const fakeDbUrl = `data:text/javascript,${encodeURIComponent(`export const db = {};`)}`;
const fakeAuditUrl = `data:text/javascript,${encodeURIComponent(`export async function recordAudit() {}`)}`;
const fakeServiceAdminUrl = `data:text/javascript,${encodeURIComponent(`
  export async function saveService() { return globalThis.__laityServiceActionState.saveResult; }
  export async function setServiceEnabled() { return { ok: true }; }
  export async function softDeleteService() { return { ok: true }; }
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
    if (specifier === "@/lib/service-admin") return { url: fakeServiceAdminUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { saveService } = await import("../src/lib/service-admin.ts");
const { saveServiceAction } = await import("../src/lib/service-actions.ts");

test("服务 DAL 校验失败返回具体字段", async () => {
  assert.deepEqual(await saveService({ title: "", summary: "", body: "", sort: 0 }, "admin-1"), {
    ok: false,
    code: "SERVICE_002",
    field: "title",
  });
  assert.deepEqual(await saveService({ title: "合法服务", summary: "x".repeat(201), body: "", sort: 0 }, "admin-1"), {
    ok: false,
    code: "SERVICE_002",
    field: "summary",
  });
  assert.deepEqual(await saveService({ title: "合法服务", summary: "", body: "x".repeat(20001), sort: 0 }, "admin-1"), {
    ok: false,
    code: "SERVICE_002",
    field: "body",
  });
  assert.deepEqual(await saveService({ title: "合法服务", summary: "", body: "", sort: 1.5 }, "admin-1"), {
    ok: false,
    code: "SERVICE_002",
    field: "sort",
  });
});

test("服务 Action redirect 携带校验字段", async () => {
  for (const field of ["title", "summary", "body", "sort"]) {
    state.saveResult = { ok: false, code: "SERVICE_002", field };
    const formData = new FormData();
    formData.set("title", field === "title" ? "" : "合法服务");
    formData.set("summary", field === "summary" ? "x".repeat(201) : "");
    formData.set("body", field === "body" ? "x".repeat(20001) : "");
    formData.set("sort", field === "sort" ? "1.5" : "0");

    await assert.rejects(saveServiceAction(formData), (error: unknown) => {
      return error instanceof Error &&
        "url" in error &&
        error.url === `/admin/services?error=SERVICE_002&field=${field}`;
    });
  }
});

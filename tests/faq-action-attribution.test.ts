/**
 * 文件：tests/faq-action-attribution.test.ts
 * 描述：FAQ 校验归因：DAL 返回具体字段，Action redirect 携带 field 参数
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-07 初始创建；会话、数据库、审计与导航使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state: { saveResult: unknown } = {
  saveResult: { ok: false, code: "FAQ_002", field: "question" },
};
(globalThis as typeof globalThis & { __laityFaqActionState?: typeof state }).__laityFaqActionState = state;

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
const fakeFaqAdminUrl = `data:text/javascript,${encodeURIComponent(`
  export async function saveFaq() { return globalThis.__laityFaqActionState.saveResult; }
  export async function setFaqEnabled() { return { ok: true }; }
  export async function softDeleteFaq() { return { ok: true }; }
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
    if (specifier === "@/lib/faq-admin") return { url: fakeFaqAdminUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { saveFaq } = await import("../src/lib/faq-admin.ts");
const { saveFaqAction } = await import("../src/lib/faq-actions.ts");

test("FAQ DAL 校验失败返回具体字段", async () => {
  assert.deepEqual(await saveFaq({ question: "", answer: "", sort: 0 }, "admin-1"), {
    ok: false,
    code: "FAQ_002",
    field: "question",
  });
  assert.deepEqual(await saveFaq({ question: "合法问题", answer: "x".repeat(20001), sort: 0 }, "admin-1"), {
    ok: false,
    code: "FAQ_002",
    field: "answer",
  });
  assert.deepEqual(await saveFaq({ question: "合法问题", answer: "", sort: 1.5 }, "admin-1"), {
    ok: false,
    code: "FAQ_002",
    field: "sort",
  });
});

test("FAQ Action redirect 携带校验字段", async () => {
  for (const field of ["question", "answer", "sort"]) {
    state.saveResult = { ok: false, code: "FAQ_002", field };
    const formData = new FormData();
    formData.set("question", field === "question" ? "" : "合法问题");
    formData.set("answer", field === "answer" ? "x".repeat(20001) : "");
    formData.set("sort", field === "sort" ? "1.5" : "0");

    await assert.rejects(saveFaqAction(formData), (error: unknown) => {
      return error instanceof Error &&
        "url" in error &&
        error.url === `/admin/faqs?error=FAQ_002&field=${field}`;
    });
  }
});

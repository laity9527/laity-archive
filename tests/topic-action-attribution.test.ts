/**
 * 文件：tests/topic-action-attribution.test.ts
 * 描述：主题校验归因：DAL 返回具体字段，Action redirect 携带 field 参数
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-05 初始创建；会话、数据库、审计与导航使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state: { saveResult: unknown } = {
  saveResult: { ok: false, code: "TOPIC_002", field: "name" },
};
(globalThis as typeof globalThis & { __laityTopicActionState?: typeof state }).__laityTopicActionState = state;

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
const fakeTopicAdminUrl = `data:text/javascript,${encodeURIComponent(`
  export async function saveTopic() { return globalThis.__laityTopicActionState.saveResult; }
  export async function deleteTopic() { return { ok: true }; }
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
    if (specifier === "@/lib/topic-admin") return { url: fakeTopicAdminUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { saveTopic } = await import("../src/lib/topic-admin.ts");
const { saveTopicAction } = await import("../src/app/admin/topic-actions.ts");

test("主题 DAL 校验失败返回具体字段", async () => {
  assert.deepEqual(await saveTopic({ name: "", description: "", sortOrder: 0 }, "admin-1"), {
    ok: false,
    code: "TOPIC_002",
    field: "name",
  });
  assert.deepEqual(await saveTopic({ name: "合法主题", description: "x".repeat(121), sortOrder: 0 }, "admin-1"), {
    ok: false,
    code: "TOPIC_002",
    field: "description",
  });
  assert.deepEqual(await saveTopic({ name: "合法主题", description: "", sortOrder: 1.5 }, "admin-1"), {
    ok: false,
    code: "TOPIC_002",
    field: "sortOrder",
  });
});

test("主题 Action redirect 携带校验字段", async () => {
  for (const field of ["name", "description", "sortOrder"]) {
    state.saveResult = { ok: false, code: "TOPIC_002", field };
    const formData = new FormData();
    formData.set("name", field === "name" ? "" : "合法主题");
    formData.set("description", field === "description" ? "x".repeat(121) : "");
    formData.set("sortOrder", field === "sortOrder" ? "1.5" : "0");

    await assert.rejects(saveTopicAction(formData), (error: unknown) => {
      return error instanceof Error &&
        "url" in error &&
        error.url === `/admin/topics?error=TOPIC_002&field=${field}`;
    });
  }
});

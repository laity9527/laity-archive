/**
 * 文件：tests/preview-action-attribution.test.ts
 * 描述：预览动作非法 id 归因：保持 /admin/logs 回跳并携带 VAL_001 与 field=id
 * 作者：张磊
 * 创建日期：2026-11-27
 * 修改记录：
 * - 2026-11-27: ERR-RISK-03 初始创建；会话、导航、审计与预览写路径使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state = { createCalls: 0, revokeCalls: 0, auditCalls: 0 };
(globalThis as typeof globalThis & { __laityPreviewActionState?: typeof state }).__laityPreviewActionState = state;

const fakeAuthUrl = `data:text/javascript,${encodeURIComponent(`
  export async function requireAdminSession() { return { userId: "admin-1" }; }
`)}`;
const fakeNavigationUrl = `data:text/javascript,${encodeURIComponent(`
  export function redirect(url) {
    const error = new Error("redirect");
    error.url = String(url);
    throw error;
  }
`)}`;
const fakeAuditUrl = `data:text/javascript,${encodeURIComponent(`
  export async function recordAudit() { globalThis.__laityPreviewActionState.auditCalls += 1; }
`)}`;
const fakePreviewUrl = `data:text/javascript,${encodeURIComponent(`
  export async function createPreviewToken() {
    globalThis.__laityPreviewActionState.createCalls += 1;
    return { token: "synthetic", expiresAt: new Date("2026-01-01T00:00:00.000Z") };
  }
  export async function revokePreviewTokens() {
    globalThis.__laityPreviewActionState.revokeCalls += 1;
  }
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
    if (specifier === "next/navigation") return { url: fakeNavigationUrl, shortCircuit: true };
    if (specifier === "@/lib/audit") return { url: fakeAuditUrl, shortCircuit: true };
    if (specifier === "@/lib/preview") return { url: fakePreviewUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { createPreviewLinkAction, revokePreviewLinksAction } = await import("../src/app/admin/preview-actions.ts");

test("预览动作非法 id 回跳保留错误码与字段且不进入写路径", async () => {
  for (const action of [createPreviewLinkAction, revokePreviewLinksAction]) {
    state.createCalls = 0;
    state.revokeCalls = 0;
    state.auditCalls = 0;
    const formData = new FormData();
    formData.set("id", "../forged");

    await assert.rejects(action(formData), (error: unknown) => {
      return error instanceof Error &&
        "url" in error &&
        error.url === "/admin/logs?error=VAL_001&field=id";
    });
    assert.equal(state.createCalls, 0);
    assert.equal(state.revokeCalls, 0);
    assert.equal(state.auditCalls, 0);
  }
});

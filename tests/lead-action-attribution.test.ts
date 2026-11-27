/**
 * 文件：tests/lead-action-attribution.test.ts
 * 描述：线索回复 Action 校验归因：备注超限回跳携带 field=replyNote，且不写库、不写审计
 * 作者：张磊
 * 创建日期：2026-11-27
 * 修改记录：
 * - 2026-11-27: ERR-RISK-02 初始创建；会话、数据库、审计、缓存与导航使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state = { lookups: 0, updates: 0, audits: 0 };
(globalThis as typeof globalThis & { __laityLeadActionState?: typeof state }).__laityLeadActionState = state;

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
const fakeDbUrl = `data:text/javascript,${encodeURIComponent(`
  export const db = {
    lead: {
      findUnique: async () => {
        globalThis.__laityLeadActionState.lookups += 1;
        return { id: "lead-1", status: "NEW" };
      },
      update: async () => {
        globalThis.__laityLeadActionState.updates += 1;
        return {};
      },
    },
  };
`)}`;
const fakeAuditUrl = `data:text/javascript,${encodeURIComponent(`
  export async function recordAudit() { globalThis.__laityLeadActionState.audits += 1; }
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
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { replyLeadAction } = await import("../src/lib/lead-actions.ts");

test("回复备注超限时 Action 回跳携带 field=replyNote 且不写库", async () => {
  state.lookups = 0;
  state.updates = 0;
  state.audits = 0;
  const formData = new FormData();
  formData.set("id", "lead-1");
  formData.set("replyNote", "x".repeat(501));

  await assert.rejects(replyLeadAction(formData), (error: unknown) => {
    return error instanceof Error &&
      "url" in error &&
      error.url === "/admin/leads/lead-1?error=LEAD_002&field=replyNote";
  });
  assert.equal(state.lookups, 0);
  assert.equal(state.updates, 0);
  assert.equal(state.audits, 0);
});

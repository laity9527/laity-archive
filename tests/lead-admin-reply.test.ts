/**
 * 文件：tests/lead-admin-reply.test.ts
 * 描述：线索回复备注长度契约：500 字放行，501 字拒收且不写库、不写审计
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-02 初始创建；Prisma 与审计使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state = {
  updates: [] as unknown[],
  audits: [] as unknown[],
};

(globalThis as typeof globalThis & { __laityLeadReplyState?: typeof state }).__laityLeadReplyState = state;

const fakeDbUrl = `data:text/javascript,${encodeURIComponent(`
  export const db = {
    lead: {
      findUnique: async () => ({ id: "lead-1", status: "NEW" }),
      update: async (args) => {
        globalThis.__laityLeadReplyState.updates.push(args);
        return args;
      },
    },
  };
`)}`;
const fakeAuditUrl = `data:text/javascript,${encodeURIComponent(`
  export async function recordAudit(entry) {
    globalThis.__laityLeadReplyState.audits.push(entry);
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
    if (specifier === "@/lib/db") return { url: fakeDbUrl, shortCircuit: true };
    if (specifier === "@/lib/audit") return { url: fakeAuditUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { replyLead } = await import("../src/lib/lead-admin.ts");

test("回复备注 500 字放行，501 字拒收且不写库、不写审计", async () => {
  state.updates.length = 0;
  state.audits.length = 0;

  assert.deepEqual(await replyLead("lead-1", "x".repeat(500), "admin-1"), { ok: true });
  assert.equal(state.updates.length, 1);
  assert.equal(state.audits.length, 1);

  state.updates.length = 0;
  state.audits.length = 0;

  assert.deepEqual(await replyLead("lead-1", "x".repeat(501), "admin-1"), {
    ok: false,
    code: "LEAD_002",
  });
  assert.equal(state.updates.length, 0);
  assert.equal(state.audits.length, 0);
});

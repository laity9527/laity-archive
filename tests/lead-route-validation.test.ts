/**
 * 文件：tests/lead-route-validation.test.ts
 * 描述：公开线索 API 校验错误契约：保留 validator 的 field，且失败不进入入库
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-03 初始创建；限流、入库与 NextResponse 使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state = { createCalls: 0 };
(globalThis as typeof globalThis & { __laityLeadRouteState?: typeof state }).__laityLeadRouteState = state;

const fakeNextServerUrl = `data:text/javascript,${encodeURIComponent(`
  export async function connection() {}
  export class NextResponse {
    static json(body, init = {}) {
      return new Response(JSON.stringify(body), {
        status: init.status ?? 200,
        headers: init.headers,
      });
    }
  }
`)}`;
const fakeLeadAdminUrl = `data:text/javascript,${encodeURIComponent(`
  export function computeIpHash() { return "synthetic-hash"; }
  export async function createLead() {
    globalThis.__laityLeadRouteState.createCalls += 1;
    return { ok: true, id: "lead-1" };
  }
`)}`;
const fakeRateUrl = `data:text/javascript,${encodeURIComponent(`
  export function checkLeadRateLimit() { return { allowed: true, retryAfterMs: 0 }; }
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
    if (specifier === "next/server") return { url: fakeNextServerUrl, shortCircuit: true };
    if (specifier === "@/lib/lead-admin") return { url: fakeLeadAdminUrl, shortCircuit: true };
    if (specifier === "@/lib/lead-rate-limit") return { url: fakeRateUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { POST } = await import("../src/app/api/lead/route.ts");

const VALID = {
  name: "张三",
  email: "zhangsan@example.com",
  reqType: "项目合作",
  evidenceReq: "",
  message: "想聊聊合作。",
  website: "",
  renderedAt: 1,
};

test("线索 API 校验失败保留字段归因且不进入入库", async () => {
  const cases = [
    { field: "name", patch: { name: "" } },
    { field: "email", patch: { email: "not-an-email" } },
    { field: "reqType", patch: { reqType: "未知类型" } },
    { field: "message", patch: { message: "" } },
    { field: "evidenceReq", patch: { evidenceReq: "x".repeat(201) } },
  ];

  for (const item of cases) {
    state.createCalls = 0;
    const response = await POST(
      new Request("http://localhost/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...VALID, ...item.patch }),
      }),
    );
    const payload = await response.json();

    assert.equal(response.status, 400);
    assert.equal(payload.error.code, "LEAD_002");
    assert.equal(payload.error.field, item.field);
    assert.equal(state.createCalls, 0);
  }
});

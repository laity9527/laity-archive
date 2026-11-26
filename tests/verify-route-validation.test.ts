/**
 * 文件：tests/verify-route-validation.test.ts
 * 描述：核验接口参数错误契约：非法摘要使用 VERIFY 类文案，不借用日志表单规则
 * 作者：张磊
 * 创建日期：2026-11-26
 * 修改记录：
 * - 2026-11-26: FORM-RISK-08 初始创建；NextResponse 与版本查询使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state = { lookupCalls: 0 };
(globalThis as typeof globalThis & { __laityVerifyRouteState?: typeof state }).__laityVerifyRouteState = state;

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
const fakeLogsUrl = `data:text/javascript,${encodeURIComponent(`
  export async function getPublishedRevisionByHash() {
    globalThis.__laityVerifyRouteState.lookupCalls += 1;
    return null;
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
    if (specifier === "next/server") return { url: fakeNextServerUrl, shortCircuit: true };
    if (specifier === "@/lib/logs") return { url: fakeLogsUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { GET } = await import("../src/app/api/verify/[hash]/route.ts");

test("核验接口的非法摘要使用 VERIFY 类参数错误文案", async () => {
  const response = await GET(new Request("http://localhost/api/verify/not-a-hash"), {
    params: Promise.resolve({ hash: "not-a-hash" }),
  });
  const payload = await response.json();

  assert.equal(response.status, 400);
  assert.equal(payload.error.code, "VERIFY_002");
  assert.equal(payload.error.message, "摘要格式不合法：请提供 64 位小写十六进制内容摘要。");
  assert.doesNotMatch(payload.error.message, /标题|日志表单/);
  assert.equal(state.lookupCalls, 0);
});

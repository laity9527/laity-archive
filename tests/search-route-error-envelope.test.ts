/**
 * 文件：tests/search-route-error-envelope.test.ts
 * 描述：搜索接口超长输入错误契约：标准错误信封、JSON 类型与 no-store，且不进入查询
 * 作者：张磊
 * 创建日期：2026-11-27
 * 修改记录：
 * - 2026-11-27: ERR-RISK-01 初始创建；NextResponse、数据库与日志查询使用内存替身
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const state = { searchCalls: 0, projectCalls: 0, tagCalls: 0 };
(globalThis as typeof globalThis & { __laitySearchRouteState?: typeof state }).__laitySearchRouteState = state;

const fakeNextServerUrl = `data:text/javascript,${encodeURIComponent(`
  export class NextResponse {
    static json(body, init = {}) {
      const headers = new Headers(init.headers);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
      return new Response(JSON.stringify(body), { status: init.status ?? 200, headers });
    }
  }
`)}`;
const fakeDbUrl = `data:text/javascript,${encodeURIComponent(`
  export const db = {
    project: {
      findMany: async () => {
        globalThis.__laitySearchRouteState.projectCalls += 1;
        return [];
      },
    },
  };
`)}`;
const fakeLogsUrl = `data:text/javascript,${encodeURIComponent(`
  export async function searchLogsLimited() {
    globalThis.__laitySearchRouteState.searchCalls += 1;
    return { items: [] };
  }
  export async function getTagIndex() {
    globalThis.__laitySearchRouteState.tagCalls += 1;
    return [];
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
    if (specifier === "@/lib/db") return { url: fakeDbUrl, shortCircuit: true };
    if (specifier === "@/lib/logs") return { url: fakeLogsUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

const { GET } = await import("../src/app/api/search/route.ts");

test("搜索超长输入返回标准错误信封且不进入查询", async () => {
  state.searchCalls = 0;
  state.projectCalls = 0;
  state.tagCalls = 0;

  const response = await GET(new Request(`http://localhost/api/search?q=${"x".repeat(81)}`));
  const payload = await response.json();

  assert.equal(response.status, 400);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(payload, {
    ok: false,
    error: { code: "SEARCH_001", message: "搜索词过长，请缩短到 80 字以内。" },
  });
  assert.equal(state.searchCalls, 0);
  assert.equal(state.projectCalls, 0);
  assert.equal(state.tagCalls, 0);
});

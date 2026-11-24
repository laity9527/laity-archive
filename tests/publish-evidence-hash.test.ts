/**
 * 文件：tests/publish-evidence-hash.test.ts
 * 描述：发布版本冻结媒体证据哈希的归属回归：跨 userId 媒体不得进入当前日志版本
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 新增 A-001 回归用例；用内存事务夹具模拟同轨迹下本人/他人证据媒体
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

type MediaFixture = {
  traceId: string;
  userId: string;
  hash: string;
  isEvidence: boolean;
  deletedAt: Date | null;
};

type RevisionFixture = {
  mediaHashes: string | null;
  traceId: string;
  version: number;
};

type PublishState = {
  media: MediaFixture[];
  revision: RevisionFixture | null;
};

const state: PublishState = { media: [], revision: null };
const ownerHash = "a".repeat(64);
const foreignHash = "f".repeat(64);
const log = {
  title: "发布证据归属回归",
  tags: ["security"],
  series: null,
  beforeContent: "修复前",
  afterContent: "修复后",
  lessonLearned: null,
  slug: "publish-evidence-owner",
  lastPublishedSnapshot: null,
  verdict: "PENDING",
  verdictNote: null,
  scopeMd: null,
  riskMd: null,
  rollbackMd: null,
  impactMd: null,
  currentRevId: null,
};

function matchesMedia(row: MediaFixture, where: Record<string, unknown>) {
  if (where.traceId !== row.traceId || where.isEvidence !== row.isEvidence) return false;
  if (where.userId !== undefined && where.userId !== row.userId) return false;
  if (where.deletedAt === null && row.deletedAt !== null) return false;
  if (typeof where.hash === "object" && where.hash !== null) {
    const hashWhere = where.hash as { not?: unknown };
    if (hashWhere.not === null && row.hash === null) return false;
  }
  return true;
}

const fakeDb = {
  trace: {
    findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
      where.id === "traceowner" && where.userId === "userowner" ? log : null,
  },
  $transaction: async <T>(callback: (tx: unknown) => Promise<T>): Promise<T> =>
    callback({
      traceRevision: {
        findFirst: async () => null,
        create: async ({ data }: { data: Omit<RevisionFixture, "id"> }) => {
          state.revision = data;
          return { id: "revisionowner" };
        },
      },
      media: {
        findMany: async ({ where, orderBy }: {
          where: Record<string, unknown>;
          orderBy?: { hash?: "asc" | "desc" };
        }) => {
          const rows = state.media.filter((row) => matchesMedia(row, where));
          if (orderBy?.hash === "asc") rows.sort((left, right) => left.hash.localeCompare(right.hash));
          if (orderBy?.hash === "desc") rows.sort((left, right) => right.hash.localeCompare(left.hash));
          return rows.map((row) => ({ hash: row.hash }));
        },
      },
      trace: {
        updateMany: async () => ({ count: 1 }),
      },
    }),
};

const fakeDbUrl = `data:text/javascript,${encodeURIComponent("export const db = globalThis.__laityPublishDb;")}`;
const fakeGitUrl = `data:text/javascript,${encodeURIComponent("export async function runGitAnchorQuietly() { return { ok: false }; }")}`;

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
    if (specifier === "@/lib/git-evidence") return { url: fakeGitUrl, shortCircuit: true };
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

(globalThis as typeof globalThis & { __laityPublishDb?: unknown }).__laityPublishDb = fakeDb;
const { publishLog } = await import("../src/lib/publish.ts");

function currentRevision(): RevisionFixture | null {
  return state.revision;
}

test("发布证据哈希：同轨迹下只冻结当前日志 userId 的媒体", async () => {
  state.media = [
    { traceId: "traceowner", userId: "userowner", hash: ownerHash, isEvidence: true, deletedAt: null },
    { traceId: "traceowner", userId: "userforeign", hash: foreignHash, isEvidence: true, deletedAt: null },
  ];
  state.revision = null;

  const result = await publishLog("traceowner", "userowner");

  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(currentRevision()?.mediaHashes ?? "null"), [ownerHash]);
});

test("发布证据哈希：正常证据仍按哈希升序冻结，非证据与软删媒体排除", async () => {
  const secondOwnerHash = "b".repeat(64);
  state.media = [
    { traceId: "traceowner", userId: "userowner", hash: secondOwnerHash, isEvidence: true, deletedAt: null },
    { traceId: "traceowner", userId: "userowner", hash: ownerHash, isEvidence: true, deletedAt: null },
    { traceId: "traceowner", userId: "userowner", hash: "c".repeat(64), isEvidence: false, deletedAt: null },
    { traceId: "traceowner", userId: "userowner", hash: "d".repeat(64), isEvidence: true, deletedAt: new Date() },
  ];
  state.revision = null;

  const result = await publishLog("traceowner", "userowner");

  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(currentRevision()?.mediaHashes ?? "null"), [ownerHash, secondOwnerHash]);
});

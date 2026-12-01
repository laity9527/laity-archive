/**
 * 文件：tests/log-query-contract.test.ts
 * 描述：日志 DAL 查询契约行为测试：公开可见性、租户与组合筛选、排序
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 建立 query-contract 行为基线
 * - 2026-12-01: Phase 4.5-B：导出清单断言去掉 listPublishedVersions（并入 getSafeLogBySlug）
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { TOPICS } from "../src/lib/topics.ts";

function dataModule(source: string) {
  return `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
}

function compileTs(file: string) {
  const absolute = path.join(process.cwd(), file);
  return ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: absolute,
  }).outputText;
}

async function loadTs(file: string, dependencies: Record<string, string> = {}) {
  const linked = Object.entries(dependencies).reduce(
    (source, [specifier, url]) => source.replaceAll(`"${specifier}"`, JSON.stringify(url)),
    compileTs(file),
  );
  return import(dataModule(linked)) as Promise<Record<string, unknown>>;
}

const users = new Map<string, string | null>([["alice", "user-1"], ["missing", null]]);
const projectsModule = dataModule(
  `export const resolveUserId = async (handle) => globalThis.__logContractUsers.get(handle) ?? null;`,
);
(globalThis as typeof globalThis & { __logContractUsers?: Map<string, string | null> }).__logContractUsers = users;
const contract = await loadTs("src/lib/log-queries/query-contract.ts", {
  "@/lib/projects": projectsModule,
  "@/lib/topics": dataModule(compileTs("src/lib/topics.ts")),
});
const buildLogWhere = contract.buildLogWhere as (params: Record<string, unknown>) => Record<string, unknown>;
const resolveLogFilter = contract.resolveLogFilter as (filter: Record<string, unknown>) => Promise<unknown>;
const logOrderBy = contract.logOrderBy as (sort?: string) => unknown;

test("空筛选始终强制 isPublished，不附加租户或关系条件", () => {
  assert.deepEqual(buildLogWhere({}), { isPublished: true });
  assert.deepEqual(buildLogWhere({ requireOwner: true }), {
    isPublished: true,
    user: { isNot: null },
  });
});

test("租户、项目、单标签与 requireOwner 全部保留", () => {
  assert.deepEqual(buildLogWhere({
    userId: "user-1",
    project: "archive",
    tag: "Next 16",
    requireOwner: true,
  }), {
    isPublished: true,
    userId: "user-1",
    project: { slug: "archive" },
    AND: [{ tags: { has: "Next 16" } }],
    user: { isNot: null },
  });
});

test("单标签与主题以 AND 组合，条件顺序固定且不相互覆盖", () => {
  assert.deepEqual(buildLogWhere({ tag: "Tailwind v4", topic: "frontend" }), {
    isPublished: true,
    AND: [
      { tags: { has: "Tailwind v4" } },
      { tags: { hasSome: [...TOPICS.find((topic) => topic.key === "frontend")!.tags] } },
    ],
  });
});

test("详情与系列查询可同步按 handle 收窄，不引入额外 User 查询", () => {
  assert.deepEqual(buildLogWhere({ handle: "alice" }), {
    isPublished: true,
    user: { handle: "alice" },
  });
  assert.deepEqual(buildLogWhere({ handle: "alice", requireOwner: true }), {
    isPublished: true,
    AND: [{ user: { handle: "alice" } }, { user: { isNot: null } }],
  });
});

test("非法主题被忽略，合法主题按固定映射展开", () => {
  assert.deepEqual(buildLogWhere({ topic: "not-a-topic" }), { isPublished: true });
  assert.deepEqual(buildLogWhere({ topic: "deploy" }), {
    isPublished: true,
    AND: [{ tags: { hasSome: [...TOPICS.find((topic) => topic.key === "deploy")!.tags] } }],
  });
});

test("handle 解析保持原行为：无 handle 不收窄，未知 handle 返回 null", async () => {
  assert.deepEqual(await resolveLogFilter({ project: "p", tag: "t", topic: "data" }), {
    project: "p",
    tag: "t",
    topic: "data",
  });
  assert.deepEqual(await resolveLogFilter({ handle: "alice", project: "p" }), {
    userId: "user-1",
    project: "p",
    tag: undefined,
    topic: undefined,
  });
  assert.equal(await resolveLogFilter({ handle: "missing" }), null);
});

test("两种列表排序均保留 id 次键，published 空值排末", () => {
  assert.deepEqual(logOrderBy(), [{ beforeDate: "desc" }, { id: "desc" }]);
  assert.deepEqual(logOrderBy("decided"), [{ beforeDate: "desc" }, { id: "desc" }]);
  assert.deepEqual(logOrderBy("published"), [
    { publishedAt: { sort: "desc", nulls: "last" } },
    { id: "desc" },
  ]);
});

test("查询构造不修改入参，多次调用返回独立条件对象", () => {
  const input = { tag: "x", topic: "data", requireOwner: true };
  const first = buildLogWhere(input);
  const second = buildLogWhere(input);
  assert.deepEqual(input, { tag: "x", topic: "data", requireOwner: true });
  assert.notEqual(first, second);
  assert.notEqual(first.AND, second.AND);
  assert.equal(contract.LOG_PAGE_SIZE, 50);
});

function parseSource(file: string) {
  const absolute = path.join(process.cwd(), file);
  return ts.createSourceFile(absolute, fs.readFileSync(absolute, "utf8"), ts.ScriptTarget.Latest, true);
}

function collect<T extends ts.Node>(node: ts.Node, predicate: (value: ts.Node) => value is T): T[] {
  const found: T[] = [];
  const visit = (current: ts.Node) => {
    if (predicate(current)) found.push(current);
    ts.forEachChild(current, visit);
  };
  visit(node);
  return found;
}

test("buildLogWhere 在日志 DAL 中只有一个定义", () => {
  const directory = path.join(process.cwd(), "src/lib/log-queries");
  const files = fs.readdirSync(directory).map((file) => path.join(directory, file));
  const definitions = files.flatMap((file) => {
    const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    return source.statements.filter(
      (statement): statement is ts.FunctionDeclaration =>
        ts.isFunctionDeclaration(statement) && statement.name?.text === "buildLogWhere",
    );
  });
  assert.equal(definitions.length, 1);
});

test("公开 Trace 查询全部经过 buildLogWhere，后台租户查询除外", () => {
  const directory = path.join(process.cwd(), "src/lib/log-queries");
  const excluded = new Set(["listSeriesNames"]);
  const violations: string[] = [];
  for (const file of fs.readdirSync(directory)) {
    if (file === "admin-query.ts") continue;
    const source = parseSource(`src/lib/log-queries/${file}`);
    for (const declaration of source.statements) {
      if (!ts.isFunctionDeclaration(declaration) || !declaration.body || !declaration.name) continue;
      if (excluded.has(declaration.name.text)) continue;
      for (const call of collect(declaration.body, ts.isCallExpression)) {
        const name = call.expression.getText(source);
        if (!/^db\.trace\.(?:findFirst|findMany|groupBy)$/.test(name)) continue;
        const where = call.arguments[0] && ts.isObjectLiteralExpression(call.arguments[0])
          ? call.arguments[0].properties.find(
              (property): property is ts.PropertyAssignment =>
                ts.isPropertyAssignment(property) && property.name.getText(source) === "where",
            )?.initializer.getText(source)
          : "";
        if (!where?.includes("buildLogWhere")) violations.push(`${declaration.name.text}: ${where}`);
      }
    }
  }
  assert.deepEqual(violations, []);
});

test("logs.ts 保留拆分前的全部具名兼容导出", () => {
  const source = parseSource("src/lib/logs.ts");
  const names = source.statements.flatMap((statement) => {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause || !ts.isNamedExports(statement.exportClause)) return [];
    return statement.exportClause.elements.map((element) => element.name.text);
  }).sort();
  assert.deepEqual(names, [
    "AdminLogListParams", "AdminLogStatus", "ArchiveEntry", "ArchiveMonth", "ArchiveYear",
    "BacklinkItem", "LOG_PAGE_SIZE", "LogContext", "LogContextItem", "LogFacets", "LogListItem",
    "LogListPage", "LogSearchItem", "LogSearchPage", "LogSearchSnippets", "LogSort", "SafeLogFilter",
    "SeriesIndexEntry", "TagFeedItem", "TagIndexEntry", "TopicCount", "getAdminLogById",
    "getAdminLogList", "getArchive", "getLatestLogs", "getLogBacklinks", "getLogContext",
    "getLogFacets", "getLogList", "getLogRevisions", "getPublishedRevisionByHash",
    "getPublishedRevisionByVersion", "getSafeLogBySlug", "getSafeLogs", "getSeriesIndex",
    "getSeriesLogs", "getTagFeedItems", "getTagIndex", "getTopicCounts", "hasAnyPublishedSeries",
    "hasPublishedSeries", "hasPublishedTag", "isPublishedLogSlug",
    "listSeriesNames", "searchLogs", "searchLogsLimited",
  ]);
});

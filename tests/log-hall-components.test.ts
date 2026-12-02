/**
 * 文件：tests/log-hall-components.test.ts
 * 描述：日志大厅组件拆分特征基线：锁定查询顺序、首行揭示、Suspense 与展开后的静态 HTML 特征
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 初始创建；拆分前先运行，提取 server components 后原样复跑
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = process.cwd();
const PAGE_FILE = "src/app/logs/page.tsx";
const TRACE_DIR = path.resolve(ROOT, "src/components/trace");
const COMPONENT_FILES = fs.existsSync(TRACE_DIR)
  ? fs.readdirSync(TRACE_DIR)
      .filter((name) => /^LogHall.*\.tsx$/.test(name))
      .sort()
      .map((name) => `src/components/trace/${name}`)
  : [];
const SOURCE_FILES = [PAGE_FILE, ...COMPONENT_FILES];
const LEAF_COMPONENTS = new Set(["Link", "PageHeader", "Timeline"]);
const QUERY_FUNCTIONS = ["getLogList", "searchLogsLimited", "getLogFacets"] as const;
const MODEL_FILE = "src/components/trace/LogHallModel.ts";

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
    if (specifier.startsWith("@/")) {
      const fileUrl = pathToFileURL(path.resolve(process.cwd(), "src", `${specifier.slice(2)}.ts`)).href;
      return nextResolve(fileUrl, context);
    }
    return nextResolve(specifier, context);
  },
});

type JsxTag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
type LocalComponent = {
  source: ts.SourceFile;
  name: string;
  returnExpression: ts.Expression;
};
type RenderTag = {
  name: string;
  source: ts.SourceFile;
  node: JsxTag;
};

// 下列摘要由拆分前的 page.tsx 静态展开结果逐字固化；组件迁移只允许改变文件边界，不得改变 HTML 特征。
const EXPECTED_BASELINE = {
  dom: "da5e3c454118f586c9de9559348bcc77b4084f8b96178d7652983c8ba10bc9bc",
  attributes: "ab3e2de9db7447fe1b8bccb0a9970ac60a5023ed2c070a9762e19ba613a4fe51",
  classNames: "cb8cf68b28d2dd1b13c22158e07651a970843e3e272f615f2c3261d73f21fe82",
  texts: "63972773f40272a68ec5033fc58093dc5ac2d2a6ceaee771d661c7bceac1e855",
  suspense: "f7a9f9e3536c5031061d15dd920f3c1e95fc4341ea50634e42d728ae2aade6e8",
};

function repositoryPath(file: string) {
  return path.resolve(ROOT, file).replaceAll("\\", "/");
}

function parse(file: string) {
  const absolute = repositoryPath(file);
  return ts.createSourceFile(
    absolute,
    fs.readFileSync(absolute, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}

function namedFunction(source: ts.SourceFile, name: string): ts.FunctionDeclaration & { body: ts.Block } {
  const declaration = source.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  );
  if (!declaration?.body) assert.fail(`${source.fileName} 缺少函数 ${name}`);
  return declaration as ts.FunctionDeclaration & { body: ts.Block };
}

function normalize(text: string) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fingerprint(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function attribute(tag: JsxTag, name: string) {
  return tag.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

function attributeString(tag: JsxTag, name: string) {
  const initializer = attribute(tag, name)?.initializer;
  if (!initializer) return undefined;
  if (ts.isStringLiteral(initializer)) return initializer.text;
  if (ts.isJsxExpression(initializer) && initializer.expression) {
    const expression = initializer.expression;
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
      return expression.text;
    }
  }
  return undefined;
}

function returnedExpression(source: ts.SourceFile, name: string): ts.Expression | undefined {
  const declaration = source.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  );
  if (declaration?.body) {
    const returned = declaration.body.statements.find(ts.isReturnStatement);
    if (returned?.expression) return returned.expression;
  }

  let nested: ts.VariableDeclaration | undefined;
  const findNested = (node: ts.Node) => {
    if (nested) return;
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name
    ) {
      nested = node;
      return;
    }
    ts.forEachChild(node, findNested);
  };
  findNested(source);
  if (!nested?.initializer) return undefined;
  let initializer = nested.initializer;
  while (ts.isParenthesizedExpression(initializer)) initializer = initializer.expression;
  if (ts.isArrowFunction(initializer)) {
    if (!ts.isBlock(initializer.body)) return initializer.body;
    const returned = initializer.body.statements.find(ts.isReturnStatement);
    if (returned?.expression) return returned.expression;
  }
  return undefined;
}

function resolveLocalComponent(source: ts.SourceFile, name: string): LocalComponent | undefined {
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const specifier = statement.moduleSpecifier.text;
    if (!specifier.startsWith("@/components/trace/LogHall")) continue;
    const clause = statement.importClause;
    if (!clause?.namedBindings || !ts.isNamedImports(clause.namedBindings)) continue;
    const binding = clause.namedBindings.elements.find(
      (element) => (element.propertyName ?? element.name).text === name,
    );
    if (!binding) continue;
    const imported = parse(`src/${specifier.slice(2)}.tsx`);
    const returnExpression = returnedExpression(imported, name);
    assert.ok(returnExpression, `${name} 必须直接返回 JSX`);
    return { source: imported, name, returnExpression };
  }

  if (!/^[A-Z]/.test(name)) return undefined;
  const returnExpression = returnedExpression(source, name);
  return returnExpression ? { source, name, returnExpression } : undefined;
}

function flattenRender(page: ts.SourceFile) {
  const tags: RenderTag[] = [];
  const texts: string[] = [];
  const suspense: unknown[] = [];
  const externalComponents = new Map<string, LocalComponent>();
  const snippetBoundary = returnedExpression(page, "LogSnippetBoundary");
  if (snippetBoundary) {
    externalComponents.set("renderSnippets", {
      source: page,
      name: "LogSnippetBoundary",
      returnExpression: snippetBoundary,
    });
  }

  const visit = (source: ts.SourceFile, node: ts.Node) => {
    if (ts.isJsxText(node)) {
      const text = normalize(node.text);
      if (text) texts.push(text);
    }
    if (ts.isVariableDeclaration(node)) return;
    if (ts.isFunctionDeclaration(node)) return;

    if (ts.isCallExpression(node)) {
      if (node.expression.getText(source) === "renderSnippets") {
        const external = externalComponents.get("renderSnippets");
        if (external) {
          visit(external.source, external.returnExpression);
          return;
        }
      }
      const expression = node.expression;
      const callback = ts.isIdentifier(expression)
        ? expression
        : ts.isPropertyAccessExpression(expression) && (expression.name.text === "map" || expression.name.text === "then")
          ? node.arguments[0]
          : undefined;
      if (callback && ts.isIdentifier(callback)) {
        const returnExpression = returnedExpression(source, callback.text);
        const external = externalComponents.get(callback.text);
        if (returnExpression) {
          visit(source, returnExpression);
          return;
        }
        if (external) {
          visit(external.source, external.returnExpression);
          return;
        }
      }
    }

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(source);
      if (name === "Suspense") {
        const children: string[] = [];
        if (ts.isJsxElement(node.parent)) {
          for (const child of node.parent.children) {
            if (ts.isJsxElement(child)) children.push(child.openingElement.tagName.getText(source));
            if (ts.isJsxSelfClosingElement(child)) children.push(child.tagName.getText(source));
          }
        }
        suspense.push({
          fallback: normalize(attribute(node, "fallback")?.getText(source) ?? ""),
          children,
        });
      } else {
        const local = /^[A-Z]/.test(name) && !LEAF_COMPONENTS.has(name)
          ? resolveLocalComponent(source, name)
          : undefined;
        if (local) {
          visit(local.source, local.returnExpression);
          if (name !== "LogHallShell") return;
        } else {
          tags.push({ name, source, node });
        }
      }
    }

    ts.forEachChild(node, (child) => visit(source, child));
  };

  visit(page, returnedExpression(page, "LogsPage")!);
  return { tags, texts, suspense };
}

function queryCalls(node: ts.Node) {
  const names: string[] = [];
  const visit = (current: ts.Node) => {
    if (
      ts.isCallExpression(current) &&
      ts.isIdentifier(current.expression) &&
      QUERY_FUNCTIONS.includes(current.expression.text as (typeof QUERY_FUNCTIONS)[number])
    ) {
      names.push(current.expression.text);
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return names;
}

const sources = new Map(SOURCE_FILES.map((file) => [file, parse(file)]));
const page = sources.get(PAGE_FILE)!;
const board = namedFunction(page, "LogBoard");
const render = flattenRender(page);

function baseline() {
  return {
    dom: fingerprint(render.tags.map((tag) => tag.name)),
    attributes: fingerprint(render.tags.map(({ name, source, node }) => [
      name,
      node.attributes.properties
        .filter((property) => !ts.isJsxAttribute(property) || property.name.getText(source) !== "key")
        .map((property) => normalize(property.getText(source))),
    ])),
    classNames: fingerprint(render.tags.flatMap(({ node }) => {
      const initializer = attribute(node, "className")?.initializer;
      return initializer ? [normalize(initializer.getText())] : [];
    })),
    texts: fingerprint(render.texts),
    suspense: fingerprint(render.suspense),
  };
}

test("LogBoard 保持 searchParams→connection→解析→列表/搜索→facets 顺序", () => {
  const body = board.body.getText(page);
  const connectionAt = body.indexOf("connection()");
  const searchParamsAt = body.indexOf("await searchParams");
  const parseAt = body.search(/pickParam\(|parseLogHallFilters\(/);
  const listAt = body.search(/await (?:getLogList|searchLogsLimited)\(/);
  const facetsAt = body.indexOf("getLogFacets()");
  assert.ok(connectionAt >= 0, "必须显式等待 connection");
  assert.ok(searchParamsAt > connectionAt, "searchParams 必须在 connection 之后读取");
  assert.ok(parseAt > searchParamsAt, "筛选解析必须在 searchParams 之后、查询之前");
  assert.ok(listAt > parseAt, "列表或搜索必须先于 facets");
  assert.ok(facetsAt > listAt, "facetsPromise 必须在列表或搜索返回后启动");
  assert.deepEqual(queryCalls(board.body).sort(), ["getLogFacets", "getLogList", "searchLogsLimited"]);
});

test("首条日志仍在列表 Suspense 之外，余下日志保持独立流式边界", () => {
  const lists = SOURCE_FILES.flatMap((file) => {
    const source = sources.get(file)!;
    const found: ts.JsxElement[] = [];
    const visit = (node: ts.Node) => {
      if (
        ts.isJsxElement(node) &&
        node.openingElement.tagName.getText(source) === "ul" &&
        attributeString(node.openingElement, "className") === "@container border-t border-ink"
      ) {
        found.push(node);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    return found;
  });
  assert.equal(lists.length, 1, "日志列表只能有一个");
  const children = lists[0].children.filter(
    (child) => ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxExpression(child),
  );
  assert.equal(children.length, 2);
  assert.ok(!ts.isJsxElement(children[0]) || children[0].openingElement.tagName.getText() !== "Suspense");
  const rest = children[1];
  assert.ok(ts.isJsxElement(rest));
  assert.equal(rest.openingElement.tagName.getText(), "Suspense");
  assert.match(normalize(attribute(rest.openingElement, "fallback")?.getText() ?? ""), /^fallback=\{null\}$/);
  assert.match(normalize(rest.getText()), /Promise\.resolve\(\)\.then\(\(\) => items\.slice\(1\)\.map\(renderLogRow\)\)/);
});

test("展开后的 DOM 顺序与拆分前完全一致", () => {
  assert.equal(baseline().dom, EXPECTED_BASELINE.dom);
});

test("展开后的标签属性、链接与 aria 和拆分前完全一致", () => {
  assert.equal(baseline().attributes, EXPECTED_BASELINE.attributes);
});

test("展开后的 className 与拆分前完全一致", () => {
  assert.equal(baseline().classNames, EXPECTED_BASELINE.classNames);
});

test("展开后的静态文案与拆分前完全一致", () => {
  assert.equal(baseline().texts, EXPECTED_BASELINE.texts);
  const text = render.texts.join(" ");
  for (const copy of ["没有符合条件的实践", "还没有实践", "清除全部筛选 ×", "加载中…"]) {
    assert.ok(text.includes(copy), `缺少既有文案：${copy}`);
  }
  const search = render.tags.find((tag) => tag.name === "input" && attributeString(tag.node, "id") === "log-search");
  assert.ok(search);
  assert.equal(attributeString(search.node, "placeholder"), "搜索标题、正文或标签");
});

test("Suspense 边界数量、fallback 与直接子节点保持不变", () => {
  assert.equal(baseline().suspense, EXPECTED_BASELINE.suspense);
  assert.equal(render.suspense.length, 8, "外壳、双侧筛选、结果头、空态、余下日志与两条列表行各自的片段边界保持不变");
});

test("日志大厅元数据与页面外壳保持原值", () => {
  const metadata = page.statements.find(
    (statement): statement is ts.VariableStatement =>
      ts.isVariableStatement(statement) &&
      statement.declarationList.declarations.some((item) => ts.isIdentifier(item.name) && item.name.text === "metadata"),
  );
  assert.match(normalize(metadata?.getText(page) ?? ""), /title: "工程实践"/);
  assert.match(normalize(metadata?.getText(page) ?? ""), /description: LOGS_HALL_DESCRIPTION/);
  const main = render.tags.find((tag) => tag.name === "main");
  assert.ok(main);
  assert.equal(attributeString(main.node, "id"), "main");
  assert.equal(attributeString(main.node, "tabIndex"), undefined);
  assert.match(attribute(main.node, "tabIndex")?.getText(main.source) ?? "", /-1/);
  assert.equal(attributeString(main.node, "className"), "logs-route mx-auto max-w-[1200px] px-6 py-16 max-md:py-10");
});

test("筛选解析纯函数保持数组、非法主题、非法游标与排序回落", async () => {
  const { parseLogHallFilters } = await import("../src/components/trace/LogHallModel.ts");
  assert.deepEqual(parseLogHallFilters({}), {
    projectFilter: undefined,
    tagFilter: undefined,
    topicFilter: undefined,
    qFilter: undefined,
    sortFilter: "decided",
    cursor: undefined,
  });
  assert.deepEqual(parseLogHallFilters({
    project: ["laity-archive"],
    tag: [],
    topic: "frontend",
    q: "Cache Components",
    sort: "published",
    cursor: "abc123",
  }), {
    projectFilter: undefined,
    tagFilter: undefined,
    topicFilter: "frontend",
    qFilter: "Cache Components",
    sortFilter: "published",
    cursor: "abc123",
  });
  assert.deepEqual(parseLogHallFilters({ topic: "unknown", sort: "oldest", cursor: "../bad" }), {
    projectFilter: undefined,
    tagFilter: undefined,
    topicFilter: undefined,
    qFilter: undefined,
    sortFilter: "decided",
    cursor: undefined,
  });
});

test("筛选 URL 纯函数保持参数顺序、排序省略与空链接口径", async () => {
  const { logsHref } = await import("../src/components/trace/LogHallModel.ts");
  assert.equal(logsHref({}), "/logs");
  assert.equal(logsHref({ sort: "decided" }), "/logs");
  assert.equal(
    logsHref({
      project: "laity archive",
      tag: "Next 16",
      topic: "frontend",
      q: "Cache Components",
      sort: "published",
      cursor: "abc123",
    }),
    "/logs?project=laity+archive&tag=Next+16&topic=frontend&q=Cache+Components&sort=published&cursor=abc123",
  );
});

test("提取 2-3 个 LogHall TSX 组件与一个纯函数模块，均保持 server component 和文件头", () => {
  assert.ok(COMPONENT_FILES.length >= 2 && COMPONENT_FILES.length <= 3, `当前提取 ${COMPONENT_FILES.length} 个 TSX 组件`);
  assert.ok(fs.existsSync(repositoryPath(MODEL_FILE)), "缺少 LogHallModel 纯函数模块");
  for (const file of [...COMPONENT_FILES, MODEL_FILE]) {
    const source = sources.get(file) ?? parse(file);
    const text = source.getFullText();
    assert.ok(text.startsWith("/**"), `${file} 缺少仓库文件头`);
    const header = text.slice(0, text.indexOf("*/") + 2);
    assert.match(header, /文件：/);
    assert.match(header, /描述：/);
    assert.match(header, /作者：张磊/);
    assert.match(header, /创建日期：2026-11-30/);
    const first = source.statements[0];
    assert.ok(!(first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === "use client"));
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      assert.notEqual(statement.moduleSpecifier.text, "@/lib/db", `${file} 不得直接访问数据库`);
      if (statement.moduleSpecifier.text === "@/lib/logs") {
        assert.ok(statement.importClause?.isTypeOnly, `${file} 对 logs 只能有类型导入`);
      }
    }
  }
});

test("page 只保留元数据、参数类型、查询编排与页面/Suspense 编排", () => {
  const body = normalize(board.body.getText(page));
  assert.match(body, /parseLogHallFilters\(rawSearchParams\)/);
  assert.match(body, /<LogHallFilters/);
  assert.match(body, /<LogHallResults/);
  assert.doesNotMatch(body, /<form|<nav|<ul|<article/);
  assert.doesNotMatch(body, /function renderRail|const renderRail|const renderLogRow/);
  assert.ok(page.getFullText().length < 12_000, "page 应显著瘦身，不能继续承载全部 UI");
});


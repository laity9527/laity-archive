/**
 * 文件：tests/log-detail-components.test.ts
 * 描述：日志详情组件拆分特征基线：锁定元数据、版本边界、查询顺序、DOM/样式/文案与证据 props
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 初始创建；拆分前先运行，提取 server components 后原样复跑
 * - 2026-12-01: Phase 4.5-B：版本清单并入 getSafeLogBySlug，queryCalls 顺序断言去掉 listPublishedVersions
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const ROOT = process.cwd();
const PAGE_FILE = "src/app/u/[handle]/logs/[slug]/page.tsx";
const TRACE_DIR = path.resolve(ROOT, "src/components/trace");
const COMPONENT_FILES = fs.existsSync(TRACE_DIR)
  ? fs.readdirSync(TRACE_DIR)
      .filter((name) => /^LogDetail.*\.tsx$/.test(name))
      .sort()
      .map((name) => `src/components/trace/${name}`)
  : [];
const QUERY_FUNCTIONS = [
  "getSafeLogBySlug",
  "getPublishedRevisionByVersion",
  "getLogContext",
  "getLogBacklinks",
] as const;
const LEAF_COMPONENTS = new Set([
  "Breadcrumbs",
  "Timeline",
  "SectionHead",
  "Markdown",
  "EvidencePanel",
  "VerifyPanel",
  "ArticleTocPanel",
  "ArticleTocRail",
  "Stamp",
  "ZoomableArticle",
  "Link",
]);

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

const EXPECTED_DOM_ORDER = [
  "main", "script", "div", "div", "article", "Breadcrumbs", "header", "h1",
  "div", "Timeline", "div", "p", "span", "Link", "p", "span", "p", "Link",
  "span", "span", "div", "span", "Link", "ZoomableArticle", "section",
  "SectionHead", "div", "Markdown", "div", "EvidencePanel", "div",
  "VerifyPanel", "ArticleTocPanel", "section", "SectionHead", "div", "Markdown",
  "section", "SectionHead", "blockquote", "Markdown", "p", "Stamp", "div", "p",
  "p", "nav", "Link", "span", "span", "span", "Link", "span", "span", "span",
  "section", "h2", "ul", "li", "Link", "span", "section", "h2", "ul", "li",
  "Link", "span", "aside", "EvidencePanel", "div", "VerifyPanel", "ArticleTocRail",
];
const EXPECTED_CLASS_NAMES = [
  "\"mx-auto max-w-[1080px] px-6 py-16 max-md:py-8\"",
  "\"reading-progress\"",
  "{ hasRail ? \"lg:grid lg:grid-cols-[minmax(0,720px)_minmax(0,1fr)] lg:gap-10\" : undefined }",
  "{ hasRail ? \"mx-auto w-full max-w-[720px] lg:mx-0\" : \"mx-auto w-full max-w-[720px]\" }",
  "\"mt-3 pb-5 rule-double\"",
  "\"text-[32px] font-medium leading-[1.2] tracking-tight max-md:text-[30px]\"",
  "\"@container mt-3\"",
  "\"mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2\"",
  "\"font-mono text-xs text-ink-soft\"",
  "\"hover:text-ink hover:underline hover:decoration-1 hover:underline-offset-4\"",
  "\"font-sans text-xs text-ink-soft\"",
  "\"font-mono\"",
  "\"font-sans text-xs text-ink-soft\"",
  "\"text-ink hover:underline hover:decoration-1 hover:underline-offset-4\"",
  "\"font-mono\"",
  "\"font-mono\"",
  "\"mt-6 border border-brown px-4 py-2 font-sans text-xs text-ink\"",
  "\"font-mono\"",
  "\"ml-3 border-b border-brown text-brown\"",
  "\"mt-6\"",
  "\"mt-6\"",
  "\"mt-8 lg:hidden print:hidden\"",
  "\"mt-4\"",
  "\"mt-16\"",
  "\"mt-6\"",
  "\"mt-16\"",
  "\"mt-6 border-l-2 border-brown pl-5\"",
  "\"mt-10 font-mono text-[10px] text-ink-soft\"",
  "\"mt-16 border border-ink p-5 font-mono text-[11px] leading-relaxed text-ink\"",
  "\"tracking-[0.2em]\"",
  "\"mt-3 text-ink-soft\"",
  "\"no-print mt-10 grid gap-6 border-t border-ink pt-6 sm:grid-cols-2\"",
  "\"group block\"",
  "\"font-mono text-xs tracking-[0.16em] text-ink-soft\"",
  "\"mt-1 block text-sm font-medium group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4\"",
  "\"group block sm:text-right\"",
  "\"font-mono text-xs tracking-[0.16em] text-ink-soft\"",
  "\"mt-1 block text-sm font-medium group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4\"",
  "\"no-print mt-10 border-t border-hairline pt-5\"",
  "\"font-mono text-xs tracking-[0.18em] text-ink-soft\"",
  "\"mt-2\"",
  "\"flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline py-2.5\"",
  "\"text-sm hover:underline hover:decoration-1 hover:underline-offset-4\"",
  "\"font-mono text-[10px] text-ink-soft\"",
  "\"no-print mt-10 border-t border-hairline pt-5\"",
  "\"font-mono text-[9px] tracking-[0.18em] text-ink-soft\"",
  "\"mt-2\"",
  "\"flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline py-2.5\"",
  "\"text-sm hover:underline hover:decoration-1 hover:underline-offset-4\"",
  "\"font-mono text-[10px] text-ink-soft\"",
  "\"hidden lg:block print:block\"",
  "\"mt-4\"",
];
const EXPECTED_TEXTS = [
  "约",
  "分钟读完",
  "系列 ·",
  "· 第",
  "/",
  "篇",
  "当前显示第",
  "v",
  "版（历史发布快照）。",
  "返回当前版",
  "[ AI 辅助生成 · 作者审校 ]",
  "摘要缺失",
  "这条实践已发布，但库中缺少正文摘要或发布时间记录，因此无法核对内容是否被改动。 请在后台重新发布一次补齐；缺失期间，本页不构成内容未被篡改的证明。",
  "← 上一篇",
  "下一篇 →",
  "被引用",
];
const EXPECTED_LEAF_PROPS = [
  ["Breadcrumbs", "bfc0b9f7eb4bd0be"],
  ["Timeline", "762616aa388b322b"],
  ["Link", "42f17168550a732d"],
  ["Link", "7b1aeaa812a56517"],
  ["Link", "9272e30879471c18"],
  ["ZoomableArticle", "e3b0c44298fc1c14"],
  ["SectionHead", "b9fe293c625bc395"],
  ["Markdown", "a50e8c176dc71c06"],
  ["EvidencePanel", "9d57907587f6603d"],
  ["VerifyPanel", "e4d1337870ce8ad9"],
  ["ArticleTocPanel", "728f0dd6c1e18b74"],
  ["SectionHead", "5efba97945bf56b9"],
  ["Markdown", "f847c502265787f8"],
  ["SectionHead", "a2ed887ca3f91d60"],
  ["Markdown", "746e5f812947153b"],
  ["Stamp", "b84c2baa2e26e2d6"],
  ["Link", "2e5ea81164cd7528"],
  ["Link", "a0f1413de07cc0ba"],
  ["Link", "a070333946c85eb1"],
  ["Link", "a070333946c85eb1"],
  ["EvidencePanel", "962913775aa00b63"],
  ["VerifyPanel", "e4d1337870ce8ad9"],
  ["ArticleTocRail", "728f0dd6c1e18b74"],
];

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

function fingerprint(text: string) {
  return createHash("sha256").update(normalize(text)).digest("hex").slice(0, 16);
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

function resolveLocalComponent(source: ts.SourceFile, name: string): LocalComponent | undefined {
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const specifier = statement.moduleSpecifier.text;
    if (!specifier.startsWith("@/components/trace/LogDetail")) continue;
    const clause = statement.importClause;
    if (!clause?.namedBindings || !ts.isNamedImports(clause.namedBindings)) continue;
    const binding = clause.namedBindings.elements.find(
      (element) => (element.propertyName ?? element.name).text === name,
    );
    if (!binding) continue;
    const imported = parse(`src/${specifier.slice(2)}.tsx`);
    const declaration = namedFunction(imported, name);
    const returned = declaration.body.statements.find(ts.isReturnStatement);
    assert.ok(returned?.expression, `${name} 必须直接返回 JSX`);
    return { source: imported, name, returnExpression: returned.expression };
  }
  return undefined;
}

function flattenRender(page: ts.SourceFile) {
  const component = namedFunction(page, "LogDetailPage");
  const tags: RenderTag[] = [];
  const texts: string[] = [];
  const visit = (source: ts.SourceFile, node: ts.Node) => {
    if (ts.isJsxText(node)) {
      const text = normalize(node.text);
      if (text) texts.push(text);
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(source);
      const local = /^[A-Z]/.test(name) ? resolveLocalComponent(source, name) : undefined;
      if (local) {
        visit(local.source, local.returnExpression);
        return;
      }
      tags.push({ name, source, node });
    }
    ts.forEachChild(node, (child) => visit(source, child));
  };
  visit(page, component.body);
  return { tags, texts };
}

function variableInitializer(component: ts.FunctionDeclaration & { body: ts.Block }, name: string) {
  for (const statement of component.body.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === name) {
        assert.ok(declaration.initializer, `缺少变量 ${name} 的初值`);
        return declaration.initializer;
      }
    }
  }
  assert.fail(`缺少变量 ${name}`);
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

const page = parse(PAGE_FILE);
const pageComponent = namedFunction(page, "LogDetailPage");
const render = flattenRender(page);

test("日志详情保留 canonical 与 OG article 元数据", () => {
  const metadata = normalize(namedFunction(page, "generateMetadata").body.getText(page));
  assert.match(metadata, /title: log\.title/);
  assert.match(metadata, /description: describeLog\(log\)/);
  assert.match(metadata, /alternates: \{ canonical: `\/u\/\$\{handle\}\/logs\/\$\{slug\}` \}/);
  assert.match(metadata, /openGraph: \{ type: "article"/);
  assert.match(metadata, /url: `\$\{siteUrl\(\)\}\/u\/\$\{handle\}\/logs\/\$\{slug\}`/);
  assert.match(metadata, /publishedTime: \(log\.publishedAt \?\? log\.beforeDate\)\.toISOString\(\)/);
  assert.match(metadata, /modifiedTime: log\.updatedAt\.toISOString\(\)/);
  assert.match(metadata, /authors: \[handle\]/);
  assert.match(metadata, /tags: log\.tags/);
});

test("日志详情拒绝非法或不存在版本，并保持修订版与当前版选择", () => {
  const source = normalize(pageComponent.body.getText(page));
  const rawV = normalize(variableInitializer(pageComponent, "rawV").getText(page));
  const versioned = normalize(variableInitializer(pageComponent, "versioned").getText(page));
  const view = normalize(variableInitializer(pageComponent, "view").getText(page));
  assert.equal(rawV, "Array.isArray(query.v) ? query.v[0] : query.v");
  assert.match(versioned, /versionNum !== null && Number\.isInteger\(versionNum\) && versionNum >= 1/);
  assert.match(versioned, /getPublishedRevisionByVersion\(slug, handle, versionNum\)/);
  assert.match(source, /if \(rawV && \(versionNum === null \|\| !Number\.isInteger\(versionNum\) \|\| versionNum < 1 \|\| !versioned\)\) \{ notFound\(\); \}/);
  assert.match(view, /lessonLearned: null/);
  assert.match(view, /version: rev\.version/);
  assert.match(view, /lessonLearned: log\.lessonLearned/);
  assert.match(view, /version: undefined/);
  assert.equal(
    pageComponent.body.statements.filter(
      (statement) => ts.isIfStatement(statement) && statement.expression.getText(page) === "!log",
    ).length,
    1,
    "不存在日志仍只走一次 notFound",
  );
});

test("日志详情查询调用顺序与次数不变，展示组件不承担数据访问", () => {
  assert.deepEqual(queryCalls(pageComponent.body), [
    "getSafeLogBySlug",
    "getPublishedRevisionByVersion",
    "getLogContext",
    "getLogBacklinks",
  ]);
  for (const file of COMPONENT_FILES) {
    const source = parse(file);
    assert.deepEqual(queryCalls(source), [], `${file} 不得新增查询调用`);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier === "@/lib/db") assert.fail(`${file} 不得直接访问数据库`);
      if (specifier === "@/lib/logs") assert.ok(statement.importClause?.isTypeOnly, `${file} 对 logs 只能有类型导入`);
    }
  }
});

test("日志详情展开后的 JSX 元素顺序与拆分前完全一致", () => {
  assert.deepEqual(render.tags.map((tag) => tag.name), EXPECTED_DOM_ORDER);
});

test("日志详情展开后的 className 与拆分前完全一致", () => {
  const classNames = render.tags.flatMap(({ node }) => {
    const initializer = attribute(node, "className")?.initializer;
    return initializer ? [normalize(initializer.getText())] : [];
  });
  assert.deepEqual(classNames, EXPECTED_CLASS_NAMES);
});

test("日志详情展开后的可见文案与拆分前完全一致", () => {
  assert.deepEqual(render.texts, EXPECTED_TEXTS);
  const sectionHeads = render.tags.filter((tag) => tag.name === "SectionHead");
  assert.deepEqual(sectionHeads.map((tag) => attributeString(tag.node, "title")), [
    "BEFORE",
    "AFTER",
    "经验总结",
  ]);
  assert.match(normalize(variableInitializer(pageComponent, "relatedLabel").getText(page)), /同标签相关/);
  assert.match(normalize(variableInitializer(pageComponent, "relatedLabel").getText(page)), /同项目最近发布/);
  assert.match(normalize(variableInitializer(pageComponent, "relatedLabel").getText(page)), /相关阅读/);
});

test("Markdown、证据、核验、目录与链接组件的 props 保持原值", () => {
  const leaves = render.tags
    .filter((tag) => LEAF_COMPONENTS.has(tag.name))
    .map((tag) => [
      tag.name,
      fingerprint(tag.node.attributes.properties.map((property) => property.getText(tag.source)).join(" ")),
    ]);
  assert.deepEqual(leaves, EXPECTED_LEAF_PROPS);
});

test("移动与桌面证据、核验、目录各一次，Stamp 与摘要缺失分支保留", () => {
  const count = (name: string) => render.tags.filter((tag) => tag.name === name).length;
  assert.equal(count("EvidencePanel"), 2);
  assert.equal(count("VerifyPanel"), 2);
  assert.equal(count("ArticleTocPanel"), 1);
  assert.equal(count("ArticleTocRail"), 1);
  assert.equal(count("Markdown"), 3);
  assert.equal(count("Stamp"), 1);
  const evidence = render.tags.filter((tag) => tag.name === "EvidencePanel");
  const mobile = evidence[0];
  const rail = evidence[1];
  assert.ok(mobile);
  assert.ok(rail);
  assert.equal(attributeString(mobile.node, "variant"), "mobile");
  assert.equal(attribute(rail.node, "variant"), undefined, "桌面证据仍使用 EvidencePanel 默认 rail");
  assert.ok(render.texts.includes("摘要缺失"));
  assert.ok(render.texts.some((text) => text.includes("本页不构成内容未被篡改的证明")));
});

test("相邻、相关与反链导航保留 no-print 与可访问名称", () => {
  const noPrint = render.tags.filter((tag) => attributeString(tag.node, "className")?.includes("no-print"));
  assert.equal(noPrint.length, 3);
  const adjacent = render.tags.find((tag) => tag.name === "nav");
  assert.ok(adjacent);
  assert.equal(attributeString(adjacent.node, "aria-label"), "相邻实践");
  assert.match(attributeString(adjacent.node, "className") ?? "", /no-print/);
  assert.ok(render.texts.includes("← 上一篇"));
  assert.ok(render.texts.includes("下一篇 →"));
  assert.ok(render.texts.includes("被引用"));
});

test("JSON-LD 仍经字符串序列化并转义小于号，防止脚本标签截断", () => {
  const jsonLd = normalize(variableInitializer(pageComponent, "jsonLd").getText(page));
  assert.match(jsonLd, /^JSON\.stringify\(/);
  assert.match(jsonLd, /"@type": "BlogPosting"/);
  assert.match(jsonLd, /headline: view\.title/);
  assert.ok(jsonLd.endsWith('.replace(/</g, "\\\\u003c")'));
  const script = render.tags.find((tag) => tag.name === "script");
  assert.ok(script);
  assert.equal(attributeString(script.node, "type"), "application/ld+json");
  assert.match(normalize(attribute(script.node, "dangerouslySetInnerHTML")?.getText() ?? ""), /__html: jsonLd/);
});

test("提取出的 LogDetail 文件保持 server component 与仓库文件头", { skip: COMPONENT_FILES.length === 0 }, () => {
  assert.ok(COMPONENT_FILES.length >= 2 && COMPONENT_FILES.length <= 3, "应提取 2-3 个 LogDetail 组件");
  for (const file of COMPONENT_FILES) {
    const source = parse(file);
    const text = source.getFullText();
    assert.ok(text.startsWith("/**"), `${file} 缺少仓库文件头`);
    assert.match(text.slice(0, text.indexOf("*/") + 2), /文件：/);
    assert.match(text.slice(0, text.indexOf("*/") + 2), /描述：/);
    assert.match(text.slice(0, text.indexOf("*/") + 2), /作者：张磊/);
    assert.match(text.slice(0, text.indexOf("*/") + 2), /创建日期：2026-11-30/);
    const first = source.statements[0];
    assert.ok(!(first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === "use client"));
    for (const statement of source.statements) {
      if (!ts.isFunctionDeclaration(statement) || !statement.name || !/^[A-Z]/.test(statement.name.text)) continue;
      assert.ok(!ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword), `${statement.name.text} 应为同步 server component`);
    }
  }
});

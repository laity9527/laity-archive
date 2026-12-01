/**
 * 文件：tests/logs-search-budget.test.ts
 * 描述：BT-05/BT-06 搜索查询预算与契约回归：锁定三次 Prisma 调用、DAL 片段生成、召回/排序/游标与 API 字段
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 初始创建（搜索 4→3 调用收敛的结构契约与行为护栏）
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

function parse(file: string) {
  const absolute = path.join(process.cwd(), file);
  return ts.createSourceFile(
    absolute,
    fs.readFileSync(absolute, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function functionBody(source: ts.SourceFile, name: string) {
  const declaration = source.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  );
  assert.ok(declaration?.body, `${source.fileName} 缺少函数 ${name}`);
  return declaration.body;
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

function callName(call: ts.CallExpression) {
  return call.expression.getText().replace(/\s+/g, "");
}

function prismaCalls(node: ts.Node) {
  return collect(node, ts.isCallExpression).filter((call) =>
    /^db\.(?:\$queryRaw|trace\.findMany)$/.test(callName(call)),
  );
}

function propertyOf(object: ts.ObjectLiteralExpression | undefined, name: string) {
  const property = object?.properties.find(
    (item): item is ts.PropertyAssignment =>
      ts.isPropertyAssignment(item) &&
      ((ts.isIdentifier(item.name) && item.name.text === name) ||
        (ts.isStringLiteral(item.name) && item.name.text === name)),
  );
  return property?.initializer;
}

function variableObject(source: ts.SourceFile, name: string) {
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || declaration.name.text !== name) continue;
      let initializer = declaration.initializer;
      while (initializer && ts.isAsExpression(initializer)) initializer = initializer.expression;
      assert.ok(initializer && ts.isObjectLiteralExpression(initializer), `${name} 必须是对象`);
      return initializer;
    }
  }
  assert.fail(`缺少变量 ${name}`);
}

function fieldNames(object: ts.ObjectLiteralExpression) {
  return object.properties.flatMap((property) => {
    if (!ts.isPropertyAssignment(property)) return [];
    if (!ts.isIdentifier(property.name) && !ts.isStringLiteral(property.name)) return [];
    return [property.name.text];
  }).sort();
}

function objectLiterals(expression: ts.Expression): ts.ObjectLiteralExpression[] {
  if (ts.isObjectLiteralExpression(expression)) return [expression];
  if (ts.isParenthesizedExpression(expression)) return objectLiterals(expression.expression);
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.flatMap((element) =>
      ts.isSpreadElement(element) ? objectLiterals(element.expression) : objectLiterals(element),
    );
  }
  if (ts.isConditionalExpression(expression)) {
    return [...objectLiterals(expression.whenTrue), ...objectLiterals(expression.whenFalse)];
  }
  if (ts.isSpreadElement(expression)) return objectLiterals(expression.expression);
  return [];
}

function findManyQuery(source: ts.SourceFile, body: ts.Block) {
  const call = collect(body, ts.isCallExpression).find((item) => callName(item) === "db.trace.findMany");
  assert.ok(call, "searchLogsLimited 缺少 trace.findMany");
  const argument = call.arguments[0];
  assert.ok(argument && ts.isObjectLiteralExpression(argument), "findMany 参数必须是对象");
  return { call, query: argument };
}

function searchSelect(source: ts.SourceFile, query: ts.ObjectLiteralExpression) {
  const select = propertyOf(query, "select");
  assert.ok(select, "搜索查询缺少 select");
  if (ts.isIdentifier(select)) return variableObject(source, select.text);
  assert.ok(ts.isObjectLiteralExpression(select), "搜索 select 必须是对象或变量");
  return select;
}

const logsSource = parse("src/lib/log-queries/search-query.ts");
const pageSource = parse("src/app/logs/page.tsx");
const searchBody = functionBody(logsSource, "searchLogsLimited");
const facetsBody = functionBody(parse("src/lib/log-queries/facet-query.ts"), "getLogFacets");
const boardBody = functionBody(pageSource, "LogBoard");

test("搜索首屏 Prisma 调用总数锁定为 3：搜索 2 + facets 1 + 页面直查 0", () => {
  const total =
    prismaCalls(searchBody).length +
    prismaCalls(facetsBody).length +
    prismaCalls(boardBody).length;
  assert.equal(total, 3, `当前搜索首屏共 ${total} 次 Prisma 调用，预算为 3`);
});

test("searchLogsLimited 保持标签命中与主查询两次调用", () => {
  const calls = prismaCalls(searchBody);
  assert.equal(calls.filter((call) => callName(call) === "db.$queryRaw").length, 1);
  assert.equal(calls.filter((call) => callName(call) === "db.trace.findMany").length, 1);
});

test("正文只在搜索 DAL 查询并生成 BEFORE/AFTER 片段", () => {
  const { query } = findManyQuery(logsSource, searchBody);
  const fields = fieldNames(searchSelect(logsSource, query));
  assert.ok(fields.includes("beforeContent"), "搜索主查询必须取 beforeContent");
  assert.ok(fields.includes("afterContent"), "搜索主查询必须取 afterContent");

  const snippetsInDal = collect(searchBody, ts.isCallExpression).filter(
    (call) => callName(call) === "extractSnippet",
  );
  const snippetsInPage = collect(pageSource, ts.isCallExpression).filter(
    (call) => callName(call) === "extractSnippet",
  );
  assert.equal(snippetsInDal.length, 2, "DAL 必须分别生成 BEFORE/AFTER 片段");
  assert.equal(snippetsInPage.length, 0, "页面不得再次截取正文片段");
});

test("搜索召回、标签子串、排序与游标分页契约保持不变", () => {
  const { call, query } = findManyQuery(logsSource, searchBody);
  const rawCall = collect(searchBody, ts.isCallExpression).find(
    (item) => callName(item) === "db.$queryRaw",
  );
  assert.ok(rawCall, "标签子串搜索缺少原生 SQL");
  const sql = rawCall.arguments[0]?.getText(logsSource) ?? "";
  assert.match(sql, /array_to_string\("tags", ' '\) ILIKE/);
  assert.match(sql, /\$\{pattern\}/);

  const or = collect(query, ts.isPropertyAssignment).find(
    (property) => property.name.getText(logsSource) === "OR",
  )?.initializer;
  assert.ok(or, "搜索缺少 OR 召回条件");
  const branches = objectLiterals(or).map((branch) => fieldNames(branch));
  assert.deepEqual(branches, [["title"], ["beforeContent"], ["afterContent"], ["id"]]);

  const titleBranch = objectLiterals(or)[0];
  const contains = propertyOf(titleBranch, "title");
  assert.ok(contains && ts.isObjectLiteralExpression(contains));
  assert.equal(propertyOf(contains, "contains")?.getText(logsSource), "q");
  assert.equal(propertyOf(contains, "mode")?.getText(logsSource), '"insensitive"');

  assert.equal(propertyOf(query, "orderBy")?.getText(logsSource), "logOrderBy(params.sort)");
  assert.equal(propertyOf(query, "take")?.getText(logsSource), "take + 1");
  const cursorSpread = query.properties.find(
    (property): property is ts.SpreadAssignment => ts.isSpreadAssignment(property),
  );
  assert.match(cursorSpread?.expression.getText(logsSource) ?? "", /cursor:\s*\{\s*id:\s*params\.cursor\s*\}/);
  assert.match(cursorSpread?.expression.getText(logsSource) ?? "", /skip:\s*1/);
  assert.equal(call.arguments.length, 1);
});

test("LogSnippets 仍由独立 Suspense 边界包裹", () => {
  const boundaries = collect(pageSource, ts.isJsxElement).filter((element) => {
    if (element.openingElement.tagName.getText(pageSource) !== "Suspense") return false;
    return element.children.some(
      (child) => ts.isJsxSelfClosingElement(child) && child.tagName.getText(pageSource) === "LogSnippets",
    );
  });
  assert.equal(boundaries.length, 1, "搜索片段必须保留一个独立 Suspense 边界");
});

test("/api/search 对外日志字段仍严格为 title/slug/handle/project", () => {
  const source = parse("src/app/api/search/route.ts");
  const getBody = functionBody(source, "GET");
  const logsProperty = collect(getBody, ts.isPropertyAssignment).find(
    (property) => property.name.getText(source) === "logs",
  );
  assert.ok(logsProperty, "/api/search 缺少 logs 映射");
  const mapCall = logsProperty.initializer;
  assert.ok(ts.isCallExpression(mapCall), "logs 必须由 items.map 生成");
  assert.equal(mapCall.expression.getText(source), "logPage.items.map");
  const mapper = mapCall.arguments[0];
  assert.ok(mapper && ts.isArrowFunction(mapper), "logs 映射缺少回调");
  let mapped = mapper.body;
  while (ts.isParenthesizedExpression(mapped)) mapped = mapped.expression;
  assert.ok(ts.isObjectLiteralExpression(mapped), "logs 映射必须显式挑选字段");
  assert.deepEqual(fieldNames(mapped), ["handle", "project", "slug", "title"]);
});

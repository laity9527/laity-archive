/**
 * 文件：tests/cache-control.test.ts
 * 描述：BT-07/BT-09 响应头 AST 回归：锁定四个 feed 与 stats-overview 各返回分支的 no-store
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建（8 条分支级 Cache-Control 断言）
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

type ResponseCall = {
  callee: string;
  status: number;
  init: ts.ObjectLiteralExpression | undefined;
};

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    fs.readFileSync(path.join(process.cwd(), file), "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
}

function propertyOf(object: ts.ObjectLiteralExpression | undefined, name: string): ts.Expression | undefined {
  for (const property of object?.properties ?? []) {
    if (!ts.isPropertyAssignment(property)) continue;
    if (ts.isIdentifier(property.name) && property.name.text === name) return property.initializer;
    if (ts.isStringLiteral(property.name) && property.name.text === name) return property.initializer;
  }
  return undefined;
}

function responseCalls(file: string): ResponseCall[] {
  const source = parse(file);
  const get = source.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === "GET",
  );
  assert.ok(get?.body, `${file} 缺少 GET 函数体`);

  const calls: ResponseCall[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isReturnStatement(node) && node.expression) {
      const expression = node.expression;
      let callee: string | undefined;
      let init: ts.Expression | undefined;

      if (ts.isNewExpression(expression) && expression.expression.getText(source) === "Response") {
        callee = "Response";
        init = expression.arguments?.[1];
      } else if (
        ts.isCallExpression(expression) &&
        ts.isPropertyAccessExpression(expression.expression) &&
        expression.expression.expression.getText(source) === "NextResponse" &&
        expression.expression.name.text === "json"
      ) {
        callee = "NextResponse.json";
        init = expression.arguments[1];
      }

      if (callee) {
        const object = init && ts.isObjectLiteralExpression(init) ? init : undefined;
        const status = propertyOf(object, "status");
        calls.push({
          callee,
          status: status && ts.isNumericLiteral(status) ? Number(status.text) : 200,
          init: object,
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(get.body);
  return calls;
}

function assertNoStore(file: string, status: number, callee: string) {
  const matches = responseCalls(file).filter((call) => call.status === status && call.callee === callee);
  assert.equal(matches.length, 1, `${file} 应恰有一个 ${status} ${callee} 返回，实际 ${matches.length} 个`);

  const headers = propertyOf(matches[0].init, "headers");
  const object = headers && ts.isObjectLiteralExpression(headers) ? headers : undefined;
  const value = propertyOf(object, "Cache-Control");
  assert.ok(value && ts.isStringLiteral(value), `${file} ${status} 响应缺少 Cache-Control 头`);
  assert.equal(value.text, "no-store", `${file} ${status} 响应 Cache-Control 必须为 no-store`);
}

test("全站 RSS feed 200 响应禁用缓存", () => {
  assertNoStore("src/app/feed.xml/route.ts", 200, "Response");
});

test("全站 JSON Feed 200 响应禁用缓存", () => {
  assertNoStore("src/app/feed.json/route.ts", 200, "Response");
});

test("标签 RSS feed 200 响应禁用缓存", () => {
  assertNoStore("src/app/tags/[tag]/feed.xml/route.ts", 200, "Response");
});

test("标签 JSON Feed 200 响应禁用缓存", () => {
  assertNoStore("src/app/tags/[tag]/feed.json/route.ts", 200, "Response");
});

test("标签 RSS feed 404 响应禁用缓存", () => {
  assertNoStore("src/app/tags/[tag]/feed.xml/route.ts", 404, "Response");
});

test("标签 JSON Feed 404 响应禁用缓存", () => {
  assertNoStore("src/app/tags/[tag]/feed.json/route.ts", 404, "Response");
});

test("stats-overview 200 成功响应禁用缓存", () => {
  assertNoStore("src/app/api/stats/overview/route.ts", 200, "NextResponse.json");
});

test("stats-overview 401 鉴权拒绝响应禁用缓存", () => {
  assertNoStore("src/app/api/stats/overview/route.ts", 401, "NextResponse.json");
});

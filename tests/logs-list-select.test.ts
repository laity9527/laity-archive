/**
 * 文件：tests/logs-list-select.test.ts
 * 描述：日志列表与搜索 API 的最小字段契约，防止无用字段重新进入 RSC/JSON 载荷
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 初始创建（BT-01 列表 select 精确字段回归）
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

function parseLogsSource() {
  const file = path.join(process.cwd(), "src/lib/log-queries/list-query.ts");
  return ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
}

function variableObject(source: ts.SourceFile, name: string) {
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || declaration.name.text !== name) continue;
      let initializer = declaration.initializer;
      while (initializer && ts.isAsExpression(initializer)) initializer = initializer.expression;
      assert.ok(initializer && ts.isObjectLiteralExpression(initializer));
      return initializer;
    }
  }
  assert.fail(`缺少变量 ${name}`);
}

function propertyObject(object: ts.ObjectLiteralExpression, name: string) {
  const property = object.properties.find(
    (item): item is ts.PropertyAssignment =>
      ts.isPropertyAssignment(item) &&
      ((ts.isIdentifier(item.name) && item.name.text === name) ||
        (ts.isStringLiteral(item.name) && item.name.text === name)),
  );
  assert.ok(property, `缺少属性 ${name}`);
  assert.ok(ts.isObjectLiteralExpression(property.initializer), `${name} 必须是对象`);
  return property.initializer;
}

function fieldNames(object: ts.ObjectLiteralExpression) {
  return object.properties.flatMap((property) => {
    if (!ts.isPropertyAssignment(property)) return [];
    if (!ts.isIdentifier(property.name) && !ts.isStringLiteral(property.name)) return [];
    return [property.name.text];
  }).sort();
}

function trueFields(object: ts.ObjectLiteralExpression) {
  return object.properties.flatMap((property) => {
    if (!ts.isPropertyAssignment(property)) return [];
    if (!ts.isIdentifier(property.name) && !ts.isStringLiteral(property.name)) return [];
    if (property.initializer.kind !== ts.SyntaxKind.TrueKeyword) return [];
    return [property.name.text];
  }).sort();
}

test("日志列表与搜索 API 只返回实际消费的字段", () => {
  const select = variableObject(parseLogsSource(), "logListSelect");
  assert.deepEqual(fieldNames(select), [
    "afterDate",
    "beforeDate",
    "id",
    "lessonLearned",
    "project",
    "slug",
    "tags",
    "title",
    "user",
  ]);
  assert.deepEqual(trueFields(propertyObject(propertyObject(select, "project"), "select")), ["name"]);
  assert.deepEqual(trueFields(propertyObject(propertyObject(select, "user"), "select")), ["handle"]);
});

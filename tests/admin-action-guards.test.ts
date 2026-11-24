/**
 * 文件：tests/admin-action-guards.test.ts
 * 描述：后台鉴权结构回归：Server Action 首行会话校验、后台页面/API 显式会话校验
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建（权限收口 P3）
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const ROOT = process.cwd();

function collectFiles(dir: string, predicate: (file: string) => boolean): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(full, predicate));
    } else if (predicate(full)) {
      files.push(full);
    }
  }
  return files;
}

function parse(file: string) {
  return ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
}

function isRequireAdminSessionCall(node: ts.Expression | undefined): boolean {
  return Boolean(
    node &&
      ts.isCallExpression(node) &&
      node.expression.getText() === "requireAdminSession",
  );
}

function isFirstGuard(statement: ts.Statement | undefined): boolean {
  if (!statement || !ts.isVariableStatement(statement)) return false;
  const declaration = statement.declarationList.declarations[0];
  return Boolean(
    declaration &&
      declaration.initializer &&
      ts.isAwaitExpression(declaration.initializer) &&
      isRequireAdminSessionCall(declaration.initializer.expression),
  );
}

test("所有 Server Action 的第一条语句都是 requireAdminSession", () => {
  const files = [
    ...collectFiles(path.join(ROOT, "src/app/admin"), (file) => file.endsWith(".ts")),
    ...collectFiles(path.join(ROOT, "src/lib"), (file) => file.endsWith(".ts")),
  ].filter((file) => fs.readFileSync(file, "utf8").includes('"use server"'));

  let actionCount = 0;
  for (const file of files) {
    const source = parse(file);
    for (const statement of source.statements) {
      if (
        ts.isFunctionDeclaration(statement) &&
        statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
        statement.body
      ) {
        actionCount += 1;
        assert.equal(
          isFirstGuard(statement.body.statements[0]),
          true,
          `${path.relative(ROOT, file)}:${statement.name?.text ?? "<anonymous>"} 必须在首行校验会话`,
        );
      }
    }
  }

  assert.ok(actionCount >= 34, `Server Action 扫描数量异常：${actionCount}`);
});

test("所有后台页面、后台 route handler 与统计 API 都显式调用 requireAdminSession", () => {
  const files = [
    ...collectFiles(path.join(ROOT, "src/app/admin"), (file) =>
      file.endsWith("/page.tsx") || file.endsWith("/route.ts"),
    ),
    path.join(ROOT, "src/app/api/stats/overview/route.ts"),
  ];

  for (const file of files) {
    const source = parse(file);
    let guarded = false;
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && node.expression.getText() === "requireAdminSession") {
        guarded = true;
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    assert.equal(guarded, true, `${path.relative(ROOT, file)} 缺少显式会话校验`);
  }
});

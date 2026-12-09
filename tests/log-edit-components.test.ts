/**
 * 文件：tests/log-edit-components.test.ts
 * 描述：日志编辑页组件拆分结构基线：锁定字段、ARIA、动作、回执、标题、关键样式与查询顺序
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 初始创建；拆分前在原页面跑通，拆分后跨页面与 LogEdit 组件采集
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-08: V21 错误态标题接入 AdminPageHeader，标题断言改为「正常页 h1 + 错误态组件」双契约
 * - 2026-12-09: V35 页头全站统一（负责人点名）——h1 className 断言同步为 font-sans text-xl text-ink 新契约。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const ROOT = process.cwd();
const PAGE_FILE = "src/app/admin/logs/[id]/edit/page.tsx";
const COMPONENT_DIR = "src/components/admin";
const componentFiles = fs
  .readdirSync(path.join(ROOT, COMPONENT_DIR))
  .filter((file) => /^LogEdit.*\.tsx$/.test(file))
  .sort()
  .map((file) => `${COMPONENT_DIR}/${file}`);
const sourceFiles = [PAGE_FILE, ...componentFiles].map((file) => parse(file));

type JsxOpening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    fs.readFileSync(path.join(ROOT, file), "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}

function normalized(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function attributeText(node: JsxOpening, name: string): string | undefined {
  const attribute = node.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
  if (!attribute?.initializer) return undefined;
  if (ts.isStringLiteral(attribute.initializer)) return attribute.initializer.text;
  if (ts.isJsxExpression(attribute.initializer) && attribute.initializer.expression) {
    return normalized(attribute.initializer.expression.getText());
  }
  return undefined;
}

function hasAttribute(node: JsxOpening, name: string): boolean {
  return node.attributes.properties.some(
    (property) => ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

function openings(source: ts.SourceFile): JsxOpening[] {
  const result: JsxOpening[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) result.push(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return result;
}

function allOpenings(): JsxOpening[] {
  return sourceFiles.flatMap(openings);
}

function elements(tagName: string): JsxOpening[] {
  return allOpenings().filter((node) => node.tagName.getText() === tagName);
}

function onlyElement<T>(nodes: T[], message: string): T {
  assert.equal(nodes.length, 1, `${message}：期望 1 个，实际 ${nodes.length} 个`);
  return nodes[0];
}

function jsxText(node: ts.JsxElement): string {
  return normalized(node.getText().replace(/<[^>]*>/g, ""));
}

function callName(expression: ts.LeftHandSideExpression): string {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return expression.getText();
}

test("编辑页保留鉴权、connection、查询与数据计算顺序", () => {
  const page = sourceFiles[0];
  const pageText = page.getFullText();
  const pageFunction = page.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === "EditLogPage",
  );
  assert.ok(pageFunction?.body, "编辑页缺少 EditLogPage 函数体");

  const calls: { name: string; index: number }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      calls.push({ name: callName(node.expression), index: node.getStart(page) });
    }
    ts.forEachChild(node, visit);
  };
  visit(pageFunction.body);

  const ordered = [
    "connection",
    "requireAdminSession",
    "getAdminLogById",
    "listProjects",
    "listSeriesNames",
    "countActivePreviewTokens",
  ];
  let previous = -1;
  for (const name of ordered) {
    const call = calls.find((item) => item.name === name);
    assert.ok(call, `编辑页缺少 ${name} 调用`);
    assert.ok(call.index > previous, `${name} 调用顺序发生变化`);
    previous = call.index;
  }

  assert.match(pageText, /await params/);
  assert.match(pageText, /await searchParams/);
  assert.match(pageText, /getAdminLogById\(id, session\.userId\)/);
  assert.match(pageText, /const hasReceipt = Boolean\(/);
  assert.match(pageText, /scanSensitive\(/);
  assert.match(pageText, /parsePublishedSnapshot\(/);
  assert.match(pageText, /computeContentHash\(/);
});

test("编辑页总字段 name 集合与隐藏 id 数量不漂移", () => {
  const expectedCounts: Record<string, number> = {
    id: 5,
    sensitiveConfirmed: 1,
    title: 1,
    slug: 1,
    projectId: 1,
    tags: 1,
    series: 1,
    beforeDate: 1,
    afterDate: 1,
    lessonLearned: 1,
    verdict: 1,
    verdictNote: 1,
    scopeMd: 1,
    riskMd: 1,
    rollbackMd: 1,
    impactMd: 1,
    confirmSlug: 1,
  };
  const actualCounts: Record<string, number> = {};
  for (const node of allOpenings()) {
    const name = attributeText(node, "name");
    if (name) actualCounts[name] = (actualCounts[name] ?? 0) + 1;
  }
  assert.deepEqual(actualCounts, expectedCounts);
});

test("字段级 aria-invalid 与 aria-describedby 始终成对且指向 form-error", () => {
  const expectedFields = [
    "title",
    "slug",
    "tags",
    "series",
    "lessonLearned",
    "verdict",
    "verdictNote",
    "scopeMd",
    "riskMd",
    "rollbackMd",
    "impactMd",
  ];
  const invalidFields: string[] = [];

  for (const node of allOpenings()) {
    const hasInvalid = hasAttribute(node, "aria-invalid");
    const hasDescribedBy = hasAttribute(node, "aria-describedby");
    assert.equal(
      hasInvalid,
      hasDescribedBy,
      `${node.tagName.getText()} 的 aria-invalid/aria-describedby 不配对`,
    );
    if (!hasInvalid) continue;

    const name = attributeText(node, "name");
    assert.ok(name, "带字段错误 ARIA 的控件缺少 name");
    invalidFields.push(name);
    assert.equal(attributeText(node, "aria-invalid"), `bad("${name}") || undefined`);
    assert.equal(
      attributeText(node, "aria-describedby"),
      `bad("${name}") ? "form-error" : undefined`,
    );
  }

  assert.deepEqual([...invalidFields].sort(), [...expectedFields].sort());
  const errorPanels = allOpenings().filter(
    (node) => attributeText(node, "id") === "form-error",
  );
  const errorPanel = onlyElement(errorPanels, "form-error 错误容器");
  assert.equal(attributeText(errorPanel, "role"), "alert");

  const confirmation = onlyElement(
    allOpenings().filter((node) => attributeText(node, "name") === "confirmSlug"),
    "删除确认输入框",
  );
  assert.equal(
    attributeText(confirmation, "aria-label"),
    "`删除确认：原样输入这条实践的标识 ${log.slug}`",
  );
});

test("四个写动作与两个预览动作保持原绑定且各出现一次", () => {
  const formActions = elements("form")
    .map((node) => attributeText(node, "action"))
    .filter((value): value is string => Boolean(value));
  const buttonActions = elements("SubmitButton")
    .map((node) => attributeText(node, "formAction"))
    .filter((value): value is string => Boolean(value));

  assert.deepEqual(
    [...formActions].sort(),
    [
      "createPreviewLinkAction",
      "deleteLogAction",
      "revokePreviewLinksAction",
      "saveLogAction",
      "unpublishLogAction",
    ].sort(),
  );
  assert.deepEqual(buttonActions, ["publishLogAction"]);

  const mainForm = onlyElement(
    elements("form").filter((node) => attributeText(node, "id") === "log-edit-form"),
    "主编辑表单",
  );
  assert.equal(attributeText(mainForm, "action"), "saveLogAction");
});

test("hasReceipt 仍按四项回执条件计算并切换完整回执与普通发布提示", () => {
  const page = sourceFiles[0];
  let declaration: ts.VariableDeclaration | undefined;
  const visit = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "hasReceipt"
    ) {
      declaration = node;
    }
    ts.forEachChild(node, visit);
  };
  visit(page);
  assert.ok(declaration?.initializer, "编辑页缺少 hasReceipt 计算");
  assert.equal(
    normalized(declaration.initializer.getText()),
    "Boolean(published && receiptHash && receiptAt && receiptHits !== undefined)",
  );

  const receiptBranches: ts.ConditionalExpression[] = [];
  for (const source of sourceFiles) {
    const visit = (node: ts.Node) => {
      if (
        ts.isConditionalExpression(node) &&
        normalized(node.condition.getText()) === "hasReceipt"
      ) {
        receiptBranches.push(node);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  const branch = onlyElement(receiptBranches, "hasReceipt 展示分支");
  const receipt = normalized(branch.whenTrue.getText());
  const fallback = normalized(branch.whenFalse.getText());
  assert.match(receipt, /role="status"/);
  assert.match(receipt, /PUBLISH RECEIPT/);
  assert.match(receipt, /Number\(receiptHits \?\? 0\)/);
  assert.match(receipt, /receiptHash/);
  assert.match(receipt, /receiptAt/);
  assert.match(fallback, /已发布，前台可见/);
});

test("编辑页两个 DOM 标题与关键表单样式保持同源口径", () => {
  const headings = sourceFiles.flatMap((source) =>
    openings(source)
      .filter((node) => node.tagName.getText() === "h1")
      .map((node) => node.parent)
      .filter((parent): parent is ts.JsxElement => Boolean(parent && ts.isJsxElement(parent))),
  );
  assert.equal(headings.length, 1, "正常页保留 1 个 h1；错误态已改走 AdminPageHeader");
  for (const heading of headings) {
    assert.equal(jsxText(heading), "编辑实践");
    assert.equal(
      attributeText(
        onlyElement(
          heading.openingElement ? [heading.openingElement] : [],
          "h1 起始元素",
        ),
        "className",
      ),
      "font-sans text-xl font-medium tracking-tight text-ink",
    );
  }
  const errorHeader = openings(sourceFiles[0]).filter(
    (node) => node.tagName.getText() === "AdminPageHeader",
  );
  assert.equal(errorHeader.length, 1, "错误态标题应接入 AdminPageHeader");
  assert.match(
    errorHeader[0].getText(),
    /title="编辑实践"/,
    "错误态页头标题应为「编辑实践」",
  );

  const mainForm = onlyElement(
    elements("form").filter((node) => attributeText(node, "id") === "log-edit-form"),
    "主编辑表单",
  );
  assert.equal(
    attributeText(mainForm, "className"),
    "mt-10 grid gap-6 md:grid-cols-2",
  );

  const stickyBar = onlyElement(
    elements("div").filter(
      (node) =>
        attributeText(node, "className") ===
        "sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-hairline bg-paper/95 px-1 py-3 md:col-span-2",
    ),
    "粘性操作条",
  );
  assert.ok(stickyBar);

  const publishButton = onlyElement(
    elements("SubmitButton").filter((node) => attributeText(node, "label") === "保存并发布"),
    "保存并发布按钮",
  );
  assert.equal(
    attributeText(publishButton, "className"),
    "border border-ink px-4 py-2 font-sans text-xs text-ink disabled:text-ink-soft",
  );
  assert.equal(attributeText(publishButton, "pendingLabel"), "发布中…");
  assert.equal(attributeText(publishButton, "formAction"), "publishLogAction");

  const sensitiveConfirmation = onlyElement(
    allOpenings().filter((node) => attributeText(node, "name") === "sensitiveConfirmed"),
    "敏感命中确认框",
  );
  assert.equal(attributeText(sensitiveConfirmation, "type"), "checkbox");
  assert.equal(attributeText(sensitiveConfirmation, "className"), "border border-ink");

  const hitPanel = onlyElement(
    elements("div").filter(
      (node) => attributeText(node, "className") === "md:col-span-2 border border-ink px-4 py-3",
    ),
    "敏感命中面板",
  );
  assert.ok(hitPanel);

  const unpublishForm = onlyElement(
    elements("form").filter((node) => attributeText(node, "action") === "unpublishLogAction"),
    "下架表单",
  );
  assert.equal(
    attributeText(unpublishForm, "className"),
    "mt-8 border-t border-hairline pt-6",
  );
  const deleteForm = onlyElement(
    elements("form").filter((node) => attributeText(node, "action") === "deleteLogAction"),
    "彻底删除表单",
  );
  assert.equal(
    attributeText(deleteForm, "className"),
    "mt-6 border-t border-hairline pt-6",
  );

  const deleteButton = onlyElement(
    elements("SubmitButton").filter((node) => attributeText(node, "label") === "彻底删除"),
    "彻底删除按钮",
  );
  assert.equal(
    attributeText(deleteButton, "confirmMessage"),
    "确认要彻底删除吗？此操作不可恢复。",
  );
  assert.equal(
    attributeText(deleteButton, "className"),
    "border border-ink px-4 py-2 font-mono text-[11px] tracking-[0.2em] text-ink disabled:text-ink-soft",
  );
});

test("LogEdit 提取文件是带仓库文件头的服务端组件且不承载查询鉴权", () => {
  for (const file of componentFiles) {
    const source = sourceFiles.find((item) => item.fileName.endsWith(file));
    assert.ok(source, `缺少 ${file} 的解析结果`);
    const text = source.getFullText();
    assert.doesNotMatch(text, /["']use client["']/, `${file} 不应成为 Client Component`);
    assert.match(text, /文件：src\/components\/admin\/LogEdit/);
    assert.match(text, /描述：/);
    assert.match(text, /作者：张磊/);
    assert.match(text, /创建日期：2026-11-30/);
    assert.match(text, /修改记录：\s*\n\s*\* - 2026-11-30:/);
    assert.doesNotMatch(
      text,
      /await\s+(?:requireAdminSession|connection|getAdminLogById|listProjects|listSeriesNames|countActivePreviewTokens)\s*\(/,
      `${file} 不应承载鉴权或数据查询`,
    );
  }

  for (const source of sourceFiles) {
    const text = source.getFullText();
    assert.doesNotMatch(text, /rounded-(?!none)/);
    assert.doesNotMatch(text, /shadow-(?!none)/);
    assert.doesNotMatch(text, /bg-gradient/);
    assert.doesNotMatch(text, /from\s+["'][^"']*(?:lucide|heroicons|react-icons)/);
  }
});

/**
 * 文件：tests/admin-list-form-standard.test.ts
 * 描述：批次3 契约——列表状态语义色点（明暗实算对比度）、已选条件 chip 可逐个清除、
 *       密度切换走 URL 参数、表单公共字段统一必填标记与错误定位。纯源码断言，不连数据库。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（批次3 列表与表单标准化）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const css = read("src/app/admin-ui.css");
const logs = read("src/app/admin/logs/page.tsx");
const fields = read("src/components/admin/AdminFormFields.tsx");
const projects = read("src/app/admin/projects/page.tsx");
const globals = read("src/app/globals.css");

function luminance(hex: string): number {
  const channels = hex.replace("#", "").match(/../g)!.map((v) => parseInt(v, 16) / 255);
  const [r, g, b] = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test("状态色只在 admin-ui.css 定义，明暗各一组且实算对比度≥4.5:1", () => {
  const light = css.match(/:root \{ --status-published: (#[0-9a-f]{6}); --status-draft: (#[0-9a-f]{6}); \}/i);
  const dark = css.match(/html\[data-theme="dark"\] \{ --status-published: (#[0-9a-f]{6}); --status-draft: (#[0-9a-f]{6}); \}/i);
  assert.ok(light, "亮色状态令牌应存在");
  assert.ok(dark, "暗色状态令牌应存在");
  assert.ok(ratio(light[1], "#f4f1ec") >= 4.5);
  assert.ok(ratio(light[2], "#f4f1ec") >= 4.5);
  assert.ok(ratio(dark[1], "#141311") >= 4.5);
  assert.ok(ratio(dark[2], "#141311") >= 4.5);
  assert.doesNotMatch(globals, /--status-published|--status-draft/);
});

test("状态色仅用于色点，不进按钮边框", () => {
  const uses = [...css.matchAll(/^.*--status-(?:published|draft).*$/gm)].map((m) => m[0]);
  assert.equal(uses.filter((line) => line.includes("color:var(--status-")) .length, 2);
  assert.ok(uses.every((line) => !line.includes("border")));
});

test("列表状态为色点加文字双线索", () => {
  assert.match(logs, /admin-status-dot--\$\{log\.isPublished \? "published" : "draft"\}/);
  assert.match(logs, /\{log\.isPublished \? "已发布" : "草稿"\}/);
  assert.match(logs, /aria-hidden/);
});

test("已选条件 chip 可逐条清除并保留其余参数", () => {
  for (const label of ["清除状态筛选", "清除标题筛选", "清除项目筛选", "清除全部筛选"]) {
    assert.match(logs, new RegExp(`aria-label="${label}"`));
  }
  assert.match(logs, /href=\{listHref\(\{ q, project, sort, density \}\)\}/);
  assert.match(logs, /href=\{listHref\(\{ status, project, sort, density \}\)\}/);
  assert.match(logs, /href=\{listHref\(\{ status, q, sort, density \}\)\}/);
});

test("密度切换走 URL 参数，不接受客户端偏好写入", () => {
  assert.match(logs, /function parseDensity\(value: string \| undefined\): AdminLogDensity/);
  assert.match(logs, /query\.set\("density", params\.density\)/);
  assert.match(logs, /admin-density-compact/);
  assert.match(css, /\.admin-density-compact \.admin-table tbody td/);
  // 历史注释里有“排序不写 cookie”的说明；这里只查真实写入调用
  assert.doesNotMatch(logs, /window\.localStorage|document\.cookie/);
});

test("公共字段组件统一必填标记与错误定位", () => {
  assert.match(fields, /\{required \? <span className="ml-0\.5" aria-hidden="true">\*<\/span> : null\}/);
  assert.match(fields, /aria-invalid=\{invalid \|\| undefined\}/);
  assert.match(fields, /aria-describedby=\{invalid \? ERROR_ID : undefined\}/);
  assert.match(fields, /className="ui-input"/);
  assert.match(fields, /<select id=\{name\} name=\{name\}/);
});

test("项目页不再本地定义字段组件，四个内联表单已复用公共组件", () => {
  assert.doesNotMatch(projects, /function Field\(|function Select\(/);
  assert.match(projects, /from "@\/components\/admin\/AdminFormFields"/);
  for (const page of ["series", "topics", "services", "faqs"]) {
    const source = read(`src/app/admin/${page}/page.tsx`);
    assert.match(source, /from "@\/components\/admin\/AdminFormFields"/, page);
    assert.match(source, /<AdminField /, page);
  }
});

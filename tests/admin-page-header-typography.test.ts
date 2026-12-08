/**
 * 文件：tests/admin-page-header-typography.test.ts
 * 描述：批次2 步骤②契约——统一页头 h1 20px sans、四段结构不变、只改一个组件、全局字体令牌不动。
 *       纯源码结构断言，不连数据库、不引入新依赖。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（后台 IA 与外壳步骤②）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const header = read("src/components/admin/AdminPageHeader.tsx");
const globals = read("src/app/globals.css");

function headingClass(): string {
  const match = header.match(/<h1 className="([^"]+)">/);
  assert.ok(match, "统一页头应有一个 h1");
  return match[1];
}

test("统一页头标题为 20px sans", () => {
  assert.equal(
    headingClass(),
    "mt-2 font-sans text-xl font-medium tracking-tight text-ink",
  );
});

test("统一页头标题不再使用衬线 30px", () => {
  const className = headingClass();
  assert.doesNotMatch(className, /font-serif/);
  assert.doesNotMatch(className, /text-3xl/);
});

test("域标识、说明文字与动作区结构不变", () => {
  assert.match(header, /<p className="ui-kicker">\{domain\}<\/p>/);
  assert.match(
    header,
    /<p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">/,
  );
  assert.match(header, /\{actions \? \(/);
  assert.match(header, /flex w-full flex-wrap items-center gap-2 sm:w-auto/);
  assert.equal((header.match(/<h1 /g) ?? []).length, 1);
});

test("只改统一页头一处，专用富页头字阶保持原值", () => {
  assert.match(
    read("src/components/admin/LogEditHeader.tsx"),
    /<h1 className="text-3xl font-medium tracking-tight">/,
  );
});

test("全局字体令牌与前台口径未改", () => {
  assert.match(
    globals,
    /--font-sans: var\(--font-inter\), ui-sans-serif, system-ui, "Segoe UI", Arial,/,
  );
  assert.match(
    globals,
    /--font-serif: "Laity Serif SC", "Songti SC", "SimSun", serif;/,
  );
  assert.doesNotMatch(globals, /admin-page-header/);
});

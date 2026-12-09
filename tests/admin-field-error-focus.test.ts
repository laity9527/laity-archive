/**
 * 文件：tests/admin-field-error-focus.test.ts
 * 描述：T07 契约——提交失败后滚动聚焦出错字段：FieldErrorFocus 组件登记收录清单并被五个表单页
 *       挂载、五页 searchParams 类型含 field、错误高亮样式落位、动作层 field 回传未被削弱。
 *       纯源码断言，不连数据库。
 * 作者：张磊
 * 创建日期：2026-12-09
 * 修改记录：
 * - 2026-12-09: 初始创建（T07 解冻）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const component = read("src/components/admin/FieldErrorFocus.tsx");
const generator = read("tools/软著材料生成.mjs");
const css = read("src/app/admin-ui.css");
const fields = read("src/components/admin/AdminFormFields.tsx");

// 五个消费 field 的表单页 + 动作层四个回传点
const PAGES = ["projects", "series", "topics", "services", "settings"] as const;
const pageSource = Object.fromEntries(
  PAGES.map((page) => [page, read(`src/app/admin/${page}/page.tsx`)]),
) as Record<(typeof PAGES)[number], string>;

test("FieldErrorFocus 存在于软著收录清单 ③ 折走段", () => {
  assert.match(
    generator,
    /"src\/components\/admin\/FieldErrorFocus\.tsx"/,
    "收录清单应登记新组件，否则 assertComplete 拒绝出件",
  );
});

test("组件读 URL 的 error/field 且不依赖 useSearchParams（PPR 水合故障，沿用 Toast 先例）", () => {
  assert.match(component, /new URLSearchParams\(search\)\.get\("field"\)/);
  assert.match(component, /useSyncExternalStore/);
  assert.match(component, /scrollIntoView\(\{ behavior: "smooth", block: "center" \}\)/);
  assert.match(component, /focus\(\{ preventScroll: true \}\)/);
  assert.match(component, /return null;/);
  // 既有故障记录：useSearchParams 在 PPR 边界不水合，本组件与 Toast 同口径禁用
  //（只查代码引用，不查文件头说明文字）
  assert.doesNotMatch(component, /import \{[^}]*useSearchParams/);
  assert.doesNotMatch(component, /= useSearchParams\(/);
});

test("组件被五个表单页 import 并挂载", () => {
  for (const page of PAGES) {
    assert.match(pageSource[page], /import \{ FieldErrorFocus \} from "@\/components\/admin\/FieldErrorFocus"/, page);
    assert.match(pageSource[page], /<FieldErrorFocus/, page);
  }
});

test("五页 searchParams 类型都声明了 field", () => {
  for (const page of PAGES) {
    assert.match(
      pageSource[page],
      /field\?: string \| string\[\];/,
      `${page} 的 searchParams 类型应含 field`,
    );
  }
});

test("settings 页传可序列化的 idPrefix/fieldIdMap 映射裸字段名到真实元素 id", () => {
  assert.match(pageSource.settings, /idPrefix="cfg-"/);
  assert.match(pageSource.settings, /fieldIdMap=\{\{ name: "display-name" \}\}/);
  // 函数 prop 不能跨 RSC 边界：组件 props 必须是可序列化数据
  assert.doesNotMatch(component, /resolveId\?: \(field: string\) => string/);
});

test("错误高亮样式落位：aria-invalid 边框转错色，不新增色令牌", () => {
  assert.match(css, /\.ui-input\[aria-invalid="true"\] \{ border-color:#b4463a; \}/);
  // 不碰 globals.css 高敏感区：高亮只在本文件
  const globals = read("src/app/globals.css");
  assert.doesNotMatch(globals, /#b4463a[^\n]*aria-invalid/);
});

test("series/topics/services 三页字段错误标 aria-invalid 并归因到具体字段", () => {
  assert.match(pageSource.series, /invalid=\{bad\("name"\)\}/);
  assert.match(pageSource.series, /invalid=\{bad\("summary"\)\}/);
  assert.match(pageSource.topics, /invalid=\{bad\("name"\)\}/);
  assert.match(pageSource.topics, /invalid=\{bad\("description"\)\}/);
  assert.match(pageSource.services, /invalid=\{bad\("title"\)\}/);
  // body 是裸 textarea，id 与 aria 契约直接写在元素上
  assert.match(pageSource.services, /id="body"/);
  assert.match(pageSource.services, /aria-invalid=\{bad\("body"\) \|\| undefined\}/);
  assert.match(fields, /aria-invalid=\{invalid \|\| undefined\}/, "公共字段组件仍承担归因");
});

test("三页错误横幅补 id=\"form-error\" 供 aria-describedby 引用", () => {
  for (const page of ["series", "topics", "services"] as const) {
    assert.match(pageSource[page], /id="form-error"/, page);
  }
});

test("动作层 field 回传未被削弱：四处 redirect 携带 field 的代码仍在", () => {
  const expectations: Array<[string, RegExp]> = [
    ["src/app/admin/project-actions.ts", /&field=\$\{field\}/],
    ["src/app/admin/series-actions.ts", /&field=\$\{result\.field\}/],
    ["src/app/admin/topic-actions.ts", /&field=\$\{result\.field\}/],
    ["src/lib/service-actions.ts", /&field=\$\{result\.field\}/],
    ["src/app/admin/settings-actions.ts", /error=VAL_001&field=\$\{result\.field\}/],
    ["src/app/admin/settings-actions.ts", /error=VAL_001&field=name/],
  ];
  for (const [file, pattern] of expectations) {
    assert.match(read(file), pattern, file);
  }
});

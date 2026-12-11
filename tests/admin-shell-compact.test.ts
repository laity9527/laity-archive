/**
 * 文件：tests/admin-shell-compact.test.ts
 * 描述：批次2 步骤①契约——菜单项短标签、侧栏折叠偏好兼容旧 JSON、草稿徽标阈值、
 *       顶栏新建下拉按 content:write 过滤与独立 ARIA 状态。纯源码结构断言，不连数据库。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（后台 IA 与外壳步骤①）。
 * - 2026-12-10: 发布中心批次1——工作台组新增 /admin/publish，shortLabel 计数 16→17；
 *               新增其菜单注册与命令面板可命中的源码断言。
 * - 2026-12-11: 关于页编辑入口——内容管理组新增 /admin/about，shortLabel 计数 17→18；
 *               新增其注册、settings:write 权限与命令面板关键词断言。
*/
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const pages = read("src/lib/admin-pages.ts");
const nav = read("src/components/admin/AdminNav.tsx");
const topbar = read("src/components/admin/AdminTopbar.tsx");
const layout = read("src/app/admin/layout.tsx");
const css = read("src/app/admin-ui.css");

test("菜单项全部带 shortLabel，分组与顺序未变", () => {
  assert.match(pages, /shortLabel\?: string;/);
  const entries = pages.match(/shortLabel: "[^"]+"/g) ?? [];
  assert.equal(entries.length, 18, "5 组 17 项（含发布中心与关于页）+ 快捷入口 1 项应各有 shortLabel");
  // 折叠态缩写都不超过两字（AI 两个字符），避免 64px 侧栏溢出
  for (const entry of entries) {
    const value = entry.match(/"([^"]+)"/)?.[1] ?? "";
    assert.ok(value.length <= 2, `${entry} 超过两字`);
  }
  assert.match(pages, /id: "workbench"/);
  assert.match(pages, /id: "content"/);
  assert.match(pages, /id: "operation"/);
  assert.match(pages, /id: "insight"/);
  assert.match(pages, /id: "system"/);
});

test("发布中心入口注册在工作台组，全员可读且命令面板可命中", () => {
  // DEV-02：新增 /admin/publish 入口，shortLabel/keywords 齐备；
  // FR-07 要求 VIEWER 可只读查看，故不标 permission（写动作由批次2 按钮层按 content:write 隐藏）
  assert.match(pages, /href: "\/admin\/publish", label: "发布中心", shortLabel: "发布", exact: false/);
  assert.match(pages, /keywords: "上架 下架 待发布 可见性 快照 publish"/);
});

test("关于页入口注册在内容管理组，settings:write 可读且命令面板可命中", () => {
  assert.match(pages, /href: "\/admin\/about", label: "关于页", shortLabel: "关于", exact: false, permission: "settings:write"/);
  assert.match(pages, /keywords: "简介 个人资料 技术栈 页头 about"/);
});

test("侧栏折叠偏好沿用 v1 key，旧 JSON 缺字段按展开态读取", () => {
  assert.match(nav, /laity\.admin-nav-prefs\.v1/);
  assert.match(nav, /compact: boolean/);
  assert.match(nav, /compact: parsed\.compact === true/);
  assert.match(nav, /compact: false/);
  assert.match(nav, /md:w-\[64px\]/);
  assert.match(nav, /md:w-\[224px\]/);
  assert.match(nav, /aria-label=\{compact \? "展开侧栏" : "收起侧栏"\}/);
});

test("折叠态显示缩写，读屏与 title 仍用完整 label", () => {
  assert.match(nav, /admin-nav-short/);
  assert.match(nav, /title=\{item\.label\}/);
  assert.match(nav, /aria-label=\{showBadge \? `\$\{item\.label\}，\$\{draftCount\} 条草稿` : item\.label\}/);
  // CSS 里两个选择器合并声明，且源码为 CRLF
  assert.match(css, /\.admin-sidebar\.is-compact \.admin-nav-short,\s*\.admin-sidebar\.is-compact \.admin-brand-short \{ display: inline; \}/);
});

test("草稿徽标阈值：0 不显示、99 原样、100 收为 99+", () => {
  assert.match(nav, /if \(count <= 0\) return null;/);
  assert.match(nav, /return count >= 100 \? "99\+" : String\(count\);/);
  assert.match(nav, /item\.href === "\/admin\/logs" \? draftBadge : null/);
  // 徽标只标在实践项，不能做成分组标题徽标
  assert.doesNotMatch(nav, /group\.label.*admin-nav-badge/);
});

test("layout 复用概览聚合下传草稿数，并放宽内容区", () => {
  assert.match(layout, /getAdminOverview\(session\.userId\)/);
  assert.match(layout, /draftCount=\{draftCount\}/);
  assert.match(nav, /draftCount\?: number/);
  assert.match(layout, /max-w-\[1440px\]/);
  assert.doesNotMatch(layout, /max-w-\[1200px\]/);
});

test("顶栏新建下拉按 content:write 过滤，且独立于用户菜单 ARIA 状态", () => {
  assert.match(topbar, /const NEW_MENU_COUNT = 2;/);
  assert.match(topbar, /const canWrite = permissions\.includes\("content:write"\)/);
  assert.match(topbar, /\{canWrite \? \(/);
  assert.match(topbar, /aria-label="新建"/);
  assert.match(topbar, /onNewTriggerKeyDown/);
  assert.match(topbar, /onNewMenuKeyDown/);
  assert.match(topbar, /newActiveIndex === index \? 0 : -1/);
  // 两个下拉各自独立 ref / state，不共用 MENU_ITEM_COUNT
  assert.match(topbar, /const newMenuRef = useRef<HTMLDivElement>\(null\)/);
  assert.match(topbar, /const newTriggerRef = useRef<HTMLButtonElement>\(null\)/);
});

test("新建下拉只包含新建实践与导入 Markdown", () => {
  assert.match(topbar, /href: "\/admin\/logs\/new", label: "新建实践"/);
  assert.match(topbar, /href: "\/admin\/logs\/import", label: "导入 Markdown"/);
  // 不得夹带项目/系列/主题等需要上下文的新建
  assert.doesNotMatch(topbar, /NEW_ITEMS[\s\S]*?\/admin\/projects\/new/);
});

test("环境标识复用 NODE_ENV 口径，顶栏纯文字弱显示", () => {
  assert.equal((topbar.match(/NODE_ENV === "production" \? "生产" : "开发"/g) ?? []).length, 2);
  assert.match(topbar, /className="admin-env hidden font-sans text-\[11px\] text-ink-soft sm:inline"/);
  assert.match(css, /\.admin-env \{ letter-spacing: 0\.04em; opacity: 0\.8; \}/);
});

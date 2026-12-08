/**
 * 文件：tests/admin-kpi-drilldown.test.ts
 * 描述：批次4 收口契约——概览页与统计页 KPI 卡标签带「查看明细」下钻链接，
 *       URL 指向对应列表页与既有筛选参数；样式只在 admin-ui.css 定义、不新增色值；
 *       只读聚合口径与取数入口未改。纯源码断言，不连数据库。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（批次4 统计概览下钻收口）。
 * - 2026-12-08: T01 统计范围切换——统计页取数入口断言由 loadStats() 改为 loadStats(rangeDays)，
 *               断言意图（入口仍是 loadStats、未引入写动作）不变。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const overview = read("src/app/admin/page.tsx");
const stats = read("src/app/admin/stats/page.tsx");
const css = read("src/app/admin-ui.css");
const globals = read("src/app/globals.css");

/** 取出所有 href="..." 字面量 */
const hrefs = (source: string) => [...source.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

test("概览页四个 KPI 都带下钻链接，指向已有列表页与筛选参数", () => {
  // 概览页 URL 在 stats 数组字面量里，不是 JSX 属性
  const links = [...overview.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
  for (const href of [
    "/admin/projects",
    "/admin/logs?status=published",
    "/admin/logs?status=draft",
  ]) {
    assert.ok(links.includes(href), `概览页缺少下钻链接 ${href}`);
  }
  // 四个 KPI 卡：href 字段出现在 stats 数组里
  assert.match(overview, /label: "项目总数", value: projectCount, href: "\/admin\/projects"/);
  assert.match(overview, /label: "已发布", value: publishedCount, href: "\/admin\/logs\?status=published"/);
  assert.match(overview, /label: "草稿", value: draftCount, href: "\/admin\/logs\?status=draft"/);
  assert.match(overview, /label: "近 7 天发布", value: publishedThisWeek, href: "\/admin\/logs\?status=published"/);
  assert.match(overview, /<Link href=\{item\.href\} className="ui-stat-link" aria-label=\{`查看\$\{item\.label\}明细`\}>/);
});

test("统计页四个 KPI 都带下钻链接，筛选参数与目标页能力一致", () => {
  const links = hrefs(stats);
  for (const href of [
    "/admin/leads",
    "/admin/leads?status=NEW",
    "/admin/media",
    "/admin/logs?status=published",
  ]) {
    assert.ok(links.includes(href), `统计页缺少下钻链接 ${href}`);
  }
  // 每个链接都有可读名与 ui-stat-link 类
  assert.equal((stats.match(/className="ui-stat-link" aria-label=/g) ?? []).length, 4);
});

test("下钻只读不改取数：概览与统计口径入口保留", () => {
  assert.match(overview, /getAdminOverview\(session\.userId\)/);
  // T01 起统计页按范围取数，入口仍是 loadStats（只多一个 rangeDays 实参），未换成别的取数函数
  assert.match(stats, /loadStats\(rangeDays\)/);
  // 未引入写动作；保留原有未登录 redirect（stats 页既有鉴权），但不新增带筛选参数的重定向
  assert.doesNotMatch(overview, /revalidate/);
  assert.doesNotMatch(stats, /revalidate/);
  assert.doesNotMatch(stats, /redirect\("\/admin\/(leads|logs|media)/);
});

test("下钻样式只在 admin-ui.css，沿用既有令牌不新增色值", () => {
  assert.match(css, /\.ui-stat-link \{ color: inherit;[^}]*border-bottom: 1px dotted var\(--line-strong\)/);
  assert.match(css, /\.ui-stat-link:hover \{ color: var\(--foreground\); border-bottom-style: solid; \}/);
  assert.match(css, /\.ui-stat-link:focus-visible \{ outline: 2px solid var\(--accent\); outline-offset: 2px; \}/);
  // globals.css 高敏感区未新增下钻样式
  assert.doesNotMatch(globals, /\.ui-stat-link/);
});

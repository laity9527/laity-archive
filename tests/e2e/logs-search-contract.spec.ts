/**
 * 文件：tests/e2e/logs-search-contract.spec.ts
 * 描述：BT-05/BT-06 浏览器级搜索契约：页面召回与 /api/search 一致，正文片段仍高亮关键词
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 初始创建（DAL 片段下沉后的运行时对照）
 */
import { test, expect } from "@playwright/test";

test("日志搜索：页面召回、API 字段与正文高亮对拍一致", async ({ page }) => {
  const query = "首页";
  const response = await page.request.get(`/api/search?q=${encodeURIComponent(query)}`);
  expect(response.ok()).toBeTruthy();
  const data = await response.json();
  expect(data.logs.length).toBeGreaterThan(0);

  for (const log of data.logs) {
    expect(Object.keys(log).sort()).toEqual(["handle", "project", "slug", "title"]);
  }

  await page.goto(`/logs?q=${encodeURIComponent(query)}`);
  await expect(page.locator("main h2").first()).toBeVisible();

  const titles = await page.locator("main h2").allTextContents();
  expect(titles.length).toBeGreaterThanOrEqual(data.logs.length);
  expect(titles.slice(0, data.logs.length)).toEqual(
    data.logs.map((log: { title: string }) => log.title),
  );

  const hrefs = await page.locator("main h2 a").evaluateAll((links) =>
    links.map((link) => link.getAttribute("href")),
  );
  expect(hrefs.slice(0, data.logs.length)).toEqual(
    data.logs.map((log: { handle: string; slug: string }) => `/u/${log.handle}/logs/${log.slug}`),
  );

  const snippetRows = page.locator("main article p").filter({
    has: page.locator("span").filter({ hasText: /^(BEFORE|AFTER)$/ }),
  });
  expect(await snippetRows.count()).toBeGreaterThan(0);
  await expect(snippetRows.locator("mark").filter({ hasText: query }).first()).toBeVisible();
});

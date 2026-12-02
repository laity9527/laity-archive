/**
 * 文件：tests/e2e/logs-hall.spec.ts
 * 描述：日志大厅流式渲染、筛选/搜索与无障碍回归：首条日志独立揭示且业务语义不变
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 初始创建（BT-01 首条 H2 独立流式边界、默认结构、筛选/搜索与移动折叠回归）
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import { test, expect } from "@playwright/test";

test("日志大厅：首条 H2 与筛选栏、剩余日志使用独立流式边界", async ({ page }) => {
  await page.goto("/logs");
  await expect(page.locator("main h2").first()).toBeVisible();

  const titles = await page.locator("main h2").allTextContents();
  expect(titles.length).toBeGreaterThanOrEqual(2);

  const boundaries = await page.evaluate(async ({ firstTitle, secondTitle }) => {
    const response = await fetch("/logs", {
      headers: { "Accept-Encoding": "identity" },
    });
    if (!response.body) throw new Error("日志大厅响应没有可读流");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
    }
    html += decoder.decode();

    const document = new DOMParser().parseFromString(html, "text/html");
    const streamed = [...document.querySelectorAll<HTMLElement>('div[hidden][id^="S:"]')];
    const boundaryOf = (title: string) =>
      streamed.find((element) => element.textContent?.includes(title))?.id ?? null;

    return {
      first: boundaryOf(firstTitle),
      filter: streamed.find((element) => element.innerHTML.includes('aria-label="实践筛选"'))?.id ?? null,
      second: boundaryOf(secondTitle),
    };
  }, { firstTitle: titles[0], secondTitle: titles[1] });

  expect(typeof boundaries.first, "首条 H2 必须位于已揭示的流式边界").toBe("string");
  expect(typeof boundaries.filter, "筛选栏必须位于已揭示的流式边界").toBe("string");
  expect(typeof boundaries.second, "第二条 H2 必须位于已揭示的流式边界").toBe("string");
  expect(boundaries.first, "首条 H2 不应与筛选栏共用边界").not.toBe(boundaries.filter);
  expect(boundaries.first, "首条 H2 不应与剩余日志共用边界").not.toBe(boundaries.second);
});

test("日志大厅：默认结构、跳过链接与标题层级保持不变", async ({ page }) => {
  await page.goto("/logs");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("工程实践");
  await expect(page.locator("#main")).toBeVisible();

  await page.locator('a[href="#main"]').first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  const headings = page.locator("main h2");
  expect(await headings.count()).toBeGreaterThanOrEqual(2);
  await expect(headings.first()).toBeVisible();
  await expect(page.locator('nav[aria-label="实践筛选"]')).toHaveCount(2);
  await expect(page.locator('ul[class*="@container"] > li')).toHaveCount(await headings.count());
});

test("日志大厅：项目筛选、排序与激活摘要语义保持不变", async ({ page }) => {
  await page.goto("/logs");
  const desktopRail = page.locator('nav[aria-label="实践筛选"]').last();
  const projectLink = desktopRail.locator("ul").first().locator("li a").nth(1);
  const projectName = (await projectLink.locator("span").first().innerText()).trim();
  await projectLink.click();

  await expect(page).toHaveURL(/\/logs\?project=/);
  await expect(page.getByText(`项目：${projectName} ×`, { exact: true })).toBeVisible();
  await expect(desktopRail.getByRole("link", { name: new RegExp(projectName) })).toHaveAttribute("aria-current", "true");

  await page.getByRole("link", { name: "发布时间", exact: true }).click();
  await expect(page).toHaveURL(/sort=published/);
  await expect(page.getByRole("link", { name: "发布时间", exact: true })).toHaveAttribute("aria-current", "true");
});

test("日志大厅：搜索命中、搜索空态与清除出口保持不变", async ({ page }) => {
  await page.goto("/logs");
  const search = page.getByRole("searchbox", { name: "搜索实践" });
  await search.fill("首页");
  await page.getByRole("button", { name: "搜索 →", exact: true }).click();

  await expect(page).toHaveURL(/q=/);
  await expect(page.locator("main h2").first()).toBeVisible();
  await expect(page.getByText("关键词：首页 ×", { exact: true })).toBeVisible();

  await search.fill("BT01-不存在的搜索词");
  await page.getByRole("button", { name: "搜索 →", exact: true }).click();
  await expect(page.getByText("没有找到包含「", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "清除搜索，看全部实践 →", exact: true })).toBeVisible();
});

test("日志大厅：移动端筛选折叠仍可展开且阅读顺序不变", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 823 });
  await page.goto("/logs");
  await expect(page.locator("main h2").first()).toBeVisible();

  const disclosure = page.locator("details").filter({ hasText: "筛选" }).first();
  await expect(disclosure).not.toHaveAttribute("open", "");
  await disclosure.locator(":scope > summary").click();
  await expect(disclosure).toHaveAttribute("open", "");
  await expect(disclosure.locator('nav[aria-label="实践筛选"]')).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
});

/**
 * 文件：tests/e2e/error-boundary.spec.ts
 * 描述：BT-11 兜底页 E2E：根 404、RSC 渲染异常与根布局异常的文档壳、焦点、播报和异常信息隔离
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 初始创建（普通 404 走默认 dev；RSC/global-error 走独立故障注入配置）
 * - 2026-11-25: 播报断言限定在 main 内，排除 Next 路由播报器的空 role=alert 容器
 * - 2026-11-25: 根布局状态码按模式断言：dev 500；production PPR 已发壳时允许流式 200
 * - 2026-11-25: dev 根布局改用请求级断言避开 Fast Refresh 重载，DOM/焦点/播报由 production E2E 验证
 */
import { test, expect } from "@playwright/test";

const fault = process.env.BT11_FAULT;

async function expectFallbackContract(page: import("@playwright/test").Page) {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main#main")).toHaveAttribute("tabindex", "-1");
  await expect(page.locator("main#main").getByRole("alert")).toHaveCount(1);
  await expect(page.locator("main#main")).toBeFocused();
  await expect(page.getByRole("button", { name: "重试" })).toBeVisible();
  await expect(page.locator('main#main a[href="/"]')).toBeVisible();

  const mainText = await page.locator("main#main").innerText();
  expect(mainText).not.toMatch(/Prisma|Can't reach database|Invalid URL|TypeError|stack trace|node_modules/i);
}

test("根级不存在路由：404、no-store、两个内容出口与键盘跳到正文", async ({ page, request }) => {
  test.skip(fault === "rsc" || fault === "root-layout", "普通 404 只在正常 dev 环境运行");

  const response = await page.goto("/bt11-no-such-route");
  expect(response?.status()).toBe(404);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main#main")).toHaveAttribute("tabindex", "-1");
  await expect(page.locator("main#main a")).toHaveCount(2);
  await expect(page.locator('main#main a[href="/logs"]')).toBeVisible();
  await expect(page.locator('main#main a[href="/projects"]')).toBeVisible();
  await expect(page.locator('main#main a[href="/"]')).toHaveCount(0);

  await page.locator('a[href="#main"]').first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();

  const mainText = await page.locator("main#main").innerText();
  expect(mainText).not.toMatch(/TypeError|stack trace|node_modules/i);

  const head = await request.get("/bt11-no-such-route");
  expect(head.status()).toBe(404);
  expect(head.headers()["cache-control"]).toContain("no-store");
});

test("RSC 渲染异常：流式 200 下进入品牌 error，聚焦主区并播报", async ({ page }) => {
  test.skip(fault !== "rsc", "仅在 BT11_FAULT=rsc 的独立故障环境运行");

  const response = await page.goto("/logs");
  expect(response?.status()).toBe(200);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("这一页没能正常显示");
  await expectFallbackContract(page);
});

test("根布局异常：global-error 自含文档并提供恢复出口", async ({ page, request }) => {
  test.skip(fault !== "root-layout", "仅在 BT11_FAULT=root-layout 的独立故障环境运行");

  if (process.env.BT11_SERVER !== "prod") {
    const response = await request.get("/");
    expect(response.status()).toBe(500);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["content-type"]).toContain("text/html");
    return;
  }

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page).toHaveTitle("站点暂时无法显示");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("这一页没能正常显示");
  await expectFallbackContract(page);
});

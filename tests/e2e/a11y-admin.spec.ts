/**
 * 文件：tests/e2e/a11y-admin.spec.ts
 * 描述：后台页面无障碍回归用例骨架：复选框 Label in Name、preview/history/snapshot 标题层级、Toast 焦点交还
 * 作者：张磊
 * 创建日期：2026-11-23
 * 修改记录：
 * - 2026-11-23: 初始创建（质量加固 Phase A1）。覆盖 leads / faqs / services 内联复选框的
 *               aria-label（Label in Name），以及 logs preview / history / snapshot 的页级唯一 h1
 *               与文章标题 h2 层级、Toast 关闭后焦点交还 #main。骨架由本机 `npm run test:e2e` 实跑，
 *               AI 侧不执行浏览器
 * - 2026-12-08: V23 顶栏用户菜单键盘导航用例——↑↓ 移动焦点、Esc 关闭并归还触发按钮；
 *               登录助手兼容 STUDIO_TEST_LOGIN=1 的一键模式（本机 .env 与该用例骨架的账号表单假设不一致）。
 */
import { test, expect } from "@playwright/test";
import {
  cleanupE2E,
  seedFaq,
  seedLead,
  seedLogWithHistory,
  seedService,
} from "./fixtures";

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await cleanupE2E();
});

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  // 本机 .env 置了 STUDIO_TEST_LOGIN=1，登录页只渲染一键入口；兼容两种模式避免用例绑定环境
  const username = page.locator('input[name="username"]');
  if ((await username.count()) > 0) {
    await username.fill("admin");
    await page.locator('input[name="password"]').fill("e2e-pass-2026");
    await page.getByRole("button", { name: "本地登录" }).click();
  } else {
    await page.getByRole("button", { name: "一键进入后台" }).click();
  }
  await expect(page).toHaveURL(/\/admin/);
}

test("线索列表：确认删除复选框 aria-label 带线索名（Label in Name）", async ({ page }) => {
  const lead = await seedLead({
    name: "E2E 线索 a11y",
    email: "e2e@example.com",
    reqType: "开发",
    message: "a11y 骨架用例",
  });

  await login(page);
  await page.goto("/admin/leads");

  const checkbox = page.getByRole("checkbox", {
    name: `确认删除「${lead.name}」`,
  });
  await expect(checkbox).toBeVisible();
  // 读屏可访问名与可见文本一致：控件自身带可读名称，不依赖邻接 label 文本
  await expect(checkbox).toHaveAttribute("aria-label", `确认删除「${lead.name}」`);
});

test("FAQ：启用/确认两个复选框 aria-label 带问题名（Label in Name）", async ({ page }) => {
  const faq = await seedFaq({
    question: "E2E 问答 a11y",
    answer: "a11y 骨架用例回答",
  });

  await login(page);
  await page.goto("/admin/faqs");

  await expect(
    page.getByRole("checkbox", { name: `启用「${faq.question}」` }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: `确认删除「${faq.question}」` }),
  ).toBeVisible();
});

test("服务：启用/确认两个复选框 aria-label 带标题（Label in Name）", async ({ page }) => {
  const service = await seedService({
    title: "E2E 服务 a11y",
    summary: "a11y 骨架用例简介",
    body: "a11y 骨架用例正文",
  });

  await login(page);
  await page.goto("/admin/services");

  await expect(
    page.getByRole("checkbox", { name: `启用「${service.title}」` }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: `确认删除「${service.title}」` }),
  ).toBeVisible();
});

test("预览页：页级唯一 h1，文章标题为 h2（无跳级）", async ({ page }) => {
  const log = await seedLogWithHistory({
    title: "E2E 预览标题层级",
    before: "预览正文，用于校验标题层级。",
  });

  await login(page);
  await page.goto(`/admin/logs/${log.id}/preview`);

  // 正常分支：页面唯一 h1 为页级标签，文章标题降级为 h2（a11y 二期 L6 + F-2）
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("预览");
  await expect(page.locator("h2").first()).toHaveText(log.title);
});

test("修订历史页：页级唯一 h1，日志标题为 h2（无跳级）", async ({ page }) => {
  const log = await seedLogWithHistory({
    title: "E2E 历史标题层级",
    before: "修订历史正文，用于校验标题层级。",
  });

  await login(page);
  await page.goto(`/admin/logs/${log.id}/history`);

  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("修订历史");
  await expect(page.locator("h2").first()).toHaveText(log.title);
});

test("上次发布快照页：页级唯一 h1，快照标题为 h2（无跳级）", async ({ page }) => {
  const log = await seedLogWithHistory({
    title: "E2E 快照标题层级",
    before: "快照正文，用于校验标题层级。",
  });

  await login(page);
  await page.goto(`/admin/logs/${log.id}/snapshot`);

  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("上次发布快照");
  await expect(page.locator("h2").first()).toHaveText(log.title);
});

test("Toast：关闭回执后焦点交还 #main", async ({ page }) => {
  const log = await seedLogWithHistory({
    title: "E2E Toast 焦点",
    before: "Toast 焦点交还用例正文。",
  });

  await login(page);
  // 操作回执经 URL 参数产生：访问带 saved 的编辑页触发成功类 Toast
  await page.goto(`/admin/logs/${log.id}/edit?saved=1`);

  const closeButton = page.getByRole("button", { name: "关闭提示" });
  await expect(closeButton).toBeVisible();
  await closeButton.click();

  // 关闭后焦点交还主区域（a11y 二期 L4），而非落回 body
  await expect(page.locator("#main")).toBeFocused();
});

test("顶栏用户菜单：方向键循环焦点，Esc 关闭并归还触发按钮", async ({ page }) => {
  await login(page);
  await page.goto("/admin");

  const trigger = page.locator(".admin-user-trigger");
  await trigger.focus();
  await trigger.press("ArrowDown");

  const items = page.locator('.admin-user-menu [role="menuitem"]');
  await expect(items).toHaveCount(4);
  await expect(items.nth(0)).toBeFocused();

  await items.nth(0).press("ArrowUp");
  await expect(items.nth(3)).toBeFocused();
  await items.nth(3).press("ArrowDown");
  await expect(items.nth(0)).toBeFocused();
  await items.nth(0).press("End");
  await expect(items.nth(3)).toBeFocused();

  await items.nth(3).press("Escape");
  await expect(page.locator(".admin-user-menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

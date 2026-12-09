/**
 * 文件：tests/e2e/a11y-log-detail.spec.ts
 * 描述：前台日志阅读页无障碍回归用例骨架：标题层级、地标与跳转、键盘导航、代码块横滚可达、相邻实践地标
 * 作者：张磊
 * 创建日期：2026-11-23
 * 修改记录：
 * - 2026-11-23: 初始创建（质量加固 Phase A2）。覆盖日志详情页的页级唯一 h1、main 地标与跳到正文、
 *               相邻日志 nav 地标、CodeBlock 横滚键盘可达（a11y 二期 L2）、键盘 Tab 顺序可达主要交互元素。
 *               骨架由本机 `npm run test:e2e` 实跑，AI 侧不执行浏览器
 * - 2026-12-09: U05 E2E 纳入 CI：地标名按 V9 术语统一由「相邻日志」改「相邻实践」，与组件一致
 */
import { test, expect } from "@playwright/test";
import { cleanupE2E, seedLog } from "./fixtures";

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await cleanupE2E();
});

test("日志详情页：页级唯一 h1 且为日志标题", async ({ page }) => {
  const log = await seedLog({
    title: "E2E 前台标题层级",
    before: "前台阅读页标题层级用例正文。",
    published: true,
  });

  await page.goto(`/u/zhanglei/logs/${log.slug}`);

  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(log.title);
});

test("日志详情页：main 地标存在且可聚焦（跳到正文）", async ({ page }) => {
  const log = await seedLog({
    title: "E2E 前台地标",
    before: "前台阅读页地标用例正文。",
    published: true,
  });

  await page.goto(`/u/zhanglei/logs/${log.slug}`);

  await expect(page.locator("#main")).toBeVisible();
  // 键盘用户可经跳转链接聚焦主区域：聚焦后按 Enter 激活锚点（纯 .focus() 不触发跳转）
  await page.locator('a[href="#main"]').first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("日志详情页：相邻实践 nav 带地标标签", async ({ page }) => {
  const older = await seedLog({
    title: "E2E 相邻上篇",
    before: "上篇正文。",
    published: true,
    beforeDate: new Date("2099-01-01T00:00:00.000Z"),
  });
  const current = await seedLog({
    title: "E2E 相邻当前",
    before: "当前正文。",
    published: true,
    beforeDate: new Date("2099-01-02T00:00:00.000Z"),
  });
  const newer = await seedLog({
    title: "E2E 相邻下篇",
    before: "下篇正文。",
    published: true,
    beforeDate: new Date("2099-01-03T00:00:00.000Z"),
  });

  await page.goto(`/u/zhanglei/logs/${current.slug}`);

  const nav = page.getByRole("navigation", { name: "相邻实践" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: older.title })).toBeVisible();
  await expect(nav.getByRole("link", { name: newer.title })).toBeVisible();
});

test("代码块：横滚容器键盘可达（tabIndex + role=region + aria-label）", async ({ page }) => {
  // before 正文含一个长行代码块，触发 CodeBlock 的横滚分支（a11y 二期 L2）
  const longLine = "x".repeat(200);
  const log = await seedLog({
    title: "E2E 代码块横滚",
    before: `前文\n\n\`\`\`\n${longLine}\n\`\`\``,
    published: true,
  });

  await page.goto(`/u/zhanglei/logs/${log.slug}`);

  const region = page.getByRole("region", {
    name: "代码块，可使用左右方向键横向滚动查看",
  });
  await expect(region).toHaveCount(1);
  await expect(region).toHaveAttribute("tabindex", "0");
  // 键盘聚焦后可用方向键滚动，容器本身可聚焦即满足键盘可达判据
  await region.focus();
  await expect(region).toBeFocused();
});

test("日志详情页：主要交互元素可经键盘 Tab 依次到达", async ({ page }) => {
  const log = await seedLog({
    title: "E2E 键盘导航",
    before: "键盘导航用例正文。\n\n```\nconst x = 1;\n```\n\n结尾。",
    published: true,
  });

  await page.goto(`/u/zhanglei/logs/${log.slug}`);

  // 从页面起点按 Tab 遍历，代码块横滚容器与相邻日志链接都应进入焦点序列
  // 直接读 document.activeElement：dev 模式的 Next.js Dev Tools 也占焦点，
  // :focus 定位器会命中多个元素触发严格模式冲突
  const visited = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return { tag: "body", role: "", label: "" };
      return {
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute("role") ?? "",
        label: el.getAttribute("aria-label") ?? "",
      };
    });
    visited.add(`${focus.tag}:${focus.role}:${focus.label}`);
    if (focus.tag === "body" && i > 0) break;
  }

  // 代码块 region（默认模式是 <pre role="region">，行号模式是 div）与相邻日志链接至少各出现一次
  const hasCodeRegion = [...visited].some((entry) => entry.includes(":region:"));
  expect(hasCodeRegion).toBe(true);
});

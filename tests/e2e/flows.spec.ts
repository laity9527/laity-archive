/**
 * 文件：tests/e2e/flows.spec.ts
 * 描述：Playwright E2E 串行流程用例：登录进后台、详情页证据面板、下架 404、预览令牌、系列页、反链、新建日志、审计与系列 CRUD 的端到端校验
 * 作者：张磊
 * 创建日期：2026-11-18
 * 修改记录：
 * - 2026-11-18: 初始创建
 * - 2026-11-18: V5 Phase 1 模型改名：prisma.log→prisma.trace（Schema Log→Trace @@map，表名不变）
 * - 2026-12-09: U05 E2E 纳入 CI：登录步骤改走 fixtures 的 loginAsDevAdmin，兼容双登录表单同页；
 *               审计动作标签按 V9 术语由「发布日志」改「发布实践」
 * - 2026-12-10: V41 / D01 批量条选中计数用例——勾选/取消后实时显示已选 N 项
 * - 2026-12-10: V42 / D02 待办铃铛用例——草稿数播报与直达草稿列表
 */
import { test, expect } from "@playwright/test";
import {
  cleanupE2E,
  createPreviewToken,
  loadBaseIds,
  loginAsDevAdmin,
  prisma,
  seedAudit,
  seedLog,
} from "./fixtures";

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await cleanupE2E();
});

test("开发登录进入后台，侧栏含审计", async ({ page }) => {
  await loginAsDevAdmin(page);
  await expect(page.locator('nav[aria-label="后台导航"]')).toContainText("审计");
});

test("批量条：勾选与取消后实时显示已选 N 项", async ({ page }) => {
  const first = await seedLog({ title: "E2E 批量计数甲", before: "计数甲正文" });
  const second = await seedLog({ title: "E2E 批量计数乙", before: "计数乙正文" });

  await loginAsDevAdmin(page);
  await page.goto("/admin/logs");

  const count = page.getByTestId("bulk-selected-count");
  await expect(count).toHaveText("已选 0 项");

  const boxFor = (title: string) =>
    page.getByRole("checkbox", { name: `选择「${title}」用于批量操作` });
  await boxFor(first.title).check();
  await expect(count).toHaveText("已选 1 项");
  await boxFor(second.title).check();
  await expect(count).toHaveText("已选 2 项");
  await boxFor(first.title).uncheck();
  await expect(count).toHaveText("已选 1 项");
});

test("待办铃铛：草稿数可访问且直达草稿列表", async ({ page }) => {
  await seedLog({ title: "E2E 待办铃铛草稿", before: "铃铛计数正文" });
  await loginAsDevAdmin(page);
  const bell = page.getByTestId("admin-bell");
  await expect(bell).toHaveAttribute(
    "aria-label",
    /待办：[1-9]\d* 条草稿，点击查看/,
  );
  await bell.click();
  await expect(page).toHaveURL(/\/admin\/logs\?status=draft/);
});

test("已发布详情页只显示一个证据面板，含发布时间与摘要前缀", async ({ page }) => {
  const log = await seedLog({
    title: "E2E 证据面板",
    before: "证据面板正文",
    published: true,
  });

  await page.goto(`/u/zhanglei/logs/${log.slug}`);
  const panel = page.locator("#evidence:visible");
  await expect(panel).toHaveCount(1);
  await expect(panel).toContainText("发布时间");
  const evidenceText = (await panel.innerText()).replace(/\s/g, "");
  expect(evidenceText).toContain(log.hash.slice(0, 8));
  await expect(panel).toContainText("内容摘要");
});

test("下架后详情页返回 404", async ({ page }) => {
  const log = await seedLog({
    title: "E2E 下架 404",
    before: "下架正文",
    published: true,
  });

  await prisma.trace.update({
    where: { id: log.id },
    data: { isPublished: false },
  });

  const response = await page.goto(`/u/zhanglei/logs/${log.slug}`);
  expect(response?.status()).toBe(404);
});

test("预览令牌匿名可读且 noindex，删除后 404", async ({ page }) => {
  const log = await seedLog({
    title: "E2E 预览",
    before: "预览正文",
    published: false,
  });
  const base = await loadBaseIds();
  const token = await createPreviewToken(log.id, base.userId);

  const preview = await page.goto(`/preview/${token}`);
  expect(preview?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  await prisma.previewToken.deleteMany({ where: { logId: log.id } });
  const gone = await page.goto(`/preview/${token}`);
  expect(gone?.status()).toBe(404);
});

test("系列页按决策时间升序，两篇顺序正确", async ({ page }) => {
  const series = `E2E 系列 ${Date.now()}`;
  const first = await seedLog({
    title: "E2E 系列第一篇",
    before: "第一篇",
    series,
    published: true,
    beforeDate: new Date("2026-11-01T00:00:00.000Z"),
  });
  const second = await seedLog({
    title: "E2E 系列第二篇",
    before: "第二篇",
    series,
    published: true,
    beforeDate: new Date("2026-11-02T00:00:00.000Z"),
  });

  await page.goto(`/u/zhanglei/series/${encodeURIComponent(series)}`);
  await expect(page.locator("h1")).toHaveText(series);
  const titles = await page.locator("ol > li > a").allTextContents();
  expect(titles).toEqual([first.title, second.title]);
});

test("反链：目标详情页出现被引用与来源标题", async ({ page }) => {
  const target = await seedLog({
    title: "E2E 反链目标",
    before: "目标正文",
    published: true,
  });
  const source = await seedLog({
    title: "E2E 反链来源",
    before: `引用 [[${target.slug}]]`,
    published: true,
  });

  await page.goto(`/u/zhanglei/logs/${target.slug}`);
  await expect(page.getByText("被引用", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: source.title, exact: true })).toBeVisible();
});

test("新建日志最小路径：保存草稿后进入编辑页", async ({ page }) => {
  await loginAsDevAdmin(page);

  await page.goto("/admin/logs/new");
  await page.locator('input[name="title"]').fill("E2E 新建最小路径");
  await page.locator('input[name="slug"]').fill(`e2e-new-${Date.now()}`);
  await page.locator('input[name="tags"]').fill("E2E");
  await page.locator('textarea[name="beforeContent"]').fill("新建最小路径正文。");
  await page.getByRole("button", { name: "保存草稿" }).click();

  await expect(page).toHaveURL(/\/admin\/logs\/[^/]+\/edit\?saved=1/);
  await expect(page.getByText("已保存，当前为草稿", { exact: true })).toBeVisible();
});

test("新建日志：先填 BEFORE、切 AFTER 再填，保存成功", async ({ page }) => {
  await loginAsDevAdmin(page);

  await page.goto("/admin/logs/new");
  await page.locator('input[name="title"]').fill("E2E 切页签保存");
  await page.locator('input[name="slug"]').fill(`e2e-tab-${Date.now()}`);
  await page.locator('textarea[name="beforeContent"]').fill("切页签前的 BEFORE 正文。");
  await page.getByRole("button", { name: "AFTER" }).click();
  await page.locator('textarea[name="afterContent"]').fill("切页签后填的 AFTER 正文。");
  await page.getByRole("button", { name: "保存草稿" }).click();

  await expect(page).toHaveURL(/\/admin\/logs\/[^/]+\/edit\?saved=1/);
  await expect(page.getByText("已保存，当前为草稿", { exact: true })).toBeVisible();
});

test("审计页显示有数据行与动作标签", async ({ page }) => {
  const targetId = `e2e-audit-${Date.now()}`;
  await seedAudit(targetId, "feedface");

  await loginAsDevAdmin(page);

  await page.goto("/admin/audit");
  const row = page.locator("tbody tr").filter({ hasText: "feedface" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("发布实践");
});

test("后台系列 CRUD：新建后删除", async ({ page }) => {
  const name = `E2E 管理系列 ${Date.now()}`;

  await loginAsDevAdmin(page);

  await page.goto("/admin/series");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="summary"]').fill("E2E 系列摘要");
  await page.getByRole("button", { name: "新建系列" }).click();
  await expect(page.getByText("已保存", { exact: false })).toBeVisible();

  const row = page.locator("li").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  await row.getByRole("checkbox").check();
  await row.getByRole("button", { name: "删除" }).click();
  await expect(page.getByText("已删除。", { exact: true })).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
});

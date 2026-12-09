/**
 * 文件：tests/e2e/fixtures.ts
 * 描述：Playwright E2E 夹具：连接库、种子数据与清理，供 flows.spec.ts 串行用例共用
 * 作者：张磊
 * 创建日期：2026-11-18
 * 修改记录：
 * - 2026-11-16: 初始创建
 * - 2026-11-18: V5 Phase 1 模型改名：prisma.log→prisma.trace（Schema Log→Trace @@map，表名不变）
 * - 2026-11-23: 质量加固 Phase：补 seedLead / seedFaq / seedService / seedLogWithHistory
 *               （后台 a11y 用例需要线索/问答/服务行与带修订历史、发布快照的已发布日志）；
 *               cleanupE2E 同步清理这三类行，保持串行用例可重复执行
 * - 2026-12-09: U05 E2E 纳入 CI：抽公共 loginAsDevAdmin，按 username 所属表单取密码框，
 *               消除账号密码表单与 dev-admin 表单同页时的 strict mode 命中两个密码框
 */
import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("E2E 需要 DATABASE_URL（从 .env 读取）");
}

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/**
 * 后台统一登录入口：账号密码登录表单与 dev-admin 表单同页共存，
 * 必须按 `input[name="username"]` 所属表单取密码框，否则 strict mode 会命中两个密码框。
 * 测试模式下登录页只有一键按钮，走 else 分支兼容。
 */
export async function loginAsDevAdmin(page: Page) {
  await page.goto("/login");
  const devUsername = page.locator('input[name="username"]');
  if ((await devUsername.count()) > 0) {
    await devUsername.fill("admin");
    await page
      .locator('form:has(input[name="username"]) input[name="password"]')
      .fill("e2e-pass-2026");
    await page.getByRole("button", { name: "本地登录" }).click();
  } else {
    await page.getByRole("button", { name: "一键进入后台" }).click();
  }
  await expect(page).toHaveURL(/\/admin/);
}

export type BaseIds = { userId: string; projectId: string; handle: string };

export async function loadBaseIds(): Promise<BaseIds> {
  const user = await prisma.user.findUnique({
    where: { handle: "zhanglei" },
    select: { id: true, handle: true },
  });
  if (!user) throw new Error("E2E 缺少 zhanglei 用户");

  const project = await prisma.project.findFirst({
    where: { userId: user.id },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  if (!project) throw new Error("E2E 缺少项目");

  return { userId: user.id, projectId: project.id, handle: user.handle };
}

export type SeedLogInput = {
  title: string;
  before: string;
  after?: string | null;
  series?: string | null;
  published?: boolean;
  beforeDate?: Date;
};

export async function seedLog(input: SeedLogInput) {
  const base = await loadBaseIds();
  const slug = `e2e-${randomUUID().slice(0, 8)}`;
  const after = input.after ?? null;
  const hash = createHash("sha256")
    .update(`${input.title}\n${input.before}\n${after ?? ""}`)
    .digest("hex");

  let seriesId: string | null = null;
  if (input.series?.trim()) {
    const name = input.series.trim();
    const slug = `series-${createHash("sha256").update(name).digest("hex").slice(0, 16)}`;
    const series = await prisma.series.upsert({
      where: { userId_slug: { userId: base.userId, slug } },
      update: {},
      create: { userId: base.userId, slug, name },
      select: { id: true },
    });
    seriesId = series.id;
  }

  const log = await prisma.trace.create({
    data: {
      userId: base.userId,
      projectId: base.projectId,
      slug,
      title: input.title,
      beforeContent: input.before,
      afterContent: after,
      beforeDate: input.beforeDate ?? new Date("2026-11-01T00:00:00.000Z"),
      lessonLearned: "E2E 种子日志",
      series: input.series ?? null,
      seriesId,
      isPublished: input.published ?? false,
      publishedAt: input.published ? new Date() : null,
      contentHash: input.published ? hash : null,
    },
    select: { id: true, slug: true, title: true, contentHash: true },
  });

  return { ...log, before: input.before, after, hash };
}

export async function createPreviewToken(logId: string, userId: string) {
  const token = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  await prisma.previewToken.create({
    data: {
      tokenHash,
      logId,
      userId,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  return token;
}

export async function seedAudit(targetId: string, hash = "deadbeef") {
  const base = await loadBaseIds();
  return prisma.auditEvent.create({
    data: {
      actorId: base.userId,
      action: "log.publish",
      targetType: "log",
      targetId,
      meta: { scanHits: 0, hash },
    },
    select: { id: true, targetId: true },
  });
}

export async function cleanupE2E() {
  await prisma.auditEvent.deleteMany({
    where: { targetId: { startsWith: "e2e-audit-" } },
  });
  await prisma.auditEvent.deleteMany({
    where: {
      action: { in: ["series.create", "series.update", "series.delete"] },
      meta: { path: ["name"], string_starts_with: "E2E 管理系列" },
    },
  });
  await prisma.previewToken.deleteMany({
    where: { log: { slug: { startsWith: "e2e-" } } },
  });
  // TraceRevision 外键 onDelete: Restrict：先删版本行再删轨迹，否则删 trace 撞 Revision_logId_fkey
  await prisma.traceRevision.deleteMany({
    where: { trace: { slug: { startsWith: "e2e-" } } },
  });
  await prisma.trace.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  await prisma.series.deleteMany({ where: { name: { startsWith: "E2E " } } });
  await prisma.lead.deleteMany({ where: { name: { startsWith: "E2E 线索" } } });
  await prisma.faq.deleteMany({ where: { question: { startsWith: "E2E 问答" } } });
  await prisma.service.deleteMany({ where: { title: { startsWith: "E2E 服务" } } });
  await prisma.$disconnect();
}

export type SeedLeadInput = {
  name: string;
  email: string;
  reqType: string;
  message: string;
  status?: "NEW" | "REPLIED" | "ARCHIVED" | "SPAM";
};

export async function seedLead(input: SeedLeadInput) {
  return prisma.lead.create({
    data: {
      name: `${input.name}-${randomUUID().slice(0, 6)}`,
      email: input.email,
      reqType: input.reqType,
      message: input.message,
      status: input.status ?? "NEW",
    },
    select: { id: true, name: true, status: true },
  });
}

export type SeedFaqInput = {
  question: string;
  answer: string;
  sort?: number;
  enabled?: boolean;
};

export async function seedFaq(input: SeedFaqInput) {
  return prisma.faq.create({
    data: {
      question: `${input.question}-${randomUUID().slice(0, 6)}`,
      answer: input.answer,
      sort: input.sort ?? 0,
      enabled: input.enabled ?? false,
    },
    select: { id: true, question: true, enabled: true },
  });
}

export type SeedServiceInput = {
  title: string;
  summary: string;
  body: string;
  sort?: number;
  enabled?: boolean;
};

export async function seedService(input: SeedServiceInput) {
  return prisma.service.create({
    data: {
      title: input.title,
      summary: input.summary,
      body: input.body,
      sort: input.sort ?? 0,
      enabled: input.enabled ?? false,
    },
    select: { id: true, title: true, enabled: true },
  });
}

export type SeedLogWithHistoryInput = {
  title: string;
  before: string;
  after?: string | null;
  tags?: string[];
};

/**
 * 生成一条带修订历史与发布快照的已发布日志：
 * 供 history / snapshot 页的正常分支用例（页级唯一 h1、文章标题 h2）使用。
 * 快照 JSON 的字段与 src/lib/published-snapshot.ts 的 PublishedSnapshot 对齐。
 */
export async function seedLogWithHistory(input: SeedLogWithHistoryInput) {
  const base = await loadBaseIds();
  const slug = `e2e-${randomUUID().slice(0, 8)}`;
  const after = input.after ?? null;
  const tags = input.tags ?? [];
  const hash = createHash("sha256")
    .update(`${input.title}\n${input.before}\n${after ?? ""}`)
    .digest("hex");
  const publishedAt = new Date("2026-11-01T00:00:00.000Z");

  const trace = await prisma.trace.create({
    data: {
      userId: base.userId,
      projectId: base.projectId,
      slug,
      title: input.title,
      beforeContent: input.before,
      afterContent: after,
      beforeDate: new Date("2026-10-01T00:00:00.000Z"),
      afterDate: after ? new Date("2026-11-01T00:00:00.000Z") : null,
      lessonLearned: "E2E 种子日志",
      tags,
      isPublished: true,
      publishedAt,
      contentHash: hash,
      hashVersion: 1,
      lastPublishedSnapshot: {
        title: input.title,
        beforeContent: input.before,
        afterContent: after,
        lessonLearned: "E2E 种子日志",
        tags,
        series: null,
        contentHash: hash,
        publishedAt: publishedAt.toISOString(),
      },
    },
    select: { id: true, slug: true, title: true, contentHash: true },
  });

  await prisma.traceRevision.create({
    data: {
      traceId: trace.id,
      title: input.title,
      beforeContent: input.before,
      afterContent: after,
      tags,
      contentHash: hash,
      publishedAt,
      version: 1,
      hashVersion: 1,
      verdictAtPublish: "PENDING",
    },
  });

  return { ...trace, before: input.before, after, hash };
}

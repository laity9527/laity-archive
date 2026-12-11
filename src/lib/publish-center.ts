/**
 * 文件：src/lib/publish-center.ts
 * 描述：发布中心只读聚合层——跨四类实体的待发布清单分组、前台可见性落点映射、
 *       精选规则说明。查询层（Prisma）与本文件分离，纯函数在 publish-center-core.ts。
 *       零迁移：只读复用 Trace.isPublished / Project 已发布日志数 / Service·Faq.enabled。
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次1 只读骨架创建——待发布清单（草稿实践/零已发布日志项目/禁用服务与FAQ）、
 *               可见性快照落点（沿用现有公开路由，不新造）、精选规则说明（与 pickFeatured 同源）；
 *               计数口径复用 getAdminOverview.draftCount，不另起第二套。
 * - 2026-12-10: 批次2 写入闭环——待发布查询补前 8 字摘要列（实践 beforeContent/项目·服务 summary/
 *               FAQ answer）供确认弹窗；re-export 批次键编解码/可写判定/错误码映射供动作与页面共享。
 * - 2026-12-11: 批次3 审计视图——re-export AUDIT_TAB_ACTIONS/mergeAuditEvents/AuditViewItem；
 *               审计取数仍走既有 listAuditEvents，本层不新增查询。
 * - 2026-12-11: BG-02——草稿实践条目补 previewHref 指向同 id 的草稿预览页（其余三类保持只读编辑入口）；
 *               预览页与上架闸门均未改，仅多一个后台自查入口。
 */
import { db } from "@/lib/db";
import { getAdminOverview, getArchiveBoard } from "@/lib/projects";
import {
  FEATURED_RULE,
  LANDING_BY_KIND,
  excerptOf,
  groupPending,
  mapVisibility,
  toFeatured,
  type FeaturedItem,
  type PendingGroup,
  type PendingItem,
  type VisibilityGroup,
  type VisibilityItem,
} from "@/lib/publish-center-core";

// 纯函数与常量对页面/测试单源可见
export {
  AUDIT_TAB_ACTIONS,
  FEATURED_RULE,
  LANDING_BY_KIND,
  PENDING_KINDS,
  PENDING_KIND_LABEL,
  WRITABLE_KINDS,
  buildBatchKey,
  errorLabel,
  excerptOf,
  groupPending,
  isWritableKind,
  mapVisibility,
  mergeAuditEvents,
  parseBatchKey,
  publishActionLabel,
  toFeatured,
} from "@/lib/publish-center-core";
export type {
  AuditViewItem,
  BatchEntry,
  FeaturedItem,
  PendingGroup,
  PendingItem,
  PendingKind,
  VisibilityGroup,
  VisibilityItem,
  WritableKind,
} from "@/lib/publish-center-core";

export type PublishCenterData = {
  pending: PendingGroup[];
  visibility: VisibilityGroup[];
  featured: FeaturedItem[];
  featuredRule: string;
};

/**
 * 聚合查询：四组并行、每组一次 findMany，无 N+1。
 * 作者资源（实践/项目）按 userId 隔离；共享实体（服务/FAQ）沿用全站管理员口径。
 */
export async function getPublishCenterData(userId: string): Promise<PublishCenterData> {
  const [draftTraces, zeroLogProjects, disabledServices, disabledFaqs, publishedTraces,
    projectsWithLogs, enabledServices, enabledFaqs, board] = await Promise.all([
    db.trace.findMany({
      where: { userId, isPublished: false },
      select: { id: true, title: true, updatedAt: true, beforeContent: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.project.findMany({
      where: { userId, logs: { none: { isPublished: true } } },
      select: { id: true, name: true, summary: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.service.findMany({
      where: { enabled: false, deletedAt: null },
      select: { id: true, title: true, summary: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.faq.findMany({
      where: { enabled: false, deletedAt: null },
      select: { id: true, question: true, answer: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.trace.findMany({
      where: { userId, isPublished: true },
      select: { id: true, title: true, beforeContent: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.project.findMany({
      where: { userId, logs: { some: { isPublished: true } } },
      select: { id: true, name: true, summary: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.service.findMany({
      where: { enabled: true, deletedAt: null },
      select: { id: true, title: true, summary: true },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
    }),
    db.faq.findMany({
      where: { enabled: true, deletedAt: null },
      select: { id: true, question: true, answer: true },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
    }),
    // 精选看板与首页/归档同源；userId 过滤保持租户口径
    getArchiveBoard(userId),
  ]);

  // 摘要来源：实践取 BEFORE 正文开头（草稿本就只有作者可见），项目/服务取 summary，FAQ 取 answer。
  // 只取前 8 字供确认弹窗辨认，全量内容不进页面、不进审计。
  const pendingItems: PendingItem[] = [
    ...draftTraces.map((r) => ({ kind: "trace" as const, id: r.id, title: r.title, excerpt: excerptOf(r.beforeContent), updatedAt: r.updatedAt, editHref: `/admin/logs/${r.id}/edit`, previewHref: `/admin/logs/${r.id}/preview` })),
    ...zeroLogProjects.map((r) => ({ kind: "project" as const, id: r.id, title: r.name, excerpt: excerptOf(r.summary) || "暂无摘要", updatedAt: r.updatedAt, editHref: `/admin/projects?edit=${r.id}` })),
    ...disabledServices.map((r) => ({ kind: "service" as const, id: r.id, title: r.title, excerpt: excerptOf(r.summary), updatedAt: r.updatedAt, editHref: `/admin/services?edit=${r.id}` })),
    ...disabledFaqs.map((r) => ({ kind: "faq" as const, id: r.id, title: r.question, excerpt: excerptOf(r.answer), updatedAt: r.updatedAt, editHref: `/admin/faqs?edit=${r.id}` })),
  ];

  // 下架确认弹窗需要辨认条目，可见性项也补前 8 字摘要；与 pending 同源，全量内容不进页面/审计
  const visibilityItems: VisibilityItem[] = [
    ...publishedTraces.map((r) => ({ kind: "trace" as const, id: r.id, title: r.title, excerpt: excerptOf(r.beforeContent), landing: LANDING_BY_KIND.trace })),
    ...projectsWithLogs.map((r) => ({ kind: "project" as const, id: r.id, title: r.name, excerpt: excerptOf(r.summary) || "暂无摘要", landing: LANDING_BY_KIND.project })),
    ...enabledServices.map((r) => ({ kind: "service" as const, id: r.id, title: r.title, excerpt: excerptOf(r.summary), landing: LANDING_BY_KIND.service })),
    ...enabledFaqs.map((r) => ({ kind: "faq" as const, id: r.id, title: r.question, excerpt: excerptOf(r.answer), landing: LANDING_BY_KIND.faq })),
  ];

  return {
    pending: groupPending(pendingItems),
    visibility: mapVisibility(visibilityItems),
    featured: toFeatured(board),
    featuredRule: FEATURED_RULE,
  };
}

/** 待发布总数：与 getAdminOverview.draftCount 同源（草稿实践），供总览卡对拍 */
export async function getPendingDraftCount(userId: string): Promise<number> {
  const overview = await getAdminOverview(userId);
  return overview.draftCount;
}

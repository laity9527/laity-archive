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
 */
import { db } from "@/lib/db";
import { getAdminOverview, getArchiveBoard } from "@/lib/projects";
import {
  FEATURED_RULE,
  LANDING_BY_KIND,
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
  FEATURED_RULE,
  LANDING_BY_KIND,
  PENDING_KINDS,
  PENDING_KIND_LABEL,
  groupPending,
  mapVisibility,
  toFeatured,
} from "@/lib/publish-center-core";
export type {
  FeaturedItem,
  PendingGroup,
  PendingItem,
  PendingKind,
  VisibilityGroup,
  VisibilityItem,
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
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.project.findMany({
      where: { userId, logs: { none: { isPublished: true } } },
      select: { id: true, name: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.service.findMany({
      where: { enabled: false, deletedAt: null },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.faq.findMany({
      where: { enabled: false, deletedAt: null },
      select: { id: true, question: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.trace.findMany({
      where: { userId, isPublished: true },
      select: { id: true, title: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.project.findMany({
      where: { userId, logs: { some: { isPublished: true } } },
      select: { id: true, name: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.service.findMany({
      where: { enabled: true, deletedAt: null },
      select: { id: true, title: true },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
    }),
    db.faq.findMany({
      where: { enabled: true, deletedAt: null },
      select: { id: true, question: true },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
    }),
    // 精选看板与首页/归档同源；userId 过滤保持租户口径
    getArchiveBoard(userId),
  ]);

  const pendingItems: PendingItem[] = [
    ...draftTraces.map((r) => ({ kind: "trace" as const, id: r.id, title: r.title, updatedAt: r.updatedAt, editHref: `/admin/logs/${r.id}/edit` })),
    ...zeroLogProjects.map((r) => ({ kind: "project" as const, id: r.id, title: r.name, updatedAt: r.updatedAt, editHref: `/admin/projects?edit=${r.id}` })),
    ...disabledServices.map((r) => ({ kind: "service" as const, id: r.id, title: r.title, updatedAt: r.updatedAt, editHref: `/admin/services?edit=${r.id}` })),
    ...disabledFaqs.map((r) => ({ kind: "faq" as const, id: r.id, title: r.question, updatedAt: r.updatedAt, editHref: `/admin/faqs?edit=${r.id}` })),
  ];

  const visibilityItems: VisibilityItem[] = [
    ...publishedTraces.map((r) => ({ kind: "trace" as const, id: r.id, title: r.title, landing: LANDING_BY_KIND.trace })),
    ...projectsWithLogs.map((r) => ({ kind: "project" as const, id: r.id, title: r.name, landing: LANDING_BY_KIND.project })),
    ...enabledServices.map((r) => ({ kind: "service" as const, id: r.id, title: r.title, landing: LANDING_BY_KIND.service })),
    ...enabledFaqs.map((r) => ({ kind: "faq" as const, id: r.id, title: r.question, landing: LANDING_BY_KIND.faq })),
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

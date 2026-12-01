/**
 * 文件：src/lib/logs/admin-query.ts
 * 描述：后台日志列表、详情与修订历史查询，按 userId 隔离且可见草稿
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取后台查询，不套用前台 isPublished 条件
 */
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { AdminLogSort } from "@/lib/sort-preference";

export async function getAdminLogById(id: string, userId: string) {
  return db.trace.findFirst({
    where: { id, userId },
    include: {
      project: { select: { name: true } },
      user: { select: { handle: true } },
    },
  });
}

/**
 * 修订历史页取数：一条轨迹 + 全部版本行（V5 Phase 1：版本行永不删除，不再限 20 条）。
 * 与 getAdminLogById 同一租户条件；不存在与跨租户同返回 null。
 * 按版本号倒序，附带 version/hashVersion/git 锚定状态供历史页展示与重试。
 */
export async function getLogRevisions(id: string, userId: string) {
  return db.trace.findFirst({
    where: { id, userId },
    select: {
      id: true,
      title: true,
      slug: true,
      isPublished: true,
      beforeContent: true,
      afterContent: true,
      tags: true,
      contentHash: true,
      publishedAt: true,
      revisions: {
        orderBy: [{ version: "desc" }, { id: "desc" }],
        select: {
          id: true,
          version: true,
          hashVersion: true,
          gitSha: true,
          gitTag: true,
          gitSyncedAt: true,
          verdictAtPublish: true,
          title: true,
          beforeContent: true,
          afterContent: true,
          tags: true,
          contentHash: true,
          publishedAt: true,
          createdAt: true,
        },
      },
    },
  });
}

export type AdminLogStatus = "all" | "draft" | "published";

export type AdminLogListParams = {
  status?: AdminLogStatus;
  q?: string;
  // 按项目 slug 筛选（2026-11-16 评审 A3）；不传即全部项目
  project?: string;
  // 排序（2026-11-16 评审 A2）：最近更新 / 最早更新 / 标题；不传即最近更新
  sort?: AdminLogSort;
  page?: number;
  pageSize?: number;
};

/**
 * 后台日志列表（Phase C）：按状态与标题筛选，页码分页（10 条/页）。
 * 与前台不同，这里必须看到草稿；userId 恒定，跨租户与不存在同表现。
 * 只取列表列，正文留给编辑页。
 */
export async function getAdminLogList(
  userId: string,
  params: AdminLogListParams = {},
) {
  const pageSize = Math.min(Math.max(params.pageSize ?? 10, 1), 50);
  const page = Math.max(params.page ?? 1, 1);
  const q = params.q?.trim();

  const where: Prisma.TraceWhereInput = {
    userId,
    ...(params.status === "draft"
      ? { isPublished: false }
      : params.status === "published"
        ? { isPublished: true }
        : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
    // 项目 slug 是客户端可控值：用关系过滤，不存在的 slug 自然得到空集（不抛错）
    ...(params.project ? { project: { slug: params.project } } : {}),
  };

  const [items, total, all, published, draft] = await Promise.all([
    db.trace.findMany({
      where,
      orderBy:
        params.sort === "title"
          ? [{ title: "asc" }, { id: "asc" }]
          : params.sort === "oldest"
            ? [{ updatedAt: "asc" }, { id: "asc" }]
            : [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        title: true,
        slug: true,
        isPublished: true,
        updatedAt: true,
        project: { select: { name: true } },
        user: { select: { handle: true } },
      },
    }),
    db.trace.count({ where }),
    db.trace.count({ where: { userId } }),
    db.trace.count({ where: { userId, isPublished: true } }),
    db.trace.count({ where: { userId, isPublished: false } }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    counts: { all, published, draft },
  };
}

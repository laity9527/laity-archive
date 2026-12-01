/**
 * 文件：src/lib/logs/detail-query.ts
 * 描述：日志详情、版本核验、上下文、反向引用与公开存在性查询
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取详情族查询；保留 React cache 与关系过滤
 * - 2026-11-30: Phase 4 查询收口：listPublishedVersions 入参改为 logId（调用方详情页已从
 *               getSafeLogBySlug 拿到 log.id），去掉内部 findFirst 取 id 的往返，直接 findMany 修订行；
 *               返回行形状与排序不变，不存在的 slug 由调用方 notFound 兜底，本函数不再返回 null
 * - 2026-12-01: Phase 4.5-B 查询收口：版本清单按原行形状/排序条件 include 进 getSafeLogBySlug，
 *               删除独立 listPublishedVersions（页面侧逻辑调用 4→3）；查询语义、排序与实时性口径不变
 */
import { cache } from "react";
import { db } from "@/lib/db";
import { seriesProgress, type SeriesInfo } from "@/lib/series";
import {
  pickNeighbors,
  pickRelated,
  type RelatedReason,
} from "@/lib/related";
import { buildLogWhere, projectSelect } from "./query-contract";

export const getSafeLogBySlug = cache(async (slug: string, handle: string) => {
  // handle 直接用关系过滤写进 where：不再先查一次 User 拿 userId（实测那是一次多余的往返），
  // 未知 handle 与 slug 不存在同样返回 null，口径不变
  return db.trace.findFirst({
    // user 关系过滤走 User.handle 唯一索引，Trace 侧仍命中 @@unique([userId, slug]) 的前缀
    where: { ...buildLogWhere({ handle }), slug },
    include: {
      project: projectSelect,
      // Phase 4.5-B：版本清单随主查询一次取回，行形状与排序与原 listPublishedVersions 完全一致
      // （关系过滤自动按本条 traceId 收窄，不另发一条 findMany）；页面据此派生 versionNumbers
      revisions: {
        orderBy: [{ version: "desc" }, { id: "desc" }],
        select: { version: true, contentHash: true, publishedAt: true, gitSha: true },
      },
    },
  });
});

// Proxy 前置判定只关心命中与否，Select id 让这次查询停留在索引层面；
// handle 直接用关系过滤（与 getSafeLogBySlug 同口径），不再先用一次 User 查询换 userId
// ——Proxy 在每次详情请求上都跑，省下的是每请求一次来回
export async function isPublishedLogSlug(slug: string, handle: string) {
  const hit = await db.trace.findFirst({
    where: { ...buildLogWhere({ handle }), slug },
    select: { id: true },
  });

  return hit !== null;
}

// V5 Phase 1 版本核验查询（前台口径，isPublished 恒定 true；草稿与未发布内容永不返回）：
// 版本清单已随 getSafeLogBySlug 的 revisions include 返回（行形状/排序不变）；
// 详情页 ?v=N 版本切换器走 getPublishedRevisionByVersion，/verify 按哈希反查走 getPublishedRevisionByHash

// 按版本号取单个已发布版本（?v=N 渲染与核验信息用）
export async function getPublishedRevisionByVersion(
  slug: string,
  handle: string,
  version: number,
) {
  return db.trace.findFirst({
    where: {
      ...buildLogWhere({ handle }),
      slug,
      revisions: { some: { version } },
    },
    select: {
      slug: true,
      title: true,
      beforeContent: true,
      afterContent: true,
      tags: true,
      contentHash: true,
      hashVersion: true,
      publishedAt: true,
      revisions: {
        where: { version },
        select: {
          version: true,
          hashVersion: true,
          gitSha: true,
          gitTag: true,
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

// /verify 按哈希反查：只命中已发布版本；草稿命中但不公开时同样返回 null，不泄露存在性
export async function getPublishedRevisionByHash(hash: string) {
  return db.traceRevision.findFirst({
    where: { contentHash: hash, trace: { isPublished: true } },
    select: {
      version: true,
      hashVersion: true,
      gitSha: true,
      gitTag: true,
      title: true,
      beforeContent: true,
      afterContent: true,
      contentHash: true,
      publishedAt: true,
      trace: { select: { slug: true, title: true } },
    },
  });
}

// 标签聚合页 proxy 前置判定（F26）：标签是否有已发布日志。
// 入参约定为已过 normalizeTag 的合法值（调用方负责归一化）；select id 让查询停留在索引层，与 isPublishedLogSlug 同构
export async function hasPublishedTag(tag: string): Promise<boolean> {
  const hit = await db.trace.findFirst({
    where: buildLogWhere({ tag }),
    select: { id: true },
  });

  return hit !== null;
}

export type LogContextItem = {
  id: string;
  title: string;
  slug: string;
  beforeDate: Date;
};

export type LogContext = {
  older: LogContextItem | null;
  newer: LogContextItem | null;
  related: LogContextItem[];
  relatedReason: RelatedReason | null;
  // 正文内链（G1）的目标表：slug → 标题，只含已发布日志；页面据此决定渲染为链接还是保留原文
  catalog: { slug: string; title: string }[];
  // 系列进度（G2）：同一次查询的行集里算，不另发 SQL；没系列或未命中为 null
  seriesInfo: SeriesInfo | null;
};

/**
 * 详情页的相邻与相关（B2）：一次查询取本租户全部已发布日志的邻接所需列，
 * 前后篇与相关阅读都在内存里挑（13 条规模，不值得为此加两条 SQL）。
 * 时间序与大厅一致（beforeDate desc, id desc），保证从列表点进来时前后篇与所见顺序一致。
 */
export async function getLogContext(current: {
  id: string;
  slug: string;
  userId: string | null;
  tags: string[];
  projectId: string;
  series: string | null;
}): Promise<LogContext> {
  // 无主行前台从不展示；类型上 userId 可空，这里提前返回，不把 null 送进 where
  if (!current.userId) {
    return {
      older: null,
      newer: null,
      related: [],
      relatedReason: null,
      catalog: [],
      seriesInfo: null,
    };
  }

  const rows = await db.trace.findMany({
    where: buildLogWhere({ userId: current.userId }),
    select: {
      id: true,
      title: true,
      slug: true,
      tags: true,
      projectId: true,
      beforeDate: true,
      series: true,
    },
    orderBy: [{ beforeDate: "desc" }, { id: "desc" }],
  });

  const { older, newer } = pickNeighbors(rows, current.id);
  // 前后篇已经在页面下方单独列出，相关阅读不再重复它们
  const excludeIds = [older?.id, newer?.id].filter(
    (id): id is string => Boolean(id),
  );
  const { items, reason } = pickRelated(rows, current, 3, excludeIds);

  return {
    older,
    newer,
    related: items,
    relatedReason: reason,
    // 同一批 rows 已经在内存里：给 G1 一份 slug → 标题的表，G2 的系列进度也从这里算，不额外查库
    catalog: rows.map(({ slug, title }) => ({ slug, title })),
    seriesInfo: seriesProgress(rows, current.slug),
  };
}

export type BacklinkItem = {
  id: string;
  slug: string;
  title: string;
  beforeDate: Date;
};

/**
 * 反向引用（G1 第二刀）：同作者已发布日志里，正文出现 `[[slug]]` 的那些。
 * 用 contains 而不是全文索引：当前量级（数十条）一个 ILIKE 足够，建索引/预计算表反而是新复杂度。
 * marker 里的方括号是字面量，slug 不含 LIKE 通配符，无需转义。
 */
export async function getLogBacklinks(opts: {
  userId: string | null;
  slug: string;
  take?: number;
}): Promise<BacklinkItem[]> {
  if (!opts.userId) {
    return [];
  }

  const marker = `[[${opts.slug}]]`;
  const take = Math.min(Math.max(opts.take ?? 10, 1), 20);

  return db.trace.findMany({
    where: {
      ...buildLogWhere({ userId: opts.userId }),
      slug: { not: opts.slug },
      OR: [
        { beforeContent: { contains: marker } },
        { afterContent: { contains: marker } },
        { lessonLearned: { contains: marker } },
      ],
    },
    orderBy: [{ beforeDate: "desc" }, { id: "desc" }],
    take,
    select: { id: true, slug: true, title: true, beforeDate: true },
  });
}

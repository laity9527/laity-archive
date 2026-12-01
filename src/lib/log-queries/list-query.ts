/**
 * 文件：src/lib/logs/list-query.ts
 * 描述：日志大厅列表、归档、订阅源与最新日志查询及公开投影
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取列表族查询与 select 白名单
 */
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { groupArchive, type ArchiveEntry, type ArchiveYear } from "@/lib/archive";
import { matchLog } from "@/lib/log-search";
import {
  buildLogWhere,
  LOG_PAGE_SIZE,
  logOrderBy,
  projectSelect,
  resolveLogFilter,
  type LogSort,
  type SafeLogFilter,
} from "./query-contract";

export async function getSafeLogs(filter: SafeLogFilter = {}) {
  const resolved = await resolveLogFilter(filter);

  if (!resolved) {
    return [];
  }

  const rows = await db.trace.findMany({
    where: buildLogWhere(resolved),
    orderBy: { beforeDate: "desc" },
    // 大厅行要拼 /u/[handle]/logs/[slug] 的跳转链接，owner 的 handle 属于公开标识，随 select 白名单带出
    include: { project: projectSelect, user: { select: { handle: true } } },
  });

  // 可选关系的 include 类型是 user|null：回填后本不该有无主行（有则异常），前台不展示——
  // 局部变量先收窄再展开（TS 不对交叉类型做属性访问收窄，filter 谓词同理），
  // 调用方拿 log.user.handle 不需要非空断言
  type OwnedLog = (typeof rows)[number] & { user: { handle: string } };
  const owned: OwnedLog[] = [];
  for (const log of rows) {
    const user = log.user;
    if (!user) continue;
    owned.push({ ...log, user });
  }
  return owned;
}

// 全局搜索（V2.1）：大厅为公域广场（甲口径），isPublished 恒定、不做租户收窄；
// 租户视图如需搜索，沿用 handle→userId 的既有口径（filter 形状与 getSafeLogs 一致）。
// 匹配逻辑在内存层完成（大厅本就全量加载已发布日志），tags 子串是 Prisma 数组过滤做不到的
export async function searchLogs(filter: SafeLogFilter & { q?: string }) {
  const base = await getSafeLogs(filter);
  const q = filter.q?.trim();

  if (!q) return base;

  return base.filter((log) => matchLog(log, q));
}

export const logListSelect = {
  id: true,
  title: true,
  slug: true,
  tags: true,
  lessonLearned: true,
  beforeDate: true,
  afterDate: true,
  project: { select: { name: true } },
  user: { select: { handle: true } },
} as const;

export type LogListItem = Prisma.TraceGetPayload<{ select: typeof logListSelect }> & {
  user: { handle: string };
};

export type LogListPage = { items: LogListItem[]; nextCursor: string | null };

/**
 * 大厅列表查询（O1）：只取列表需要的列，不取 beforeContent/afterContent。
 * 调用方：下一步的 /logs 页面接入；本轮无调用方。
 * 分页：id 游标（orderBy beforeDate desc, id desc 保证稳定），多取一条判断是否还有下一页。
 */
export async function getLogList(
  params: SafeLogFilter & {
    cursor?: string | null;
    take?: number;
    sort?: LogSort;
  } = {},
): Promise<LogListPage> {
  const resolved = await resolveLogFilter(params);

  if (!resolved) {
    return { items: [], nextCursor: null };
  }

  const take = Math.min(Math.max(params.take ?? LOG_PAGE_SIZE, 1), LOG_PAGE_SIZE);
  const rows = await db.trace.findMany({
    where: buildLogWhere({ ...resolved, requireOwner: true }),
    // beforeDate 可重复，故加 id 做二级游标，避免同刻日志跳条或重复；published 口径同理
    orderBy: logOrderBy(params.sort),
    take: take + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    select: logListSelect,
  });

  // where 已带 user isNot null，这里收窄只为类型（运行时不存在无主行）
  const items = rows.slice(0, take) as LogListItem[];
  const nextCursor = rows.length > take ? items[items.length - 1]?.id ?? null : null;

  return { items, nextCursor };
}

/**
 * 归档页（/archive）的唯一取数口：只取列表需要的列，不取正文。
 * 分组按 beforeDate（“哪天做的决策”）而不是 publishedAt——归档回答“什么时候发生”，
 * 与大厅的时间序一致；年份/月份按 UTC 切片，与全库存时口径一致，不在展示层做本地时区换算。
 */
export async function getArchive(): Promise<ArchiveYear[]> {
  const rows = await db.trace.findMany({
    where: buildLogWhere({ requireOwner: true }),
    orderBy: [{ beforeDate: "desc" }, { id: "desc" }],
    select: {
      id: true,
      title: true,
      slug: true,
      beforeDate: true,
      project: { select: { name: true } },
      user: { select: { handle: true } },
    },
  });

  const entries: ArchiveEntry[] = [];

  for (const row of rows) {
    // 无主行前台从不展示（buildLogWhere 已过滤，这里仅为类型收窄）
    if (!row.user) continue;

    entries.push({
      id: row.id,
      title: row.title,
      slug: row.slug,
      handle: row.user.handle,
      projectName: row.project.name,
      beforeDate: row.beforeDate,
    });
  }

  // 分组与排序规则在纯函数里（年降序 → 月降序 → 日内保持查询顺序）
  return groupArchive(entries);
}

export type TagFeedItem = {
  title: string;
  slug: string;
  handle: string;
  publishedAt: Date;
  summary: string;
  tags: string[];
};

/**
 * 标签订阅源（/tags/[tag]/feed.xml）的取数口：同标签下最新 N 篇已发布日志。
 * 只取 feed 需要的列（不取全文），publishedAt 为空的跳过——订阅源不出现“从未发布”的条目。
 */
export async function getTagFeedItems(
  tag: string,
  take = 20,
): Promise<TagFeedItem[]> {
  const rows = await db.trace.findMany({
    where: buildLogWhere({ tag, requireOwner: true }),
    orderBy: [
      { publishedAt: { sort: "desc", nulls: "last" } },
      { id: "desc" },
    ],
    take,
    select: {
      title: true,
      slug: true,
      publishedAt: true,
      lessonLearned: true,
      beforeContent: true,
      tags: true,
      user: { select: { handle: true } },
    },
  });

  const items: TagFeedItem[] = [];

  for (const row of rows) {
    if (!row.user || !row.publishedAt) continue;

    items.push({
      title: row.title,
      slug: row.slug,
      handle: row.user.handle,
      publishedAt: row.publishedAt,
      // 摘要口径与全站 feed / 详情页一致：经验总结优先，缺则取 BEFORE 正文
      summary: row.lessonLearned?.trim() || row.beforeContent,
      tags: row.tags,
    });
  }

  return items;
}

// 首页「最新日志」口径：beforeDate 是"哪天做的决策"，publishedAt 才是"什么时候写出来的"，
// 访客在这里要读最新动态，所以按发布时间排——BEFORE 填几天前都不影响它顶到最前（D13 修订）
export async function getLatestLogs(take: number, userId?: string) {
  const rows = await db.trace.findMany({
    where: {
      ...buildLogWhere(userId ? { userId } : {}),
      publishedAt: { not: null },
    },
    // 实测 11 篇批量入库里有 10 篇 publishedAt 完全相同（同一秒），
    // 只按它排序时前三条会退化成不确定子集，再用 beforeDate 兜底成确定顺序
    orderBy: [{ publishedAt: "desc" }, { beforeDate: "desc" }],
    take,
    include: { project: projectSelect, user: { select: { handle: true } } },
  });

  // 同 getSafeLogs：无主行跳过，局部变量收窄后展开
  type OwnedLog = (typeof rows)[number] & { user: { handle: string } };
  const owned: OwnedLog[] = [];
  for (const log of rows) {
    const user = log.user;
    if (!user) continue;
    owned.push({ ...log, user });
  }
  return owned;
}

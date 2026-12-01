/**
 * 文件：src/lib/logs/series-query.ts
 * 描述：日志系列索引、系列页、名称联想与公开存在性查询
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取系列族查询与公开投影
 */
import { db } from "@/lib/db";
import { buildLogWhere } from "./query-contract";

/**
 * 系列名清单（V3.1 G2 补）：编辑器用 <datalist> 提示已有系列，避免手打错一个字符就裂成两个系列。
 * 只取本租户的 series 列（去重、按名称排序），不取日志正文。
 */
export async function listSeriesNames(userId: string): Promise<string[]> {
  const [entities, legacy] = await Promise.all([
    db.series.findMany({ where: { userId }, select: { name: true } }),
    db.trace.findMany({
      where: { userId, series: { not: null }, seriesId: null },
      select: { series: true },
      distinct: ["series"],
    }),
  ]);

  return [...new Set([
    ...entities.map((row) => row.name),
    ...legacy.flatMap((row) => (row.series ? [row.series] : [])),
  ])].sort((a, b) => a.localeCompare(b));
}

/**
 * 系列索引（V3.1 G2 补）：某租户下所有已发布系列 + 篇数，按名称升序。
 * 只取 series 一列做 groupBy，不碰正文；空租户返回空数组，由页面/Proxy 判定不存在。
 */
export type SeriesIndexEntry = { name: string; count: number };

export async function getSeriesIndex(handle: string): Promise<SeriesIndexEntry[]> {
  const [entities, legacy] = await Promise.all([
    db.series.findMany({
      where: { user: { handle }, traces: { some: { isPublished: true } } },
      select: {
        name: true,
        traces: { where: { isPublished: true }, select: { id: true } },
      },
    }),
    db.trace.groupBy({
      by: ["series"],
      where: {
        ...buildLogWhere({ handle }),
        series: { not: null },
        seriesId: null,
      },
      _count: { _all: true },
    }),
  ]);

  const counts = new Map<string, number>();
  for (const entity of entities) {
    counts.set(entity.name, entity.traces.length);
  }
  for (const row of legacy) {
    if (!row.series) continue;
    counts.set(row.series, (counts.get(row.series) ?? 0) + row._count._all);
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Proxy 前置判定：该 handle 下是否至少有一个已发布系列（系列索引页用）
export async function hasAnyPublishedSeries(handle: string) {
  const [entity, legacy] = await Promise.all([
    db.series.findFirst({
      where: { user: { handle }, traces: { some: { isPublished: true } } },
      select: { id: true },
    }),
    db.trace.findFirst({
      where: {
        ...buildLogWhere({ handle }),
        series: { not: null },
        seriesId: null,
      },
      select: { id: true },
    }),
  ]);

  return entity !== null || legacy !== null;
}

/**
 * 系列页取数（V3.1 / G2）：同一作者、同一个系列名的已发布日志，按决策时间升序。
 * 不建系列表——同名即同系列；空结果由页面/Proxy 判定为不存在。
 */
export async function getSeriesLogs(series: string, handle: string) {
  return db.trace.findMany({
    where: {
      ...buildLogWhere({ handle }),
      OR: [
        { seriesRef: { is: { name: series } } },
        { series, seriesId: null },
      ],
    },
    orderBy: [{ beforeDate: "asc" }, { id: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      beforeDate: true,
      project: { select: { name: true } },
    },
  });
}

// Proxy 前置判定：该 handle 下是否存在名为 series 的已发布系列
// （层一 handle 不存在也回 false；与日志/项目/标签同一口径，不泄露缺的是哪一层）
export async function hasPublishedSeries(series: string, handle: string) {
  const hit = await db.trace.findFirst({
    where: {
      ...buildLogWhere({ handle }),
      OR: [
        { seriesRef: { is: { name: series } } },
        { series, seriesId: null },
      ],
    },
    select: { id: true },
  });

  return hit !== null;
}

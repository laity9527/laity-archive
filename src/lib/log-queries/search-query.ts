/**
 * 文件：src/lib/logs/search-query.ts
 * 描述：日志限量搜索：标签原生 SQL 召回、正文查询与 DAL 片段生成
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取搜索查询与公开投影
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { escapeLikePattern } from "@/lib/log-search";
import { extractSnippet } from "@/lib/highlight";
import { logListSelect, type LogListItem } from "./list-query";
import {
  buildLogWhere,
  LOG_PAGE_SIZE,
  logOrderBy,
  resolveLogFilter,
  type LogSort,
  type SafeLogFilter,
} from "./query-contract";

export const logSearchSelect = {
  ...logListSelect,
  beforeContent: true,
  afterContent: true,
} as const;

export type LogSearchSnippets = {
  before: ReturnType<typeof extractSnippet>;
  after: ReturnType<typeof extractSnippet>;
};

export type LogSearchItem = LogListItem & { snippets: LogSearchSnippets };
export type LogSearchPage = { items: LogSearchItem[]; nextCursor: string | null };

/**
 * 限量搜索（O1 查询层，保真 F24 的四字段子串语义）。
 * - title / beforeContent / afterContent：Prisma `contains` + `mode: "insensitive"`；
 * - tags 是 String[]，Prisma 只支持元素级精确匹配，子串必须落到原生 SQL 的
 *   array_to_string(tags, ' ') ILIKE；pattern 经 escapeLikePattern 转义 \ % _，
 *   并以 `Prisma.sql` 参数化传入（不做字符串拼接）。
 * - 原生 SQL 的 tags 分支无法与 Prisma 的 OR 写进同一条查询，故拆两步：先取 tags 命中的 id，
 *   再把 id 作为 OR 的一支并入最终查询；基础可见性仍只由 buildLogWhere 提供（不在 SQL 里重写条件）。
 * - 上限 50（LOG_PAGE_SIZE）与列表一致，避免搜索把整库正文拉回内存。
 * 调用方：下一步的 /logs 页面接入；本轮无调用方。
 */
export async function searchLogsLimited(
  params: SafeLogFilter & {
    q: string;
    cursor?: string | null;
    take?: number;
    sort?: LogSort;
  },
): Promise<LogSearchPage> {
  const resolved = await resolveLogFilter(params);

  if (!resolved) {
    return { items: [], nextCursor: null };
  }

  const q = params.q.trim();

  if (!q) {
    return { items: [], nextCursor: null };
  }

  const take = Math.min(Math.max(params.take ?? LOG_PAGE_SIZE, 1), LOG_PAGE_SIZE);
  // LIKE 的 % _ \ 必须转义；pattern 作为参数传给原生 SQL，不拼字符串
  const pattern = `%${escapeLikePattern(q)}%`;
  // 裸 SQL 写物理表名（@@map("Log")）：Prisma 客户端用 db.trace，但物理表叫 Log。
  // V5 Phase 1 的 db.log→db.trace 机械替换曾把这里也改成 "Trace"，/api/search 即 500。
  const tagHits = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT "id" FROM "Log"
    WHERE "isPublished" = true
      AND array_to_string("tags", ' ') ILIKE ${pattern} ESCAPE '\\'
  `);
  const tagIds = tagHits.map((row) => row.id);

  const rows = await db.trace.findMany({
    where: {
      AND: [
        buildLogWhere({ ...resolved, requireOwner: true }),
        {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { beforeContent: { contains: q, mode: "insensitive" } },
            { afterContent: { contains: q, mode: "insensitive" } },
            ...(tagIds.length > 0 ? [{ id: { in: tagIds } }] : []),
          ],
        },
      ],
    },
    orderBy: logOrderBy(params.sort),
    take: take + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    select: logSearchSelect,
  });

  // 正文只用于派生片段，不随搜索结果进入 RSC/JSON；默认列表仍使用 logListSelect。
  const items = rows.slice(0, take).map((row) => {
    const { beforeContent, afterContent, ...item } = row;
    return {
      ...item,
      snippets: {
        before: extractSnippet(beforeContent, q),
        after: extractSnippet(afterContent ?? "", q),
      },
    } as LogSearchItem;
  });
  const nextCursor = rows.length > take ? items[items.length - 1]?.id ?? null : null;

  return { items, nextCursor };
}

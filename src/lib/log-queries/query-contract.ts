/**
 * 文件：src/lib/logs/query-contract.ts
 * 描述：日志 DAL 的公开可见性、租户筛选与排序契约
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从 logs.ts 原样提取；公开可见 where 的唯一构造点
 */
import type { Prisma } from "@prisma/client";
import { resolveUserId } from "@/lib/projects";
import { isTopicKey, topicTags } from "@/lib/topics";

export type SafeLogFilter = {
  project?: string;
  tag?: string;
  // 主题 key（见 src/lib/topics.ts）：与 tag 同一层 AND；非法 key 在 buildLogWhere 里忽略
  topic?: string;
  // Step 3：给了 handle 先解析成 userId 注入 where（项目详情页用它挡住同名 slug 的跨租户日志）；
  // 不给维持全局大厅口径（裁定 ①：/logs 是全站公共大厅，严格 isPublished）
  handle?: string;
};

export const projectSelect = {
  select: { name: true, slug: true, kind: true, status: true, repoUrl: true },
} as const;

// 列表/搜索的默认页大小。查询层与将来的页面分页共用这一个值，避免页面与查询各写一套。
export const LOG_PAGE_SIZE = 50;

export type LogSort = "decided" | "published";

export type ResolvedLogFilter = {
  userId?: string | null;
  // 详情与系列查询需要同步关系过滤，避免先查 User 换取 userId 增加一次 Prisma 调用
  handle?: string;
  project?: string;
  tag?: string;
  topic?: string;
  // 列表/聚合口径要跳过无主行（历史遗留），与 getSafeLogs 的内存过滤保持同一可见集合
  requireOwner?: boolean;
};

// handle → userId 的异步解析单独放这里：where 构造保持同步纯函数，
// 三个查询（getSafeLogs / getLogList / getLogFacets）都走同一条解析路径。
export async function resolveLogFilter(filter: SafeLogFilter): Promise<ResolvedLogFilter | null> {
  if (!filter.handle) {
    return { project: filter.project, tag: filter.tag, topic: filter.topic };
  }

  const userId = await resolveUserId(filter.handle);

  if (!userId) {
    return null;
  }

  return {
    userId,
    project: filter.project,
    tag: filter.tag,
    topic: filter.topic,
  };
}

// 公开可见口径的唯一构造点（D10）：isPublished 恒定，其余条件按传入收窄。
// 新增查询必须调这个函数，不得另写 where——漏一处就可能让草稿进前台。
export function buildLogWhere(params: ResolvedLogFilter): Prisma.TraceWhereInput {
  const topic = params.topic && isTopicKey(params.topic) ? params.topic : null;

  // StringNullableListFilter 一次只接受一个参数（has / hasSome 二选一），
  // 同时按单标签与主题筛选时必须拆成两个条件再用 AND 合并
  const tagConditions: Prisma.TraceWhereInput[] = [];

  if (params.tag) {
    tagConditions.push({ tags: { has: params.tag } });
  }

  if (topic) {
    tagConditions.push({ tags: { hasSome: [...topicTags(topic)] } });
  }

  // 无主行前台从不展示：getSafeLogs 在内存里跳过，列表/聚合直接在这里排除。
  // Prisma 的 isNot 与 handle 分属不同关系过滤联合类型，同时出现时用 AND 表达。
  const bothOwnerConditions = params.handle && params.requireOwner
    ? [{ user: { handle: params.handle } }, { user: { isNot: null } }] satisfies Prisma.TraceWhereInput[]
    : [];
  const andConditions = [...tagConditions, ...bothOwnerConditions];

  return {
    isPublished: true,
    ...(params.userId ? { userId: params.userId } : {}),
    ...(params.project ? { project: { slug: params.project } } : {}),
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
    ...(params.handle && !params.requireOwner ? { user: { handle: params.handle } } : {}),
    ...(params.requireOwner && !params.handle ? { user: { isNot: null } } : {}),
  };
}

// 列表排序单源：decided = 按“哪天做的决策”（beforeDate），published = 按“什么时候写出来”（publishedAt）。
// 两种都带 id 做二级键，保证游标分页稳定；publishedAt 可空，null 一律排最后
export function logOrderBy(sort?: LogSort) {
  return sort === "published"
    ? [
        { publishedAt: { sort: "desc" as const, nulls: "last" as const } },
        { id: "desc" as const },
      ]
    : [{ beforeDate: "desc" as const }, { id: "desc" as const }];
}

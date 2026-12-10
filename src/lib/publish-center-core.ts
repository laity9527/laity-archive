/**
 * 文件：src/lib/publish-center-core.ts
 * 描述：发布中心纯函数层（无 Prisma/别名依赖，node --test 可直接导入）——
 *       待发布清单分组、前台可见性落点映射、精选只读口径与规则说明。
 *       从 publish-center.ts 抽出，沿用 featured.ts 的"纯函数可单测"分层惯例。
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次1 只读骨架创建——四类分组顺序固定、落点由 kind 推导不新造路由、
 *               精选复用 pickFeatured 口径；无副作用、不查库。
 */
import { pickFeatured, type FeaturedCandidate } from "./featured.ts";

/** 待发布实体的四类归属；值与后台列表路由后缀一致 */
export const PENDING_KINDS = ["trace", "project", "service", "faq"] as const;
export type PendingKind = (typeof PENDING_KINDS)[number];

export const PENDING_KIND_LABEL: Record<PendingKind, string> = {
  trace: "工程实践",
  project: "作品档案",
  service: "服务",
  faq: "常见问题",
};

/** 每类待发布项：编辑入口指向既有后台页；无写动作（批次1 只读） */
export type PendingItem = {
  kind: PendingKind;
  id: string;
  title: string;
  updatedAt: Date;
  editHref: string;
};

export type PendingGroup = {
  kind: PendingKind;
  label: string;
  count: number;
  items: PendingItem[];
};

/** 可见性快照条目：落点是既有公开路由的文字说明，不新造路径 */
export type VisibilityItem = {
  kind: PendingKind;
  id: string;
  title: string;
  landing: readonly string[];
};

export type VisibilityGroup = {
  kind: PendingKind;
  label: string;
  count: number;
  items: VisibilityItem[];
};

/** 首页/归档精选的只读说明：口径与 pickFeatured 完全一致 */
export const FEATURED_RULE = "按已发布日志数降序、同数按最近更新，最多 3 个";

export type FeaturedItem = {
  name: string;
  slug: string;
  count: number;
};

/**
 * 前台落点映射：只用 sitemap 已收录的公开路由口径，禁止在聚合层新造路径。
 * 实践 → 案例大厅 / 详情 / 归档 / RSS；服务 → 服务页；FAQ → 问答页；项目 → 项目页 / 归档。
 */
export const LANDING_BY_KIND: Record<PendingKind, readonly string[]> = {
  trace: ["/logs 案例大厅", "/u/[handle]/logs/[slug] 详情", "/archive 归档", "/feed.xml RSS"],
  service: ["/services 服务页"],
  faq: ["/faq 问答页"],
  project: ["/projects 项目页", "/archive 归档"],
};

/** 只挑有已发布日志的项目：零日志项目只进待发布清单，不算可见内容 */
export function toFeatured<T extends FeaturedCandidate & { name: string; slug: string }>(
  board: readonly T[],
): FeaturedItem[] {
  return pickFeatured(board).map((row) => ({
    name: row.name,
    slug: row.slug,
    count: row.count,
  }));
}

/** 分组计数：分类顺序固定为 PENDING_KINDS */
export function groupPending(items: readonly PendingItem[]): PendingGroup[] {
  return PENDING_KINDS.map((kind) => {
    const groupItems = items
      .filter((item) => item.kind === kind)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    return {
      kind,
      label: PENDING_KIND_LABEL[kind],
      count: groupItems.length,
      items: groupItems,
    };
  });
}

/** 可见性落点映射：落点由 kind 推导，不随单条内容变化（禁止新造路由） */
export function mapVisibility(items: readonly VisibilityItem[]): VisibilityGroup[] {
  return PENDING_KINDS.map((kind) => {
    const groupItems = items
      .filter((item) => item.kind === kind)
      .map((item) => ({ ...item, landing: LANDING_BY_KIND[item.kind] }));
    return {
      kind,
      label: PENDING_KIND_LABEL[kind],
      count: groupItems.length,
      items: groupItems,
    };
  });
}

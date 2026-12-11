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
 * - 2026-12-10: 批次2 写入闭环——PendingItem 加 excerpt（确认弹窗前 8 字摘要）；新增批次键
 *               buildBatchKey/parseBatchKey、可写类型 isWritableKind、摘要 excerptOf、
 *               错误码映射 errorLabel；项目仍只读（WRITABLE_KINDS 不含 project）。均为纯函数。
 * - 2026-12-11: 批次3 审计视图——新增审计动作白名单 AUDIT_TAB_ACTIONS、仅含四个非敏感字段的
 *               AuditViewItem 与 mergeAuditEvents（两路合并/去重/时间降序/截断）；DAL 不改。
 * - 2026-12-11: 优化批 O1/O2——VisibilityItem 加 excerpt（下架确认可辨认）；新增纯函数
 *               publishActionLabel 按实体类型细化审计动作标签（仅展示层，不改 action 值）。
 * - 2026-12-11: BG-02——PendingItem 加可选 previewHref（仅草稿实践填），供清单直达已有草稿预览页；
 *               类型与构造分离，纯函数层无新增查询、不新造路由。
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

/** 每类待发布项：编辑入口指向既有后台页；excerpt 供逐条确认弹窗展示前 8 字摘要；
 *  previewHref 仅草稿实践有（复用 /admin/logs/[id]/preview 草稿预览页，其余类型无对应预览页） */
export type PendingItem = {
  kind: PendingKind;
  id: string;
  title: string;
  excerpt: string;
  updatedAt: Date;
  editHref: string;
  previewHref?: string;
};

/** 批次动作条目：kind + id 的组合键，Action 入参只认这个结构，禁止客户端传正文 */
export type BatchEntry = { kind: PendingKind; id: string };

/** 可批量上架/下架的类型：项目无独立发布动作（由日志派生），故只读 */
export const WRITABLE_KINDS = ["trace", "service", "faq"] as const;
export type WritableKind = (typeof WRITABLE_KINDS)[number];

export function isWritableKind(kind: PendingKind): kind is WritableKind {
  return (WRITABLE_KINDS as readonly string[]).includes(kind);
}

/**
 * 逐条确认弹窗展示用的短摘要：折叠空白后取前 8 字，超出加省略号。
 * 摘要只供管理员在后台确认"是不是这一条"，不写进审计（FR-06 只记元数据）；
 * 服务端闸门判定仍读库中完整正文，与这里展示的截断文本无关。
 */
export function excerptOf(value: string | null | undefined, max = 8): string {
  const clean = (value ?? "").replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max)}…`;
}

/** 批次键：`kind:id`，用于勾选框 value 与回执定位；id 不含冒号，解析无歧义 */
export function buildBatchKey(kind: PendingKind, id: string): string {
  return `${kind}:${id}`;
}

/** 解析批次键；非法 kind / 空 id / 多余分段一律返回 null，交给动作层计为失败项 */
export function parseBatchKey(key: string): BatchEntry | null {
  const firstColon = key.indexOf(":");
  if (firstColon <= 0 || firstColon === key.length - 1) return null;
  const kind = key.slice(0, firstColon);
  const id = key.slice(firstColon + 1);
  if (!(PENDING_KINDS as readonly string[]).includes(kind) || !id) return null;
  // id 内不再含冒号（CUID 不含），多段 key 视为非法
  if (id.includes(":")) return null;
  return { kind: kind as PendingKind, id };
}

/** 错误码 → 回执可读原因；未知码原样显示，不隐藏失败细节 */
const PUBLISH_ERROR_LABEL: Record<string, string> = {
  LOG_002: "内容不存在或不属于当前账号",
  LOG_003: "敏感信息扫描未通过（LOG_003）",
  LOG_005: "裁决门未通过，需补裁决说明（LOG_005）",
  SERVICE_003: "服务不存在",
  SERVICE_004: "服务已删除",
  FAQ_003: "问答不存在",
  FAQ_004: "问答已删除",
  UNSUPPORTED: "该类型不支持此操作（项目由已发布日志派生）",
  INVALID_KEY: "条目标识无效",
  REJECTED: "无写入权限",
};

export function errorLabel(code: string): string {
  return PUBLISH_ERROR_LABEL[code] ?? `操作失败（${code}）`;
}

/**
 * 发布中心审计视图只展示上架/下架两类动作（FR-06 命名），其它后台动作不进本视图；
 * 白名单在纯函数层固化，页面按此取数，避免把全站审计误当发布记录。
 */
export const AUDIT_TAB_ACTIONS = ["log.publish", "log.unpublish"] as const;

/**
 * 审计视图表格行：只保留四个非敏感字段，meta（可能含密钥/正文摘要）一律不带入渲染层。
 * 类型刻意不含 meta，页面拿到的完整 AuditEvent 经 mergeAuditEvents 收敛后才渲染。
 */
export type AuditViewItem = {
  id: string;
  createdAt: Date;
  action: string;
  targetType: string;
  targetId: string;
  actorId: string;
};

/**
 * 合并两路审计查询（listAuditEvents 一次只认一个 action），按时间降序取前 limit 条。
 * 去重按 id（同一事件不会因两路查询重复出现）；同时间按 id 倒序，与 DAL 排序口径一致。
 * 纯函数、不查库；DAL 保持"最新 100 条"原样，合并与截断在此完成。
 */
export function mergeAuditEvents<T extends AuditViewItem>(
  groups: readonly (readonly T[])[],
  limit = 20,
): T[] {
  const seen = new Set<string>();
  return groups
    .flat()
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) =>
      b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id),
    )
    .slice(0, limit);
}

export type PendingGroup = {
  kind: PendingKind;
  label: string;
  count: number;
  items: PendingItem[];
};

/** 可见性快照条目：落点是既有公开路由的文字说明，不新造路径；excerpt 供下架确认弹窗辨认 */
export type VisibilityItem = {
  kind: PendingKind;
  id: string;
  title: string;
  excerpt: string;
  landing: readonly string[];
};

/**
 * 审计动作标签按实体类型细化：发布中心用 log.publish/log.unpublish 记四类实体，
 * 全局 AUDIT_ACTION_LABELS 只能给出「发布实践/下架实践」（按日志命名），服务/FAQ 语义不准。
 * 本函数只在发布中心审计视图的展示层使用——action 值、全局标签表、/admin/audit 均不动。
 * 未知动作原样返回，不隐藏细节。
 */
export function publishActionLabel(action: string, targetType: string): string {
  const subject = targetType === "service" ? "服务"
    : targetType === "faq" ? "问答"
    : targetType === "project" ? "项目"
    : "实践";
  if (action === "log.publish") return targetType === "trace" ? "发布实践" : `上架${subject}`;
  if (action === "log.unpublish") return targetType === "trace" ? "下架实践" : `下架${subject}`;
  return action;
}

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

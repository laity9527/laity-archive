/**
 * 文件：src/app/admin/publish/page.tsx
 * 描述：发布中心——统一页头 + 4 张总览卡 + 实体类型筛选 + 待发布清单 + 前台可见性快照 +
 *       精选只读规则说明 + 最近发布记录（审计）。批次2 起：有 content:write 者见勾选框与逐条
 *       上架/下架动作条，VIEWER 只读无写控件；空/载/错三态。计数口径复用 getAdminOverview.draftCount；
 *       落点沿用公开路由。审计区仅 audit:read 可见，复用 listAuditEvents，只展示四列元数据。
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次1 只读骨架创建——待发布清单/可见性快照/精选规则说明三块，
 *               ?tab 服务端切换 + ?kind 实体筛选，均复用共享源；VIEWER 只读，无勾选框/写按钮。
 * - 2026-12-10: 批次2 写入闭环——loadData 带 canWrite；待发布清单接入 PublishBatchBar 上架，
 *               可见性快照的可写类型接入下架动作条；项目仍只读（由已发布日志派生，无独立发布动作）。
 * - 2026-12-11: 批次3 审计视图——第三 tab=audit 仅 audit:read 可见/可取数，直链无权限降级 pending；
 *               复用 listAuditEvents 取两类动作合并去重排序，只读四列不渲染 meta；kind 筛选与写控件不进审计区。
 * - 2026-12-11: 优化批 O1/O2——AuditView 动作标签按实体类型细化（publishActionLabel），服务/FAQ 不再误标"发布实践"；
 *               可见性快照项带摘要，下架确认弹窗可辨认（此前显示"（无）"）。
 * - 2026-12-11: BG-02 预览直达——待发布清单草稿实践行加「预览 →」链接（指向条目 previewHref，
 *               其余类型无预览页故不渲染）；编辑入口与批量动作条保持不动。
 * - 2026-12-11: OPT-02 口径统一——总览卡 hint"快照条目总数"改"可见实体数"，与概览同名卡措辞一致；
 *               可见性快照区补构成说明（实践+项目+服务+FAQ）；纯文案，计数口径未动。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PublishBatchBar, type PublishBatchItem } from "@/components/admin/PublishBatchBar";
import {
  PENDING_KINDS,
  PENDING_KIND_LABEL,
  buildBatchKey,
  getPublishCenterData,
  isWritableKind,
  type PendingKind,
  type PublishCenterData,
} from "@/lib/publish-center";
import { hasPermission } from "@/lib/permissions";
import { getAdminOverview } from "@/lib/projects";
import { listAuditEvents } from "@/lib/audit";
import {
  AUDIT_TAB_ACTIONS,
  mergeAuditEvents,
  publishActionLabel,
  type AuditViewItem,
} from "@/lib/publish-center";

export const metadata: Metadata = {
  title: "发布中心",
  robots: { index: false, follow: false },
};

export const instant = false;

type PublishPageProps = {
  searchParams: Promise<{ tab?: string | string[]; kind?: string | string[] }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseKind(value: string | undefined): PendingKind | "all" {
  return value && (PENDING_KINDS as readonly string[]).includes(value)
    ? (value as PendingKind)
    : "all";
}

/** 审计视图时间格式与 /admin/audit 同口径（UTC，秒级） */
function formatTime(value: Date) {
  return value.toISOString().slice(0, 19).replace("T", " ");
}

/**
 * 审计取数：复用既有 listAuditEvents（一次只认一个 action），两路取回后由纯函数合并去重排序；
 * 只在 audit tab 且通过 audit:read 后调用，其它视图不触发审计查询。
 */
async function loadAuditEvents() {
  const groups = await Promise.all(
    AUDIT_TAB_ACTIONS.map((action) => listAuditEvents(action)),
  );
  return mergeAuditEvents(groups);
}

/**
 * 服务端取数：会话校验后再查库（与总览页同构），DB 故障由上层 error.tsx 兜底，
 * 不在这里渲染半成品数据。
 */
async function loadData(userId: string): Promise<{
  data: PublishCenterData;
  draftCount: number;
  publishedThisWeek: number;
}> {
  const [data, overview] = await Promise.all([
    getPublishCenterData(userId),
    getAdminOverview(userId),
  ]);
  return {
    data,
    draftCount: overview.draftCount,
    publishedThisWeek: overview.publishedThisWeek,
  };
}

/** 写控件的显隐判据：与侧栏 allowedItems 同源（content:write），动作层仍二次鉴权 */
function canWriteOf(role: string): boolean {
  return hasPermission(role, "content:write");
}

/** 待发布项 → 批量动作条条目：仅可写类型进入勾选清单，项目不提供上架入口 */
function toBatchItems(data: PublishCenterData, tab: "pending" | "visibility"): PublishBatchItem[] {
  const source = tab === "pending" ? data.pending : data.visibility;
  return source.flatMap((group) =>
    group.items
      .filter((item) => isWritableKind(item.kind))
      .map((item) => ({
        key: buildBatchKey(item.kind, item.id),
        title: item.title,
        excerpt: "excerpt" in item ? item.excerpt : "",
        editHref: tab === "pending" && "editHref" in item ? item.editHref : undefined,
      })),
  );
}

export default async function PublishCenterPage({ searchParams }: PublishPageProps) {
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fpublish");
  }

  const canWrite = canWriteOf(session.role);
  const canAudit = hasPermission(session.role, "audit:read");
  const requestedTab = pick(query.tab);
  // 审计直链无权限降级到待发布（不 redirect），与 /admin/audit 的整页拒绝策略不同但同源于同一判据
  const tab: "pending" | "visibility" | "audit" =
    requestedTab === "audit"
      ? canAudit ? "audit" : "pending"
      : requestedTab === "visibility" ? "visibility" : "pending";
  const kind = parseKind(pick(query.kind));
  const { data, draftCount, publishedThisWeek } = await loadData(session.userId);
  const batchItems = tab === "audit" ? [] : toBatchItems(data, tab);
  const auditEvents = tab === "audit" ? await loadAuditEvents() : [];

  const pendingTotal = data.pending.reduce((sum, group) => sum + group.count, 0);
  const visibleTotal = data.visibility.reduce((sum, group) => sum + group.count, 0);
  const publishedCount = data.visibility.find((group) => group.kind === "trace")?.count ?? 0;

  const stats = [
    { label: "待发布", value: pendingTotal, hint: "草稿实践 / 零日志项目 / 禁用服务与问答" },
    { label: "已发布实践", value: publishedCount, hint: "已上架的能力案例" },
    { label: "前台可见", value: visibleTotal, hint: "可见实体数" },
    { label: "本周发布", value: publishedThisWeek, hint: "滚动 7 天" },
  ];

  const kindHref = (next: PendingKind | "all") =>
    `/admin/publish?tab=${tab === "audit" ? "pending" : tab}${next === "all" ? "" : `&kind=${next}`}`;
  const tabHref = (next: "pending" | "visibility" | "audit") =>
    `/admin/publish?tab=${next}${next === "audit" || kind === "all" ? "" : `&kind=${kind}`}`;

  return (
    <>
      <AdminPageHeader
        domain="PUBLISH · 工作台"
        title="发布中心"
        description={
          canWrite
            ? "一处看到所有待发布内容与前台可见性，勾选后逐条确认上架或下架。"
            : "一处看到所有待发布内容与前台可见性。当前角色为只读视图，可查看但不可改动。"
        }
        actions={<Link href="/admin" className="ui-action">← 概览</Link>}
      />

      <div className="ui-stat-grid mt-8" role="group" aria-label="发布总览">
        {stats.map((item) => (
          <div key={item.label} className="ui-stat">
            <p className="ui-stat-label">{item.label}</p>
            <p className="ui-stat-value">{item.value}</p>
            <p className="mt-2 font-sans text-xs text-ink-soft">{item.hint}</p>
          </div>
        ))}
      </div>

      <nav aria-label="发布中心视图" className="mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-y border-hairline py-3 font-sans text-xs">
        <Link href={tabHref("pending")} aria-current={tab === "pending" ? "page" : undefined}
          className={tab === "pending" ? "border-b border-brown text-brown" : "border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"}>
          待发布清单
        </Link>
        <Link href={tabHref("visibility")} aria-current={tab === "visibility" ? "page" : undefined}
          className={tab === "visibility" ? "border-b border-brown text-brown" : "border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"}>
          前台可见性快照
        </Link>
        {canAudit && (
          <Link href={tabHref("audit")} aria-current={tab === "audit" ? "page" : undefined}
            className={tab === "audit" ? "border-b border-brown text-brown" : "border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"}>
            最近发布记录
          </Link>
        )}
      </nav>

      {tab !== "audit" && (
        <nav aria-label="按实体类型筛选" className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2 font-sans text-xs">
          <Link href={kindHref("all")} aria-current={kind === "all" ? "true" : undefined}
            className={kind === "all" ? "text-ink underline" : "text-ink-soft hover:text-ink"}>
            全部
          </Link>
          {PENDING_KINDS.map((item) => (
            <Link key={item} href={kindHref(item)} aria-current={kind === item ? "true" : undefined}
              className={kind === item ? "text-ink underline" : "text-ink-soft hover:text-ink"}>
              {PENDING_KIND_LABEL[item]}
            </Link>
          ))}
        </nav>
      )}

      {tab === "pending" ? (
        <PendingView data={data} kind={kind} draftCount={draftCount} canWrite={canWrite} batchItems={batchItems} />
      ) : tab === "visibility" ? (
        <VisibilityView data={data} kind={kind} canWrite={canWrite} batchItems={batchItems} />
      ) : (
        <AuditView events={auditEvents} />
      )}
    </>
  );
}

function PendingView({
  data,
  kind,
  draftCount,
  canWrite,
  batchItems,
}: {
  data: PublishCenterData;
  kind: PendingKind | "all";
  draftCount: number;
  canWrite: boolean;
  batchItems: PublishBatchItem[];
}) {
  const groups = data.pending.filter((group) => kind === "all" || group.kind === kind);
  const total = groups.reduce((sum, group) => sum + group.count, 0);

  return (
    <section className="ui-section" aria-labelledby="pending-title">
      <div className="ui-section-head">
        <h2 id="pending-title" className="ui-section-title">
          待发布清单
          <span className="ui-section-index">共 {total} 条</span>
        </h2>
        <span className="font-sans text-xs text-ink-soft">草稿实践 {draftCount} 条（与总览同源）</span>
      </div>

      {total === 0 ? (
        <p className="ui-empty" role="status">
          当前筛选下没有待发布内容。新建一条实践后，它会先出现在待发布清单里。
        </p>
      ) : (
        <div className="mt-5 grid gap-5">
          {groups.map((group) => (
            <section key={group.kind} className="ui-panel" aria-labelledby={`pending-${group.kind}`}>
              <div className="ui-panel-head">
                <span id={`pending-${group.kind}`} className="ui-panel-title">
                  {group.label}
                </span>
                <span className="font-mono text-xs text-ink-soft">{group.count} 条</span>
              </div>
              <div className="ui-panel-body">
                {group.items.length === 0 ? (
                  <p className="font-sans text-xs text-ink-soft">本类暂无待发布内容。</p>
                ) : (
                  <ul>
                    {group.items.map((item) => (
                      <li key={item.id} className="ui-row">
                        <div className="min-w-0 flex-1">
                          <p className="font-serif text-base text-ink">{item.title}</p>
                          <p className="mt-1 font-mono text-xs text-ink-soft">
                            更新于 {item.updatedAt.toISOString().slice(0, 10)}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                          {item.previewHref && <Link href={item.previewHref} className="ui-action">预览 →</Link>}
                          <Link href={item.editHref} className="ui-action">编辑入口 →</Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
          {canWrite && batchItems.length > 0 && (
            <PublishBatchBar mode="publish" items={batchItems} />
          )}
        </div>
      )}
    </section>
  );
}

function VisibilityView({
  data,
  kind,
  canWrite,
  batchItems,
}: {
  data: PublishCenterData;
  kind: PendingKind | "all";
  canWrite: boolean;
  batchItems: PublishBatchItem[];
}) {
  const groups = data.visibility.filter((group) => kind === "all" || group.kind === kind);
  const total = groups.reduce((sum, group) => sum + group.count, 0);

  return (
    <section className="ui-section" aria-labelledby="visibility-title">
      <div className="ui-section-head">
        <h2 id="visibility-title" className="ui-section-title">
          前台可见性快照
          <span className="ui-section-index">共 {total} 条</span>
        </h2>
        <span className="font-sans text-xs text-ink-soft">只读 · 由 DAL 口径推导</span>
      </div>
      <p className="mt-3 font-sans text-xs text-ink-soft">
        可见实体数 = 已发布实践 + 已上线项目 + 启用的服务与问答，按实体逐条计数（非前台落点次数）。
      </p>

      {total === 0 ? (
        <p className="ui-empty" role="status">当前筛选下没有前台可见内容。</p>
      ) : (
        <div className="mt-5 grid gap-5">
          {groups.map((group) => (
            <section key={group.kind} className="ui-panel" aria-labelledby={`vis-${group.kind}`}>
              <div className="ui-panel-head">
                <span id={`vis-${group.kind}`} className="ui-panel-title">{group.label}</span>
                <span className="font-mono text-xs text-ink-soft">{group.count} 条</span>
              </div>
              <div className="ui-panel-body">
                <ul>
                  {group.items.map((item) => (
                    <li key={item.id} className="ui-row">
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-base text-ink">{item.title}</p>
                        <p className="mt-1 font-sans text-xs text-ink-soft">
                          前台落点：{item.landing.join(" · ")}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
          {canWrite && batchItems.length > 0 && (
            <PublishBatchBar mode="unpublish" items={batchItems} />
          )}
        </div>
      )}

      <section className="ui-panel mt-6" aria-labelledby="featured-rule">
        <div className="ui-panel-head">
          <span id="featured-rule" className="ui-panel-title">精选项目 · 规则说明（只读）</span>
        </div>
        <div className="ui-panel-body">
          <p className="font-sans text-xs leading-relaxed text-ink-soft">{data.featuredRule}</p>
          {data.featured.length > 0 ? (
            <ol className="mt-3 font-sans text-sm text-ink">
              {data.featured.map((item, index) => (
                <li key={item.slug} className="py-1">
                  {index + 1}. {item.name}（{item.count} 条已发布日志）
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 font-sans text-xs text-ink-soft">当前没有符合精选条件的项目（需至少有 1 条已发布日志）。</p>
          )}
          <p className="mt-3 font-sans text-xs text-ink-soft">
            精选由内容自然产生，本页不提供手动勾选入口。
          </p>
        </div>
      </section>
    </section>
  );
}

/**
 * 审计视图：最近发布记录（上架/下架）只读区。
 * 只渲染时间/动作/对象/操作者四列元数据——AuditViewItem 类型刻意不含 meta，
 * 不展示正文、token、密钥；表格形态与 /admin/audit 同构（窄屏横滑提示）。
 */
function AuditView({ events }: { events: AuditViewItem[] }) {
  return (
    <section className="ui-section" aria-labelledby="audit-title">
      <div className="ui-section-head">
        <h2 id="audit-title" className="ui-section-title">
          最近发布记录
          <span className="ui-section-index">共 {events.length} 条</span>
        </h2>
        <span className="font-sans text-xs text-ink-soft">只读 · 仅上架/下架 · 不含正文</span>
      </div>

      {events.length === 0 ? (
        <p className="ui-empty" role="status">
          还没有发布记录。上架或下架内容后会出现在这里。
        </p>
      ) : (
        <>
          <p className="admin-table-hint">表格可左右滑动查看完整内容</p>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-paper">
                <tr className="border-y border-hairline font-sans text-xs text-ink-soft">
                  <th scope="col" className="py-2 font-normal">时间（UTC）</th>
                  <th scope="col" className="py-2 font-normal">动作</th>
                  <th scope="col" className="py-2 font-normal">对象</th>
                  <th scope="col" className="py-2 font-normal">操作者</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id} className="border-b border-hairline align-top font-sans text-xs">
                    <td className="whitespace-nowrap py-3.5 pr-5 font-mono text-ink-soft">
                      {formatTime(event.createdAt)}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 text-ink">
                      {publishActionLabel(event.action, event.targetType)}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 font-mono text-ink-soft">
                      {event.targetType} · {event.targetId.slice(0, 10)}…
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 font-mono text-ink-soft">
                      {event.actorId.slice(0, 10)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

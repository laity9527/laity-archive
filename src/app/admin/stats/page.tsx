/**
 * 文件：src/app/admin/stats/page.tsx
 * 描述：统计看板（Phase 4 升级）：线索/媒体/访问计数/派生指标四块；状态分布与媒体占比
 *       用内联 SVG 水平条形（纯自绘，零图表库零依赖）；数字来自 loadStats 只读聚合
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（Phase 3 任务 3）。loadStats 纯读口径，页面无任何写操作；
 *               无图表无看板布局，仅数字文本
 * - 2026-11-19: V5 Phase 4 任务 2：升级为看板——四块布局，状态分布与媒体占比用内联 SVG
 *               水平条形（fill 走既有颜色令牌，条宽按占最大值比例）；派生指标区
 *               （近 7 天发布/待锚定版本/反转率，null 显示 —）；鉴权与只读口径不变
  * - 2026-12-02: V10 后台可用性——标题区新增可折叠「这是什么 · 怎么用？」说明面板；业务逻辑与路由未动。
  * - 2026-12-04: 页面头接入统一组件并补说明；四块裸 section 改面板分区，只读聚合口径与 SVG 条形未动。
  * - 2026-12-08: 批次4 收口——四个 KPI 卡加「查看明细」下钻链接（跳对应列表页/带筛选参数）；只读聚合口径未动。
  * - 2026-12-08: T01 统计范围切换——新增 ?range=7|30|90 切换（URL 参数 + aria-current）、两个时间窗指标的环比、
  *               每个数字的来源与刷新时间标注；快照类指标标「快照，无环比」。只读聚合口径未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { loadStats } from "@/lib/stats-admin";
import { RANGE_DAYS, normalizeRangeDays } from "@/lib/stats-core";

import { AdminHelp } from "@/components/admin/AdminHelp";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";

export const metadata: Metadata = {
  title: "统计",
  robots: { index: false, follow: false },
};

export const instant = false;

const STATUS_LABELS: Record<string, string> = {
  NEW: "新线索",
  REPLIED: "已回复",
  ARCHIVED: "已关闭",
  SPAM: "垃圾",
};

const STATUS_ORDER = ["NEW", "REPLIED", "ARCHIVED", "SPAM"] as const;

/** 内联 SVG 水平条形（纯自绘）：条宽按 value/max 比例，轨道与条用既有颜色令牌 */
function StatBar({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;

  return (
    <div className="flex items-center gap-3">
      <span className="w-16 shrink-0 font-sans text-xs text-ink-soft">{label}</span>
      <svg
        className="h-2.5 min-w-0 flex-1"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label} ${value}`}
      >
        <rect width="100" height="10" className="fill-hairline" />
        {value > 0 && <rect width={percent} height="10" className="fill-ink-soft" />}
      </svg>
      <span className="w-12 shrink-0 text-right font-mono text-xs text-ink">{value}</span>
    </div>
  );
}

function dictText(dict: Record<string, number>): string {
  const keys = Object.keys(dict);
  if (keys.length === 0) return "0";
  return keys
    .map((key) => `${STATUS_LABELS[key] ?? key} ${dict[key]}`)
    .join(" · ");
}

/** 环比文案：上一窗口为 0（null）显示 —，正数带 + 号 */
function deltaText(value: number | null): string {
  if (value === null) return "—";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

/** 每个数字的来源与刷新时间；快照类指标额外标「快照，无环比」 */
function SourceNote({
  source,
  refreshedAt,
  snapshot = false,
}: {
  source: string;
  refreshedAt: string;
  snapshot?: boolean;
}) {
  return (
    <p className="mt-2 font-sans text-xs text-ink-soft">
      来源：{source} · 刷新：{refreshedAt}
      {snapshot ? " · 快照，无环比" : ""}
    </p>
  );
}

type StatsPageProps = {
  searchParams: Promise<{ range?: string | string[] }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminStatsPage({ searchParams }: StatsPageProps) {
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fstats");

  const rangeDays = normalizeRangeDays(pick(query.range));
  const stats = await loadStats(rangeDays);
  const refreshedAt = `${stats.generatedAt.slice(0, 16).replace("T", " ")} UTC`;
  const statusMax = Math.max(1, ...Object.values(stats.leads.byStatus));
  const mediaMax = Math.max(1, stats.media.total, stats.media.deleted, stats.media.evidence);
  const overturnText =
    stats.derived.overturnRate === null
      ? "—"
      : `${Math.round(stats.derived.overturnRate * 100)}%`;

  return (
    <>
      <AdminPageHeader
        domain="INSIGHT · 洞察"
        title="统计"
        description="全站数据的只读快照，用于观察线索处理、媒体在库与发布节奏；所有数字均由数据库实时聚合。"
        actions={
          <Link href="/admin" className="ui-btn ui-btn--quiet">
            ← 概览
          </Link>
        }
      />

      <AdminHelp kind="stats" />

      <nav
        aria-label="统计范围"
        className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-y border-hairline py-3 font-sans text-xs"
      >
        {RANGE_DAYS.map((days) => (
          <Link
            key={days}
            href={`/admin/stats?range=${days}`}
            aria-current={days === rangeDays ? "true" : undefined}
            className={
              days === rangeDays
                ? "border-b border-ink text-ink"
                : "border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"
            }
          >
            近 {days} 天
          </Link>
        ))}
        <span className="font-mono text-ink-soft">
          窗口 {stats.window.start.slice(0, 10)} → {stats.window.end.slice(0, 10)}
        </span>
      </nav>

      <div className="ui-stat-grid mt-6">
        <div className="ui-stat">
          <p className="ui-stat-label"><Link href="/admin/leads" className="ui-stat-link" aria-label="查看线索总量明细">线索总量 <span aria-hidden>↗</span></Link></p>
          <p className="ui-stat-value">{stats.leads.total}</p>
          <SourceNote source="Lead 表 count" refreshedAt={refreshedAt} snapshot />
        </div>
        <div className="ui-stat">
          <p className="ui-stat-label"><Link href="/admin/leads?status=NEW" className="ui-stat-link" aria-label="查看待处理线索明细">待处理线索 <span aria-hidden>↗</span></Link></p>
          <p className="ui-stat-value">{stats.leads.new}</p>
          <SourceNote source="Lead 表 status=NEW count" refreshedAt={refreshedAt} snapshot />
        </div>
        <div className="ui-stat">
          <p className="ui-stat-label"><Link href="/admin/media" className="ui-stat-link" aria-label="查看媒体在库明细">媒体在库 <span aria-hidden>↗</span></Link></p>
          <p className="ui-stat-value">{stats.media.total}</p>
          <SourceNote source="Media 表 deletedAt 为空 count" refreshedAt={refreshedAt} snapshot />
        </div>
        <div className="ui-stat">
          <p className="ui-stat-label"><Link href="/admin/logs?status=published" className="ui-stat-link" aria-label={`查看近 ${rangeDays} 天发布明细`}>近 {rangeDays} 天发布 <span aria-hidden>↗</span></Link></p>
          <p className="ui-stat-value">{stats.window.published.current}</p>
          <p className="mt-1 font-mono text-xs text-ink-soft">
            环比 {deltaText(stats.window.published.deltaPercent)}（上一窗口 {stats.window.published.previous}）
          </p>
          <SourceNote source="Trace 表已发布 + publishedAt 窗口 count" refreshedAt={refreshedAt} />
        </div>
      </div>

      <section className="ui-panel mt-6">
        <div className="ui-panel-head">
          <h2 className="ui-panel-title">线索状态分布</h2>
          <span className="font-mono text-xs text-ink-soft">
            快照 {stats.generatedAt.slice(0, 16).replace("T", " ")} UTC
          </span>
        </div>
        <div className="ui-panel-body">
        <p className="font-mono text-sm text-ink">
          总量 {stats.leads.total} · 待处理 {stats.leads.new} · 近 {rangeDays} 天 {stats.window.leads.current}
        </p>
        <p className="mt-1 font-mono text-xs text-ink-soft">
          近 {rangeDays} 天线索环比 {deltaText(stats.window.leads.deltaPercent)}（上一窗口 {stats.window.leads.previous}）
        </p>
        <div className="mt-4 flex flex-col gap-2.5">
          {STATUS_ORDER.map((status) => (
            <StatBar
              key={status}
              label={STATUS_LABELS[status]}
              value={stats.leads.byStatus[status] ?? 0}
              max={statusMax}
            />
          ))}
        </div>
        <p className="mt-3 font-sans text-xs text-ink-soft">状态分布：{dictText(stats.leads.byStatus)}</p>
        <SourceNote source="Lead 表 groupBy status + createdAt 窗口 count" refreshedAt={refreshedAt} />
        </div>
      </section>

      <section className="ui-panel mt-6">
        <div className="ui-panel-head"><h2 className="ui-panel-title">媒体构成</h2></div>
        <div className="ui-panel-body">
        <div className="flex flex-col gap-2.5">
          <StatBar label="在库" value={stats.media.total} max={mediaMax} />
          <StatBar label="回收站" value={stats.media.deleted} max={mediaMax} />
          <StatBar label="证据" value={stats.media.evidence} max={mediaMax} />
        </div>
        <p className="mt-3 font-sans text-xs text-ink-soft">
          占比以三者的最大值为满条基准；证据媒体为 isEvidence 且未软删。
        </p>
        <SourceNote source="Media 表 deletedAt / isEvidence count" refreshedAt={refreshedAt} snapshot />
        </div>
      </section>

      <div className="ui-stat-grid mt-6">
        <section className="ui-panel ui-panel-body">
          <h2 className="ui-panel-title">访问计数</h2>
          <p className="mt-3 font-mono text-sm text-ink">
            服务页 {stats.visits.services.services ?? 0} · FAQ 页 {stats.visits.faq.faq ?? 0}
          </p>
          <p className="mt-2 font-sans text-xs text-ink-soft">内存计数，重启清零。</p>
          <SourceNote source="进程内计数器快照（非数据库）" refreshedAt={refreshedAt} snapshot />
        </section>
        <section className="ui-panel ui-panel-body">
          <h2 className="ui-panel-title">派生指标</h2>
          <p className="mt-3 font-mono text-sm text-ink">
            近 7 天发布 {stats.derived.publishedLast7Days} · 待锚定版本 {stats.derived.pendingAnchorVersions} ·
            反转率 {overturnText}
          </p>
          <p className="mt-2 font-sans text-xs text-ink-soft">
            反转率 = 被推翻 / (已验证 + 被推翻)，已发布轨迹口径；「—」表示暂无已裁决轨迹。
          </p>
          <SourceNote source="Trace / TraceRevision 聚合（固定 7 天与全量口径）" refreshedAt={refreshedAt} snapshot />
        </section>
      </div>
    </>
  );
}

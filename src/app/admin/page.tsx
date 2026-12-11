/**
 * 文件：src/app/admin/page.tsx
 * 描述：后台概览：项目/发布/草稿计数、近 12 周发布节奏、待处理草稿与数据工具入口。
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建
 * - 2026-10-30: 最近动态加编辑链接、底部加新建实践入口（Phase 4，经批准改本清单外文件）
 * - 2026-11-02: 补 instant 注释（false 是退出即时导航校验，不改变渲染方式）
 * - 2026-11-03: 接收 ?deleted=1，删除后回概览时给出结果提示
 * - 2026-11-04: 概览状态横幅补 role=alert（D27）
 * - 2026-11-05: 三项计数、区块标题与列表状态标签中文化（不译数据，isPublished 判定未动）；中文标签去 font-mono 与 0.2em 字距，计数值与带日期的状态格仍用 font-mono
 * - 2026-11-05: 状态格拆成两层 span——「已发布/草稿」走 font-sans、日期走 font-mono（时间戳强制等宽），外层只留 ml-auto 与字号色
 * - 2026-11-06: 空态 NO LOG YET 改「暂无日志」并去 font-mono（中文标签走 Inter）
 * - 2026-11-06: 第三批去英文——DELETED 横幅去掉英文前缀，中文句自解释；?deleted= 参数名与 errorCodeChip 未动
 * - 2026-11-09: V2.0 Step 4-B：概览取数带 session.userId（布局的会话检查不阻塞页面并行渲染，本页自查会话后再查库）
 * - 2026-11-10: V2.0 Step 5 Commit 3：概览加 [ 从 GitHub 同步 ] 按钮与结果横幅（?synced/skipped/SYNC_001）
 * - 2026-11-12: F25：概览加 [ 导出所有数据 ] 下载入口（与同步按钮同一行）与 EXPORT_001 横幅
 * - 2026-11-12: F25 收口：导出入口由客户端按钮改为锚点指向 /admin/export 路由处理器
 * - 2026-11-13: Phase C 概览重排：标题区补「新建实践」主入口；三项计数改卡片；「最近动态」改「继续处理」只列草稿；同步/导出/项目入口收进「数据与发布」区
 * - 2026-11-16: 评审 G12：四张计数卡下加「近 12 周发布」纯 CSS 柱状条（周一起算、UTC 切桶），只展示发布节奏，不引图表库
 * - 2026-11-19: V5 Phase 5 子任务4 a11y：补页级 metadata 标题"概览"
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——概览改为面板化统计台，区块名改「发布节奏 / 待处理草稿 / 数据工具」，
 *               取数、同步/导出动作与全部回执语义未动。
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-02: V12 模块导览旧术语清理为「实践大厅」，网格改三列均衡排布。
  * - 2026-12-04: 页面头接入统一 AdminPageHeader（域徽标/标题/说明/主动作四段），字号收敛到 text-3xl；
 *               取数、计数、发布节奏与数据工具逻辑未动。
 * - 2026-12-08: V24 权限收口——?denied=1 补可见横幅，越权重定向不再静默；取数与动作未动。
 * - 2026-12-08: 批次4 收口——四个 KPI 标签加「查看明细」下钻链接（跳带筛选参数的列表页）；计数口径与取数未动。
 * - 2026-12-08: 批次5 步骤①——新建实践/草稿编辑/GitHub 同步按 content:write 隐藏；导出(audit:read)与站点设置(settings:write)入口留待步骤②。
 * - 2026-12-08: 批次5 步骤②——导出按 audit:read、站点设置按 settings:write 隐藏，与各自动作层判据同源；下钻与只读内容保留。
 * - 2026-12-09: V34 三角色走查修复——「编辑前台菜单 →」与模块导览「前台外观」的「后台管理 →」两处指向
 *               /admin/settings#appearance 的入口补按 settings:write 隐藏（ADMIN / EDITOR 实测为死路）；
 *               其余五个模块的入口指向只读列表页，不受影响。
 * - 2026-12-09: V35 KPI 加新线索数——第 5 张卡，取数走 getAdminOverview 并入的 lead count
 *               （status=NEW 含软删，与 ?status=NEW 下钻一致）；线索页四角色可达，下钻不成死路。
 * - 2026-12-10: P1-4 KPI 改 3+2 网格——第 5 张卡原在四列网格下独占一行，桌面改三列让两行都不落单；取数、下钻与计数口径未动。
 * - 2026-12-10: 发布中心批次1 FR-05——新增「发布视角」三卡（待发布/本周发布/可见性快照），
 *               同源复用 getPublishCenterData 与 getAdminOverview；原五卡与下钻契约未动。
 * - 2026-12-11: OPT-02 口径统一——可见性快照卡 hint 措辞与发布中心对齐（可见实体数），
 *               计数口径与取数未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { syncGithubAction } from "@/app/admin/sync-actions";
import { requireAdminSession } from "@/auth";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { errorTextOf } from "@/lib/error-text";
import { pickParam } from "@/lib/forms";
import type { Permission } from "@/lib/permissions";
import { getPublishCenterData } from "@/lib/publish-center";
import { getAdminOverview } from "@/lib/projects";

export const metadata: Metadata = {
  title: "概览",
};

export const instant = false;

/** 后台模块导览：让每个配置项对应的前台位置一眼可见 */
const MODULE_GUIDE: ReadonlyArray<{
  title: string;
  admin: string;
  front: string;
  note: string;
  /** admin 指向受限页时声明所需权限；无该权限的角色不渲染「后台管理」入口 */
  permission?: Permission;
}> = [
  { title: "工程实践", admin: "/admin/logs", front: "/logs", note: "Before/After 判断复盘；发布后写入 SHA-256 摘要，前台出现在实践大厅与首页最近更新。" },
  { title: "作品档案", admin: "/admin/projects", front: "/projects", note: "按项目聚合的档案，前台出现在项目页、首页精选与归档索引。" },
  { title: "服务", admin: "/admin/services", front: "/services", note: "只展示已启用条目，前台出现在服务页与首页服务卡片。" },
  { title: "常见问题", admin: "/admin/faqs", front: "/faq", note: "只展示已启用条目，前台出现在常见问题页与首页常见问题区。" },
  { title: "联系线索", admin: "/admin/leads", front: "/lead", note: "前台联系表单的提交收件箱，不对访客公开。" },
  { title: "前台外观", admin: "/admin/settings#appearance", front: "/", note: "菜单、公告、首页区块、页脚与主题色统一在此配置。", permission: "settings:write" },
];

type AdminHomePageProps = {
  searchParams: Promise<{
    deleted?: string | string[];
    synced?: string | string[];
    skipped?: string | string[];
    error?: string | string[];
    denied?: string | string[];
  }>;
};

export default async function AdminHomePage({
  searchParams,
}: AdminHomePageProps) {
  const query = await searchParams;
  const deleted = pickParam(query.deleted);
  const synced = pickParam(query.synced);
  const skipped = pickParam(query.skipped);
  const errorCode = pickParam(query.error);
  const denied = pickParam(query.denied) === "1";
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin");
  }
  const canWrite = session.permissions.includes("content:write");
  const canAuditRead = session.permissions.includes("audit:read");
  const canSettingsWrite = session.permissions.includes("settings:write");

  const [
    {
      projectCount,
      publishedCount,
      draftCount,
      publishedThisWeek,
      newLeadCount,
      recentDrafts,
      trendStarts,
      weeklyPublishes,
    },
    publishData,
  ] = await Promise.all([
    getAdminOverview(session.userId),
    getPublishCenterData(session.userId),
  ]);

  // 发布视角三卡：与 /admin/publish 顶部四卡同源——待发布=跨4类清单总数、
  // 可见性=快照条目总数、本周发布=getAdminOverview.publishedThisWeek（不另起口径）。
  const pendingTotal = publishData.pending.reduce((sum, group) => sum + group.count, 0);
  const visibleTotal = publishData.visibility.reduce((sum, group) => sum + group.count, 0);

  const stats = [
    { label: "项目总数", value: projectCount, href: "/admin/projects" },
    { label: "已发布", value: publishedCount, href: "/admin/logs?status=published" },
    { label: "草稿", value: draftCount, href: "/admin/logs?status=draft" },
    { label: "新线索", value: newLeadCount, href: "/admin/leads?status=NEW" },
    { label: "近 7 天发布", value: publishedThisWeek, href: "/admin/logs?status=published" },
  ];

  const trendTotal = weeklyPublishes.reduce((sum, count) => sum + count, 0);
  const trendPeak = Math.max(...weeklyPublishes, 0);
  const trendScale = Math.max(trendPeak, 1);
  const trendDay = (date: Date) => `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;

  return (
    <>
      <AdminPageHeader
        domain="OVERVIEW · 控制台"
        title="概览"
        description="档案库当前状态与需要处理的工作，都收在这一页。"
        actions={
          <Link href="/admin/logs/new" className="ui-btn ui-btn--primary" hidden={!canWrite}>
            新建实践
          </Link>
        }
      />

      {denied && (
        <p role="alert" className="ui-alert mt-6">
          当前角色无权执行该操作，已为你返回概览。
        </p>
      )}

      {deleted && (
        <p role="alert" className="ui-alert mt-6">
          该实践已彻底删除，正文与摘要都不再保留
        </p>
      )}

      {synced !== undefined && (
        <p role="alert" className="ui-alert mt-6">
          成功同步 {synced} 条，跳过 {skipped ?? 0} 条
        </p>
      )}

      {errorCode === "SYNC_001" && (
        <p role="alert" className="ui-alert mt-6">
          请先退出并重新登录以绑定 GitHub 授权
        </p>
      )}

      {errorCode === "EXPORT_001" && (
        <p role="alert" className="ui-alert mt-6">
          导出失败，请稍后重试
        </p>
      )}

      {errorCode && errorCode !== "SYNC_001" && errorCode !== "EXPORT_001" && (
        <p role="alert" className="ui-alert mt-6">
          {errorCode} · {errorTextOf(errorCode, "log")}
        </p>
      )}

      <div className="ui-stat-grid ui-stat-grid--five mt-8">
        {stats.map((item) => (
          <div key={item.label} className="ui-stat">
            <p className="ui-stat-label"><Link href={item.href} className="ui-stat-link" aria-label={`查看${item.label}明细`}>{item.label} <span aria-hidden>↗</span></Link></p>
            <p className="ui-stat-value">{item.value}</p>
          </div>
        ))}
      </div>

      <section className="ui-section" aria-labelledby="publish-view-title">
        <div className="ui-section-head">
          <h2 id="publish-view-title" className="ui-section-title">发布视角</h2>
          <Link href="/admin/publish" className="ui-action">进入发布中心 →</Link>
        </div>
        <div className="ui-stat-grid mt-5">
          <div className="ui-stat">
            <p className="ui-stat-label"><Link href="/admin/publish?tab=pending" className="ui-stat-link" aria-label="查看待发布明细">待发布 <span aria-hidden>↗</span></Link></p>
            <p className="ui-stat-value">{pendingTotal}</p>
            <p className="mt-2 font-sans text-xs text-ink-soft">草稿实践 {draftCount} 条，含零日志项目与禁用项</p>
          </div>
          <div className="ui-stat">
            <p className="ui-stat-label"><Link href="/admin/logs?status=published" className="ui-stat-link" aria-label="查看本周发布明细">本周发布 <span aria-hidden>↗</span></Link></p>
            <p className="ui-stat-value">{publishedThisWeek}</p>
            <p className="mt-2 font-sans text-xs text-ink-soft">滚动 7 天，与总览已发布同源</p>
          </div>
          <div className="ui-stat">
            <p className="ui-stat-label"><Link href="/admin/publish?tab=visibility" className="ui-stat-link" aria-label="查看可见性快照明细">可见性快照 <span aria-hidden>↗</span></Link></p>
            <p className="ui-stat-value">{visibleTotal}</p>
            <p className="mt-2 font-sans text-xs text-ink-soft">可见实体数</p>
          </div>
        </div>
      </section>

      <section className="ui-section" aria-labelledby="module-guide-title">
        <div className="ui-section-head">
          <h2 id="module-guide-title" className="ui-section-title">内容模块导览</h2>
          <Link href="/admin/settings#appearance" className="ui-action" hidden={!canSettingsWrite}>编辑前台菜单 →</Link>
        </div>
        <div className="ui-panel mt-5 p-5 module-guide">
          {MODULE_GUIDE.map((item) => (
            <div key={item.title} className="module-guide__item">
              <p className="module-guide__title">{item.title}</p>
              <p className="module-guide__note">{item.note}</p>
              <p className="module-guide__links">
                <Link href={item.admin} hidden={item.permission ? !session.permissions.includes(item.permission) : undefined}>后台管理 →</Link>
                <Link href={item.front}>前台查看 →</Link>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="ui-panel mt-6" aria-labelledby="publish-trend-title">
        <div className="ui-panel-head">
          <span id="publish-trend-title" className="ui-panel-title">发布节奏 · 近 12 周</span>
          <span className="font-mono text-xs text-ink-soft">
            共 {trendTotal} 条 · 单周最高 {trendPeak}
          </span>
        </div>
        <div className="ui-panel-body">
          <div
            role="img"
            aria-label={`近 12 周发布趋势：共 ${trendTotal} 条，单周最高 ${trendPeak} 条`}
            className="flex h-20 items-end gap-1 border-b border-line"
          >
            {weeklyPublishes.map((count, index) => {
              const start = trendStarts[index];
              const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
              const height =
                count === 0
                  ? "2px"
                  : `${Math.max(8, Math.round((count / trendScale) * 100))}%`;

              return (
                <div
                  key={start.toISOString()}
                  aria-hidden="true"
                  title={`${trendDay(start)}–${trendDay(end)} · ${count} 条`}
                  className={`flex-1 ${count === 0 ? "bg-line" : "bg-accent"}`}
                  style={{ height }}
                />
              );
            })}
          </div>
          <div className="mt-2 flex justify-between font-mono text-xs text-ink-soft">
            <span>{trendDay(trendStarts[0])}</span>
            <span>本周</span>
          </div>
        </div>
      </section>

      <section className="ui-section">
        <div className="ui-section-head">
          <h2 className="ui-section-title">
            待处理草稿
          </h2>
          <Link href="/admin/logs?status=draft" className="ui-action">
            全部草稿 →
          </Link>
        </div>

        {recentDrafts.length === 0 ? (
          <p className="ui-empty">暂无草稿。新实践保存后会先落在这里。</p>
        ) : (
          <ul className="ui-panel mt-5 px-4">
            {recentDrafts.map((log) => (
              <li key={log.id} className="ui-row">
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-base font-medium text-ink">{log.title}</p>
                  <p className="mt-1 font-mono text-xs text-ink-soft">{log.project.name}</p>
                </div>
                <span className="ui-chip">草稿 · {log.updatedAt.toISOString().slice(0, 10)}</span>
                <Link href={`/admin/logs/${log.id}/edit`} className="ui-btn" hidden={!canWrite}>
                  编辑
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ui-section">
        <div className="ui-section-head">
          <h2 className="ui-section-title">
            数据工具
          </h2>
          <span className="font-mono text-xs text-ink-soft">DATA & PUBLISH</span>
        </div>
        <div className="ui-panel mt-5 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <form action={syncGithubAction} className="inline" hidden={!canWrite}>
              <SubmitButton
                label="从 GitHub 同步"
                pendingLabel="同步中…"
                className="ui-btn"
              />
            </form>
            <a href="/admin/export" className="ui-btn" hidden={!canAuditRead}>导出所有数据</a>
            <Link href="/admin/projects" className="ui-action">管理项目 →</Link>
            <Link href="/admin/settings" className="ui-action" hidden={!canSettingsWrite}>站点设置 →</Link>
          </div>
          <p className="mt-4 max-w-2xl font-sans text-xs leading-relaxed text-ink-soft">
            同步会拉取公开仓库的提交生成草稿，挂在 github-sync 项目下；导出包含当前账号全部项目与实践（含草稿）。
            草稿对外不可见，发布后前台立即可见。
          </p>
        </div>
      </section>
    </>
  );
}

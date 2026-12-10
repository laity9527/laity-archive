/**
 * 文件：src/app/admin/logs/page.tsx
 * 描述：后台日志列表：全部 / 草稿 / 已发布三态、标题搜索、页码分页；编辑仍跳现有编辑页
 * 作者：张磊
 * 创建日期：2026-11-13
 * 修改记录：
 * - 2026-11-13: 初始创建（Phase C）。此前后台只能从概览「最近动态」的 5 条里进编辑，
 *               第 6 条及更早的草稿没有入口；本页补上列表、状态筛选与分页。
 *               只读列表，发布/下架/删除仍走原编辑页与 Server Action，不做批量操作。
 * - 2026-11-16: B3 第一刀：行内加「发布 / 下架」——发布复用 publishLog（按库中正文算摘要 + 敏感扫描），
 *               下架复用 unpublishLog；成功后回本页，结果由 Toast 提示。删除仍只在编辑页（需输 slug 确认）
 * - 2026-11-16: 评审 G9/A3：加项目筛选（下拉复用 listProjectOptions 的 slug+名称），
 *               与状态 tab、标题搜索、分页互相保留；项目用关系过滤，不存在的 slug 得空集而非报错
 * - 2026-11-16: 评审 A2/A5：加排序（URL 参数，不写 cookie）与每行「预览」入口（登录态草稿预览）
 * - 2026-11-16: 评审 A2 收口：卡片行改表格（标题/更新时间/操作三列 + 选择与状态），
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 *               窄屏横向滚动；批量勾选仍通过 form="bulk-form" 关联，不动批量下架语义
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-04: 页面头接入统一组件并补说明；按钮收敛到 ui-btn 主次层级；批量下架与行内下架加原生确认；
 *               状态改文字胶囊；分页补范围与总数。筛选参数、Server Action 与取数未动。
 * - 2026-12-08: 批次3——状态改色点+文字双线索、已选条件 chip 可逐个清除、表格密度切换（URL 参数）。
 *               取数、分页大小、Server Action 与批量语义未动。
 * - 2026-12-08: V32 VIEWER 真机走查补漏——空态「新建第一条实践」漏加 hidden={!canWrite}（页头入口 V29 已挡、空态未挡），补齐。
 * - 2026-12-10: V41 / D01 选中 N 项提示——批量条接入 BulkSelectionCount 实时计数；
 *               保留批量条在表格之后（V17「紧邻作用对象」裁定仍有效，上移会让计数落在视线外），不改批量语义。
 * - 2026-12-10: P1-2 行操作按钮化——下架/发布/编辑/预览/看前台改 .admin-op 轻量按钮，下架加 .admin-op--danger；确认文案、权限判据与动作未动。
 * - 2026-12-10: P1-5 窄屏横滑提示——表格上方加一行仅 ≤767px 可见的提示；表结构、筛选与取数未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { BulkSelectionCount } from "@/components/admin/BulkSelectionCount";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { pickParam } from "@/lib/forms";
import {
  getAdminLogList,
  LOG_PAGE_SIZE,
  type AdminLogStatus,
} from "@/lib/logs";
import { listProjectOptions } from "@/lib/projects";
import { parseAdminSort, type AdminLogSort } from "@/lib/sort-preference";
import {
  bulkUnpublishAction,
  quickPublishAction,
  quickUnpublishAction,
} from "../log-actions";

export const metadata: Metadata = {
  title: "实践",
  robots: { index: false, follow: false },
};

// 本页查库与读筛选参数，导航进来必然阻塞。instant = false 只用于退出即时导航校验；
// 它是本路由里最高的 instant 配置，因此同时豁免"静态壳非空"校验，并不改变渲染方式
export const instant = false;

type AdminLogsPageProps = {
  searchParams: Promise<{
    status?: string | string[];
    q?: string | string[];
    project?: string | string[];
    sort?: string | string[];
    page?: string | string[];
    density?: string | string[];
  }>;
};

type AdminLogDensity = "comfortable" | "compact";

const STATUSES: { key: AdminLogStatus; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "draft", label: "草稿" },
  { key: "published", label: "已发布" },
];

// 后台排序只有三个选项：列表的主要用途是“接着改”，所以默认最近更新在前
const SORTS: { key: AdminLogSort; label: string }[] = [
  { key: "updated", label: "最近更新" },
  { key: "oldest", label: "最早更新" },
  { key: "title", label: "标题 A–Z" },
];

function parseStatus(value: string | undefined): AdminLogStatus {
  return value === "draft" || value === "published" ? value : "all";
}

function parsePage(value: string | undefined) {
  const page = Number.parseInt(value ?? "1", 10);

  return Number.isFinite(page) && page > 0 ? page : 1;
}

// 密度只影响 CSS 类，不写 cookie/localStorage；随 URL 参数保留，便于分享同一视图
function parseDensity(value: string | undefined): AdminLogDensity {
  return value === "compact" ? "compact" : "comfortable";
}

function listHref(params: {
  status?: AdminLogStatus;
  q?: string;
  project?: string;
  sort?: AdminLogSort;
  page?: number;
  density?: AdminLogDensity;
}) {
  const query = new URLSearchParams();

  if (params.status && params.status !== "all") {
    query.set("status", params.status);
  }

  if (params.q) {
    query.set("q", params.q);
  }

  if (params.project) {
    query.set("project", params.project);
  }

  if (params.sort && params.sort !== "updated") {
    query.set("sort", params.sort);
  }

  if (params.page && params.page > 1) {
    query.set("page", String(params.page));
  }

  if (params.density && params.density !== "comfortable") {
    query.set("density", params.density);
  }

  const search = query.toString();

  return search ? `/admin/logs?${search}` : "/admin/logs";
}

export default async function AdminLogsPage({
  searchParams,
}: AdminLogsPageProps) {
  const params = await searchParams;
  const status = parseStatus(pickParam(params.status));
  const q = pickParam(params.q);
  const project = pickParam(params.project);
  const sort = parseAdminSort(pickParam(params.sort));
  const page = parsePage(pickParam(params.page));
  const density = parseDensity(pickParam(params.density));
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Flogs");
  }
  const canWrite = session.permissions.includes("content:write");

  // 下拉只取 slug 与名称；项目多了也只多一行选项，不额外查日志计数
  const [result, projectOptions] = await Promise.all([
    getAdminLogList(session.userId, { status, q, project, sort, page }),
    listProjectOptions(session.userId),
  ]);
  const { items, total, pageCount, counts } = result;
  const projectName = projectOptions.find((item) => item.slug === project)?.name;
  const hasFilter = Boolean(q) || Boolean(project) || status !== "all";

  return (
    <>
      <AdminPageHeader
        domain="CONTENT · 内容管理"
        title="实践"
        description="检索、编辑与发布工程实践；草稿对外不可见，发布后前台立即可见。"
        actions={
          <>
            <Link href="/admin/logs/import" className="ui-btn ui-btn--quiet" hidden={!canWrite}>
              导入
            </Link>
            <Link href="/admin/logs/new" className="ui-btn ui-btn--primary" hidden={!canWrite}>
              新建实践
            </Link>
          </>
        }
      />

      <div className="admin-filter-shell">
        <div className="admin-filter-shell__meta">
          <span className="font-sans text-xs text-ink-soft">
            共 <strong>{counts.all}</strong> 条 · 草稿 {counts.draft} · 已发布 {counts.published}
          </span>
          <Link
            href={listHref({ status, q, project, sort, page, density: density === "compact" ? "comfortable" : "compact" })}
            className="admin-density-toggle"
            aria-label={density === "compact" ? "切换到舒适密度" : "切换到紧凑密度"}
          >
            {density === "compact" ? "舒适密度" : "紧凑密度"}
          </Link>
        </div>

        <nav
          aria-label="按状态筛选"
          className="mt-3 flex flex-wrap gap-6 border-b border-line pb-2"
        >
        {STATUSES.map((item) => {
          const active = status === item.key;
          const count =
            item.key === "all"
              ? counts.all
              : item.key === "draft"
                ? counts.draft
                : counts.published;

          return (
            <Link
              key={item.key}
              href={listHref({ status: item.key, q, project, sort, density })}
              aria-current={active ? "true" : undefined}
              className={`border-b pb-1 font-sans text-xs ${
                active
                  ? "border-ink text-ink"
                  : "border-transparent text-ink-soft hover:border-ink hover:text-ink"
              }`}
            >
              {item.label}{" "}
              <span className="font-mono text-[10px]">{count}</span>
            </Link>
          );
        })}
      </nav>

      <div className="admin-filter-shell__row">
      <nav
        aria-label="排序"
        className="flex flex-wrap items-baseline gap-x-5 gap-y-2"
      >
        <span className="font-sans text-[10px] text-ink-soft">排序</span>
        {SORTS.map((item) => {
          const active = sort === item.key;

          return (
            <Link
              key={item.key}
              href={listHref({ status, q, project, sort: item.key, density })}
              aria-current={active ? "true" : undefined}
              className={`border-b pb-0.5 font-sans text-[11px] ${
                active
                  ? "border-ink text-ink"
                  : "border-transparent text-ink-soft hover:border-ink hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <form method="get" className="flex flex-wrap items-baseline gap-4">
        <label
          htmlFor="admin-log-search"
          className="font-sans text-[10px] text-ink-soft"
        >
          搜索标题
        </label>
        <input
          id="admin-log-search"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="输入标题关键词"
          className="border-b border-hairline bg-transparent py-1 font-sans text-sm text-ink"
        />
        {status !== "all" && (
          <input type="hidden" name="status" value={status} />
        )}
        {sort !== "updated" && (
          <input type="hidden" name="sort" value={sort} />
        )}
        {density !== "comfortable" && (
          <input type="hidden" name="density" value={density} />
        )}
        {projectOptions.length > 0 && (
          <span className="flex items-baseline gap-2">
            <label
              htmlFor="admin-log-project"
              className="font-sans text-[10px] text-ink-soft"
            >
              项目
            </label>
            <select
              id="admin-log-project"
              name="project"
              defaultValue={project ?? ""}
              className="border-b border-hairline bg-transparent py-1 font-sans text-sm text-ink"
            >
              <option value="">全部项目</option>
              {projectOptions.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </span>
        )}
        <button
          type="submit"
          className="border-b border-ink font-sans text-xs text-ink"
        >
          搜索
        </button>
      </form>
        {hasFilter && (
          <div className="admin-filter-chips">
            {status !== "all" && (
              <Link className="admin-filter-chip" aria-label="清除状态筛选" href={listHref({ q, project, sort, density })}>
                状态：{status === "draft" ? "草稿" : "已发布"} <span aria-hidden="true">×</span>
              </Link>
            )}
            {q && (
              <Link className="admin-filter-chip" aria-label="清除标题筛选" href={listHref({ status, project, sort, density })}>
                标题：{q} <span aria-hidden="true">×</span>
              </Link>
            )}
            {project && (
              <Link className="admin-filter-chip" aria-label="清除项目筛选" href={listHref({ status, q, sort, density })}>
                项目：{projectName ?? project} <span aria-hidden="true">×</span>
              </Link>
            )}
            <Link className="admin-filter-chip" aria-label="清除全部筛选" href={listHref({ density })}>
              清除全部 <span aria-hidden="true">×</span>
            </Link>
          </div>
        )}
      </div>
      </div>

      {items.length === 0 ? (
        <div className="admin-empty">
          <p className="font-sans text-sm text-ink-soft">
            {hasFilter ? "没有符合条件的实践，试试调整筛选条件。" : "还没有实践。"}
          </p>
          {!hasFilter && (
            <Link
              href="/admin/logs/new"
              className="ui-btn ui-btn--primary mt-4"
              hidden={!canWrite}
            >
              新建第一条实践
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="admin-table-hint">表格可左右滑动查看完整内容</p>
          <div className={`admin-table-wrap ${density === "compact" ? "admin-density-compact" : ""}`}>
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col" className="w-8">
                  <span className="sr-only">选择</span>
                </th>
                <th scope="col" className="w-8">
                  <span className="sr-only">状态</span>
                </th>
                <th scope="col">
                  标题
                </th>
                <th scope="col" className="num-col">
                  更新时间
                </th>
                <th scope="col" className="op-col">
                  操作
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((log) => (
                <tr key={log.id}>
                  <td>
                    <input
                      type="checkbox"
                      form="bulk-form"
                      name="id"
                      value={log.id}
                      aria-label={`选择「${log.title}」用于批量操作`}
                      className="h-3.5 w-3.5 accent-ink"
                    />
                  </td>
                  <td>
                    <span className="ui-chip whitespace-nowrap text-[11px]">
                      <span
                        aria-hidden
                        className={`admin-status-dot admin-status-dot--${log.isPublished ? "published" : "draft"}`}
                      >
                        {log.isPublished ? "●" : "○"}
                      </span>
                      {log.isPublished ? "已发布" : "草稿"}
                    </span>
                  </td>

                  <td>
                    <Link
                      href={`/admin/logs/${log.id}/edit`}
                      className="font-serif text-[15px] hover:underline hover:decoration-1 hover:underline-offset-4"
                    >
                      {log.title}
                    </Link>
                    <p className="mt-1 font-mono text-[10px] text-ink-soft">
                      {log.project.name}
                      {log.user
                        ? ` · /u/${log.user.handle}/logs/${log.slug}`
                        : ""}
                    </p>
                  </td>

                  <td className="num-col whitespace-nowrap font-mono text-xs text-ink-soft">
                    {log.updatedAt.toISOString().slice(0, 10)}
                  </td>

                  <td className="op-col">
                    <span className="flex flex-wrap items-center justify-end gap-3 font-sans text-xs">
                      <form
                        hidden={!canWrite}
                        action={
                          log.isPublished
                            ? quickUnpublishAction
                            : quickPublishAction
                        }
                      >
                        <input type="hidden" name="id" value={log.id} />
                        {log.isPublished ? (
                          <SubmitButton
                            label="下架"
                            pendingLabel="下架中…"
                            className="admin-op admin-op--danger"
                            confirmMessage={`确定下架「${log.title}」吗？下架后前台将不可见，数据仍保留，可重新发布。`}
                          />
                        ) : (
                          <button
                            type="submit"
                            className="admin-op"
                          >
                            发布
                          </button>
                        )}
                      </form>
                      <Link
                        href={`/admin/logs/${log.id}/edit`}
                        className="admin-op"
                        hidden={!canWrite}
                      >
                        编辑
                      </Link>
                      <Link
                        href={`/admin/logs/${log.id}/preview`}
                        className="admin-op"
                      >
                        预览
                      </Link>
                      {log.isPublished && log.user && (
                        <Link
                          href={`/u/${log.user.handle}/logs/${log.slug}`}
                          className="admin-op"
                        >
                          看前台
                        </Link>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {/* 批量操作只做“下架”：发布需逐条确认摘要与敏感扫描，删除是破坏性动作。
          放在表格之后，紧邻其作用对象（上方勾选框）。 * - 2026-12-08: V29 写操作权限显示——新建/导入/发布/下架/批量/编辑入口按 content:write 隐藏，只读入口保留。
 */}
      {items.length > 0 && (
        <form
          id="bulk-form"
          action={bulkUnpublishAction}
          className="admin-bulk-bar"
          hidden={!canWrite}
        >
          <SubmitButton
            label="批量下架选中"
            pendingLabel="下架中…"
            className="ui-btn"
            confirmMessage="确定下架选中的实践吗？下架后前台将不可见，但正文与版本记录仍保留，可重新发布。"
          />
          <BulkSelectionCount formId="bulk-form" />
          <span className="font-sans text-xs text-ink-soft">
            勾选左侧方框后提交；下架不会删除数据，删除仍需逐条在编辑页确认
          </span>
        </form>
      )}

      {items.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 font-sans text-xs text-ink-soft">
          <span>
            {hasFilter ? "筛选后 · " : ""}显示第 {(page - 1) * LOG_PAGE_SIZE + 1}–
            {Math.min(page * LOG_PAGE_SIZE, total)} 条，共 {total} 条 · 第 {page} / {pageCount} 页
          </span>
          <span className="flex flex-wrap items-center gap-2">
            {page > 1 && (
              <Link
                href={listHref({ status, q, project, sort, page: page - 1, density })}
                className="ui-btn ui-btn--quiet"
              >
                ← 上一页
              </Link>
            )}
            {page < pageCount && (
              <Link
                href={listHref({ status, q, project, sort, page: page + 1, density })}
                className="ui-btn ui-btn--quiet"
              >
                下一页 →
              </Link>
            )}
          </span>
        </div>
      )}
    </>
  );
}

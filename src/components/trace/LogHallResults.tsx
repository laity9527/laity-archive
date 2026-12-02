/**
 * 文件：src/components/trace/LogHallResults.tsx
 * 描述：日志大厅结果头、激活筛选、三态空态、列表行、搜索片段与分页，保留首行先揭示和独立片段边界
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志大厅页面提取结果区 UI，DOM、className、文案、链接、aria 与流式边界保持不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import type { ReactNode } from "react";
import Link from "next/link";
import { Suspense } from "react";
import { Timeline } from "@/components/trace/Timeline";
import { LogResultHeaderFallback } from "@/components/trace/LogHallFallback";
import {
  logsHref,
  logsHrefWithSort as buildLogsHrefWithSort,
  type LogHallFilters as LogHallFiltersModel,
  type LogHallHrefParams,
} from "@/components/trace/LogHallModel";
import { highlightSegments } from "@/lib/highlight";
import type {
  LogFacets,
  LogListItem,
  LogListPage,
  LogSearchPage,
  LogSearchSnippets,
} from "@/lib/logs";
import { topicLabel } from "@/lib/topics";

type LogHallResultsProps = {
  facetsPromise: Promise<LogFacets>;
  page: LogListPage | LogSearchPage;
  projectFilter?: string;
  tagFilter?: string;
  topicFilter?: LogHallFiltersModel["topicFilter"];
  qFilter?: string;
  sortFilter: LogHallFiltersModel["sortFilter"];
  renderSnippets: (props: { snippets: LogSearchSnippets }) => ReactNode;
};

export function LogHallResults({
  facetsPromise,
  page,
  projectFilter,
  tagFilter,
  topicFilter,
  qFilter,
  sortFilter,
  renderSnippets,
}: LogHallResultsProps) {
  const items = page.items;
  const hasFilter = Boolean(projectFilter || tagFilter || topicFilter || qFilter);

  // 站内链接统一带当前排序，避免点筛选后顺序被悄悄重置
  const logsHrefWithSort = (params: Omit<LogHallHrefParams, "sort">) =>
    buildLogsHrefWithSort(sortFilter, params);

  // 激活筛选摘要：每一项都能单独撤掉，撤掉时保留其它条件
  const activeChipsFor = (projectOptions: LogFacets["projects"]) => {
    const activeChips: { key: string; label: string; href: string }[] = [];

    if (projectFilter) {
      const name =
        projectOptions.find((item) => item.slug === projectFilter)?.name ??
        projectFilter;
      activeChips.push({
        key: "project",
        label: `项目：${name}`,
        href: logsHrefWithSort({ tag: tagFilter, topic: topicFilter, q: qFilter }),
      });
    }

    if (topicFilter) {
      activeChips.push({
        key: "topic",
        label: `主题：${topicLabel(topicFilter)}`,
        href: logsHrefWithSort({
          project: projectFilter,
          tag: tagFilter,
          q: qFilter,
        }),
      });
    }

    if (tagFilter) {
      activeChips.push({
        key: "tag",
        label: `标签：${tagFilter}`,
        href: logsHrefWithSort({
          project: projectFilter,
          topic: topicFilter,
          q: qFilter,
        }),
      });
    }

    if (qFilter) {
      activeChips.push({
        key: "q",
        label: `关键词：${qFilter}`,
        href: logsHrefWithSort({
          project: projectFilter,
          tag: tagFilter,
          topic: topicFilter,
        }),
      });
    }

    return activeChips;
  };

  const renderLogRow = (log: LogListItem & { snippets?: LogSearchSnippets }) => (
    <li
      key={log.id}
      className="flex flex-col gap-6 border-b border-hairline py-8 md:flex-row md:gap-10"
    >
      <Timeline
        beforeDate={log.beforeDate}
        afterDate={log.afterDate}
      />
      <article className="flex-1">
        <p className="font-mono text-xs tracking-[0.1em] text-ink-soft">
          {log.project.name}
        </p>
        <h2 className="mt-2 text-xl font-medium">
          <Link
            href={`/u/${log.user.handle}/logs/${log.slug}`}
            className="hover:underline hover:decoration-1 hover:underline-offset-4"
          >
            {qFilter
              ? highlightSegments(log.title, qFilter).map(
                  (seg, i) =>
                    seg.match ? (
                      <mark key={i}>{seg.text}</mark>
                    ) : (
                      seg.text
                    ),
                )
              : log.title}
          </Link>
        </h2>
        {log.lessonLearned && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
            {log.lessonLearned}
          </p>
        )}
        {log.tags.length > 0 && (
          <p className="mt-3 font-mono text-xs text-ink-soft">
            {log.tags.map((item, i) => (
              <span key={item}>
                {i > 0 && " · "}
                <Link
                  href={`/tags/${encodeURIComponent(item)}`}
                  className="hover:text-ink hover:underline hover:decoration-1 hover:underline-offset-4"
                >
                  {item}
                </Link>
              </span>
            ))}
          </p>
        )}
        {log.snippets && renderSnippets({ snippets: log.snippets })}
      </article>
    </li>
  );

  return (
    <div className="min-w-0">
      <Suspense fallback={<LogResultHeaderFallback />}>
        {facetsPromise.then((facets) => {
          const projectOptions = facets.projects;
          const totalLogs = projectOptions.reduce((sum, item) => sum + item.count, 0);
          const activeChips = activeChipsFor(projectOptions);
          return (
            <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-b border-hairline pb-3 text-xs text-ink-soft">
              <span className="font-sans text-xs text-ink-soft">
                {hasFilter ? `本页 ${items.length} 条` : `共 ${totalLogs} 条`}
                {page.nextCursor && (
                  <span className="ml-2 font-mono text-xs text-ink-soft">
                    还有下一页
                  </span>
                )}
              </span>
              <span className="ml-auto flex items-baseline gap-3 font-sans text-xs">
                <span className="text-ink-soft">排序</span>
                <Link
                  href={logsHref({
                    project: projectFilter,
                    tag: tagFilter,
                    topic: topicFilter,
                    q: qFilter,
                    sort: "decided",
                  })}
                  aria-current={sortFilter === "decided" ? "true" : undefined}
                  className={
                    sortFilter === "decided"
                      ? "inline-flex min-h-[32px] items-center border-b border-ink text-ink"
                      : "border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"
                  }
                >
                  判断时间
                </Link>
                <Link
                  href={logsHref({
                    project: projectFilter,
                    tag: tagFilter,
                    topic: topicFilter,
                    q: qFilter,
                    sort: "published",
                  })}
                  aria-current={sortFilter === "published" ? "true" : undefined}
                  className={
                    sortFilter === "published"
                      ? "inline-flex min-h-[32px] items-center border-b border-ink text-ink"
                      : "border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"
                  }
                >
                  发布时间
                </Link>
              </span>
              {activeChips.map((chip) => (
                <Link
                  key={chip.key}
                  href={chip.href}
                  className="border-b border-transparent text-ink-soft hover:border-ink hover:text-ink"
                >
                  {chip.label} ×
                </Link>
              ))}
              {activeChips.length > 0 && (
                <Link
                  href="/logs"
                  className="ml-auto border-b border-ink text-ink"
                >
                  清除全部 ×
                </Link>
              )}
            </div>
          );
        })}
      </Suspense>

      {items.length === 0 ? (
        <Suspense fallback={null}>
          {facetsPromise.then((facets) => {
            const totalLogs = facets.projects.reduce((sum, item) => sum + item.count, 0);
            return (
              <div>
                {qFilter ? (
                  <>
                    <p className="font-sans text-sm text-ink-soft">
                      没有找到包含「
                      <code className="font-mono">{qFilter}</code>」的实践
                    </p>
                    <Link
                      href={logsHrefWithSort({
                        project: projectFilter,
                        tag: tagFilter,
                        topic: topicFilter,
                      })}
                      className="mt-5 inline-block border-b border-ink font-sans text-xs text-ink"
                    >
                      清除搜索，看全部实践 →
                    </Link>
                  </>
                ) : projectFilter || tagFilter || topicFilter ? (
                  <>
                    <p className="font-sans text-sm text-ink-soft">
                      没有符合条件的实践
                    </p>
                    <Link
                      href="/logs"
                      className="mt-5 inline-block border-b border-ink font-sans text-xs text-ink"
                    >
                      清除筛选，看全部实践 →
                    </Link>
                  </>
                ) : (
                  <p className="font-sans text-sm text-ink-soft">还没有实践</p>
                )}

                {/* 空态出口：只把人送回原点是不够的，再给"换一条路径找"——标签与年月两条横切面。
                    库本身为空时不渲染，避免指向两个同样空的页面 */}
                {totalLogs > 0 && (
                  <p className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-hairline pt-4 font-sans text-xs">
                    <span className="text-ink-soft">换一条路径找</span>
                    <Link href="/tags" className="border-b border-ink text-ink">
                      按标签看 →
                    </Link>
                    <Link href="/archive" className="border-b border-ink text-ink">
                      按年月看 →
                    </Link>
                  </p>
                )}
              </div>
            );
          })}
        </Suspense>
      ) : (
        <ul className="@container border-t border-ink">
          {renderLogRow(items[0])}
          <Suspense fallback={null}>
            {Promise.resolve().then(() => items.slice(1).map(renderLogRow))}
          </Suspense>
        </ul>
      )}

      {page.nextCursor && (
        <nav className="mt-12 flex justify-end border-t border-hairline pt-6">
          <Link
            href={logsHrefWithSort({
              project: projectFilter,
              tag: tagFilter,
              topic: topicFilter,
              q: qFilter,
              cursor: page.nextCursor,
            })}
            className="border-b border-ink font-mono text-xs text-ink hover:underline hover:decoration-1 hover:underline-offset-4"
          >
            下一页 →
          </Link>
        </nav>
      )}
    </div>
  );
}

export async function LogSnippets({ snippets }: { snippets: LogSearchSnippets }) {
  // 保留 BT-01 的独立流式边界；片段已在 DAL 生成，这里只让出一次渲染调度。
  await Promise.resolve();
  const snippetRow = (label: string, snip: LogSearchSnippets["before"]) => {
    if (!snip) return null;

    return (
      <p className="mt-3 font-sans text-sm leading-relaxed text-ink">
        <span className="font-mono text-xs tracking-[0.2em] text-ink-soft">
          {label}
        </span>{" "}
        {snip.leadingEllipsis && "…"}
        {snip.segments.map((seg, i) =>
          seg.match ? <mark key={i}>{seg.text}</mark> : seg.text,
        )}
        {snip.trailingEllipsis && "…"}
      </p>
    );
  };

  return (
    <>
      {snippetRow("BEFORE", snippets.before)}
      {snippetRow("AFTER", snippets.after)}
    </>
  );
}

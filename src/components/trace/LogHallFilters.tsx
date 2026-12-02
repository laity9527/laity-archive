/**
 * 文件：src/components/trace/LogHallFilters.tsx
 * 描述：日志大厅搜索表单与项目/主题/标签筛选栏，保留移动端折叠、桌面侧栏及双侧 Suspense 边界
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志大厅页面提取搜索与筛选 UI，DOM、className、文案、链接和 aria 保持不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import Link from "next/link";
import { Suspense } from "react";
import type { LogFacets } from "@/lib/logs";
import { LogRailFallback } from "@/components/trace/LogHallFallback";
import {
  logsHrefWithSort as buildLogsHrefWithSort,
  type LogHallFilters as LogHallFiltersModel,
  type LogHallHrefParams,
} from "@/components/trace/LogHallModel";

type LogHallSearchProps = {
  projectFilter?: string;
  tagFilter?: string;
  topicFilter?: string;
  qFilter?: string;
};

export function LogHallSearch({
  projectFilter,
  tagFilter,
  topicFilter,
  qFilter,
}: LogHallSearchProps) {
  return (
    <form method="get" className="mb-6 flex items-baseline gap-3">
      <label
        htmlFor="log-search"
        className="sr-only"
      >
        搜索
      </label>
      <input
        id="log-search"
        type="search"
        name="q"
        defaultValue={qFilter}
        placeholder="搜索标题、正文或标签"
        className="min-w-0 max-w-[420px] flex-1 border-b border-hairline bg-transparent py-1 font-sans text-sm text-ink"
        aria-label="搜索实践"
      />
      <input type="hidden" name="project" value={projectFilter ?? ""} />
      <input type="hidden" name="tag" value={tagFilter ?? ""} />
      <input type="hidden" name="topic" value={topicFilter ?? ""} />
      <button
        type="submit"
        className="border-b border-ink font-sans text-sm text-ink hover:underline hover:decoration-1 hover:underline-offset-4"
      >
        搜索 →
      </button>
    </form>
  );
}

function filterClass(active: boolean) {
  // 未选中也留一条透明下边线，否则选中态与 hover 会让文字基线跳 1px
  return active
    ? "inline-flex min-h-[32px] items-center border-b border-ink text-ink"
    : "inline-flex min-h-[32px] items-center border-b border-transparent text-ink-soft hover:border-ink hover:text-ink";
}

type LogHallFiltersProps = {
  facetsPromise: Promise<LogFacets>;
  projectFilter?: string;
  tagFilter?: string;
  topicFilter?: LogHallFiltersModel["topicFilter"];
  qFilter?: string;
  sortFilter: LogHallFiltersModel["sortFilter"];
  activeFilterCount: number;
  hasFilter: boolean;
};

export function LogHallFilters({
  facetsPromise,
  projectFilter,
  tagFilter,
  topicFilter,
  qFilter,
  sortFilter,
  activeFilterCount,
  hasFilter,
}: LogHallFiltersProps) {
  // 站内链接统一带当前排序，避免点筛选后顺序被悄悄重置
  const logsHrefWithSort = (params: Omit<LogHallHrefParams, "sort">) =>
    buildLogsHrefWithSort(sortFilter, params);

  const renderRail = (facets: LogFacets) => {
    const projectOptions = facets.projects;
    const tagOptions = facets.tags;
    const totalLogs = projectOptions.reduce((sum, item) => sum + item.count, 0);

    const tagChip = (item: string) => (
      <Link
        key={item}
        href={logsHrefWithSort({
          project: projectFilter,
          // 点单标签时清掉主题：两者是不同层级的同一维度，叠在一起会得到空集
          tag: tagFilter === item ? undefined : item,
          q: qFilter,
        })}
        aria-current={tagFilter === item ? "true" : undefined}
        className={filterClass(tagFilter === item)}
      >
        {item}
      </Link>
    );

    // 当前项：棕左线 + 墨字——与详情页目录右栏同一套“当前项”语言；
    // 未选中留一条透明左线，避免 hover 时文字横向跳动
    const railLabel = (active: boolean) =>
      active
        ? "border-l-2 border-brown pl-3 text-ink"
        : "border-l-2 border-transparent pl-3 text-ink-soft hover:border-ink hover:text-ink";

    return (
      <nav aria-label="实践筛选">
        <div>
          <div className="mb-3 font-mono text-xs tracking-[0.18em] text-ink-soft">
            项目
          </div>
          <ul className="space-y-1.5">
            <li>
              <Link
                href={logsHrefWithSort({
                  tag: tagFilter,
                  topic: topicFilter,
                  q: qFilter,
                })}
                aria-current={!projectFilter ? "true" : undefined}
                className="flex min-h-[36px] items-center justify-between gap-3 py-1 text-xs max-lg:min-h-[40px]"
              >
                <span className={railLabel(!projectFilter)}>全部</span>
                <span className="font-mono text-xs text-ink-soft">
                  {totalLogs}
                </span>
              </Link>
            </li>
            {projectOptions.map(({ slug, name, count }) => (
              <li key={slug}>
                <Link
                  href={logsHrefWithSort({
                    project: projectFilter === slug ? undefined : slug,
                    tag: tagFilter,
                    topic: topicFilter,
                    q: qFilter,
                  })}
                  aria-current={projectFilter === slug ? "true" : undefined}
                  className="flex min-h-[36px] items-center justify-between gap-3 py-1 text-xs max-lg:min-h-[40px]"
                >
                  <span className={railLabel(projectFilter === slug)}>
                    {name}
                  </span>
                  <span className="font-mono text-xs text-ink-soft">
                    {count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-7 border-t border-hairline pt-4">
          <div className="mb-3 font-mono text-xs tracking-[0.18em] text-ink-soft">
            主题
          </div>
          <ul className="space-y-1.5">
            <li>
              <Link
                href={logsHrefWithSort({
                  project: projectFilter,
                  tag: tagFilter,
                  q: qFilter,
                })}
                aria-current={!topicFilter ? "true" : undefined}
                className="flex min-h-[36px] items-center justify-between gap-3 py-1 text-xs max-lg:min-h-[40px]"
              >
                <span className={railLabel(!topicFilter)}>全部主题</span>
                <span className="font-mono text-xs text-ink-soft">
                  {totalLogs}
                </span>
              </Link>
            </li>
            {facets.topics.map((item) => (
              <li key={item.key}>
                <Link
                  href={logsHrefWithSort({
                    project: projectFilter,
                    // 点主题时清掉单标签：主题是标签的上层，叠着查会互相收窄
                    topic: topicFilter === item.key ? undefined : item.key,
                    q: qFilter,
                  })}
                  aria-current={topicFilter === item.key ? "true" : undefined}
                  className="flex min-h-[36px] items-center justify-between gap-3 py-1 text-xs max-lg:min-h-[40px]"
                >
                  <span className={railLabel(topicFilter === item.key)}>
                    {item.label}
                  </span>
                  <span className="font-mono text-xs text-ink-soft">
                    {item.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-7 border-t border-hairline pt-4">
          <div className="mb-3 font-mono text-xs tracking-[0.18em] text-ink-soft">
            标签
          </div>
          {tagFilter && (
            <p className="mb-2 text-xs">
              <Link
                href={logsHrefWithSort({
                  project: projectFilter,
                  topic: topicFilter,
                  q: qFilter,
                })}
                className="border-b border-ink text-ink"
              >
                {tagFilter} ×
              </Link>
            </p>
          )}
          <details className="group">
            <summary className="cursor-pointer list-none font-mono text-xs text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">全部 {tagOptions.length} 个标签 →</span>
              <span className="hidden group-open:inline">收起标签 ↑</span>
            </summary>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-xs">
              {tagOptions.map(tagChip)}
            </div>
          </details>
        </div>

        {hasFilter && (
          <Link
            href="/logs"
            className="mt-7 inline-block border-b border-ink text-xs text-ink"
          >
          清除全部筛选 ×
          </Link>
        )}
      </nav>
    );
  };

  return (
    <aside className="lg:sticky lg:top-6 lg:self-start">
      <details className="group border-y border-hairline py-3 lg:hidden">
        <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 font-sans text-xs text-ink [&::-webkit-details-marker]:hidden">
          <span>
            筛选
            {activeFilterCount > 0 ? ` · ${activeFilterCount} 项` : ""}
          </span>
          <span className="font-mono text-xs text-ink-soft group-open:hidden">
            展开
          </span>
          <span className="hidden font-mono text-xs text-ink-soft group-open:inline">
            收起
          </span>
        </summary>
        <div className="mt-5">
          <Suspense fallback={<LogRailFallback />}>
            {facetsPromise.then(renderRail)}
          </Suspense>
        </div>
      </details>
      <div className="hidden lg:block">
        <Suspense fallback={<LogRailFallback />}>
          {facetsPromise.then(renderRail)}
        </Suspense>
      </div>
    </aside>
  );
}

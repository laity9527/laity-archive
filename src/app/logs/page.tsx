/**
 * 文件：src/app/logs/page.tsx
 * 描述：日志大厅：项目 + 主题 + 标签三层筛选，左侧固定筛选栏，右侧结果与激活筛选摘要
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建最小版（列表 + Suspense 包裹未缓存数据库查询）
 * - 2026-10-30: Phase 2 完整版，补齐双层筛选与时间轴
 * - 2026-11-02: pickParam 改由 src/lib/forms.ts 提供
 * - 2026-11-03: 补页面标题与描述；正文容器加 id 供导航的"跳到正文"使用
 * - 2026-11-03: 描述改为"附 SHA-256 摘要与发布时间，可核对是否被改动"，去掉"存证"口吻
 * - 2026-11-05: 两层筛选的维度名 PROJECT/TAG 改为「项目」「标签」并去 font-mono 与 0.2em 字距；标签值属库里的用户数据，本轮不翻译（筛选参数与 tags: { has } 判定均未动）
 * - 2026-11-06: 空态 NO LOG MATCHED 与 Suspense fallback 的 LOADING… 中文化（没有符合条件的日志 / 加载中…），同批去掉中文行的 font-mono 与宽字距
 * - 2026-11-06: 列表 `<ul>` 加 `@container`，为 Timeline 的容器查询宽度提供承载元素（本页列表满宽 ≥576px，时间轴仍是左侧 200px，视觉与改前一致）
 * - 2026-11-06: 标签筛选区折叠——注入 11 篇日志后标签累积到 52 个，全量渲染堆成六七行文字墙。默认可见只留 `TAG_LIMIT = 12` 个，
 *               其余收进原生 `<details>`/`<summary>`（零客户端组件、零新依赖）；`display: contents` 让 summary 与折叠标签仍是同一行 flex 子项，
 *               三角标记用 `list-none` + `[&::-webkit-details-marker]:hidden` 隐藏；当前选中的标签若落在折叠区则并进可见组，避免筛选态不可见
 * - 2026-11-06: 修正上一条的 `display: contents` 方案——Chrome 把 details 里非 summary 的内容收进 `::details-content` 伪盒，那 40 个标签因此不是外层 flex 容器的子项，`gap-x-4 gap-y-2` 对它们完全失效，退化成首尾相接的 inline 文字流（负责人截图里展开后粘连的成因）。
 *               现改为 details 自占一行（`basis-full`）、折叠内容由独立的 `flex flex-wrap gap-x-4 gap-y-3` div 承载；两组筛选区的行间距同步由 `gap-y-2` 提到 `gap-y-3`，
 *               summary 加 `w-fit` 把命中区收窄到文案本身
 * - 2026-11-09: V2.0 Step 3 阶段一：大厅仍是全局公共大厅（裁定 ①），列表行标题链接改
 *               /u/[handle]/logs/[slug]——owner 的 handle 经 getSafeLogs 的 include 白名单带出（公开标识）
 * - 2026-11-11: V2.1 新增全局搜索：筛选栏上方搜索表单（GET 提交 + hidden input 携带
 *               project/tag，提交不丢筛选）；logsHref 全链路保留 q；空态三态
 *               （搜索无结果/筛选无结果/全空）
 * - 2026-11-12: F24 搜索关键词高亮接线：标题按 highlightSegments 切段包 <mark>；
 *               命中字段新增 BEFORE/AFTER 片段行（extractSnippet 半径 60，纯文本预览不经
 *               Markdown 渲染器）；q 为空时列表行为不变
 * - 2026-11-12: F26 标签聚合：列表行标签改 Link 指向 /tags/[tag]；筛选区 tagChip 与 details
 *               一字不动（筛选是 F03 点名交互，改成跳转会破坏功能）
 * - 2026-11-13: O1/O2 页面接入：列表改游标分页（50 条/页）、筛选项改 getLogFacets、
 *               搜索改限量 50 条候选池（searchLogsLimited）+ 当前页二次取正文算片段
 * - 2026-11-13: 显著升级 A：版心 1080 → 1200，与导航 / 首页同步；筛选与搜索逻辑未动
 * - 2026-11-13: 显著升级 B1：横排筛选改左侧 180px 固定栏（项目 / 主题 / 全部标签），
 *               结果区顶部给激活筛选摘要与逐项清除；新增 topic 参数（主题 key → 标签集合 hasSome），
 *               点主题会清掉单标签、点单标签会清掉主题；标签全量收进 details，不再默认铺 12 个。
 *               计数在同一次 facets 查询里派生，首屏仍为 2 次数据库查询（O8）
 * - 2026-11-13: 显著升级 B4：Suspense fallback 由文本改为暖线骨架（LoadingRows）
 * - 2026-11-16: 重构 B2 首批：左栏当前项由下划线改为棕左线（与详情页目录同一套“当前项”语言）；
 *               搜索框并入顶栏并限宽 320px；结果行改“共 N 条 / 本页 N 条”；列表行距 40→32px、
 *               元信息 11→12px（中文在 11px 下发糊）。筛选与搜索逻辑一字未动
 * - 2026-11-18: V5 Phase 0 常量单源：metadata.description 改引 src/lib/evidence-constants.ts，措辞逐字未动
 * - 2026-11-24: P2 PPR 骨架修复：新增 logs 专属结构 fallback，匹配搜索区/侧栏/结果头/200px 时间轴与 py-8 行；
 *               移动端按 lg 断点折叠筛选，搜索区与结果头按真实盒模型占位；路由根节点限定 scrollbar-gutter: stable，消除桌面滚动条出现导致的 7px 横向位移
 * - 2026-11-25: BT-01 拆分筛选栏/结果头/剩余日志 Suspense，首条 H2 先揭示；搜索片段独立流式，列表查询仍先于 facets
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/site/SectionHead";
import { Timeline } from "@/components/trace/Timeline";
import { db } from "@/lib/db";
import { LOGS_HALL_DESCRIPTION } from "@/lib/evidence-constants";
import { ID_PATTERN, pickParam } from "@/lib/forms";
import { extractSnippet, highlightSegments } from "@/lib/highlight";
import {
  getLogFacets,
  getLogList,
  searchLogsLimited,
  type LogFacets,
  type LogListItem,
  type LogSort,
} from "@/lib/logs";
import { parseSort } from "@/lib/sort-preference";
import { isTopicKey, topicLabel, type TopicKey } from "@/lib/topics";

export const metadata: Metadata = {
  title: "开发日志",
  description: LOGS_HALL_DESCRIPTION,
};

type LogsPageProps = {
  searchParams: Promise<{
    project?: string | string[];
    tag?: string | string[];
    topic?: string | string[];
    q?: string | string[];
    sort?: string | string[];
    cursor?: string | string[];
  }>;
};

function logsHref(params: {
  project?: string;
  tag?: string;
  topic?: string;
  q?: string;
  sort?: LogSort;
  cursor?: string;
}) {
  const search = new URLSearchParams();
  if (params.project) search.set("project", params.project);
  if (params.tag) search.set("tag", params.tag);
  if (params.topic) search.set("topic", params.topic);
  if (params.q) search.set("q", params.q);
  if (params.sort === "published") search.set("sort", "published");
  if (params.cursor) search.set("cursor", params.cursor);
  const query = search.toString();
  return query ? `/logs?${query}` : "/logs";
}

// cursor 来自 URL：只接受库 id 形状（cuid 小写字母数字），非法值按首屏处理，
// 避免把脏值送进 Prisma 的 cursor
function parseCursor(value: string | undefined) {
  return value && ID_PATTERN.test(value) ? value : undefined;
}

function filterClass(active: boolean) {
  // 未选中也留一条透明下边线，否则选中态与 hover 会让文字基线跳 1px
  return active
    ? "inline-flex min-h-[32px] items-center border-b border-ink text-ink"
    : "inline-flex min-h-[32px] items-center border-b border-transparent text-ink-soft hover:border-ink hover:text-ink";
}

async function LogBoard({ searchParams }: LogsPageProps) {
  // Cache Components 下读 searchParams 属请求期数据：先声明 connection() 停止预渲染，
  // 否则壳里只有 fallback，内容以隐藏段下发却不会被揭示（实测：/logs 永远停在骨架）
  await connection();

  const { project, tag, topic, q, sort: rawSort, cursor: rawCursor } = await searchParams;
  const projectFilter = pickParam(project);
  const tagFilter = pickParam(tag);
  const rawTopic = pickParam(topic);
  // 主题 key 来自 URL：只接受 topics.ts 里登记的 8 个值，脏值按未筛选处理
  const topicFilter: TopicKey | undefined =
    rawTopic && isTopicKey(rawTopic) ? rawTopic : undefined;
  const qFilter = pickParam(q);
  const cursor = parseCursor(pickParam(rawCursor));

  // 排序只认两个值：不传 / 非法都回落 decided（按“哪天做的决策”），与首页“最新日志”口径区分
  // 排序偏好由 proxy 层处理：带 ?sort= 时它顺手写 cookie，不带时若有偏好会 307 补上 sort，
  // 所以这里只需要解析 URL（单一入口，页面不管 cookie）
  const sortFilter: LogSort = parseSort(pickParam(rawSort));

  // 站内链接统一带当前排序，避免点筛选后顺序被悄悄重置
  const logsHrefWithSort = (params: {
    project?: string;
    tag?: string;
    topic?: string;
    q?: string;
    cursor?: string;
  }) => logsHref({ ...params, sort: sortFilter });

  const page = qFilter
    ? await searchLogsLimited({
        q: qFilter,
        project: projectFilter,
        tag: tagFilter,
        topic: topicFilter,
        sort: sortFilter,
        cursor,
      })
    : await getLogList({
        project: projectFilter,
        tag: tagFilter,
        topic: topicFilter,
        sort: sortFilter,
        cursor,
      });
  const items = page.items;

  // 列表先返回，首条日志可先揭示；facets 在列表完成后才启动，保持原有串行查询顺序。
  const facetsPromise = getLogFacets();
  // 搜索片段不阻塞 H2：正文查询独立进入 Suspense，非搜索首屏不发起该查询。
  const bodiesPromise =
    qFilter && items.length > 0
      ? db.trace
          .findMany({
            where: { id: { in: items.map((item) => item.id) } },
            select: { id: true, beforeContent: true, afterContent: true },
          })
          .then((rows) => new Map(rows.map((row) => [row.id, row])))
      : null;
  const hasFilter = Boolean(projectFilter || tagFilter || topicFilter || qFilter);
  const activeFilterCount = [projectFilter, tagFilter, topicFilter, qFilter].filter(Boolean).length;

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
    <nav aria-label="日志筛选">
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

  const renderLogRow = (log: LogListItem) => (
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
        {bodiesPromise && (
          <Suspense fallback={null}>
            <LogSnippets
              bodiesPromise={bodiesPromise}
              logId={log.id}
              q={qFilter ?? ""}
            />
          </Suspense>
        )}
      </article>
    </li>
  );

  return (
    <>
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
          aria-label="搜索日志"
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

      <div className="grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-12">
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
                    <code className="font-mono">{qFilter}</code>」的日志
                  </p>
                  <Link
                    href={logsHrefWithSort({
                      project: projectFilter,
                      tag: tagFilter,
                      topic: topicFilter,
                    })}
                    className="mt-5 inline-block border-b border-ink font-sans text-xs text-ink"
                  >
                    清除搜索，看全部日志 →
                  </Link>
                </>
              ) : projectFilter || tagFilter || topicFilter ? (
                <>
                  <p className="font-sans text-sm text-ink-soft">
                    没有符合条件的日志
                  </p>
                  <Link
                    href="/logs"
                    className="mt-5 inline-block border-b border-ink font-sans text-xs text-ink"
                  >
                    清除筛选，看全部日志 →
                  </Link>
                </>
              ) : (
                <p className="font-sans text-sm text-ink-soft">还没有日志</p>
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
      </div>
    </>
  );
}

type LogBodies = Map<
  string,
  { beforeContent: string; afterContent: string | null }
>;

async function LogSnippets({
  bodiesPromise,
  logId,
  q,
}: {
  bodiesPromise: Promise<LogBodies>;
  logId: string;
  q: string;
}) {
  const bodies = await bodiesPromise;
  const snippetRow = (label: string, content: string) => {
    const snip = extractSnippet(content, q);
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
      {snippetRow("BEFORE", bodies.get(logId)?.beforeContent ?? "")}
      {snippetRow("AFTER", bodies.get(logId)?.afterContent ?? "")}
    </>
  );
}

function LogRailFallback() {
  return (
    <div aria-hidden className="space-y-7">
      <div className="space-y-1.5">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="flex min-h-[36px] items-center justify-between gap-3 py-1"
          >
            <div className="h-px w-24 bg-hairline" />
            <div className="h-px w-6 bg-hairline" />
          </div>
        ))}
      </div>
      <div className="border-t border-hairline pt-4">
        <div className="mb-3 h-px w-16 bg-hairline" />
        <div className="space-y-1.5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex min-h-[36px] items-center justify-between gap-3 py-1"
            >
              <div className="h-px w-20 bg-hairline" />
              <div className="h-px w-6 bg-hairline" />
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-hairline pt-4">
        <div className="h-px w-16 bg-hairline" />
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-px w-16 bg-hairline" />
          ))}
        </div>
      </div>
    </div>
  );
}

function LogResultHeaderFallback() {
  return (
    <div
      aria-hidden
      className="mb-5 flex h-[45px] items-baseline gap-4 border-b border-hairline pb-3"
    >
      <div className="h-px w-20 bg-hairline" />
      <div className="ml-auto h-px w-32 bg-hairline" />
    </div>
  );
}

function LogsFallback() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">加载中…</span>
      <div aria-hidden className="mb-6 flex items-baseline gap-3">
        <div className="h-[29px] w-[420px] max-w-full flex-1 border-b border-hairline" />
        <div className="h-[21px] w-14 border-b border-ink" />
      </div>
      <div
        aria-hidden
        className="grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-12"
      >
        <aside>
          <div className="border-y border-hairline py-3 lg:hidden">
            <div className="flex items-baseline justify-between gap-3">
              <div className="h-4 w-12 bg-hairline" />
              <div className="h-4 w-8 bg-hairline" />
            </div>
          </div>
          <div className="hidden space-y-7 lg:block">
            <div className="space-y-1.5">
              {Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={index}
                  className="flex min-h-[36px] items-center justify-between gap-3 py-1"
                >
                  <div className="h-px w-24 bg-hairline" />
                  <div className="h-px w-6 bg-hairline" />
                </div>
              ))}
            </div>
            <div className="border-t border-hairline pt-4">
              <div className="mb-3 h-px w-16 bg-hairline" />
              <div className="space-y-1.5">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex min-h-[36px] items-center justify-between gap-3 py-1"
                  >
                    <div className="h-px w-20 bg-hairline" />
                    <div className="h-px w-6 bg-hairline" />
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-hairline pt-4">
              <div className="h-px w-16 bg-hairline" />
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-px w-16 bg-hairline" />
                ))}
              </div>
            </div>
          </div>
        </aside>
        <div className="min-w-0">
          <div className="mb-5 flex h-[45px] items-baseline gap-4 border-b border-hairline pb-3">
            <div className="h-px w-20 bg-hairline" />
            <div className="ml-auto h-px w-32 bg-hairline" />
          </div>
          <div className="@container border-t border-ink">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col gap-6 border-b border-hairline py-8 md:flex-row md:gap-10"
              >
                <div className="w-full shrink-0 space-y-6 @[36rem]:w-[200px]">
                  <div className="space-y-2">
                    <div className="h-px w-16 bg-hairline" />
                    <div className="h-px w-28 bg-hairline" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-px w-16 bg-hairline" />
                    <div className="h-px w-28 bg-hairline" />
                  </div>
                </div>
                <div className="flex-1 space-y-3">
                  <div className="h-px w-24 bg-hairline" />
                  <div className="h-px w-3/4 bg-hairline" />
                  <div className="h-px w-full bg-hairline" />
                  <div className="h-px w-2/3 bg-hairline" />
                  <div className="h-px w-40 bg-hairline" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LogsPage({ searchParams }: LogsPageProps) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="logs-route mx-auto max-w-[1200px] px-6 py-16 max-md:py-10"
    >
      <style>{`html:has(.logs-route){scrollbar-gutter:stable;}`}</style>
      <PageHeader className="mb-10" title="开发日志"
        action={<Link href="/archive" className="border-b border-transparent text-xs text-ink-soft hover:border-ink hover:text-ink">按年月归档 →</Link>} />
      <Suspense fallback={<LogsFallback />}>
        <LogBoard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

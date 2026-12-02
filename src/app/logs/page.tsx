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
 * - 2026-11-25: BT-05/BT-06 搜索片段改由 DAL 返回，移除页面独立正文查询并保留原 Suspense 边界
 * - 2026-11-30: Phase 3 提取筛选、结果与 PPR 骨架组件及筛选纯函数；LogBoard、查询顺序和既有 Suspense 契约不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { LogHallShell, LogsFallback } from "@/components/trace/LogHallFallback";
import { LogHallFilters, LogHallSearch } from "@/components/trace/LogHallFilters";
import {
  parseLogHallFilters,
  type LogHallSearchParams,
} from "@/components/trace/LogHallModel";
import { LogHallResults, LogSnippets } from "@/components/trace/LogHallResults";
import { LOGS_HALL_DESCRIPTION } from "@/lib/evidence-constants";
import {
  getLogFacets,
  getLogList,
  searchLogsLimited,
  type LogSearchSnippets,
} from "@/lib/logs";

export const metadata: Metadata = {
  title: "工程实践",
  description: LOGS_HALL_DESCRIPTION,
};

type LogsPageProps = {
  searchParams: Promise<LogHallSearchParams>;
};

function LogSnippetBoundary({ snippets }: { snippets: LogSearchSnippets }) {
  return (
    <Suspense fallback={null}>
      <LogSnippets snippets={snippets} />
    </Suspense>
  );
}

async function LogBoard({ searchParams }: LogsPageProps) {
  // Cache Components 下读 searchParams 属请求期数据：先声明 connection() 停止预渲染，
  // 否则壳里只有 fallback，内容以隐藏段下发却不会被揭示（实测：/logs 永远停在骨架）
  await connection();

  const rawSearchParams = await searchParams;
  const {
    projectFilter,
    tagFilter,
    topicFilter,
    qFilter,
    sortFilter,
    cursor,
  } = parseLogHallFilters(rawSearchParams);

  // 列表先返回，首条日志可先揭示；facets 在列表完成后才启动，保持原有串行查询顺序。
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
  const facetsPromise = getLogFacets();
  const hasFilter = Boolean(projectFilter || tagFilter || topicFilter || qFilter);
  const activeFilterCount = [projectFilter, tagFilter, topicFilter, qFilter].filter(Boolean).length;

  return (
    <>
      <LogHallSearch
        projectFilter={projectFilter}
        tagFilter={tagFilter}
        topicFilter={topicFilter}
        qFilter={qFilter}
      />
      <div className="grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-12">
        <LogHallFilters
          facetsPromise={facetsPromise}
          projectFilter={projectFilter}
          tagFilter={tagFilter}
          topicFilter={topicFilter}
          qFilter={qFilter}
          sortFilter={sortFilter}
          activeFilterCount={activeFilterCount}
          hasFilter={hasFilter}
        />
        <LogHallResults
          facetsPromise={facetsPromise}
          page={page}
          projectFilter={projectFilter}
          tagFilter={tagFilter}
          topicFilter={topicFilter}
          qFilter={qFilter}
          sortFilter={sortFilter}
          renderSnippets={LogSnippetBoundary}
        />
      </div>
    </>
  );
}

export default function LogsPage({ searchParams }: LogsPageProps) {
  return (
    <LogHallShell>
      <Suspense fallback={<LogsFallback />}>
        <LogBoard searchParams={searchParams} />
      </Suspense>
    </LogHallShell>
  );
}

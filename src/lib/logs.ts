/**
 * 文件：src/lib/logs.ts
 * 描述：前台日志数据访问封装，内部强制 isPublished: true（草稿隔离）
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建最小版（列表查询），Phase 2 补齐详情查询
 * - 2026-10-30: 列表支持 project/tag 筛选；新增 getSafeLogBySlug 详情查询
 * - 2026-10-30: 新增 isPublishedLogSlug 供 Proxy 前置判定 404 状态码
 * - 2026-10-30: 追加管理侧查询 listAdminLogs / getAdminLogById（不经过 isPublished 过滤，仅供后台）
 * - 2026-11-04: 删掉零调用的 listAdminLogs（D27）：后台概览与编辑页各有各的取数，这个全表查询自Phase 4后没人引；顺带给前窗口腾出 7 行
 * - 2026-11-06: 新增 getLatestLogs（首页「最新日志」按发布时间排序，见 D13 修订）；getSafeLogs 的 take 选项随唯一调用方迁走一并删除
 * - 2026-11-09: V2.0 Step 2：getSafeLogBySlug / isPublishedLogSlug 改走 userId_slug 复合键，
 *               新增 handle 默认参数（'zhanglei'，内部经 projects.ts 的 resolveUserId 解析 userId）；
 *               过渡期 /logs/[slug] 与 proxy 404 判定只覆盖该租户，Step 3 全局大厅口径随路由改造收口
 * - 2026-11-09: V2.0 Step 3 阶段一：handle 由路由传入、默认参数移除；getSafeLogs 的 filter 新增 handle
 *               （详情页用它挡住同名 slug 的跨租户日志，不给维持全局大厅口径）；
 *               getSafeLogs/getLatestLogs 的 include 补 user.handle（大厅行拼 /u/[handle]/... 链接用）；
 *               getLatestLogs 新增 userId 第二参数供租户主页取该租户最新日志
 * - 2026-11-09: V2.0 Step 4-B：getAdminLogById 加 userId 条件（findFirst 复合键），
 *               include 补 user.handle——编辑页「看前台」链接拼 /u/[handle]/logs/[slug] 要用
 * - 2026-11-11: V2.1 新增全局搜索：searchLogs 在 getSafeLogs 之上内存过滤（大厅公域口径甲，
 *               isPublished 恒定）；匹配逻辑抽至 src/lib/log-search.ts 的 matchLog 纯函数
 * - 2026-11-12: 新增 hasPublishedTag（F26 标签聚合页 proxy 前置判定：标签是否有已发布日志，
 *               select id 保持索引层，与 isPublishedLogSlug 同构）
 * - 2026-11-13: O1/O2 查询层：抽 buildLogWhere 单源、新增 getLogList/getLogFacets（本轮无调用方，
 *               页面行为不变；新查询不取正文）
 * - 2026-11-13: 新增 searchLogsLimited（保真 F24 四字段子串；tags 走参数化原生 SQL）
 * - 2026-11-13: 显著升级 B1：筛选新增 topic（主题 key → 该主题标签集合的 hasSome），
 *               与 tag 同一层 AND；getLogFacets 同一次查询内派生项目计数与主题计数，
 *               不新增查询、不改数据模型
 * - 2026-11-13: 显著升级 B2：新增 getLogContext——一次查询取本租户全部已发布日志的
 *               邻接所需列，再交给 src/lib/related.ts 的纯函数挑前后篇与相关阅读
 * - 2026-11-13: 首页主题入口：新增 getTopicCounts——只取 tags 一列，按 topics.ts 的
 *               8 个主题计数；首页因此为 3 次查询，仍在 O8 的 ≤3 预算内
 * - 2026-11-13: Phase C 后台日志列表：新增 getAdminLogList（状态筛选 + 标题搜索 + 页码分页），
 *               只取列表列，不取正文；前台查询口径（isPublished）不用于后台
 * - 2026-11-13: 查询去重（本轮升级）：getSafeLogBySlug 用 React cache() 包一层——
 *               generateMetadata 与页面组件都会调它，未包时一个 URL 查两遍库；cache 只在单次请求内生效
 * - 2026-11-13: 性能预算实测后的修正：handle 不再先 resolveUserId 查一次 User，直接在 where 里用关系过滤
 *               （user: { handle }）——实测详情页页面侧 4 条 SQL，其中 1 条是这条多余的租户解析；
 *               改用关系过滤后为 3 条（Trace / Project / 上下文字表），对齐 AGENTS 的 ≤3 预算
 * - 2026-11-16: B4：新增 getTagIndex（/tags 索引页的唯一取数口）——只取 tags 一列，
 *               按显示名聚合计数，排序固定「频次降序 → 名称升序」；不做 tagsKey 双轨迁移
 * - 2026-11-16: B4：新增 getArchive（/archive 归档页）——只取列表列，按 beforeDate 分年/月，
 *               排序固定「年降序 → 月降序 → 日降序」，时间全部按 UTC 切片（与全站存时口径一致）
 * - 2026-11-16: 大厅排序切换：getLogList / searchLogsLimited 新增 sort（decided | published），
 *               orderBy 收成一个内部单源；published 口径把 publishedAt 为 null 的排到最后，
 *               游标仍用 id，两种排序下分页都稳定
 * - 2026-11-16: B4：新增 getTagFeedItems（/tags/[tag]/feed.xml 取数口）——同标签下最新 20 篇已发布，
 *               只取 feed 需要的列（标题/链接/发布时间/摘要/标签），不取全文
 * - 2026-11-16: 评审 G1：getLogContext 额外返回 catalog（本租户已发布日志的 slug + 标题）——
 *               内链目标解析复用这次已有查询，详情页 Prisma 调用仍为 2，不因内链抬高预算
 * - 2026-11-16: 评审 A2（排序部分）：getAdminLogList 新增 sort（updated / oldest / title），
 *               排序全部带 id 作次键——同一时间戳的行在翻页时不因顺序不定而错位
 * - 2026-11-16: V3.1 G2：新增 getSeriesLogs / hasPublishedSeries / listSeriesNames（系列页、Proxy 404、编辑器联想）
 * - 2026-11-16: G1 第二刀：新增 getLogBacklinks——同作者已发布正文里出现 `[[slug]]` 的反向引用；
 *               由 `content contains` 一次查询承担，详情页 Prisma 调用 2→3（裁定见评审第十九节）
 * - 2026-11-19: V5 Phase 6 O1：searchLogsLimited 的 tags 裸 SQL 表名 Trace→Log——@@map("Log") 下物理表名
 *               仍是 Log，V5 Phase 1 的 db.log→db.trace 机械替换误改裸 SQL，导致 /api/search 500
 * - 2026-11-25: BT-01 列表/搜索 select 移除未展示的 publishedAt 与 project.slug/kind/status，减小 RSC/JSON 载荷
 * - 2026-11-25: BT-05/BT-06 搜索主查询一并取正文并在 DAL 生成片段，消除页面独立正文查询
 * - 2026-11-30: Phase 3 按列表/搜索/聚合/详情/系列/后台拆分至 src/lib/log-queries/；本文件仅保留兼容 re-export
 * - 2026-12-01: Phase 4.5-B：listPublishedVersions 并入 getSafeLogBySlug 的 revisions include，移除该 re-export
 */
export { LOG_PAGE_SIZE, type LogSort, type SafeLogFilter } from "./log-queries/query-contract";
export {
  getSafeLogs,
  searchLogs,
  getLogList,
  getArchive,
  getTagFeedItems,
  getLatestLogs,
  type LogListItem,
  type LogListPage,
  type TagFeedItem,
} from "./log-queries/list-query";
export {
  searchLogsLimited,
  type LogSearchSnippets,
  type LogSearchItem,
  type LogSearchPage,
} from "./log-queries/search-query";
export {
  getLogFacets,
  getTagIndex,
  getTopicCounts,
  type LogFacets,
  type TagIndexEntry,
  type TopicCount,
} from "./log-queries/facet-query";
export {
  getSafeLogBySlug,
  isPublishedLogSlug,
  getPublishedRevisionByVersion,
  getPublishedRevisionByHash,
  hasPublishedTag,
  getLogContext,
  getLogBacklinks,
  type LogContextItem,
  type LogContext,
  type BacklinkItem,
} from "./log-queries/detail-query";
export {
  listSeriesNames,
  getSeriesIndex,
  hasAnyPublishedSeries,
  getSeriesLogs,
  hasPublishedSeries,
  type SeriesIndexEntry,
} from "./log-queries/series-query";
export {
  getAdminLogById,
  getLogRevisions,
  getAdminLogList,
  type AdminLogStatus,
  type AdminLogListParams,
} from "./log-queries/admin-query";
export type { ArchiveEntry, ArchiveMonth, ArchiveYear } from "./archive";

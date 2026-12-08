/**
 * 文件：src/app/admin/logs/[id]/edit/page.tsx
 * 描述：编辑日志：回填全部字段、保存即退回草稿、发布时写哈希与服务器时间
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建
 * - 2026-11-02: pickParam 与错误文案表改由 src/lib 提供
 * - 2026-11-02: 已发布状态下增"下架"动作与 UNPUBLISHED 提示（补 SPEC:117 的 unpublishLog）
 * - 2026-11-03: 发布前展示敏感信息命中清单并要求勾选确认；新增"彻底删除"（回填 slug 确认）
 * - 2026-11-04: 保存/发布/下架/彻底删除四个按钮改用 SubmitButton，提交中禁用并换文案
 * - 2026-11-04: 发布不再是独立小表单（D25）：改成"保存并发布"按钮挂在同一张表单上（per-button formAction），
 * - 2026-11-04: 状态横幅补 role=alert、确认删除输入框补可访问名、勾选行改 items-center（D27）
 *               发布前核对面板也移进表单、排在按钮之前——原先改了正文不点保存直接发布，发出去的是库里旧内容
 * - 2026-11-06: 第三批去英文——六个表单标签（TITLE/SLUG/PROJECT/TAGS/BEFORE DATE/AFTER DATE）中文化并走 font-sans；
 *               四条状态横幅去掉 SAVED/PUBLISHED/UNPUBLISHED 英文前缀；● 已发布 / ○ 草稿、上次发布与内容摘要两行
 *               标签走 sans、时刻与哈希留 mono。BEFORE/AFTER 术语与 LOG_002 等错误码 chip 未动
 * - 2026-11-06: 第二批去英文（按负责人"全局搜索 LESSON LEARNED 并一并中文化"的指令扩到本页）：
 *               表单标签 LESSON LEARNED 改「经验总结」并走 font-sans；同页的 CONTENT HASH、PUBLISHED/LAST PUBLISHED 等按分工留后续，本轮未动
 * - 2026-11-09: 彻底删除按钮加 confirmMessage 原生弹窗（取消即不提交）；回填 slug 的服务端判据（LOG_004）未动
 * - 2026-11-09: V2.0 Step 4-B：取数带 session.userId（别人的日志与不存在同判 LOG_002）；
 *               项目下拉只列本租户；「看前台」链接补 Step 3 遗留——/logs/<slug> 改 /u/<handle>/logs/<slug>
 * - 2026-11-13: Phase C 编辑器：保存/发布按钮从表单底部提到顶部粘性操作条；
 *               新增「发布检查」摘要（标题 / BEFORE / 敏感扫描 / 摘要），口径仍以服务端保存时为准
 * - 2026-11-13: 发布检查改实时（PublishCheck 监听表单 input/change）；服务端仍会在保存/发布时再校验
 * - 2026-11-16: 评审 A5：状态行加「预览」——跳到登录态可见的草稿预览页（同详情页排版，不出登录态）
 * - 2026-11-16: V3.1 G2 补：系列输入接 <datalist>（已有系列名来自 listSeriesNames）
 * - 2026-11-16: G7：新增公开预览链接生成/撤销（24h、库内存哈希，明文只在回跳 URL 出现一次）
 * - 2026-11-18: V5 Phase 0 常量单源：发布动作说明改引 src/lib/evidence-constants.ts，措辞逐字未动
 * - 2026-11-18: V5 Phase 1：表单新增五要素（scopeMd/riskMd/rollbackMd/impactMd）与裁决下拉
 *               （OVERTURNED 必填裁决依据，发布时 LOG_005 校验）
 * - 2026-11-30: Phase 3 按职责提取 LogEditHeader/LogEditForm/LogEditLifecycle；鉴权、查询、数据计算与 DOM 契约不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-08: V21 视觉一致性——错误态标题接入 AdminPageHeader；正常态 LogEditHeader 是含发布/快照/预览状态的专用富页头，保留不动。
 * - 2026-12-08: V24 权限收口——编辑页需 content:write；编辑器与发布按钮逻辑未动。
*/
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { LogEditForm } from "@/components/admin/LogEditForm";
import { LogEditHeader } from "@/components/admin/LogEditHeader";
import { LogEditLifecycle } from "@/components/admin/LogEditLifecycle";
import { errorTextOf } from "@/lib/error-text";
import { computeContentHash } from "@/lib/content-hash";
import { parsePublishedSnapshot } from "@/lib/published-snapshot";
import { countActivePreviewTokens } from "@/lib/preview";
import { ID_PATTERN, pickParam } from "@/lib/forms";
import { getAdminLogById, listSeriesNames } from "@/lib/logs";
import { listProjects } from "@/lib/projects";
import { toDateTimeLocal } from "@/lib/publish";
import { scanSensitive } from "@/lib/sensitive-scan";

// 本页读会话与单条日志，导航进来必然阻塞。instant = false 只用于退出即时导航校验；
// 它是本路由里最高的 instant 配置，因此同时豁免"静态壳非空"校验，并不改变渲染方式
export const instant = false;

type EditLogPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string | string[];
    field?: string | string[];
    saved?: string | string[];
    published?: string | string[];
    receiptHash?: string | string[];
    receiptAt?: string | string[];
    receiptHits?: string | string[];
    unpublished?: string | string[];
    preview?: string | string[];
    previewExpires?: string | string[];
    previewRevoked?: string | string[];
  }>;
};

export default async function EditLogPage({
  params,
  searchParams,
}: EditLogPageProps) {
  const { id } = await params;
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession("content:write");

  if (!session) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/logs/${id}/edit`)}`);
  }

  const log = await getAdminLogById(id, session.userId);

  // 记录不在库里时不走 notFound()：那会落到公共 404 页，那页只给 /logs 与 /projects 两个出口，
  // 从后台点进一条已删除的日志就回不了后台。这里在后台外壳内给一块同口径的提示面板。
  if (!log) {
    // 地址里的 id 是任何人可写的段，回显前先按形状挡一道（I065）
    const shownId = ID_PATTERN.test(id) ? id : "（非法标识）";

    return (
      <>
        <AdminPageHeader
          domain="PRACTICE · 工程实践" title="编辑实践"
          description="这条实践不存在，可能已被删除。"
          actions={<Link href="/admin" className="ui-action">← 概览</Link>}
        />

        <p role="alert" className="mt-6 border border-ink px-4 py-3 font-mono text-xs text-ink">
          LOG_002 · 这条实践不存在，可能已被删除。
        </p>

        <p className="mt-6 font-mono text-[11px] leading-relaxed text-ink-soft">
          地址里的标识是 <span className="text-ink">{shownId}</span>
          ，库里没有对应记录。回
          <Link href="/admin" className="border-b border-ink text-ink">
            概览
          </Link>
          看现有条目，或
          <Link href="/admin/logs/new" className="border-b border-ink text-ink">
            新建一条
          </Link>
          。
        </p>
      </>
    );
  }

  const [projects, seriesNames] = await Promise.all([
    listProjects(session.userId),
    listSeriesNames(session.userId),
  ]);
  const errorCode = pickParam(query.error);
  const errorField = pickParam(query.field);
  const errorText = errorCode ? errorTextOf(errorCode, "log", errorField) : null;
  const saved = pickParam(query.saved);
  const published = pickParam(query.published);
  const receiptHash = pickParam(query.receiptHash);
  const receiptAt = pickParam(query.receiptAt);
  const receiptHits = pickParam(query.receiptHits);
  const hasReceipt = Boolean(published && receiptHash && receiptAt && receiptHits !== undefined);
  const unpublished = pickParam(query.unpublished);
  const preview = pickParam(query.preview);
  const previewExpires = pickParam(query.previewExpires);
  const previewRevoked = pickParam(query.previewRevoked);
  const previewCount = await countActivePreviewTokens(log.id, session.userId);

  // 出错字段只用于把浏览器焦点标在那一个控件上；具体文案由 errorTextOf 按同一 field 取
  const bad = (field: string) => errorCode === "VAL_001" && errorField === field;

  // 扫的是库里的正文（与发布动作同一口径），所以这里显示的就是发布时会被拦的内容
  const hits = scanSensitive(
    [log.title, log.beforeContent, log.afterContent, log.lessonLearned]
      .filter(Boolean)
      .join("\n"),
  );
  const blocking = hits.filter((hit) => !hit.advisory);
  // G8：上次发布快照。当前草稿的摘要按同一口径现算，和快照里的摘要比；
  // 摘要覆盖 title + before + after，比逐字段深比较更能覆盖任何一处改动
  const snapshot = parsePublishedSnapshot(log.lastPublishedSnapshot);
  const snapshotDiffers = snapshot
    ? snapshot.contentHash !==
      computeContentHash(log.title, log.beforeContent, log.afterContent)
    : false;
  const beforeDate = toDateTimeLocal(log.beforeDate);
  const afterDate = toDateTimeLocal(log.afterDate);

  return (
    <>
      <LogEditHeader
        log={log}
        snapshot={snapshot}
        snapshotDiffers={snapshotDiffers}
        errorCode={errorCode}
        errorText={errorText}
        saved={saved}
        published={published}
        receiptHash={receiptHash}
        receiptAt={receiptAt}
        receiptHits={receiptHits}
        hasReceipt={hasReceipt}
        unpublished={unpublished}
        preview={preview}
        previewExpires={previewExpires}
        previewRevoked={previewRevoked}
        previewCount={previewCount}
      />
      <LogEditForm
        log={log}
        projects={projects}
        seriesNames={seriesNames}
        beforeDate={beforeDate}
        afterDate={afterDate}
        errorCode={errorCode}
        hits={hits}
        blocking={blocking}
        bad={bad}
      />
      <LogEditLifecycle log={log} />
    </>
  );
}

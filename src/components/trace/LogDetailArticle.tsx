/**
 * 文件：src/components/trace/LogDetailArticle.tsx
 * 描述：日志详情文章主体：面包屑、头部、BEFORE/AFTER/经验总结、移动证据栏与发布印记
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 从日志详情页提取文章头部与正文，保持 DOM、className、文案及 Markdown/证据/目录 props 原样
 * - 2026-12-01: Phase 4.5-B：DetailLog 由 getSafeLogBySlug 返回类型派生，随 revisions include 自动带上
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 *               版本清单字段；本组件不消费该字段，DOM/props 口径不变，无需改类型代码
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import Link from "next/link";
import { ArticleTocPanel, type TocGroup } from "@/components/trace/ArticleToc";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import {
  LogDetailMobileEvidence,
  type LogDetailEvidenceProps,
} from "@/components/trace/LogDetailEvidence";
import { LogDetailRelated } from "@/components/trace/LogDetailRelated";
import { Stamp } from "@/components/trace/Seal";
import { SectionHead } from "@/components/site/SectionHead";
import { Timeline } from "@/components/trace/Timeline";
import { ZoomableArticle } from "@/components/trace/ZoomableArticle";
import type { getSafeLogBySlug, LogContext } from "@/lib/logs";
import type { LogLinkResolver } from "@/lib/log-links";
import { Markdown } from "@/lib/markdown";

type DetailLog = NonNullable<Awaited<ReturnType<typeof getSafeLogBySlug>>>;

export type LogDetailArticleProps = {
  handle: string;
  log: DetailLog;
  view: {
    title: string;
    beforeContent: string;
    afterContent: string | null;
    tags: string[];
    lessonLearned: string | null;
    version?: number;
  };
  context: LogContext;
  minutes: number;
  logLinks: LogLinkResolver;
  logPath: string;
  tocGroups: TocGroup[];
  showToc: boolean;
  evidence: LogDetailEvidenceProps["evidence"] | null;
  versionNumbers: number[];
  verify: LogDetailEvidenceProps["verify"];
  hasRail: boolean;
  relatedLabel: string;
  backlinks: LogContext["related"];
};

export function LogDetailArticle({
  handle,
  log,
  view,
  context,
  minutes,
  logLinks,
  logPath,
  tocGroups,
  showToc,
  evidence,
  versionNumbers,
  verify,
  hasRail,
  relatedLabel,
  backlinks,
}: LogDetailArticleProps) {
  return (
    <article
      className={
        hasRail
          ? "mx-auto w-full max-w-[720px] lg:mx-0"
          : "mx-auto w-full max-w-[720px]"
      }
    >
      <Breadcrumbs
        items={[
          { label: "档案", href: "/" },
          { label: "工程实践", href: "/logs" },
          {
            label: log.project.name,
            href: `/u/${handle}/projects/${log.project.slug}`,
          },
          // 末项=当前页，但截断到 20 字：完整标题紧挨 H1 会重复，长标题还会把面包屑撑成两行
          {
            label:
              view.title.length > 20
                ? `${view.title.slice(0, 20)}…`
                : view.title,
          },
        ]}
      />

      <header className="mt-3 pb-5 rule-double">
        <h1 className="text-[32px] font-medium leading-[1.2] tracking-tight max-md:text-[30px]">
          {view.title}
        </h1>
        <div className="@container mt-3">
          <Timeline
            beforeDate={log.beforeDate}
            afterDate={log.afterDate}
            variant="inline"
          />
        </div>
        {(view.tags.length > 0 || minutes > 0 || context.seriesInfo) && (
          <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
            {log.tags.length > 0 && (
              <p className="font-mono text-xs text-ink-soft">
                {view.tags.map((item, i) => (
                  <span key={item}>
                    {i > 0 && " · "}
                    <Link href={`/tags/${encodeURIComponent(item)}`} className="hover:text-ink hover:underline hover:decoration-1 hover:underline-offset-4">{item}</Link>
                  </span>
                ))}
              </p>
            )}
            {minutes > 0 && (
              <p className="font-sans text-xs text-ink-soft">约 <span className="font-mono">{minutes}</span> 分钟读完</p>
            )}
            {context.seriesInfo && (
              <p className="font-sans text-xs text-ink-soft">
                系列 ·{" "}
                <Link href={`/u/${handle}/series/${encodeURIComponent(context.seriesInfo.name)}`} className="text-ink hover:underline hover:decoration-1 hover:underline-offset-4">{context.seriesInfo.name}</Link>{" "}
                · 第 <span className="font-mono">{context.seriesInfo.position}</span> / <span className="font-mono">{context.seriesInfo.total}</span> 篇
              </p>
            )}
          </div>
        )}
      </header>

      {view.version !== undefined && (
        <div className="mt-6 border border-brown px-4 py-2 font-sans text-xs text-ink">
          当前显示第 <span className="font-mono">v{view.version}</span> 版（历史发布快照）。
          <Link href={logPath} className="ml-3 border-b border-brown text-brown">
            返回当前版
          </Link>
        </div>
      )}

      <ZoomableArticle>
        <section className="mt-6">
          <SectionHead index="01" title="BEFORE" mono />
          <div className="mt-6">
            <Markdown
              source={view.beforeContent}
              tocIdPrefix={showToc ? "before" : undefined}
              logLinks={logLinks}
            />
          </div>
        </section>

        {evidence && (
          <LogDetailMobileEvidence
            evidence={evidence}
            log={log}
            view={view}
            logPath={logPath}
            versionNumbers={versionNumbers}
            verify={verify}
          />
        )}

        {showToc && <ArticleTocPanel groups={tocGroups} />}

        {view.afterContent && (
          <section className="mt-16">
            <SectionHead index="02" title="AFTER" mono />
            <div className="mt-6">
              <Markdown
                source={view.afterContent}
                tocIdPrefix={showToc ? "after" : undefined}
                logLinks={logLinks}
              />
            </div>
          </section>
        )}

        {view.lessonLearned && (
          <section className="mt-16">
            <SectionHead
              index={view.afterContent ? "03" : "02"}
              title="经验总结"
            />
            <blockquote className="mt-6 border-l-2 border-brown pl-5">
              <Markdown source={view.lessonLearned} logLinks={logLinks} />
            </blockquote>
          </section>
        )}
      </ZoomableArticle>

      {log.isAiAssisted && (
        <p className="mt-10 font-mono text-[10px] text-ink-soft">
          [ AI 辅助生成 · 作者审校 ]
        </p>
      )}

      {evidence ? (
        <Stamp publishedAt={evidence.publishedAt} />
      ) : (
        // 前台只渲染已发布日志，走到这里说明摘要字段缺失——宁可显式告警，也不能"安静地没有印章"
        <div className="mt-16 border border-ink p-5 font-mono text-[11px] leading-relaxed text-ink">
          <p className="tracking-[0.2em]">摘要缺失</p>
          <p className="mt-3 text-ink-soft">
            这条实践已发布，但库中缺少正文摘要或发布时间记录，因此无法核对内容是否被改动。
            请在后台重新发布一次补齐；缺失期间，本页不构成内容未被篡改的证明。
          </p>
        </div>
      )}

      <LogDetailRelated
        handle={handle}
        context={context}
        relatedLabel={relatedLabel}
        backlinks={backlinks}
      />
    </article>
  );
}

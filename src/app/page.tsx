/**
 * 文件：src/app/page.tsx
 * 描述：首页：Hero 介绍、最近更新、服务列表（启用项 sort 升序）、FAQ 折叠面板与公开线索表单。
 *       所有展示文案与站点标识读后台站点配置，档案区经 Hero 入口到达。
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建占位版
 * - 2026-10-30: Phase 2 完整版，看板与最新日志均读真库（未缓存查询由 Suspense 包裹）
 * - 2026-11-02: 看板改由 getArchiveBoard 供数（零日志项目也上榜），新增精选区与 /projects 入口（I029/I030，经批准补做）
 * - 2026-11-05: 三个区头与精选行的枚举标签中文化，枚举翻译改走 src/lib/labels.ts 单源；中文标签去 font-mono 与宽字距
 * - 2026-11-06: 空态 NO LOG YET 与 Suspense fallback 的 LOADING… 中文化（暂无已发布日志 / 加载中…），同批去掉中文行的 font-mono 与宽字距
 * - 2026-11-06: 首屏文案按负责人要求改为「数字档案，记录每一次工程决策。」+「收集项目作品与开发复盘，构建一份可信的数字履历。」；字号阶与颜色未动
 * - 2026-11-06: 任务 2 桌面端两栏——外层 md:flex，精选项目占 md:w-2/3，右栏 md:w-1/3 垂直堆叠档案状态与最新日志
 * - 2026-11-06: 右栏改容器查询，日志行的横排条件由 md: 改为 @[36rem]:，按栏宽决定横竖排
 * - 2026-11-06: 「最新日志」口径修正——取数由 getSafeLogs 改为 getLatestLogs（按 publishedAt 排）
 * - 2026-11-06: 「最新日志」每条标题下增两行 lessonLearned 摘要，line-clamp-2 截两行
 * - 2026-11-09: V2.0 Step 3 阶段一：精选项目与最新日志的跳转链接改 /u/[handle]/... 体系
 * - 2026-11-13: 显著升级 A：标语下加馆藏条；精选行加 mono 索引 01–03；版心首页放宽到 1200px
 * - 2026-11-13: 显著升级 B4：Suspense fallback 由「加载中…」文本改为暖线骨架（LoadingRows）
 * - 2026-11-13: 首页主题入口：新增「按主题」区块（8 个主题 + 计数），计数来自 getTopicCounts
 * - 2026-11-13: 本轮升级：精选口径改调 pickFeatured（与租户主页同一实现），删掉页内重复的排序规则
 * - 2026-11-16: 重构 B0：Hero 重排（display 字号 + ink 收边线）、四个区块统一走 SectionHead、间距按十档收紧
 * - 2026-11-19: V5 Phase 3 改版（负责人确认方案 A）：页面重构为四区块——Hero 介绍、服务列表、FAQ、线索表单
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 首屏功能重构（视觉风格不动）——Hero 与「服务」之间新增「最近更新」区块：
 *               getLatestLogs(2) 取两条最新已发布实践，展示标题/发布时间/两行摘要为访客提供真实内容锚点
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——Hero 改编辑部式双栏 + 右侧入口索引；
 *               最近更新、服务、FAQ、线索表单统一接入面板/行/卡片层，取数与提交链路一字未动。
 * - 2026-12-02: V6 官网视觉升级（授权突破视觉铁律）——Hero 加真实数据指标条与双按钮行动区，
 *               入口索引/实践/服务/FAQ/表单改卡片化并接圆角与柔和阴影层；取数新增 getLogFacets 供指标条，
 *               数据链路、LeadForm 提交契约与 stats-core 接线 marker 全部保留。
 * - 2026-12-02: V7 前台全可控——Hero 按钮/快捷索引/指标条、四个区块显隐与标题全部读后台 appearance；
 *               取消区块 01/02 序号（index 传空并由 CSS 隐藏），样式与取数链路不变。
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-02: V12 指标条三项标签改读 appearance.metricLabels，数值仍取真实数据。
 * - 2026-12-02: V13 指标标签键改 practices（兼容旧 cases）；问答文案统一为常见问题。
 * - 2026-12-07: V20 空状态——「最近更新」无已发布实践时保留区块并给出空态说明；取数与 appearance 未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LeadForm } from "@/components/home/LeadForm";
import { SectionHead } from "@/components/site/SectionHead";
import { listEnabledFaqs } from "@/lib/faq-admin";
import { getLatestLogs, getLogFacets } from "@/lib/logs";
import { listEnabledServices } from "@/lib/service-admin";
import { getSiteConfig } from "@/lib/site-config";
import { formatUtc } from "@/lib/time";

export const instant = false;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  await connection();
  const [services, faqs, latestLogs, config, facets] = await Promise.all([
    listEnabledServices(),
    listEnabledFaqs(),
    getLatestLogs(2),
    getSiteConfig(),
    getLogFacets(),
  ]);

  // 指标条取真实数据：实践数 = 各项目已发布日志之和；项目数 = 有档案的项目数；主题数 = facets.topics 长度
  const caseCount = facets.projects.reduce((sum, item) => sum + item.count, 0);
  const projectCount = facets.projects.length;
  const topicCount = facets.topics.length;
  const appearance = config.appearance;
  const heroLinks = appearance.heroActions.filter((item) => item.visible);
  const quickIndex = appearance.quickIndex.filter((item) => item.visible);
  const sec = appearance.sections;

  return (
    <main id="main" className="site-shell site-main">
      <section className="site-hero">
        <div className="site-hero__grid">
          <div>
            <p className="site-hero__eyebrow">{config.brandMark} · 公开档案</p>
            <h1 className="site-hero__title">{config.heroTitle}</h1>
            <p className="site-hero__lede">{config.heroSubtitle}</p>
            <nav aria-label="档案区入口" className="site-hero__actions">
              {heroLinks.map((item) => (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  className={item.primary ? "ui-btn ui-btn--primary" : "ui-btn ui-btn--quiet"}
                >
                  {item.label} <span aria-hidden>→</span>
                </Link>
              ))}
            </nav>
          </div>

          <div>
            {sec.metrics.visible && (
              <div className="metric-strip" aria-label="档案概览">
                <div className="metric">
                  <span className="metric__value">{caseCount}</span>
                  <span className="metric__label">{appearance.metricLabels.practices}</span>
                </div>
                <div className="metric">
                  <span className="metric__value">{projectCount}</span>
                  <span className="metric__label">{appearance.metricLabels.projects}</span>
                </div>
                <div className="metric">
                  <span className="metric__value">{topicCount}</span>
                  <span className="metric__label">{appearance.metricLabels.topics}</span>
                </div>
              </div>
            )}
            <nav className="entry-list" aria-label="档案区快捷索引">
              {quickIndex.map((item) => (
                <Link key={`${item.href}-${item.label}`} href={item.href} className="entry-link">
                  <span className="min-w-0 flex-1">
                    <span className="block">{item.label}</span>
                    {item.note && <span className="entry-link__note">{item.note}</span>}
                  </span>
                  <span aria-hidden className="entry-link__arrow">↗</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      {sec.latest.visible && (
        <section className="site-section">
          <SectionHead
            index=""
            title={sec.latest.title}
            action={<Link href="/logs" className="ui-action">全部实践 →</Link>}
          />
          {latestLogs.length === 0 ? (
            <p className="ui-empty">还没有已发布的实践。第一批内容上线后会显示在这里。</p>
          ) : (
            <ul className="case-grid">
              {latestLogs.map((log) => (
                <li key={log.slug}>
                  <Link href={`/u/${log.user.handle}/logs/${log.slug}`} className="case-card">
                    <p className="case-card__meta">
                      <span>{log.project.name}</span>
                      <time dateTime={log.publishedAt?.toISOString()}>
                        {log.publishedAt ? formatUtc(log.publishedAt) : "—"}
                      </time>
                    </p>
                    <h3 className="case-card__title">{log.title}</h3>
                    {log.lessonLearned && (
                      <p className="case-card__excerpt line-clamp-2">{log.lessonLearned}</p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {sec.services.visible && (
      <section className="site-section">
        <SectionHead
          index=""
          title={sec.services.title}
          action={<Link href="/services" className="ui-action">全部服务 →</Link>}
        />
        {services.length === 0 ? (
          <p className="ui-empty">暂无已启用的服务。</p>
        ) : (
          <ul className="feature-grid">
            {services.map((service) => (
              <li key={service.id} className="feature-card">
                <h3 className="feature-card__title">{service.title}</h3>
                {service.summary && <p className="feature-card__desc">{service.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {sec.faq.visible && (
      <section className="site-section">
        <SectionHead
          index=""
          title={sec.faq.title}
          action={<Link href="/faq" className="ui-action">全部常见问题 →</Link>}
        />
        {faqs.length === 0 ? (
          <p className="ui-empty">暂无已启用的常见问题。</p>
        ) : (
          <div className="faq-panel">
            {faqs.map((faq) => (
              <details key={faq.id} className="ui-faq border-b border-hairline py-4 last:border-b-0">
                <summary className="cursor-pointer">{faq.question}</summary>
                <p className="mt-3 whitespace-pre-wrap">{faq.answer}</p>
              </details>
            ))}
          </div>
        )}
      </section>
      )}

      {sec.lead.visible && (
      <section id="lead" className="site-section">
        <SectionHead index="" title={sec.lead.title} />
        <div className="lead-panel">
          <Suspense fallback={<p className="font-sans text-xs text-ink-soft">表单加载中…</p>}>
            <LeadForm />
          </Suspense>
        </div>
      </section>
      )}
    </main>
  );
}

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
 * - 2026-12-01: 展示文案口径由「开发日志」改为「能力案例」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 首屏功能重构（视觉风格不动）——Hero 与「服务」之间新增「最近更新」区块：
 *               getLatestLogs(2) 取两条最新已发布案例，展示标题/发布时间/两行摘要为访客提供真实内容锚点
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——Hero 改编辑部式双栏 + 右侧入口索引；
 *               最近更新、服务、FAQ、线索表单统一接入面板/行/卡片层，取数与提交链路一字未动。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LeadForm } from "@/components/home/LeadForm";
import { SectionHead } from "@/components/site/SectionHead";
import { listEnabledFaqs } from "@/lib/faq-admin";
import { getLatestLogs } from "@/lib/logs";
import { listEnabledServices } from "@/lib/service-admin";
import { getSiteConfig } from "@/lib/site-config";
import { formatUtc } from "@/lib/time";

export const instant = false;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const HERO_LINKS = [
  { href: "/logs", label: "浏览案例", primary: true },
  { href: "/projects", label: "作品档案" },
  { href: "/archive", label: "归档索引" },
];

const QUICK_INDEX = [
  { href: "/logs", label: "能力案例", note: "按判断与验证成对的复盘" },
  { href: "/projects", label: "作品档案", note: "按项目聚合的档案入口" },
  { href: "/archive", label: "归档索引", note: "按年月回看全部记录" },
] as const;

export default async function HomePage() {
  await connection();
  const [services, faqs, latestLogs, config] = await Promise.all([
    listEnabledServices(),
    listEnabledFaqs(),
    getLatestLogs(2),
    getSiteConfig(),
  ]);

  return (
    <main id="main" className="mx-auto max-w-[1200px] px-6 pb-20 pt-10 max-md:py-8">
      <section className="grid gap-10 border-b border-line-strong pb-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)] lg:items-end">
        <div>
          <p className="ui-kicker">{config.brandMark} · PUBLIC ARCHIVE</p>
          <h1 className="ui-display mt-4">{config.heroTitle}</h1>
          <p className="ui-lede mt-5">{config.heroSubtitle}</p>
          <nav aria-label="档案区入口" className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            {HERO_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={item.primary ? "ui-action ui-action--primary" : "ui-action"}
              >
                {item.label} <span aria-hidden>→</span>
              </Link>
            ))}
          </nav>
        </div>

        <aside className="ui-panel self-end" aria-label="档案区快捷索引">
          <div className="ui-panel-head">
            <span className="ui-panel-title">从这里进入</span>
            <span className="font-mono text-xs text-ink-soft">INDEX / 03</span>
          </div>
          <ol className="ui-panel-body">
            {QUICK_INDEX.map((item, index) => (
              <li key={item.href} className="ui-row">
                <span aria-hidden className="ui-section-index">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={item.href} className="ui-row-title hover:underline hover:decoration-1 hover:underline-offset-4">
                    {item.label}
                  </Link>
                  <p className="mt-1 font-sans text-xs text-ink-soft">{item.note}</p>
                </div>
                <span aria-hidden className="font-mono text-xs text-ink-soft">↗</span>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      {latestLogs.length > 0 && (
        <section className="ui-section">
          <SectionHead
            index="01"
            title="最近更新"
            action={<Link href="/logs" className="ui-action">全部案例 →</Link>}
          />
          <ul className="mt-5">
            {latestLogs.map((log) => (
              <li key={log.slug} className="ui-row items-start">
                <time
                  className="ui-row-meta shrink-0"
                  dateTime={log.publishedAt?.toISOString()}
                >
                  {log.publishedAt ? formatUtc(log.publishedAt) : "—"}
                </time>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/u/${log.user.handle}/logs/${log.slug}`}
                    className="ui-row-title hover:underline hover:decoration-1 hover:underline-offset-4"
                  >
                    {log.title}
                  </Link>
                  {log.lessonLearned && (
                    <p className="mt-2 line-clamp-2 font-sans text-xs leading-relaxed text-ink-soft">
                      {log.lessonLearned}
                    </p>
                  )}
                </div>
                <span aria-hidden className="ui-row-meta">↗</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ui-section">
        <SectionHead
          index="02"
          title="服务"
          action={<Link href="/services" className="ui-action">全部服务 →</Link>}
        />
        {services.length === 0 ? (
          <p className="ui-empty">暂无已启用的服务。</p>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <li key={service.id} className="ui-panel p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="ui-section-index">{String(service.sort).padStart(2, "0")}</span>
                  <span aria-hidden className="font-mono text-xs text-ink-soft">SERVICE</span>
                </div>
                <h3 className="mt-3 font-serif text-lg font-medium leading-snug text-ink">
                  {service.title}
                </h3>
                {service.summary && (
                  <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
                    {service.summary}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ui-section">
        <SectionHead
          index="03"
          title="常见问题"
          action={<Link href="/faq" className="ui-action">全部问答 →</Link>}
        />
        {faqs.length === 0 ? (
          <p className="ui-empty">暂无已启用的问答。</p>
        ) : (
          <div className="ui-panel mt-5 px-5">
            {faqs.map((faq) => (
              <details key={faq.id} className="ui-faq border-b border-hairline py-4 last:border-b-0">
                <summary className="cursor-pointer">{faq.question}</summary>
                <p className="mt-3 font-serif text-sm leading-relaxed text-ink-soft whitespace-pre-wrap">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        )}
      </section>

      <section id="lead" className="ui-section">
        <SectionHead index="04" title="合作线索" />
        <div className="ui-panel mt-5 p-5 md:p-7">
          <Suspense fallback={<p className="font-sans text-xs text-ink-soft">表单加载中…</p>}>
            <LeadForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

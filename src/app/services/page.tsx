/**
 * 文件：src/app/services/page.tsx
 * 描述：前台服务介绍页：RSC 渲染，只展示 enabled=true 且未软删的服务，按 sort 升序
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 3.3）。可见性口径由 DAL 的 SQL 过滤承担，
 *               页面只做渲染，不自行过滤
 * - 2026-11-19: V5 Phase 3：页面渲染时自增服务访问计数（incrementServiceVisit，内存计数不落库）
 * - 2026-12-01: 返回首页链接按视觉铁律统一为 Inter（font-sans text-xs），移除中文标签专用宽字距，与 about/login 一致
 */
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PageHeader } from "@/components/site/SectionHead";
import { listEnabledServices } from "@/lib/service-admin";
import { incrementServiceVisit } from "@/lib/stats-admin";
import { getSiteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "服务",
  description: "提供的服务与交付方式。",
};

export const instant = false;

export default async function ServicesPage() {
  await connection();
  incrementServiceVisit();
  const [services, config] = await Promise.all([
    listEnabledServices(),
    getSiteConfig(),
  ]);
  const intro = config.appearance.pageIntros.services;

  return (
    <main id="main" className="site-shell site-main pt-16">
      <Link href="/" className="ui-action">← 返回首页</Link>

      <PageHeader
        eyebrow={intro.eyebrow}
        title={intro.title}
        lede={intro.lede}
      />

      {services.length === 0 ? (
        <p className="ui-empty mt-8">暂无已启用的服务。</p>
      ) : (
        <ul className="feature-grid md:grid-cols-2">
          {services.map((service, index) => (
            <li key={service.id} className="feature-card">
              <span className="feature-card__num">{String(index + 1).padStart(2, "0")}</span>
              <h2 className="feature-card__title">{service.title}</h2>
              {service.summary && <p className="feature-card__desc">{service.summary}</p>}
              {service.body && (
                <p className="mt-4 whitespace-pre-wrap font-serif text-sm leading-relaxed text-ink">
                  {service.body}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="ui-panel mt-10 flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="font-sans text-sm text-ink-soft">需要定制方案？把需求发给我，我会先界定范围再谈结果。</p>
        <Link href="/lead" className="ui-btn ui-btn--primary">联系我们 →</Link>
      </div>
    </main>
  );
}

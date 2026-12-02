/**
 * 文件：src/app/lead/page.tsx
 * 描述：线索提交公开页：表单 + 说明，不暴露后台入口；提交成功只回通用回执
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 1.2）。独立公开页（方案 5.2 的 /contact 同源口径，
 *               本阶段按任务清单落地 /lead）
 * - 2026-12-01: 返回首页链接按视觉铁律统一为 Inter（font-sans text-xs），移除中文标签专用宽字距，与 about/login 一致
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PageHeader } from "@/components/site/SectionHead";
import { LeadForm } from "@/components/home/LeadForm";
import { getSiteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "联系我们",
  description: "提交合作或咨询线索，留下联系方式与需求，我会尽快回复。",
};

export const instant = false;

export default async function LeadPage() {
  await connection();
  const config = await getSiteConfig();
  const intro = config.appearance.pageIntros.lead;

  return (
    <main id="main" className="site-shell site-main pt-16">
      <Link href="/" className="ui-action">← 返回首页</Link>

      <PageHeader
        eyebrow={intro.eyebrow}
        title={intro.title}
        lede={intro.lede}
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <aside className="ui-panel p-6">
          <p className="ui-kicker">CONTACT · 联系方式</p>
          <p className="mt-4 font-serif text-xl text-ink">把问题说清楚，回复会更快。</p>
          <p className="mt-3 font-sans text-sm leading-relaxed text-ink-soft">
            适合咨询工程实践、作品档案、服务范围与协作方式。提交的信息只用于回复这条线索，不会公开展示。
          </p>
          <dl className="mt-6 space-y-3 border-t border-line pt-5 font-sans text-sm">
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 text-ink-soft">负责人</dt>
              <dd className="text-ink">{config.authorName}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 text-ink-soft">邮箱</dt>
              <dd className="break-all text-ink">{config.contactEmail ?? "通过表单回复"}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 text-ink-soft">频率</dt>
              <dd className="text-ink">同一地址 5 分钟内限一次</dd>
            </div>
          </dl>
        </aside>

        <div className="lead-panel">
          <LeadForm />
        </div>
      </div>
    </main>
  );
}

/**
 * 文件：src/app/faq/page.tsx
 * 描述：前台问答页：RSC 渲染，只展示 enabled=true 且未软删的问答，按 sort 升序
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 4.3）。可见性口径由 DAL 的 SQL 过滤承担，页面只做渲染
 * - 2026-11-19: V5 Phase 3：页面渲染时自增 FAQ 访问计数（incrementFaqVisit，内存计数不落库）
 * - 2026-12-01: 返回首页链接按视觉铁律统一为 Inter（font-sans text-xs），移除中文标签专用宽字距，与 about/login 一致
 */
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PageHeader } from "@/components/site/SectionHead";
import { listEnabledFaqs } from "@/lib/faq-admin";
import { incrementFaqVisit } from "@/lib/stats-admin";
import { getSiteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "常见问题",
  description: "常见问题与解答。",
};

export const instant = false;

export default async function FaqPage() {
  await connection();
  incrementFaqVisit();
  const [faqs, config] = await Promise.all([
    listEnabledFaqs(),
    getSiteConfig(),
  ]);
  const intro = config.appearance.pageIntros.faq;

  return (
    <main id="main" className="site-shell site-main pt-16">
      <Link href="/" className="ui-action">← 返回首页</Link>

      <PageHeader
        eyebrow={intro.eyebrow}
        title={intro.title}
        lede={intro.lede}
      />

      {faqs.length === 0 ? (
        <p className="ui-empty mt-8">暂无已启用的常见问题。</p>
      ) : (
        <div className="faq-panel">
          {faqs.map((faq, index) => (
            <details key={faq.id} className="ui-faq border-b border-line last:border-b-0">
              <summary className="cursor-pointer">
                <span className="mr-3 font-mono text-xs text-ink-soft">{String(index + 1).padStart(2, "0")}</span>
                {faq.question}
              </summary>
              <p className="mt-3 whitespace-pre-wrap">{faq.answer}</p>
            </details>
          ))}
        </div>
      )}

      <div className="ui-panel mt-10 flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="font-sans text-sm text-ink-soft">没找到答案？直接留下问题，我会补充到这里。</p>
        <Link href="/lead" className="ui-btn ui-btn--primary">联系我们 →</Link>
      </div>
    </main>
  );
}

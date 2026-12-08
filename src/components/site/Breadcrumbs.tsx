/**
 * 文件：src/components/Breadcrumbs.tsx
 * 描述：层级面包屑：末项为当前页（不可点，aria-current="page"），分隔符走等宽斜杠
 * 作者：张磊
 * 创建日期：2026-11-16
 * 修改记录：
 * - 2026-11-16: 初始创建（重构方案 V3 / B0）。详情页原先只有一个「← 开发日志」回跳，
 *               读者看不出自己在站点里的位置；改为 档案 / 开发日志 / 项目 三段，
 *               末项不渲染链接，避免"点了回到自己"
 * - 2026-11-19: V5 Phase 5 子任务2：组件目录归组，迁至 src/components/site/（纯结构调整，组件逻辑/样式/导出未变）
 * - 2026-12-01: SEO 补 BreadcrumbList JSON-LD，与可见面包屑同源，避免结构化数据与页面脱节
 * - 2026-12-08: V22 安全——JSON-LD 改用 site.ts 的 jsonForScript（尖括号转 \u003c），
 *               防项目名/日志标题含 </script> 时闭合脚本形成存储型 XSS；可见面包屑未动。
 */

import Link from "next/link";
import { jsonForScript, siteUrl } from "@/lib/site";

export type Crumb = {
  label: string;
  href?: string;
};

type BreadcrumbsProps = {
  items: Crumb[];
};

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  // 与可见面包屑同源：末项是当前页（无 href），结构化数据里就不写 item URL
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: `${siteUrl()}${item.href}` } : {}),
    })),
  };

  return (
    <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }}
    />
    <nav aria-label="面包屑">
      <ol className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-ink-soft">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={`${item.label}-${index}`} className="flex items-baseline gap-2">
              {index > 0 && (
                <span aria-hidden className="font-mono text-[10px] text-ink-soft">
                  /
                </span>
              )}
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="border-b border-transparent hover:border-ink hover:text-ink"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={isLast ? "text-ink" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
    </>
  );
}

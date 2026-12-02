/**
 * 文件：src/components/site/SiteFooter.tsx
 * 描述：前台页脚：站点说明、分栏导航、合规入口与备案号；后台与登录页不渲染
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建。备案号由根布局读环境变量后以 prop 传入，未配置时整行不渲染
 * - 2026-11-03: 补开源许可入口、侵权投诉邮箱位、公安备案号位与版权行；三个新位同样是"未设置就不渲染"
 * - 2026-11-13: 版心 1080 → 1200，与导航、首页、大厅对齐
 * - 2026-11-19: V5 Phase 5 子任务2：组件目录归组，迁至 src/components/site/（纯结构调整，组件逻辑/样式/导出未变）
 * - 2026-11-20: a11y 二期 L1：两处备案号外链 target=_blank 补 sr-only「新窗口打开」提示
 * - 2026-12-01: 全站页脚补「返回顶部」（此前只有详情页 Seal 内有），点击区随移动端升级到 44px
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——页脚改三栏结构，站点说明来自后台配置；
 *               菜单名收敛为「浏览 / 资料 / 联系」，备案与版权保留原有降级口径。
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isPublicRoute } from "@/lib/routes";

type SiteFooterProps = {
  brandMark: string;
  siteName: string;
  description?: string;
  icp: string | null;
  policeIcp: string | null;
  contactEmail: string | null;
};

export function SiteFooter({
  brandMark,
  siteName,
  description,
  icp,
  policeIcp,
  contactEmail,
}: SiteFooterProps) {
  const pathname = usePathname();

  if (!isPublicRoute(pathname)) {
    return null;
  }

  const brandInitial = (brandMark.trim()[0] ?? "L").toUpperCase();

  return (
    <footer className="border-t border-hairline bg-surface-sunken">
      <div className="mx-auto max-w-[1200px] px-6 py-12">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid h-10 w-10 place-items-center border border-ink font-mono text-xs text-ink"
              >
                {brandInitial}
              </span>
              <span className="font-mono text-xs tracking-[0.24em] text-ink">
                {brandMark}
              </span>
            </div>
            <p className="mt-4 max-w-[38ch] font-serif text-lg leading-relaxed text-ink">
              {siteName}
            </p>
            {description && (
              <p className="mt-2 max-w-[48ch] font-sans text-xs leading-relaxed text-ink-soft">
                {description}
              </p>
            )}
          </div>

          <nav aria-label="页脚导航">
            <p className="ui-panel-title">浏览</p>
            <ul className="mt-4 space-y-2">
              <li>
                <Link href="/projects" className="ui-link">作品档案</Link>
              </li>
              <li>
                <Link href="/logs" className="ui-link">能力案例</Link>
              </li>
              <li>
                <Link href="/archive" className="ui-link">归档索引</Link>
              </li>
              <li>
                <Link href="/tags" className="ui-link">标签主题</Link>
              </li>
              <li>
                <Link href="/about" className="ui-link">关于站主</Link>
              </li>
            </ul>
          </nav>

          <div>
            <p className="ui-panel-title">资料与联系</p>
            <ul className="mt-4 space-y-2">
              <li>
                <Link href="/privacy" className="ui-link">隐私说明</Link>
              </li>
              <li>
                <Link href="/licenses" className="ui-link">开源许可</Link>
              </li>
              <li>
                <a href="/feed.xml" className="ui-link">RSS 订阅</a>
              </li>
              {contactEmail && (
                <li>
                  <a
                    href={`mailto:${contactEmail}?subject=${encodeURIComponent("侵权投诉/联系")}`}
                    className="ui-link"
                  >
                    联系与投诉
                  </a>
                </li>
              )}
              <li>
                <a href="#main" className="ui-link">返回顶部 ↑</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-baseline gap-x-8 gap-y-3 border-t border-hairline pt-5 font-sans text-xs text-ink-soft">
          {policeIcp && (
            <a
              href="https://beian.mps.gov.cn/"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="hover:text-ink"
            >
              {policeIcp}
              <span className="sr-only">（新窗口打开）</span>
            </a>
          )}
          {icp && (
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="hover:text-ink"
            >
              {icp}
              <span className="sr-only">（新窗口打开）</span>
            </a>
          )}
          <span className="ml-auto font-mono text-[11px] tracking-[0.18em]" title={siteName}>
            © 2026 {brandMark}
          </span>
        </div>
      </div>
    </footer>
  );
}

/**
 * 文件：src/components/site/SiteNav.tsx
 * 描述：前台站点导航：品牌字标 + 双行结构（首行全局操作、次行栏目），当前页用 aria-current 标记；
 *       后台与登录页不渲染。搜索面板按需加载，⌘K / Ctrl+K 全局唤起。
 * 作者：张磊
 * 创建日期：2026-11-03
 * 修改记录：
 * - 2026-11-03: 初始创建。此前前台没有任何持久导航，/projects 只能手输 URL（I030 的根因）
 * - 2026-11-03: 前台/非前台判定改用 src/lib/routes.ts 的 isPublicRoute，与页脚共用一套规则
 * - 2026-11-05: 按 SPEC F19 与 DESIGN D31 新增「关于」入口（导航三项）；activeKey 用按段边界匹配，
 *               与 I060/I013 那条"裸 startsWith 会误判"的教训同口径；logs/projects 两行未动
 * - 2026-11-05: D30 B1 当前项由主墨改为唯一强调色 --brown（`border-brown text-brown`）；非当前项的辅助灰与 aria-current 逻辑均未动
 * - 2026-11-05: D30 B1 补——字标在首页时下边框走 `border-brown`、文字保持 `text-ink`，非首页为 `border-transparent`；"当前态 = 棕色下划线"从此无例外
 * - 2026-11-06: SECTIONS 顺序按负责人要求调整为「作品档案 → 开发日志 → 关于」（档案优先于复盘）；activeKey 判定与 aria-current、棕色当前态均未动
 * - 2026-11-06: 铁律合规修复（负责人裁断一）——三个中文导航项去 `font-mono` 与 `tracking-[0.2em]` 改走 `font-sans`；字标 LAITY 是英文品牌标识，仍留 `font-mono tracking-[0.3em]`
 * - 2026-11-13: 显著升级 A——中文导航项 10px → 12px、字标 11px → 12px（实测 10px 偏小）；
 *               版心 1080 → 1200，与首页 / 大厅同步，避免导航比正文窄一截
 * - 2026-11-19: V5 Phase 5 子任务2：组件目录归组，迁至 src/components/site/（纯结构调整，组件逻辑/样式/导出未变）
 * - 2026-11-19: V5 Phase 5 子任务4 a11y：搜索面板关闭后焦点交还触发按钮——此前关闭后焦点落回 body，
 *               键盘用户丢失位置；触发按钮挂 ref，onClose 里 focus 交还
 * - 2026-12-01: 响应式修复——375px 及以下四项导航中文折成两行（实测 375/360/320 均 2 行）；
 *               中文导航项加 whitespace-nowrap、导航 gap 24px→12px（仅窄屏），保留 ⌘K 文案。
 *               实测 320/360/375/390/768/1440 六档均 1 行、无横向溢出（tmp/nav-fix-min.mjs）
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——导航改双行结构，菜单收敛为「作品 / 实践 / 归档 / 标签 / 关于」，
 *               首行加入搜索与后台入口；保留全部快捷键、焦点交还与 aria-current 语义。
 * - 2026-12-02: V7 前台全可控——导航项改由后台 appearance.nav 驱动（名称/顺序/显隐可配），
 *               默认含首页/作品/实践/服务/问答/归档/标签/关于；公告条接 appearance.announcement；
 *               activeKey 由路径匹配动态判定，快捷键与焦点交还语义未动。
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-08: V21 导航收纳——前 4 项常驻，第 5 项起进「更多」原生 details；纯渲染层分组，
 *               appearance.nav 数据与显隐/顺序语义未动，任意配置项数均成立。
 * - 2026-12-08: V21 实测修复——生产构建 Playwright 390px 实测 5 主项+「更多」横向溢出 5px，
 *               常驻数 5→4；导航数据与语义未动，六档视口复测零溢出。
 * - 2026-12-10: 品牌区可配置——接 appearance.brand：有 logoUrl 时渲染上传图片，无图回落首字母方块；
 *               主名/副标题由后台自定义（保留 brandMark 作回退）。双行结构与导航/快捷键语义未动，
 *               仅调整品牌区与操作区间距、字号分级等细节。
*/
"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { IconSearch } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { isPublicRoute } from "@/lib/routes";
import type { BrandData, NavItem } from "@/lib/site-config-data";

// 面板按需加载：未打开时不进首屏包（只多一个按钮上的图标）
const CommandPalette = dynamic(
  () => import("@/components/site/CommandPalette").then((mod) => mod.CommandPalette),
  { ssr: false },
);

/** 常驻导航项数：其余进「更多」下拉，避免窄屏 9 项横滚（V21） */
const NAV_PRIMARY_COUNT = 4;

/** 当前项判定：精确匹配或按路径段前缀匹配（首页只精确匹配，避免所有页都高亮） */
function isActiveHref(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

type SiteNavProps = {
  brandMark?: string;
  /** 后台配置的品牌区：logo 图片 + 可自定义两行名称；无值或空 logoUrl 时回落字标方块 */
  brand?: BrandData;
  /** 后台配置的导航项（已过滤 visible） */
  items?: NavItem[];
  /** 顶部公告文案，空则不渲染 */
  announcement?: string;
};

export function SiteNav({ brandMark = "LAITY", brand, items, announcement = "" }: SiteNavProps) {
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);
  // a11y：面板关闭后把焦点交还触发按钮，键盘用户不丢焦点
  const searchButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if (typing) return;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!isPublicRoute(pathname)) {
    return null;
  }

  const navItems = items ?? [];
  const homeActive = pathname === "/";
  // 品牌区优先取后台 appearance.brand；空值回落默认字标，保证旧配置/直接调用不返工
  const brandName = (brand?.name ?? "").trim() || brandMark;
  const brandSubtitle = (brand?.subtitle ?? "").trim() || "项目档案库";
  const brandLogoUrl = (brand?.logoUrl ?? "").trim();
  const brandInitial = brandName.trim()[0]?.toUpperCase() ?? "L";
  // 中文名称走 Inter、去掉大写字母专用宽字距；英文标识保留等宽字标观感
  const brandIsCjk = /[\u3400-\u9fff]/.test(brandName);

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-paper/95 backdrop-blur">
      {announcement && (
        <div className="site-announce" role="status">
          <span className="mx-auto max-w-[1200px] px-6">{announcement}</span>
        </div>
      )}
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex min-h-[64px] items-center justify-between gap-4 border-b border-hairline">
          <Link
            href="/"
            aria-current={homeActive ? "page" : undefined}
            className={`flex items-center gap-3 border-b-2 py-1 ${
              homeActive ? "border-brown" : "border-transparent"
            }`}
          >
            {brandLogoUrl ? (
              // 品牌 logo 来自后台校验过的站内路径或 https 直链；原生 img 与站内其它 OSS 图片一致
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brandLogoUrl}
                alt={brandName}
                className="h-9 w-9 shrink-0 border border-hairline object-contain"
              />
            ) : (
              <span
                aria-hidden
                className="grid h-9 w-9 place-items-center border border-ink font-mono text-xs text-ink"
              >
                {brandInitial}
              </span>
            )}
            <span className="flex min-w-0 flex-col leading-tight">
              <span
                className={`truncate text-[13px] text-ink ${
                  brandIsCjk ? "font-sans" : "font-mono tracking-[0.14em]"
                }`}
              >
                {brandName}
              </span>
              <span className="mt-0.5 truncate font-sans text-xs text-ink-soft">
                {brandSubtitle}
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              ref={searchButtonRef}
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="打开搜索（快捷键 Command K）"
              className="flex min-h-[40px] items-center gap-2 border border-hairline px-3 font-sans text-xs text-ink-soft hover:border-ink hover:text-ink"
            >
              <span aria-hidden>
                <IconSearch size={14} />
              </span>
              <span className="hidden sm:inline">搜索档案</span>
              <kbd className="hidden font-mono text-[11px] text-ink-soft sm:inline">⌘K</kbd>
            </button>
            <ThemeToggle />
            <Link
              href="/admin"
              className="hidden min-h-[40px] items-center border border-transparent px-2 font-sans text-xs text-ink-soft hover:border-ink hover:text-ink md:inline-flex"
            >
              管理
            </Link>
          </div>
        </div>

        <nav
          aria-label="站点导航"
          className="site-nav flex items-center gap-1 py-2 md:justify-end md:gap-1 md:py-2.5"
        >
          {navItems.slice(0, NAV_PRIMARY_COUNT).map((item) => {
            const active = isActiveHref(pathname, item.href);
            return (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap border-b-2 px-3 font-sans text-[13px] transition-colors ${
                  active
                    ? "border-brown text-brown"
                    : "border-transparent text-ink-soft hover:border-ink hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {navItems.length > NAV_PRIMARY_COUNT && (
            <details className="site-nav-more group relative shrink-0">
              <summary
                className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1 border-b-2 px-3 font-sans text-[13px] [list-style:none] [&::-webkit-details-marker]:hidden ${
                  navItems.slice(NAV_PRIMARY_COUNT).some((item) => isActiveHref(pathname, item.href))
                    ? "border-brown text-brown"
                    : "border-transparent text-ink-soft hover:border-ink hover:text-ink"
                }`}
              >
                更多<span aria-hidden className="font-mono text-[10px]">▾</span>
              </summary>
              <div className="absolute right-0 top-full z-40 min-w-[120px] border border-ink bg-paper py-1">
                {navItems.slice(NAV_PRIMARY_COUNT).map((item) => {
                  const active = isActiveHref(pathname, item.href);
                  return (
                    <Link
                      key={`${item.href}-${item.label}`}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`block px-3 py-2 font-sans text-[13px] ${
                        active
                          ? "border-l-2 border-brown pl-2 text-brown"
                          : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </details>
          )}
        </nav>
      </div>

      {paletteOpen && (
        <CommandPalette
          onClose={() => {
            setPaletteOpen(false);
            searchButtonRef.current?.focus();
          }}
        />
      )}
    </header>
  );
}

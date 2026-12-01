/**
 * 文件：src/components/SiteNav.tsx
 * 描述：前台站点导航：品牌字标（=首页）+ 作品档案/开发日志/关于三入口，当前页用 aria-current 标记；后台与登录页不渲染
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
 * - 2026-12-01: 展示文案口径由「开发日志」改为「能力案例」（含后台与空态/筛选/元数据），路由与数据模型未动
 *               中文导航项加 whitespace-nowrap、导航 gap 24px→12px（仅窄屏），保留 ⌘K 文案。
 *               实测 320/360/375/390/768/1440 六档均 1 行、无横向溢出（tmp/nav-fix-min.mjs）
 */
"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { IconSearch } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { isPublicRoute } from "@/lib/routes";

// 面板按需加载：未打开时不进首屏包（只多一个按钮上的图标）
const CommandPalette = dynamic(
  () => import("@/components/site/CommandPalette").then((mod) => mod.CommandPalette),
  { ssr: false },
);

// 首页由左侧字标承担，导航里不再放第二个指向 / 的链接（同页两个同链接是多余的）
const SECTIONS = [
  { key: "projects", href: "/projects", label: "作品档案" },
  { key: "logs", href: "/logs", label: "能力案例" },
  { key: "tags", href: "/tags", label: "标签" },
  { key: "about", href: "/about", label: "关于" },
] as const;

export function SiteNav() {
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);
  // a11y：面板关闭后把焦点交还触发按钮，键盘用户不丢焦点
  const searchButtonRef = useRef<HTMLButtonElement>(null);

  // ⌘K / Ctrl+K 全局唤起；监听器很小，留在导航里，面板实体按需加载
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // 正在输入框里打字时不抢快捷键：编辑器里 ⌘K 是插链接，不是开面板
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

  const activeKey =
    pathname === "/"
      ? "home"
      : pathname.startsWith("/logs")
        ? "logs"
        : pathname.startsWith("/tags")
          ? "tags"
          : pathname.startsWith("/projects")
            ? "projects"
            : pathname === "/about" || pathname.startsWith("/about/")
              ? "about"
              : null;

  return (
    <header className="border-b border-hairline">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-10 focus:border focus:border-ink focus:bg-paper focus:px-3 focus:py-2 focus:font-mono focus:text-xs"
      >
        跳到正文
      </a>
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-baseline gap-x-8 gap-y-2 px-6 py-5">
        <Link
          href="/"
          className={`border-b font-mono text-xs tracking-[0.3em] text-ink ${
            activeKey === "home" ? "border-brown" : "border-transparent"
          }`}
          aria-current={activeKey === "home" ? "page" : undefined}
        >
          LAITY
        </Link>
        <div className="ml-auto flex items-baseline gap-3 sm:gap-6">
          <nav aria-label="站点导航" className="flex items-baseline gap-3 sm:gap-6">
            {SECTIONS.map((section) => (
              <Link
                key={section.key}
                href={section.href}
                aria-current={activeKey === section.key ? "page" : undefined}
                className={`border-b pb-1 font-sans text-xs whitespace-nowrap max-lg:inline-flex max-lg:min-h-[40px] max-lg:items-center ${
                  activeKey === section.key
                    ? "border-brown text-brown"
                    : "border-transparent text-ink-soft hover:text-ink"
                }`}
              >
                {section.label}
              </Link>
            ))}
          </nav>
          <button
            ref={searchButtonRef}
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="打开搜索（快捷键 Command K）"
            className="flex items-baseline gap-2 border-b border-transparent pb-1 text-ink-soft hover:border-ink hover:text-ink"
          >
            <span aria-hidden>
              <IconSearch size={13} />
            </span>
            <span className="font-mono text-[10px] tracking-[0.08em]">⌘K</span>
          </button>
          <ThemeToggle />
        </div>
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

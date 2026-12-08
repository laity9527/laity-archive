/**
 * 文件：src/components/admin/AdminTopbar.tsx
 * 描述：后台顶栏：面包屑（当前位置）+ 搜索触发 + 主题切换 + 用户菜单 + 前台入口。
 *       面包屑由共享 admin-pages 索引推导；主题切换复用前台 ThemeToggle（同一存储键）。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建——顶栏从「标题 + 查看前台」升级为面包屑/搜索/主题/账户四区，
 *               面包屑与命令面板共用 admin-pages 索引，路由与鉴权未动。
 * - 2026-12-07: V18 窄屏减拥挤——「查看前台」在 ≤640px 从顶栏收起，改进用户菜单（菜单内常驻）；
 *               桌面保留原按钮位置，主题/搜索/账户与跳转逻辑未动。
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconSearch } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { SignOutButton } from "@/components/admin/SignOutButton";
import { buildBreadcrumb } from "@/lib/admin-pages";

export function AdminTopbar({ userName }: { userName: string }) {
  const pathname = usePathname();
  const crumbs = buildBreadcrumb(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // 点击面板外关闭账户菜单
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // 菜单项点击时主动收起（不在 effect 里同步 setState，遵守 React Compiler 规则）
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="admin-topbar">
      <nav aria-label="面包屑" className="admin-breadcrumb">
        <ol>
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`}>
                {index > 0 && <span aria-hidden className="admin-crumb-sep">/</span>}
                {crumb.href && !isLast ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current={isLast ? "page" : undefined}>{crumb.label}</span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="admin-topbar-actions">
        <button
          type="button"
          className="admin-search-trigger"
          onClick={() => window.dispatchEvent(new Event("laity:open-command-palette"))}
        >
          <IconSearch size={14} />
          <span className="hidden sm:inline">搜索功能</span>
          <kbd aria-hidden>⌘K</kbd>
          <span className="sr-only">打开功能搜索</span>
        </button>

        <ThemeToggle />

        <div className="admin-user" ref={menuRef}>
          <button
            type="button"
            className="admin-user-trigger"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span aria-hidden className="admin-avatar">{userName.slice(0, 1).toUpperCase()}</span>
            <span className="hidden max-w-[9rem] truncate md:inline">{userName}</span>
            <span aria-hidden className="admin-user-caret">▾</span>
          </button>
          {menuOpen && (
            <div role="menu" className="admin-user-menu">
              <div className="admin-user-menu-head">
                <p className="font-sans text-sm text-ink">{userName}</p>
                <p className="font-sans text-xs text-ink-soft">已登录管理员</p>
              </div>
              <Link role="menuitem" href="/" className="admin-user-menu-item" onClick={closeMenu}>
                查看前台 ↗
              </Link>
              <Link role="menuitem" href="/admin/account" className="admin-user-menu-item" onClick={closeMenu}>
                账号设置
              </Link>
              <Link role="menuitem" href="/admin/health" className="admin-user-menu-item" onClick={closeMenu}>
                运行状态
              </Link>
              <div className="admin-user-menu-signout">
                <SignOutButton />
              </div>
            </div>
          )}
        </div>

        <Link href="/" className="ui-btn ui-btn--quiet admin-front-link hidden sm:inline-flex">
          查看前台 ↗
        </Link>
      </div>
    </div>
  );
}

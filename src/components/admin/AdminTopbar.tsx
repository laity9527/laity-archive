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
 * - 2026-12-08: V23 用户菜单补 ARIA 菜单键盘约定——↑↓/Home/End 在 menuitem 间移动焦点、
 *               Esc 关闭并归还触发按钮，Tab 直接关闭；退出按钮以 menuitem 角色接入同一焦点环。
 * - 2026-12-08: 批次2 步骤①——顶栏加「新建」下拉（新建实践/导入 Markdown，按 content:write
 *               过滤，独立 ARIA 菜单状态）与开发/生产纯文字弱标识。面包屑、搜索、主题与用户菜单未动。
 * - 2026-12-10: V42 / D02 待办铃铛——草稿数复用 layout 下传的 draftCount（零新增查询），
 *               铃铛为直达草稿列表的 Link（非菜单，无需焦点环）；数字 aria-hidden，读屏走 aria-label 全数。
 * - 2026-12-10: P1-5 快捷键文案——搜索触发 kbd 由「⌘K」改「Ctrl/⌘K」（Windows 实测生效的是 Ctrl+K）；其余未动。
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { IconBell, IconSearch } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { SignOutButton } from "@/components/admin/SignOutButton";
import { buildBreadcrumb } from "@/lib/admin-pages";

// 菜单项顺序：查看前台 / 账号设置 / 运行状态 / 退出；与下方 DOM 顺序一致
/** 用户菜单项数（V23 既有契约，勿改） */
const MENU_ITEM_COUNT = 4;
/** 批次2 步骤①：新建下拉独立计数，与用户菜单不共用状态 */
const NEW_MENU_COUNT = 2;
const NEW_ITEMS = [
  { href: "/admin/logs/new", label: "新建实践" },
  { href: "/admin/logs/import", label: "导入 Markdown" },
] as const;

export function AdminTopbar({
  userName,
  permissions,
  draftCount = 0,
}: {
  userName: string;
  permissions: readonly string[];
  draftCount?: number;
}) {
  const pathname = usePathname();
  const crumbs = buildBreadcrumb(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [newActiveIndex, setNewActiveIndex] = useState(0);
  const newMenuRef = useRef<HTMLDivElement>(null);
  const newTriggerRef = useRef<HTMLButtonElement>(null);
  const canWrite = permissions.includes("content:write");

  // 点击面板外关闭账户菜单；Esc 关闭并把焦点还给触发按钮（ARIA menu button 约定）
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // roving tabindex：打开后把焦点落到当前项；键盘换项时由本 effect 统一聚焦，避免两处焦点逻辑
  useEffect(() => {
    if (!menuOpen) return;
    const items = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    (items?.[activeIndex] ?? items?.[0])?.focus();
  }, [menuOpen, activeIndex]);

  // 批次2 步骤①：新建下拉——与用户菜单同样的外部点击/Esc/焦点归还约定，状态彼此独立
  useEffect(() => {
    if (!newOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!newMenuRef.current?.contains(event.target as Node)) setNewOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNewOpen(false);
        newTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [newOpen]);

  useEffect(() => {
    if (!newOpen) return;
    const items = newMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    (items?.[newActiveIndex] ?? items?.[0])?.focus();
  }, [newOpen, newActiveIndex]);

  const closeMenu = () => setMenuOpen(false);
  const closeNewMenu = () => setNewOpen(false);

  const onNewTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setNewActiveIndex(event.key === "ArrowUp" ? NEW_MENU_COUNT - 1 : 0);
    setNewOpen(true);
  };

  const onNewMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      setNewOpen(false);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setNewActiveIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setNewActiveIndex(NEW_MENU_COUNT - 1);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setNewActiveIndex((prev) =>
      event.key === "ArrowDown"
        ? (prev + 1) % NEW_MENU_COUNT
        : (prev - 1 + NEW_MENU_COUNT) % NEW_MENU_COUNT,
    );
  };

  // 触发按钮：↑/↓ 直接开菜单并落到首项/末项；Enter/空格走原生 click（同样落到首项）
  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setActiveIndex(event.key === "ArrowUp" ? MENU_ITEM_COUNT - 1 : 0);
    setMenuOpen(true);
  };

  // 菜单内方向键循环移动焦点；Home/End 跳首尾；Tab 关闭菜单并让浏览器继续原生跳转
  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      setMenuOpen(false);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(MENU_ITEM_COUNT - 1);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setActiveIndex((prev) =>
      event.key === "ArrowDown"
        ? (prev + 1) % MENU_ITEM_COUNT
        : (prev - 1 + MENU_ITEM_COUNT) % MENU_ITEM_COUNT,
    );
  };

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
        {canWrite ? (
          <div className="admin-new" ref={newMenuRef}>
            <button
              ref={newTriggerRef}
              type="button"
              className="admin-new-trigger"
              aria-expanded={newOpen}
              aria-haspopup="menu"
              aria-label="新建"
              onClick={() => {
                setNewActiveIndex(0);
                setNewOpen((v) => !v);
              }}
              onKeyDown={onNewTriggerKeyDown}
            >
              <span aria-hidden>＋</span>
              <span className="hidden sm:inline">新建</span>
              <span aria-hidden className="admin-user-caret">▾</span>
            </button>
            {newOpen && (
              <div role="menu" aria-label="新建" className="admin-user-menu" onKeyDown={onNewMenuKeyDown}>
                {NEW_ITEMS.map((item, index) => (
                  <Link
                    key={item.href}
                    role="menuitem"
                    tabIndex={newActiveIndex === index ? 0 : -1}
                    href={item.href}
                    className="admin-user-menu-item"
                    onClick={closeNewMenu}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : null}

        <Link
          href="/admin/logs?status=draft"
          className="admin-bell-trigger"
          aria-label={draftCount > 0 ? `待办：${draftCount} 条草稿，点击查看` : "待办：暂无草稿"}
          data-testid="admin-bell"
        >
          <IconBell size={15} />
          <span className="hidden sm:inline">待办</span>
          {draftCount > 0 && (
            <span aria-hidden className="admin-bell-badge">
              {draftCount >= 100 ? "99+" : draftCount}
            </span>
          )}
        </Link>

        <button
          type="button"
          className="admin-search-trigger"
          onClick={() => window.dispatchEvent(new Event("laity:open-command-palette"))}
        >
          <IconSearch size={14} />
          <span className="hidden sm:inline">搜索功能</span>
          <kbd aria-hidden>Ctrl/⌘K</kbd>
          <span className="sr-only">打开功能搜索</span>
        </button>

        <ThemeToggle />

        <span className="admin-env hidden font-sans text-[11px] text-ink-soft sm:inline" aria-label="运行环境">
          {process.env.NODE_ENV === "production" ? "生产" : "开发"}
        </span>

        <div className="admin-user" ref={menuRef}>
          <button
            ref={triggerRef}
            type="button"
            className="admin-user-trigger"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => {
              // 每次打开都从首项起，避免上次焦点残留导致方向键起点不确定
              setActiveIndex(0);
              setMenuOpen((v) => !v);
            }}
            onKeyDown={onTriggerKeyDown}
          >
            <span aria-hidden className="admin-avatar">{userName.slice(0, 1).toUpperCase()}</span>
            <span className="hidden max-w-[9rem] truncate md:inline">{userName}</span>
            <span aria-hidden className="admin-user-caret">▾</span>
          </button>
          {menuOpen && (
            <div role="menu" className="admin-user-menu" onKeyDown={onMenuKeyDown}>
              <div className="admin-user-menu-head">
                <p className="font-sans text-sm text-ink">{userName}</p>
                <p className="font-sans text-xs text-ink-soft">
                  已登录管理员 · {process.env.NODE_ENV === "production" ? "生产" : "开发"}
                </p>
              </div>
              <Link
                role="menuitem"
                tabIndex={activeIndex === 0 ? 0 : -1}
                href="/"
                className="admin-user-menu-item"
                onClick={closeMenu}
              >
                查看前台 ↗
              </Link>
              <Link
                role="menuitem"
                tabIndex={activeIndex === 1 ? 0 : -1}
                href="/admin/account"
                className="admin-user-menu-item"
                onClick={closeMenu}
              >
                账号设置
              </Link>
              <Link
                role="menuitem"
                tabIndex={activeIndex === 2 ? 0 : -1}
                href="/admin/health"
                className="admin-user-menu-item"
                onClick={closeMenu}
              >
                运行状态
              </Link>
              <div className="admin-user-menu-signout">
                <SignOutButton role="menuitem" tabIndex={activeIndex === 3 ? 0 : -1} />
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

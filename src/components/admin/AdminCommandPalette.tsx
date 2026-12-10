/**
 * 文件：src/components/admin/AdminCommandPalette.tsx
 * 描述：后台 ⌘K 命令面板：输入即查后台页面与快捷操作，方向键选择、回车跳转、Esc 关闭；
 *       数据来自本地 admin-pages 索引（无网络请求），全局监听 ⌘K/Ctrl+K 与侧栏搜索事件。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建——复用前台 CommandPalette 的 combobox/焦点陷阱/活区模式，
 *               检索改为纯本地索引，空态给分组快捷入口。
 * - 2026-12-08: V24 权限收口——接收会话权限，搜索结果与快捷入口都按 allowedItems 过滤；
 *               ⌘K / 焦点约定与纯本地索引未动。
 * - 2026-12-10: V44 收口——面板首行「QUICK ACCESS · 快捷前往」改为「快捷前往」，键帽 ESC 保留
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconSearch } from "@/components/ui/icons";
import {
  ADMIN_GROUPS,
  ADMIN_QUICK_ACTIONS,
  allowedItems,
  searchAdminPages,
  type AdminNavItem,
} from "@/lib/admin-pages";

const OPEN_EVENT = "laity:open-command-palette";

export function AdminCommandPalette({
  permissions = [],
}: {
  permissions?: readonly string[];
} = {}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);

  const results = useMemo(
    () => searchAdminPages(q, permissions),
    [q, permissions],
  );

  function doOpen() {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setQ("");
    setActive(0);
    setOpen(true);
  }

  function doClose() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  // 全局快捷键与侧栏搜索事件：打开时聚焦输入框（只动 DOM，不写 state）
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        doOpen();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, doOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, doOpen);
    };
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // 方向键把当前项移进可视区
  useEffect(() => {
    if (results.length === 0) return;
    document
      .getElementById(`acp-option-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, results.length]);

  function go(item?: AdminNavItem) {
    const target = item ?? results[active];
    if (!target) return;
    doClose();
    router.push(target.href);
  }

  function handleChange(value: string) {
    setQ(value);
    setActive(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      go();
    }
  }

  // Esc 与焦点陷阱挂在面板层：Tab 不逃到背景
  function handleDialogKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      doClose();
      return;
    }
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusables = Array.from(dialog.querySelectorAll<HTMLElement>("input, button"));
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement;
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!open) return null;

  const hasQuery = q.trim().length > 0;

  return (
    <div
      role="presentation"
      className="acp-backdrop"
      onClick={doClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="后台功能搜索"
        className="ui-dialog acp-dialog"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleDialogKeyDown}
      >
        <div className="acp-input-row">
          <span aria-hidden className="text-ink-soft">
            <IconSearch size={14} />
          </span>
          <input
            ref={inputRef}
            value={q}
            onChange={(event) => handleChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="搜索页面或功能，如「统计」「新建实践」"
            aria-label="搜索后台功能"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="acp-listbox"
            aria-activedescendant={results.length > 0 ? `acp-option-${active}` : undefined}
            className="w-full bg-transparent font-sans text-base text-ink"
          />
          <kbd className="shrink-0 border border-hairline px-1.5 py-0.5 font-mono text-xs text-ink-soft">ESC</kbd>
        </div>

        <div className="acp-body">
          <div aria-live="polite">
            {hasQuery && results.length === 0 && (
              <p className="ui-empty">没有匹配的功能</p>
            )}

            {!hasQuery && (
              <>
                <p className="ui-kicker">快捷前往</p>
                <nav aria-label="快捷前往" className="acp-quick-grid">
                  {allowedItems(
                    ADMIN_QUICK_ACTIONS.filter((item) => item.href !== "/admin"),
                    permissions,
                  ).map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => go(item)}
                      className="ui-panel acp-quick-card"
                    >
                      <span className="font-sans text-sm text-ink">{item.label}</span>
                      <span aria-hidden className="ml-auto font-mono text-xs text-ink-soft">→</span>
                    </button>
                  ))}
                </nav>
                <p className="ui-kicker mt-5">按分组浏览</p>
                <div className="acp-group-grid">
                  {ADMIN_GROUPS.map((group) => (
                    <div key={group.id} className="acp-group">
                      <p className="acp-group-label">{group.label}</p>
                      <div className="acp-group-links">
                        {allowedItems(group.items, permissions).map((item) => (
                          <button key={item.href} type="button" onClick={() => go(item)}>
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {hasQuery && results.length > 0 && (
            <ul id="acp-listbox" role="listbox" aria-label="搜索结果">
              {results.map((item, index) => (
                <li
                  key={item.href}
                  id={`acp-option-${index}`}
                  role="option"
                  aria-selected={index === active}
                  onClick={() => go(item)}
                  onMouseEnter={() => setActive(index)}
                  className={`acp-result ${
                    index === active ? "acp-result--active" : ""
                  }`}
                >
                  <span className="min-w-0 truncate font-sans text-sm">{item.label}</span>
                  <span className="shrink-0 font-mono text-xs text-ink-soft">
                    {item.href}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="acp-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>↵</kbd> 打开</span>
          <span><kbd>ESC</kbd> 关闭</span>
        </div>
      </div>
    </div>
  );
}

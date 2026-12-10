/**
 * 文件：src/components/admin/AdminNav.tsx
 * 描述：后台侧栏：深墨底分组导航（工作台 / 内容管理 / 运营 / 洞察 / 系统），
 *       分组可折叠、入口可按管理员习惯隐藏（本机保存）；移动端横滚；
 *       当前项用铜色左边线与高亮底色标记；权限统一走管理员鉴权。
 * 作者：张磊
 * 创建日期：2026-11-13
 * 修改记录：
 * - 2026-11-13: 初始创建（Phase C）。后台此前只有一条 11px 的横排导航，没有侧栏，
 *               与前台共用纸白底，空间感不分。当前项用 usePathname 判定，aria-current 同步；
 *               退出按钮走 SignOutButton 的 dark 变体
 * - 2026-11-19: V5 Phase 2 任务 5：导航改分组结构——新增主题/线索/媒体库/服务/FAQ 五组入口，
 *               系统组收纳设置与审计；不存在普通用户角色，全部后台路由保持管理员单一鉴权
 * - 2026-11-19: V5 Phase 3 任务 3：新增「统计」组（/admin/stats 占位页），页面主体延后 Phase4
 * - 2026-11-19: V5 Phase 5 子任务2：组件目录归组，迁至 src/components/admin/（纯结构调整，组件逻辑/样式/导出未变）
 * - 2026-11-19: V5 Phase 5 子任务4 a11y：组标题 text-paper/40 → text-paper/60——40% 纸白在深墨底上
 *               实算约 3.5:1，不达正文 4.5:1；60% 约 6.3:1 达标（同一令牌族，不引入新色值）
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——菜单名改为「工作台 / 内容管理 / 运营 / 洞察 / 系统」，
 *               子项补编号与快捷入口；保留全部路由、鉴权与 aria-current 语义。
 * - 2026-12-02: V7 去菜单序号——移除全部 01–12 数字与 +/↗ 前缀，新增「外观」入口直达设置页外观区；
 *               路由、鉴权与 aria-current 语义未动。
 * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-02: V10 后台可用性——分组标题改为可折叠按钮；新增「自定义导航」面板，可按习惯隐藏
 *               不需要的入口、一键恢复默认；偏好存 localStorage，仅影响本机入口显示，不改路由与鉴权。
 * - 2026-12-04: V15 后台扩展——系统组新增「AI 模型接口」（settings:write）与「运行状态」两个入口。
 * - 2026-12-04: V16 导航瘦身——分组定义提升为共享源 admin-pages.ts，与面包屑/命令面板共用一份；
 *               新增「⌘K 搜索」入口；「查看前台」快捷项迁到顶栏统一承担。
 * - 2026-12-07: V18 移动端导航抽屉——≤767px 由横滚条改为按需展开的抽屉（25 个入口不再靠横向滑
 *               才能触达）；Esc / 遮罩关闭、打开锁正文滚动并聚焦首项、关闭回焦触发按钮。
 *               桌面侧栏结构、分组折叠、隐藏偏好、鉴权与 aria-current 语义均未动。
 * - 2026-12-08: V24 权限收口——快捷操作按 content:write 过滤；「自定义导航」更名「常用布局」，
 *               明确它只管本机入口显隐、不承担授权。分组折叠与偏好存储未动。
 * - 2026-12-08: 批次2 步骤①——桌面侧栏 224↔64px 折叠（偏好 key 不变、旧 JSON 兼容）；
 *               折叠态用 shortLabel 两字缩写、title/读屏仍为 label；「实践」项加草稿数徽标。
 *               V18 抽屉、分组折叠、隐藏偏好、鉴权与 aria-current 语义均未动。
 * - 2026-12-10: P1-5 快捷键文案——搜索入口 kbd 由「⌘K」改「Ctrl/⌘K」（Windows 实测生效的是 Ctrl+K）；结构与鉴权未动。
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore, useState } from "react";
import { SignOutButton } from "@/components/admin/SignOutButton";
import { ADMIN_GROUPS as GROUPS } from "@/lib/admin-pages";

const SHORTCUTS = [
  { href: "/admin/logs/new", label: "新建实践" },
] as const;

const STORAGE_KEY = "laity.admin-nav-prefs.v1";
// 批次2 步骤①：新增 compact 字段，沿用 v1 key；旧 JSON 缺字段时按展开态读取，不清洗用户既有偏好
const EMPTY_PREFS: NavPrefs = { collapsed: [], hidden: [], compact: false };

type NavPrefs = { collapsed: string[]; hidden: string[]; compact: boolean };

function loadPrefs(): NavPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PREFS;
    const parsed = JSON.parse(raw) as Partial<NavPrefs>;
    return {
      collapsed: Array.isArray(parsed.collapsed)
        ? parsed.collapsed.filter((v): v is string => typeof v === "string")
        : [],
      hidden: Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((v): v is string => typeof v === "string")
        : [],
      compact: parsed.compact === true,
    };
  } catch {
    return EMPTY_PREFS;
  }
}

// 偏好存本机 localStorage，用外部 store 读取：服务端快照恒为默认值，
//  hydration 后再切到本机偏好，避免 effect 内同步 setState 与首屏闪烁。
const listeners = new Set<() => void>();
let cachedPrefs: NavPrefs | null = null;
const getServerSnapshot = () => EMPTY_PREFS;
function getSnapshot(): NavPrefs {
  if (cachedPrefs === null) cachedPrefs = loadPrefs();
  return cachedPrefs;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function updatePrefs(next: NavPrefs) {
  cachedPrefs = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 隐私模式下写不进 localStorage 也不影响导航：仅丢失本次偏好
  }
  listeners.forEach((listener) => listener());
}

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** 徽标阈值：0 不显示，≥100 收成 99+；读屏走 label 里的完整数字，不受缩写影响 */
function badgeText(count: number): string | null {
  if (count <= 0) return null;
  return count >= 100 ? "99+" : String(count);
}

export function AdminNav({
  userName,
  permissions,
  draftCount = 0,
}: {
  userName: string;
  permissions: readonly string[];
  draftCount?: number;
}) {
  const pathname = usePathname();
  const prefs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [customOpen, setCustomOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // V18 移动端抽屉：Esc 关闭、锁正文滚动、打开聚焦首项；关闭后把焦点交还触发按钮
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    navRef.current?.querySelector<HTMLElement>("a")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const closeMobile = () => {
    setMobileOpen(false);
    mobileMenuRef.current?.focus();
  };

  // V24：权限过滤走共享的 allowedItems，与命令面板同源；VIEWER 看不到任何写入口。
  const allowed = (item: { permission?: string }) =>
    !item.permission || permissions.includes(item.permission);
  const canWrite = permissions.includes("content:write");

  const toggleGroup = (id: string) =>
    updatePrefs({
      ...prefs,
      collapsed: prefs.collapsed.includes(id)
        ? prefs.collapsed.filter((v) => v !== id)
        : [...prefs.collapsed, id],
    });

  const toggleItem = (href: string) =>
    updatePrefs({
      ...prefs,
      hidden: prefs.hidden.includes(href)
        ? prefs.hidden.filter((v) => v !== href)
        : [...prefs.hidden, href],
    });

  const hiddenCount = prefs.hidden.length;
  // 折叠只在桌面生效；≤767px 抽屉恒为展开态，避免缩写出现在窄屏抽屉里
  const compact = prefs.compact;
  const draftBadge = badgeText(draftCount);

  return (
    <aside className={`admin-sidebar relative flex flex-col md:sticky md:top-0 md:h-screen md:shrink-0 ${compact ? "is-compact md:w-[64px]" : "md:w-[224px]"} ${mobileOpen ? "is-open" : ""}`}>
      <div className="admin-sidebar-divider flex items-center justify-between gap-4 border-b px-4 py-4 md:block md:px-5 md:py-6">
        <div>
          <p className="admin-muted font-mono text-xs tracking-[0.24em]">
            <span className="admin-brand-full">LAITY</span>
            <span aria-hidden className="admin-brand-short">L</span>
          </p>
          <p className="admin-brand-full mt-1 font-serif text-lg font-medium text-[#e8e3da]">管理后台</p>
          <p className="admin-brand-full admin-muted mt-1 font-sans text-xs">档案工作台</p>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <button
            ref={mobileMenuRef}
            type="button"
            onClick={() => {
              setCustomOpen(false);
              setMobileOpen((v) => !v);
            }}
            aria-expanded={mobileOpen}
            aria-controls="admin-nav-list"
            className="admin-nav-mini"
          >
            {mobileOpen ? "收起" : "菜单"}
          </button>
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}
            className="admin-nav-mini"
          >
            常用布局{hiddenCount > 0 ? ` (${hiddenCount})` : ""}
          </button>
          <SignOutButton tone="dark" />
        </div>
      </div>

      <nav
        ref={navRef}
        id="admin-nav-list"
        aria-label="后台导航"
        className="flex gap-1 overflow-x-auto px-2 py-2 md:mt-1 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto md:px-0 md:py-0"
      >
        {GROUPS.map((group) => {
          const collapsed = prefs.collapsed.includes(group.id);
          const visibleItems = group.items.filter(
            (item) => !prefs.hidden.includes(item.href) && allowed(item),
          );
          return (
            <div key={group.id} className="contents md:block">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={!collapsed}
                aria-label={group.label}
                title={group.label}
                className="admin-group-toggle"
              >
                <span aria-hidden className="admin-nav-full">{group.label}</span>
                <span aria-hidden className="admin-nav-short">{group.label.slice(0, 2)}</span>
                <span aria-hidden="true">{collapsed ? "▸" : "▾"}</span>
              </button>
              {!collapsed &&
                visibleItems.map((item) => {
                  const active = isActive(pathname, item.href, item.exact);
                  const showBadge = item.href === "/admin/logs" ? draftBadge : null;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      aria-label={showBadge ? `${item.label}，${draftCount} 条草稿` : item.label}
                      title={item.label}
                      onClick={closeMobile}
                      className={`admin-nav-item shrink-0 md:py-2 ${
                        active ? "" : "border-b-2 border-b-transparent md:border-b-0"
                      }`}
                    >
                      <span aria-hidden className="admin-nav-full whitespace-nowrap">{item.label}</span>
                      <span aria-hidden className="admin-nav-short whitespace-nowrap">
                        {item.shortLabel ?? item.label.slice(0, 2)}
                      </span>
                      {showBadge ? (
                        <span aria-hidden className="admin-nav-badge">{showBadge}</span>
                      ) : null}
                    </Link>
                  );
                })}
            </div>
          );
        })}

        <div className="contents md:block">
          <button
            type="button"
            onClick={() => toggleGroup("shortcuts")}
            aria-expanded={!prefs.collapsed.includes("shortcuts")}
            aria-label="快捷操作"
            title="快捷操作"
            className="admin-group-toggle"
          >
            <span aria-hidden className="admin-nav-full">快捷操作</span>
            <span aria-hidden className="admin-nav-short">快捷</span>
            <span aria-hidden="true">{prefs.collapsed.includes("shortcuts") ? "▸" : "▾"}</span>
          </button>
          {!prefs.collapsed.includes("shortcuts") && (
            <>
              <button
                type="button"
                className="admin-nav-item admin-nav-search shrink-0"
                aria-label="搜索功能"
                title="搜索功能"
                onClick={() => {
                  closeMobile();
                  window.dispatchEvent(new Event("laity:open-command-palette"));
                }}
              >
                <span aria-hidden className="admin-nav-full whitespace-nowrap">搜索功能</span>
                <span aria-hidden className="admin-nav-short whitespace-nowrap">搜索</span>
                <kbd aria-hidden className="ml-auto font-mono text-[10px] opacity-60">Ctrl/⌘K</kbd>
              </button>
              {canWrite && SHORTCUTS.filter((item) => !prefs.hidden.includes(item.href)).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMobile}
                  aria-label={item.label}
                  title={item.label}
                  className="admin-nav-item shrink-0"
                >
                  <span aria-hidden className="admin-nav-full whitespace-nowrap">{item.label}</span>
                  <span aria-hidden className="admin-nav-short whitespace-nowrap">{item.label.slice(0, 2)}</span>
                </Link>
              ))}
            </>
          )}
        </div>
      </nav>

      {customOpen && (
        <div className="admin-nav-custom" aria-label="常用布局后台导航">
          <div className="flex items-center justify-between gap-2">
            <p className="admin-muted font-sans text-xs">常用布局</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updatePrefs(EMPTY_PREFS)}
                className="admin-nav-mini"
              >
                恢复默认
              </button>
              <button
                type="button"
                onClick={() => setCustomOpen(false)}
                aria-label="完成常用布局"
                className="admin-nav-mini"
              >
                完成
              </button>
            </div>
          </div>
          <p className="admin-muted mt-1 font-sans text-[11px] leading-relaxed">
            取消勾选即可从侧栏移除入口；页面仍可通过地址访问。这里只管本机布局，不承担权限。
          </p>
          {GROUPS.map((group) => (
            <div key={group.id} className="mt-3">
              <p className="admin-muted font-sans text-[11px] tracking-wide">{group.label}</p>
              {group.items.filter(allowed).map((item) => (
                <label key={item.href} className="admin-nav-check">
                  <input
                    type="checkbox"
                    checked={!prefs.hidden.includes(item.href)}
                    onChange={() => toggleItem(item.href)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          ))}
          <div className="mt-3">
            <p className="admin-muted font-sans text-[11px] tracking-wide">快捷操作</p>
            {canWrite && SHORTCUTS.map((item) => (
              <label key={item.href} className="admin-nav-check">
                <input
                  type="checkbox"
                  checked={!prefs.hidden.includes(item.href)}
                  onChange={() => toggleItem(item.href)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="admin-sidebar-divider hidden border-t px-5 py-4 md:block">
        <div className="flex items-center justify-between gap-2">
          <p className="admin-nav-full admin-muted truncate font-sans text-xs">{userName}</p>
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}
            className="admin-nav-full admin-nav-mini shrink-0"
          >
            常用布局{hiddenCount > 0 ? ` (${hiddenCount})` : ""}
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ ...prefs, compact: !prefs.compact })}
            aria-expanded={!compact}
            aria-label={compact ? "展开侧栏" : "收起侧栏"}
            title={compact ? "展开侧栏" : "收起侧栏"}
            className="admin-sidebar-collapse admin-nav-mini shrink-0"
          >
            <span aria-hidden="true">{compact ? "»" : "«"}</span>
          </button>
        </div>
        <div className="mt-2">
          <SignOutButton tone="dark" />
        </div>
      </div>

      {mobileOpen && (
        <button
          type="button"
          className="admin-nav-scrim"
          aria-label="关闭后台菜单"
          onClick={closeMobile}
        />
      )}
    </aside>
  );
}

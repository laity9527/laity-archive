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
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, useState } from "react";
import { SignOutButton } from "@/components/admin/SignOutButton";

const GROUPS = [
  {
    id: "workbench",
    label: "工作台",
    items: [{ href: "/admin", label: "总览", exact: true }],
  },
  {
    id: "content",
    label: "内容管理",
    items: [
      { href: "/admin/logs", label: "实践", exact: false },
      { href: "/admin/projects", label: "项目", exact: false },
      { href: "/admin/series", label: "系列", exact: false },
      { href: "/admin/topics", label: "主题", exact: false },
    ],
  },
  {
    id: "operation",
    label: "运营",
    items: [
      { href: "/admin/leads", label: "联系线索", exact: false },
      { href: "/admin/services", label: "服务", exact: false },
      { href: "/admin/faqs", label: "常见问题", exact: false },
      { href: "/admin/media", label: "媒体库", exact: false },
    ],
  },
  {
    id: "insight",
    label: "洞察",
    items: [
      { href: "/admin/stats", label: "统计", exact: false },
      { href: "/admin/audit", label: "审计", exact: false },
    ],
  },
  {
    id: "system",
    label: "账户与系统",
    items: [
      { href: "/admin/accounts", label: "账号与权限", exact: false, permission: "users:manage" },
      { href: "/admin/account", label: "账号设置", exact: false },
      { href: "/admin/settings", label: "外观与设置", exact: false, permission: "settings:write" },
    ],
  },
] as const;

const SHORTCUTS = [
  { href: "/admin/logs/new", label: "新建实践" },
  { href: "/", label: "查看前台" },
] as const;

const STORAGE_KEY = "laity.admin-nav-prefs.v1";
const EMPTY_PREFS: NavPrefs = { collapsed: [], hidden: [] };

type NavPrefs = { collapsed: string[]; hidden: string[] };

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

export function AdminNav({
  userName,
  permissions,
}: {
  userName: string;
  permissions: readonly string[];
}) {
  const pathname = usePathname();
  const prefs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [customOpen, setCustomOpen] = useState(false);

  // V10：按会话权限过滤无权入口；VIEWER 看不到任何写操作页与设置页。
  const allowed = (item: object) => {
    const permission = (item as { permission?: string }).permission;
    return !permission || permissions.includes(permission);
  };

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

  return (
    <aside className="admin-sidebar relative flex flex-col md:sticky md:top-0 md:h-screen md:w-[224px] md:shrink-0">
      <div className="admin-sidebar-divider flex items-center justify-between gap-4 border-b px-4 py-4 md:block md:px-5 md:py-6">
        <div>
          <p className="admin-muted font-mono text-xs tracking-[0.24em]">LAITY</p>
          <p className="mt-1 font-serif text-lg font-medium text-[#e8e3da]">管理后台</p>
          <p className="admin-muted mt-1 font-sans text-xs">档案工作台</p>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}
            className="admin-nav-mini"
          >
            自定义{hiddenCount > 0 ? ` (${hiddenCount})` : ""}
          </button>
          <SignOutButton tone="dark" />
        </div>
      </div>

      <nav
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
                className="admin-group-toggle"
              >
                <span>{group.label}</span>
                <span aria-hidden="true">{collapsed ? "▸" : "▾"}</span>
              </button>
              {!collapsed &&
                visibleItems.map((item) => {
                  const active = isActive(pathname, item.href, item.exact);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`admin-nav-item shrink-0 md:py-2 ${
                        active ? "" : "border-b-2 border-b-transparent md:border-b-0"
                      }`}
                    >
                      <span className="whitespace-nowrap">{item.label}</span>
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
            className="admin-group-toggle"
          >
            <span>快捷操作</span>
            <span aria-hidden="true">{prefs.collapsed.includes("shortcuts") ? "▸" : "▾"}</span>
          </button>
          {!prefs.collapsed.includes("shortcuts") &&
            SHORTCUTS.filter((item) => !prefs.hidden.includes(item.href)).map((item) => (
              <Link key={item.href} href={item.href} className="admin-nav-item shrink-0">
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            ))}
        </div>
      </nav>

      {customOpen && (
        <div className="admin-nav-custom" aria-label="自定义后台导航">
          <div className="flex items-center justify-between gap-2">
            <p className="admin-muted font-sans text-xs">自定义导航</p>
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
                aria-label="完成自定义导航"
                className="admin-nav-mini"
              >
                完成
              </button>
            </div>
          </div>
          <p className="admin-muted mt-1 font-sans text-[11px] leading-relaxed">
            取消勾选即可从侧栏移除入口；页面仍可通过地址访问。偏好只保存在本机。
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
            {SHORTCUTS.map((item) => (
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
          <p className="admin-muted truncate font-sans text-xs">{userName}</p>
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}
            className="admin-nav-mini shrink-0"
          >
            自定义{hiddenCount > 0 ? ` (${hiddenCount})` : ""}
          </button>
        </div>
        <div className="mt-2">
          <SignOutButton tone="dark" />
        </div>
      </div>
    </aside>
  );
}

/**
 * 文件：src/components/admin/AdminNav.tsx
 * 描述：后台侧栏：深墨底分组导航（工作台 / 内容管理 / 运营 / 洞察 / 系统），
 *       桌面竖排带组标题与编号，移动端横滚；当前项用铜色左边线与高亮底色标记；
 *       权限统一走管理员鉴权。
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
 * - 2026-12-01: 展示文案口径由「开发日志」改为「能力案例」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——菜单名改为「工作台 / 内容管理 / 运营 / 洞察 / 系统」，
 *               子项补编号与快捷入口；保留全部路由、鉴权与 aria-current 语义。
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/admin/SignOutButton";

const GROUPS = [
  {
    label: "工作台",
    items: [{ href: "/admin", label: "总览", exact: true, num: "01" }],
  },
  {
    label: "内容管理",
    items: [
      { href: "/admin/logs", label: "案例", exact: false, num: "02" },
      { href: "/admin/projects", label: "项目", exact: false, num: "03" },
      { href: "/admin/series", label: "系列", exact: false, num: "04" },
      { href: "/admin/topics", label: "主题", exact: false, num: "05" },
    ],
  },
  {
    label: "运营",
    items: [
      { href: "/admin/leads", label: "线索箱", exact: false, num: "06" },
      { href: "/admin/services", label: "服务", exact: false, num: "07" },
      { href: "/admin/faqs", label: "问答", exact: false, num: "08" },
      { href: "/admin/media", label: "媒体库", exact: false, num: "09" },
    ],
  },
  {
    label: "洞察",
    items: [
      { href: "/admin/stats", label: "统计", exact: false, num: "10" },
      { href: "/admin/audit", label: "审计", exact: false, num: "11" },
    ],
  },
  {
    label: "系统",
    items: [{ href: "/admin/settings", label: "设置", exact: false, num: "12" }],
  },
] as const;

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav({ userName }: { userName: string }) {
  const pathname = usePathname();

  return (
    <aside className="admin-sidebar flex flex-col md:sticky md:top-0 md:h-screen md:w-[224px] md:shrink-0">
      <div className="admin-sidebar-divider flex items-center justify-between gap-4 border-b px-4 py-4 md:block md:px-5 md:py-6">
        <div>
          <p className="admin-muted font-mono text-xs tracking-[0.24em]">LAITY</p>
          <p className="mt-1 font-serif text-lg font-medium text-[#e8e3da]">管理后台</p>
          <p className="admin-muted mt-1 font-sans text-xs">档案工作台</p>
        </div>
        <div className="md:hidden">
          <SignOutButton tone="dark" />
        </div>
      </div>

      <nav
        aria-label="后台导航"
        className="flex gap-1 overflow-x-auto px-2 py-2 md:mt-1 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto md:px-0 md:py-0"
      >
        {GROUPS.map((group) => (
          <div key={group.label} className="contents md:block">
            <p className="admin-muted hidden px-5 pb-1 pt-5 font-mono text-xs tracking-[0.14em] md:block">
              {group.label}
            </p>
            {group.items.map((item) => {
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
                  <span className="admin-nav-num">{item.num}</span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}

        <div className="contents md:block">
          <p className="hidden px-5 pb-1 pt-5 font-mono text-xs tracking-[0.14em] text-paper/60 md:block">
            快捷操作
          </p>
          <Link href="/admin/logs/new" className="admin-nav-item shrink-0">
            <span className="admin-nav-num">+</span>
            <span className="whitespace-nowrap">新建案例</span>
          </Link>
          <Link href="/" className="admin-nav-item shrink-0">
            <span className="admin-nav-num">↗</span>
            <span className="whitespace-nowrap">查看前台</span>
          </Link>
        </div>
      </nav>

      <div className="admin-sidebar-divider hidden border-t px-5 py-4 md:block">
        <p className="admin-muted truncate font-sans text-xs">{userName}</p>
        <div className="mt-2">
          <SignOutButton tone="dark" />
        </div>
      </div>
    </aside>
  );
}

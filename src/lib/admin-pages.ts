/**
 * 文件：src/lib/admin-pages.ts
 * 描述：后台页面索引：导航分组、面包屑与 ⌘K 命令面板共用的唯一数据源。
 *       纯数据 + 纯函数，无 React/副作用，服务端与客户端均可导入。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建——把 AdminNav 的分组定义提升为共享源，供面包屑与命令面板复用；
 *               路由、权限与鉴权逻辑未动。
 * - 2026-12-07: V18 操作路径修复——「查看前台」快捷项 href 由 /admin 改为 /（原值在 ⌘K 搜索命中后
 *               跳回后台自身，属自指死路）；导航分组、权限关键词与命令面板过滤逻辑未动。
 * - 2026-12-07: V19 信息架构——「运行状态」由「账户与系统」移入「洞察」组，与统计、审计同属监控类；
 *               路由、权限与关键词未动。
 * - 2026-12-08: V24 权限收口——审计入口标 audit:read；新建/导入快捷操作标 content:write。
 *               内容列表保持"全员可读、写动作按权限"，搜索函数支持按会话权限过滤。
 * - 2026-12-08: 批次2 步骤①——每项补 shortLabel（侧栏 64px 折叠态的两字缩写，可访问名仍用 label）。
 *               分组、组名、顺序与权限标注均未动。
 * - 2026-12-10: 发布中心批次1——工作台组新增 /admin/publish 入口（全员可读、写动作留批次2
 *               按 content:write 隐藏，与 /admin/logs 同口径），补 shortLabel/keywords；
 *               面包屑与 ⌘K 命令面板共享本源，无需各改。
 * - 2026-12-11: 内容管理组新增 /admin/about「关于页」入口（settings:write，与设置页同权限），
 *               正文/导语/个人资料编辑独立成页；导航/面包屑/⌘K 共享本源，无需各改。
*/

export type AdminNavItem = {
  href: string;
  label: string;
  /** 侧栏 64px 折叠态的中文缩写；读屏与 title 仍用 label（批次2 步骤①） */
  shortLabel?: string;
  exact: boolean;
  permission?: string;
  keywords?: string;
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: readonly AdminNavItem[];
};

export const ADMIN_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "workbench",
    label: "工作台",
    items: [
      { href: "/admin", label: "总览", shortLabel: "总览", exact: true, keywords: "概览 首页 dashboard" },
      // 全员可读、写动作按 content:write（批次2 写按钮隐藏）——与 /admin/logs 同口径；
      // FR-07/角色矩阵要求 VIEWER 可只读查看，故此处不标 permission（标了 VIEWER 连入口都看不到）
      { href: "/admin/publish", label: "发布中心", shortLabel: "发布", exact: false, keywords: "上架 下架 待发布 可见性 快照 publish" },
    ],
  },
  {
    id: "content",
    label: "内容管理",
    items: [
      { href: "/admin/logs", label: "实践", shortLabel: "实践", exact: false, keywords: "工程实践 日志 复盘 lessons" },
      { href: "/admin/projects", label: "项目", shortLabel: "项目", exact: false, keywords: "作品 档案 projects" },
      { href: "/admin/series", label: "系列", shortLabel: "系列", exact: false, keywords: "合集 series" },
      { href: "/admin/topics", label: "主题", shortLabel: "主题", exact: false, keywords: "标签 topics tags" },
      { href: "/admin/about", label: "关于页", shortLabel: "关于", exact: false, permission: "settings:write", keywords: "简介 个人资料 技术栈 页头 about" },
    ],
  },
  {
    id: "operation",
    label: "运营",
    items: [
      { href: "/admin/leads", label: "联系线索", shortLabel: "线索", exact: false, keywords: "留言 咨询 leads" },
      { href: "/admin/services", label: "服务", shortLabel: "服务", exact: false, keywords: "服务项 services" },
      { href: "/admin/faqs", label: "常见问题", shortLabel: "问答", exact: false, keywords: "FAQ 问答 faqs" },
      { href: "/admin/media", label: "媒体库", shortLabel: "媒体", exact: false, keywords: "图片 附件 上传 media" },
    ],
  },
  {
    id: "insight",
    label: "洞察",
    items: [
      { href: "/admin/stats", label: "统计", shortLabel: "统计", exact: false, keywords: "数据 看板 dashboard" },
      { href: "/admin/audit", label: "审计", shortLabel: "审计", exact: false, permission: "audit:read", keywords: "操作记录 日志 audit" },
      { href: "/admin/health", label: "运行状态", shortLabel: "状态", exact: false, keywords: "健康检查 系统 数据库 监控" },
    ],
  },
  {
    id: "system",
    label: "账户与系统",
    items: [
      { href: "/admin/accounts", label: "账号与权限", shortLabel: "账号", exact: false, permission: "users:manage", keywords: "用户 权限 roles" },
      { href: "/admin/account", label: "账号设置", shortLabel: "设置", exact: false, keywords: "个人资料 密码 github 绑定" },
      { href: "/admin/ai-settings", label: "AI 模型接口", shortLabel: "AI", exact: false, permission: "settings:write", keywords: "密钥 端点 模型 api key" },
      { href: "/admin/settings", label: "外观与设置", shortLabel: "外观", exact: false, permission: "settings:write", keywords: "外观 主题 菜单 站点" },
    ],
  },
] as const;

/** 命令面板的快捷操作：常见的高频动作，与导航项同列展示 */
export const ADMIN_QUICK_ACTIONS: readonly AdminNavItem[] = [
  { href: "/admin/logs/new", label: "新建实践", exact: true, permission: "content:write", keywords: "写 发布 create" },
  { href: "/admin/logs/import", label: "导入 Markdown", exact: true, permission: "content:write", keywords: "批量 导入 import" },
  { href: "/", label: "查看前台", exact: true, keywords: "站点 首页" },
] as const;

/** 按会话权限过滤导航项：菜单、快捷入口与命令面板共用同一判据 */
export function allowedItems(
  items: readonly AdminNavItem[],
  permissions: readonly string[],
): AdminNavItem[] {
  return items.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );
}

export type AdminCrumb = { label: string; href?: string };

/** 动态子路由的可读名称：键为去掉首段后的路径模式 */
const SUBROUTE_LABELS: Record<string, string> = {
  new: "新建",
  import: "导入",
  edit: "编辑",
  history: "版本历史",
  preview: "预览",
  snapshot: "存证快照",
};

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * 由路径推导面包屑：工作台 / 分组 / 页面 / 子动作。
 * 动态 id 段只展示动作名，不暴露 id；未匹配到导航项时回退到「后台」。
 */
export function buildBreadcrumb(pathname: string): AdminCrumb[] {
  const crumbs: AdminCrumb[] = [{ label: "工作台", href: "/admin" }];

  for (const group of ADMIN_GROUPS) {
    const item = group.items.find((entry) =>
      isActive(pathname, entry.href, entry.exact),
    );
    if (!item) continue;

    if (group.id !== "workbench") {
      crumbs.push({ label: group.label });
    }
    crumbs.push({
      label: item.label,
      href: pathname === item.href ? undefined : item.href,
    });

    // 解析页面之下的子路径：如 /admin/logs/123/edit → 编辑
    const rest = pathname.slice(item.href.length).replace(/^\//, "");
    if (rest) {
      const segments = rest.split("/");
      const last = segments[segments.length - 1];
      const label = SUBROUTE_LABELS[last] ?? (segments.length === 1 ? "详情" : "详情");
      crumbs.push({ label });
    }
    return crumbs;
  }

  return crumbs;
}

/** 命令面板检索：按 label 与 keywords 匹配，分组名也算命中 */
export function searchAdminPages(
  query: string,
  permissions: readonly string[] = [],
): AdminNavItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const all = [
    ...ADMIN_GROUPS.flatMap((group) => group.items),
    ...ADMIN_QUICK_ACTIONS,
  ];
  return allowedItems(all, permissions).filter((item) => {
    const haystack = `${item.label} ${item.keywords ?? ""} ${item.href}`.toLowerCase();
    return haystack.includes(q);
  });
}

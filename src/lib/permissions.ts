/**
 * 文件：src/lib/permissions.ts
 * 描述：后台角色权限的单一口径：角色 → 权限点映射与判定纯函数。
 *       OWNER 全量；ADMIN 可管内容与账号但不能改系统设置；EDITOR 只写内容；VIEWER 只读。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号与权限——新增角色/权限点与判定函数，供会话、菜单与动作层共用。
 * - 2026-12-02: V12 新增 ROLE_LABELS 中文展示名，权限判定仍用英文枚举。
 */
export const ROLES = ["OWNER", "ADMIN", "EDITOR", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

/** 后台界面统一展示的中文角色名；权限判定仍使用英文枚举值 */
export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "所有者", ADMIN: "管理员",
  EDITOR: "编辑", VIEWER: "只读",
};

export const PERMISSIONS = [
  "content:write",
  "media:write",
  "users:manage",
  "settings:write",
  "audit:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MATRIX: Record<Role, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  ADMIN: ["content:write", "media:write", "users:manage", "audit:read"],
  EDITOR: ["content:write", "media:write"],
  VIEWER: [],
};

export function normalizeRole(value: unknown): Role {
  // 缺省（存量会话未带 role）按 EDITOR 兼容；未知字符串按最小权限 VIEWER 处理
  if (value === undefined || value === null) return "EDITOR";
  return typeof value === "string" && (ROLES as readonly string[]).includes(value)
    ? (value as Role)
    : "VIEWER";
}

export function permissionsForRole(role: unknown): readonly Permission[] {
  return MATRIX[normalizeRole(role)];
}

export function hasPermission(
  role: unknown,
  permission: Permission,
): boolean {
  return permissionsForRole(role).includes(permission);
}

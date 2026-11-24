/**
 * 文件：src/lib/admin-access.ts
 * 描述：后台白名单准入纯函数：校验 userId 与 GitHub handle，供 requireAdminSession 与 Proxy 共用
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建（权限收口 P1），白名单缺失时默认拒绝
 */

export type AdminIdentity = {
  userId?: unknown;
  githubHandle?: unknown;
};

export function hasAdminAccess(
  identity: object,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const { userId, githubHandle } = identity as AdminIdentity;

  if (typeof userId !== "string" || userId.trim().length === 0) {
    return false;
  }

  if (typeof githubHandle !== "string") {
    return false;
  }

  const handle = githubHandle.trim().toLowerCase();
  if (!handle) {
    return false;
  }

  const allowlist = (env.STUDIO_GITHUB_ALLOWLIST ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return allowlist.includes(handle);
}

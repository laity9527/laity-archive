/**
 * 文件：src/lib/permission-audit.ts
 * 描述：越权拒绝事件的审计写入：纯函数组装 payload，写库走既有 recordAudit（尽力而为，不改判据）
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（T11 拒绝事件写审计）。
 */
import type { Permission } from "@/lib/permissions";

export const DENIED_ACTION = "permission.denied";

/** 拒绝发生在哪一层入口：统一会话入口、页面渲染、Server Action、JSON API */
export type DenialEntry = "session" | "page" | "action" | "api";

export type DenialInput = {
  permission: Permission;
  role: string;
  entry: DenialEntry;
  path?: string;
};

/** 写审计只需会话里的这两项；不引入 auth 类型，避免 lib 反向依赖鉴权栈 */
export type DenialActor = {
  userId: string;
  role: string;
};

/** 拒绝事件 payload（纯）：只放角色、权限点、入口类型与路径，不含 token、正文或请求体 */
export function buildDenialAudit(input: DenialInput) {
  return {
    action: DENIED_ACTION,
    targetType: "permission",
    targetId: input.permission,
    meta: {
      role: input.role,
      permission: input.permission,
      entry: input.entry,
      path: input.path ?? "",
    },
  };
}

/**
 * 记录一次越权拒绝：动态载入 audit 模块（保持本文件可被 node --test 直接 import），
 * 任何失败只落服务端日志——拒绝结果（redirect / 403）不因审计失败而改变。
 */
export async function recordPermissionDenial(
  actor: DenialActor,
  permission: Permission,
  entry: DenialEntry,
  path?: string,
): Promise<void> {
  try {
    const { recordAudit } = await import("@/lib/audit");
    await recordAudit({
      actorId: actor.userId,
      ...buildDenialAudit({ permission, role: actor.role, entry, path }),
    });
  } catch (error) {
    console.error(
      "PERMISSION_DENIAL_AUDIT_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
}

/**
 * 文件：src/lib/audit.ts
 * 描述：审计写入与读取：只记谁/何时/对哪条对象做了什么，不存正文、token 或密钥
 * 作者：张磊
 * 创建日期：2026-11-17
 * 修改记录：
 * - 2026-11-17: 初始创建（V4 P3 §7.7）。recordAudit 尽力而为：主动作成功后调用，
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 *               写失败只 console.error，不把审计故障升级成业务失败；meta 只放非敏感摘要。
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
  * - 2026-12-08: T11 拒绝事件写审计——新增 permission.denied 动作标签，审计页筛选器自动出现该动作；
  *               写入实现仍在 src/lib/permission-audit.ts，本文件只补展示口径。
*/
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type AuditInput = {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  meta?: Prisma.InputJsonValue;
};

/** 审计写入：失败不阻塞主动作，也不回滚已完成的业务写入 */
export async function recordAudit(input: AuditInput) {
  try {
    await db.auditEvent.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        ...(input.meta ? { meta: input.meta } : {}),
      },
    });
  } catch (error) {
    console.error(
      "AUDIT_WRITE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** 审计列表：最新 100 条，可按 action 过滤；只读 */
export async function listAuditEvents(action?: string) {
  return db.auditEvent.findMany({
    where: action ? { action } : undefined,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
}

/** 已知动作的中文标签；未知动作原样显示，不隐藏 */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "log.publish": "发布实践",
  "log.unpublish": "下架实践",
  "log.delete": "删除实践",
  "project.create": "新建项目",
  "project.update": "更新项目",
  "project.delete": "删除项目",
  "preview.create": "生成预览链接",
  "preview.revoke": "撤销预览链接",
  "export.run": "导出数据",
  "ai.generate": "AI 生成草稿",
  "series.create": "新建系列",
  "series.update": "更新系列",
  "series.delete": "删除系列",
  "permission.denied": "越权被拒",
};

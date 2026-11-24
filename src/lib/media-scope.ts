/**
 * 文件：src/lib/media-scope.ts
 * 描述：Media 所有权范围纯函数：为列表、详情、证据清单与写操作生成带 userId 的查询条件
 * 作者：张磊
 * 创建日期：2026-11-24
 * 修改记录：
 * - 2026-11-24: 初始创建（权限收口 P2）
 */

export function mediaListWhere(userId: string, traceId?: string) {
  return { userId, ...(traceId ? { traceId } : {}) };
}

export function mediaOwnedWhere(userId: string, id: string) {
  return { id, userId };
}

export function evidenceMediaWhere(userId: string, traceId: string) {
  return {
    userId,
    traceId,
    isEvidence: true,
    deletedAt: null,
    hash: { not: null },
  };
}

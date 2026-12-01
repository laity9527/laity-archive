/**
 * 文件：src/lib/log-action-routes.ts
 * 描述：日志 Server Actions 的纯回跳工具：登录回调、backTo、非法 id 与错误 URL
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: 初始创建；只返回 URL 字符串，不执行 redirect 或访问服务端状态
 */
import type { LogField } from "./error-text.ts";
import { ID_PATTERN } from "./forms.ts";

export function adminLoginUrl(callbackPath: string): string {
  return `/login?callbackUrl=${encodeURIComponent(callbackPath)}`;
}

export function isValidLogId(id: string): boolean {
  return ID_PATTERN.test(id);
}

export function logEditBackTo(id: string): string {
  return isValidLogId(id) ? `/admin/logs/${id}/edit` : "/admin/logs/new";
}

export function logAdminBackTo(id: string): string {
  return isValidLogId(id) ? `/admin/logs/${id}/edit` : "/admin";
}

export function logHistoryBackTo(id: string): string {
  return `/admin/logs/${id}/history`;
}

export function validationErrorUrl(backTo: string, field: LogField): string {
  return `${backTo}?error=VAL_001&field=${field}`;
}

export function invalidLogIdUrl(backTo: string): string {
  return validationErrorUrl(backTo, "id");
}

export function resultErrorUrl(backTo: string, code: string): string {
  return `${backTo}?error=${code}`;
}

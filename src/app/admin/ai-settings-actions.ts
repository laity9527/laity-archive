/**
 * 文件：src/app/admin/ai-settings-actions.ts
 * 描述：AI 模型接口后台配置的 Server Actions：保存（密钥加密落库）、清除密钥、测试连接。
 *       写操作要求 settings:write 权限并写审计；测试连接只读不落库，也记一条审计。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建（V15 后台扩展），登记折走段 ③。
 * - 2026-12-08: T11 拒绝事件写审计——assertSettingsWrite 改异步，拒绝时先写一条 permission.denied 再 redirect；
 *               两个调用点同步加 await，权限判据与跳转地址未动。
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { recordAudit } from "@/lib/audit";
import { hasPermission } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { saveAiSettings, testAiConnection } from "@/lib/ai-settings";

function text(value: FormDataEntryValue | null, max = 300): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function back(status: string): never {
  redirect(`/admin/ai-settings?status=${encodeURIComponent(status)}`);
}

// 权限校验：各 action 首行仍显式 requireAdminSession（admin-action-guards 门禁），随后调用本函数
async function assertSettingsWrite(role: string, userId: string): Promise<string> {
  if (!hasPermission(role, "settings:write")) {
    await recordPermissionDenial({ userId, role }, "settings:write", "action", "/admin/ai-settings");
    redirect("/admin?denied=1");
  }
  return userId;
}

export async function saveAiSettingsAction(formData: FormData): Promise<void> {
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fai-settings");
  const actorId = await assertSettingsWrite(session.role, session.userId);

  const apiKey = text(formData.get("apiKey"), 300);
  const baseUrl = text(formData.get("baseUrl"), 200);
  const modelName = text(formData.get("modelName"), 80);
  const clearKey = formData.get("clearKey") === "1";

  // baseUrl 只接受 http(s)，避免把非法端点写进配置；留空表示回落默认值
  if (baseUrl && !/^https?:\/\/[^\s]+$/.test(baseUrl)) back("URL_INVALID");
  if (modelName.length > 80) back("MODEL_INVALID");

  await saveAiSettings({ apiKey, baseUrl, modelName, clearKey });
  await recordAudit({
    actorId,
    action: "ai.settings.update",
    targetType: "settings",
    targetId: "ai",
    meta: { changedKey: Boolean(apiKey) || clearKey, hasBaseUrl: Boolean(baseUrl), modelName },
  });

  revalidatePath("/admin/ai-settings");
  back("saved");
}

export async function testAiConnectionAction(): Promise<void> {
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fai-settings");
  const actorId = await assertSettingsWrite(session.role, session.userId);

  const result = await testAiConnection();
  await recordAudit({
    actorId,
    action: "ai.settings.test",
    targetType: "settings",
    targetId: "ai",
    meta: { ok: result.ok },
  });
  // 诊断消息截断后随回跳参数带给页面；消息本身由服务端生成，不含密钥值
  const status = result.ok ? "test_ok" : `test_fail:${result.message.slice(0, 100)}`;
  back(status);
}

/**
 * 文件：src/lib/service-actions.ts
 * 描述：服务介绍后台 Server Actions：保存（新建/编辑/排序）、启用/禁用、软删除；失败码经 URL 回传
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 3.2）。保存动作复用 saveService（DAL 内写审计）
 * - 2026-11-24: 权限收口 P4：backTo 统一经 safeCallbackUrl 过滤，拒绝站外回跳
 * - 2026-11-26: FORM-RISK-06：保存校验失败 redirect 携带 field 参数
 * - 2026-12-08: V24 权限收口——服务三个动作需 content:write；校验未动。
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { saveService, setServiceEnabled, softDeleteService } from "@/lib/service-admin";
import { safeCallbackUrl } from "@/lib/forms";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function back(formData: FormData) {
  return safeCallbackUrl(text(formData, "backTo") || "/admin/services");
}

export async function saveServiceAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fservices");

  const id = text(formData, "id");
  const result = await saveService(
    {
      id: id || undefined,
      title: text(formData, "title"),
      summary: text(formData, "summary"),
      body: text(formData, "body"),
      sort: Number(text(formData, "sort") || "0"),
    },
    session.userId,
  );

  if (!result.ok) {
    const field = result.field ? `&field=${result.field}` : "";
    redirect(`${back(formData)}?error=${result.code}${field}`);
  }
  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect(`${back(formData)}?saved=1`);
}

export async function setServiceEnabledAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fservices");

  const result = await setServiceEnabled(text(formData, "id"), text(formData, "enabled") === "on", session.userId);
  if (!result.ok) redirect(`${back(formData)}?error=${result.code}`);

  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect(`${back(formData)}?enabled=1`);
}

export async function deleteServiceAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fservices");

  if (text(formData, "confirmDelete") !== "on") {
    redirect(`${back(formData)}?error=SERVICE_004`);
  }

  const result = await softDeleteService(text(formData, "id"), session.userId);
  if (!result.ok) redirect(`${back(formData)}?error=${result.code}`);

  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect(`${back(formData)}?deleted=1`);
}

/**
 * 文件：src/app/admin/series-actions.ts
 * 描述：系列后台 Server Actions：保存与删除，失败码及校验字段经 URL 回传
 * 作者：张磊
 * 创建日期：2026-11-18
 * 修改记录：
 * - 2026-11-18: 初始创建；会话判定走 requireAdminSession，删除前检查关联日志
 * - 2026-11-26: FORM-RISK-04：保存校验失败 redirect 携带 field 参数
 * - 2026-12-08: V24 权限收口——系列保存/删除需 content:write；校验未动。
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { deleteSeries, saveSeries } from "@/lib/series-admin";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function saveSeriesAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fseries");

  const id = text(formData, "id");
  const result = await saveSeries(
    { id: id || undefined, name: text(formData, "name"), summary: text(formData, "summary") },
    session.userId,
  );

  if (!result.ok) {
    const field = result.field ? `&field=${result.field}` : "";
    redirect(`/admin/series?error=${result.code}${field}`);
  }
  revalidatePath("/admin/series");
  redirect("/admin/series?saved=1");
}

export async function deleteSeriesAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fseries");

  const id = text(formData, "id");
  if (text(formData, "confirmDelete") !== "on") {
    redirect("/admin/series?error=SERIES_004");
  }

  const result = await deleteSeries(id, session.userId);
  if (!result.ok) redirect(`/admin/series?error=${result.code}`);

  revalidatePath("/admin/series");
  redirect("/admin/series?deleted=1");
}

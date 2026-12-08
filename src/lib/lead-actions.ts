/**
 * 文件：src/lib/lead-actions.ts
 * 描述：线索后台 Server Actions：标记回复、关闭、软删除；会话判定走 requireAdminSession，
 *       错误码经 URL 回传由页面横幅展示
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 1）。三个动作分别复用 replyLead / closeLead /
 *               softDeleteLead（DAL 内写审计），失败码 LEAD_003/LEAD_004 经 URL 回传
 * - 2026-11-24: 权限收口 P4：backTo 统一经 safeCallbackUrl 过滤，拒绝站外回跳
 * - 2026-11-27: ERR-RISK-02：回复备注超限回跳追加 field=replyNote
 * - 2026-12-08: V24 权限收口——线索三个动作需 content:write；校验未动。
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { closeLead, replyLead, softDeleteLead } from "@/lib/lead-admin";
import { safeCallbackUrl } from "@/lib/forms";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function replyLeadAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fleads");

  const backTo = safeCallbackUrl(`/admin/leads/${text(formData, "id")}`);
  const result = await replyLead(text(formData, "id"), text(formData, "replyNote"), session.userId);

  if (!result.ok) {
    const field = result.code === "LEAD_002" ? "&field=replyNote" : "";
    redirect(`${backTo}?error=${result.code}${field}`);
  }
  revalidatePath("/admin/leads");
  revalidatePath(backTo);
  redirect(`${backTo}?replied=1`);
}

export async function closeLeadAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fleads");

  const backTo = safeCallbackUrl(text(formData, "backTo") || "/admin/leads");
  const result = await closeLead(text(formData, "id"), session.userId);

  if (!result.ok) redirect(`${backTo}?error=${result.code}`);
  revalidatePath("/admin/leads");
  revalidatePath(`/admin/leads/${text(formData, "id")}`);
  redirect(`${backTo}?closed=1`);
}

export async function deleteLeadAction(formData: FormData) {
  const session = await requireAdminSession("content:write");
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fleads");

  const backTo = safeCallbackUrl(text(formData, "backTo") || "/admin/leads");
  if (text(formData, "confirmDelete") !== "on") {
    redirect(`${backTo}?error=LEAD_004`);
  }

  const result = await softDeleteLead(text(formData, "id"), session.userId);
  if (!result.ok) redirect(`${backTo}?error=${result.code}`);

  revalidatePath("/admin/leads");
  revalidatePath(`/admin/leads/${text(formData, "id")}`);
  redirect(`${backTo}?deleted=1`);
}

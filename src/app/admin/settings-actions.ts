/**
 * 文件：src/app/admin/settings-actions.ts
 * 描述：后台设置页的写动作：站点配置 upsert + 个人显示名更新
 * 作者：张磊
 * 创建日期：2026-11-16
 * 修改记录：
 * - 2026-11-16: 初始创建（评审 P5-1）。当时站点标识 / 域名 / 凭据一律只读；
 *               本页只开“个人显示名”，其余如实展示来源键名
 * - 2026-12-01: 按负责人授权突破原裁定——站点配置改为 DB 驱动、后台可编辑。
 *               新增 updateSiteConfigAction：校验复用 site-config-data.ts，写后
 *               revalidateTag + revalidatePath 形成缓存失效闭环；原有显示名 action 不变
 * - 2026-12-08: V24 权限收口——三个配置保存动作需 settings:write；校验与缓存失效未动。
 */
"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { db } from "@/lib/db";
import { readField } from "@/lib/forms";
import { SITE_CONFIG_CACHE_TAG } from "@/lib/site-config";
import {
  SITE_CONFIG_FIELDS,
  SITE_CONFIG_ID,
  validateAppearance,
  validateSiteConfig,
} from "@/lib/site-config-data";

/**
 * 保存后台可编辑的全部站点配置。单例行 upsert：首次保存建行，之后整行覆盖。
 * 校验失败重定向回表单并带字段名，由页面渲染成可访问的逐项错误提示。
 */
export async function updateSiteConfigAction(formData: FormData) {
  const session = await requireAdminSession("settings:write");

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fsettings");
  }

  const raw: Record<string, unknown> = {};
  for (const field of SITE_CONFIG_FIELDS) {
    raw[field] = formData.get(field) ?? "";
  }

  const result = validateSiteConfig(raw);
  if (!result.ok) {
    redirect(`/admin/settings?error=VAL_001&field=${result.field}&section=site`);
  }

  // appearance 由独立的 updateAppearanceAction 写入（JSON 列）；这里只挑站点文案白名单字段
  const siteFields: Record<string, string | null> = {};
  for (const field of SITE_CONFIG_FIELDS) {
    siteFields[field] = result.data[field];
  }
  await db.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    create: { id: SITE_CONFIG_ID, ...siteFields },
    update: siteFields,
  });

  // 读侧 "use cache" + cacheTag：这里必须按 tag 失效，revalidatePath 只负责路径缓存
  revalidateTag(SITE_CONFIG_CACHE_TAG, "max");
  // 根布局 metadata 与页脚读配置，整站布局一起失效
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=site");
}

/**
 * 保存前台外观配置（导航/首页区块/页脚/页头/主题色/公告）。
 * 表单提交一个 appearanceJson 文本域；解析与收敛统一走 validateAppearance 纯函数，
 * 坏 JSON 或非法链接被降级为默认值，不会让后台写入前台渲染不出的脏数据。
 */
export async function updateAppearanceAction(formData: FormData) {
  const session = await requireAdminSession("settings:write");

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fsettings");
  }

  const rawJson = typeof formData.get("appearanceJson") === "string"
    ? (formData.get("appearanceJson") as string)
    : "";

  let parsed: unknown;
  try {
    parsed = rawJson.trim().length > 0 ? JSON.parse(rawJson) : {};
  } catch {
    redirect("/admin/settings?error=APPEARANCE_JSON&section=appearance");
  }

  const appearance = validateAppearance(parsed);

  await db.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    create: { id: SITE_CONFIG_ID, appearance: JSON.stringify(appearance) },
    // 已存在行只更新 appearance 列，不动站点文案字段
    update: { appearance: JSON.stringify(appearance) },
  });

  revalidateTag(SITE_CONFIG_CACHE_TAG, "max");
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=appearance#appearance");
}

// 与表单 maxLength 同一口径；不做第二处上限
const NAME_LIMIT = 40;

export async function updateDisplayNameAction(formData: FormData) {
  const session = await requireAdminSession("settings:write");

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fsettings");
  }

  const name = readField(formData, "name");

  if (name.length === 0 || name.length > NAME_LIMIT) {
    redirect("/admin/settings?error=VAL_001&field=name");
  }

  // updateMany + userId：与全站写路径同一模式（0 行即资源不存在，不抛 P2025）
  await db.user.updateMany({
    where: { id: session.userId },
    data: { name },
  });

  // 侧栏底部的显示名读的是同一字段，两处一起失效
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?profileSaved=1");
}

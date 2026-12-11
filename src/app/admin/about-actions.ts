/**
 * 文件：src/app/admin/about-actions.ts
 * 描述：关于页独立编辑动作——简介正文（aboutBody 独立列）、页面导语（appearance.pageIntros.about）、
 *       个人资料（SiteConfig 文案白名单）。三个动作只写各自字段，互不覆盖，保存后回到 /admin/about。
 * 作者：张磊
 * 创建日期：2026-12-11
 * 修改记录：
 * - 2026-12-11: 初始创建。正文用 parseAboutBodyText 收敛格式、写 JSON 数组；导语读当前 appearance
 *               仅覆写 pageIntros.about 后走 validateAppearance 回写，不动导航/区块/页脚；个人资料
 *               复用 validateSiteConfig 白名单。三者写后 revalidateTag + revalidatePath 同设置页口径。
 */
"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { db } from "@/lib/db";
import { readField } from "@/lib/forms";
import { SITE_CONFIG_CACHE_TAG } from "@/lib/site-config";
import {
  parseAboutBodyText,
  parseAppearance,
  SITE_CONFIG_FIELDS,
  SITE_CONFIG_ID,
  validateAppearance,
  validateSiteConfig,
} from "@/lib/site-config-data";

function invalidateAbout() {
  revalidateTag(SITE_CONFIG_CACHE_TAG, "max");
  revalidatePath("/", "layout");
  revalidatePath("/about");
  revalidatePath("/admin/about");
}

/** 保存 4 段简介正文：空行分段 → JSON 数组写入独立列；不触碰任何 SiteConfig 文案字段 */
export async function updateAboutBodyAction(formData: FormData) {
  const session = await requireAdminSession("settings:write");
  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fabout");
  }

  const paragraphs = parseAboutBodyText(readField(formData, "aboutBodyText"));
  if (!paragraphs) {
    redirect("/admin/about?error=BODY&section=body");
  }

  await db.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    create: { id: SITE_CONFIG_ID, aboutBody: JSON.stringify(paragraphs) },
    update: { aboutBody: JSON.stringify(paragraphs) },
  });

  invalidateAbout();
  redirect("/admin/about?saved=body#about-body");
}

/** 保存关于页面导语：读当前 appearance，仅覆盖 pageIntros.about，其他外观配置原样保留 */
export async function updateAboutIntroAction(formData: FormData) {
  const session = await requireAdminSession("settings:write");
  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fabout");
  }

  const eyebrow = readField(formData, "aboutEyebrow");
  const title = readField(formData, "aboutTitle");
  const lede = readField(formData, "aboutLede");

  const current = await db.siteConfig.findUnique({ where: { id: SITE_CONFIG_ID } });
  const appearance = parseAppearance(current?.appearance);
  appearance.pageIntros = {
    ...appearance.pageIntros,
    about: { eyebrow, title, lede },
  };
  // 走现有纯函数收敛：空值/超长会回落对应默认，不让后台写入前台渲染不出的脏数据
  const clean = validateAppearance(appearance);

  await db.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    create: { id: SITE_CONFIG_ID, appearance: JSON.stringify(clean) },
    update: { appearance: JSON.stringify(clean) },
  });

  invalidateAbout();
  redirect("/admin/about?saved=intro#about-intro");
}

/** 关于页可见的个人资料字段：只覆盖这些，其余站点字段读当前值原样参与校验，不被清空 */
const PROFILE_FIELDS = [
  "authorName",
  "authorTitle",
  "authorBio",
  "authorLocation",
  "contactEmail",
  "githubUrl",
  "repoUrl",
] as const;

/** 保存个人资料：从 DB 读当前行，仅覆盖个人资料子集，整体校验后写回，重定向回关于页 */
export async function updateAboutProfileAction(formData: FormData) {
  const session = await requireAdminSession("settings:write");
  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Fabout");
  }

  const current = await db.siteConfig.findUnique({ where: { id: SITE_CONFIG_ID } });
  const raw: Record<string, unknown> = {};
  for (const field of SITE_CONFIG_FIELDS) {
    // 个人资料字段取表单值，其余取当前库值（必填的站点名/Hero 文案不受影响）
    raw[field] = (PROFILE_FIELDS as readonly string[]).includes(field)
      ? (formData.get(field) ?? "")
      : (current?.[field] ?? "");
  }

  const result = validateSiteConfig(raw);
  if (!result.ok) {
    redirect(`/admin/about?error=VAL_001&field=${result.field}&section=profile`);
  }

  const siteFields: Record<string, string | null> = {};
  for (const field of SITE_CONFIG_FIELDS) {
    siteFields[field] = result.data[field];
  }
  await db.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    create: { id: SITE_CONFIG_ID, ...siteFields },
    update: siteFields,
  });

  invalidateAbout();
  redirect("/admin/about?saved=profile#about-profile");
}

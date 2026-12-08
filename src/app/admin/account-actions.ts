/**
 * 文件：src/app/admin/account-actions.ts
 * 描述：后台账号服务端动作：建号、角色/状态/密码管理、本人资料与 GitHub 解绑。
 *       所有写操作先过 requireAdminSession 与角色权限；不允许停用自己的账号或把自己降级。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号与权限——新增账号管理动作层，复用统一会话判据与权限纯函数。
 * - 2026-12-08: T11 拒绝事件写审计——五个写动作的权限拒绝分支在 redirect 前各写一条 permission.denied；
 *               无会话（session 为 null）时不写，判据与跳转未动。
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { db } from "@/lib/db";
import { hasPermission, normalizeRole } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { hashPassword, passwordIssue, verifyPassword } from "@/lib/password";

const HANDLE_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,39}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: FormDataEntryValue | null, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function back(error: string): never {
  redirect(`/admin/accounts?error=${encodeURIComponent(error)}`);
}

export async function createAccountAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session || !hasPermission(session.role, "users:manage")) {
    if (session) {
      await recordPermissionDenial(session, "users:manage", "action", "/admin/accounts");
    }
    redirect("/admin?denied=1");
  }

  const handle = text(formData.get("handle"), 40);
  const email = text(formData.get("email"), 120);
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const role = normalizeRole(formData.get("role"));
  const name = text(formData.get("name"), 60);
  const company = text(formData.get("company"), 80);
  const phone = text(formData.get("phone"), 40);

  if (!HANDLE_RE.test(handle)) back("HANDLE_INVALID");
  if (email && !EMAIL_RE.test(email)) back("EMAIL_INVALID");
  if (passwordIssue(password)) back("PASSWORD_INVALID");

  const duplicated = await db.user.findFirst({
    where: { OR: [{ handle }, ...(email ? [{ email }] : [])] },
    select: { id: true },
  });
  if (duplicated) back("ACCOUNT_EXISTS");

  await db.user.create({
    data: {
      handle,
      email: email || null,
      passwordHash: hashPassword(password),
      role,
      name: name || null,
      company: company || null,
      phone: phone || null,
      active: true,
    },
  });

  revalidatePath("/admin/accounts");
  redirect("/admin/accounts?saved=created");
}

export async function updateAccountRoleAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session || !hasPermission(session.role, "users:manage")) {
    if (session) {
      await recordPermissionDenial(session, "users:manage", "action", "/admin/accounts");
    }
    redirect("/admin?denied=1");
  }
  const id = text(formData.get("id"), 100);
  const role = normalizeRole(formData.get("role"));

  if (id === session.userId && role !== "OWNER") {
    back("SELF_DOWNGRADE");
  }

  await db.user.update({ where: { id }, data: { role } });
  revalidatePath("/admin/accounts");
  redirect("/admin/accounts?saved=role");
}

export async function setAccountPasswordAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session || !hasPermission(session.role, "users:manage")) {
    if (session) {
      await recordPermissionDenial(session, "users:manage", "action", "/admin/accounts");
    }
    redirect("/admin?denied=1");
  }
  const id = text(formData.get("id"), 100);
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  if (passwordIssue(password)) back("PASSWORD_INVALID");

  await db.user.update({ where: { id }, data: { passwordHash: hashPassword(password) } });
  revalidatePath("/admin/accounts");
  redirect("/admin/accounts?saved=password");
}

export async function toggleAccountActiveAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session || !hasPermission(session.role, "users:manage")) {
    if (session) {
      await recordPermissionDenial(session, "users:manage", "action", "/admin/accounts");
    }
    redirect("/admin?denied=1");
  }
  const id = text(formData.get("id"), 100);
  if (id === session.userId) back("SELF_DISABLE");

  const target = await db.user.findUnique({ where: { id }, select: { active: true } });
  if (!target) back("ACCOUNT_MISSING");

  await db.user.update({ where: { id }, data: { active: !target.active } });
  revalidatePath("/admin/accounts");
  redirect("/admin/accounts?saved=active");
}

export async function deleteAccountAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session || !hasPermission(session.role, "users:manage")) {
    if (session) {
      await recordPermissionDenial(session, "users:manage", "action", "/admin/accounts");
    }
    redirect("/admin?denied=1");
  }
  const id = text(formData.get("id"), 100);
  if (id === session.userId) back("SELF_DELETE");
  if (text(formData.get("confirmDelete")) !== "1") back("CONFIRM_REQUIRED");

  await db.user.delete({ where: { id } });
  revalidatePath("/admin/accounts");
  redirect("/admin/accounts?saved=deleted");
}

export async function updateOwnProfileAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session) redirect("/login");

  const name = text(formData.get("name"), 60);
  const company = text(formData.get("company"), 80);
  const phone = text(formData.get("phone"), 40);
  const email = text(formData.get("email"), 120);
  if (email && !EMAIL_RE.test(email)) redirect("/admin/account?error=EMAIL_INVALID");

  const duplicated = email
    ? await db.user.findFirst({ where: { email, NOT: { id: session.userId } }, select: { id: true } })
    : null;
  if (duplicated) redirect("/admin/account?error=EMAIL_EXISTS");

  await db.user.update({
    where: { id: session.userId },
    data: { name: name || null, company: company || null, phone: phone || null, email: email || null },
  });

  revalidatePath("/admin/account");
  redirect("/admin/account?saved=profile");
}

export async function changeOwnPasswordAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session) redirect("/login");

  const current = typeof formData.get("current") === "string" ? String(formData.get("current")) : "";
  const next = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  if (passwordIssue(next)) redirect("/admin/account?error=PASSWORD_INVALID");

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { passwordHash: true },
  });
  // 仅 GitHub 登录的存量账号首次设置密码时没有"当前密码"，直接放行；
  // 已有密码则必须验证当前密码才能改。
  if (!user || (user.passwordHash && !verifyPassword(current, user.passwordHash))) {
    redirect("/admin/account?error=PASSWORD_MISMATCH");
  }

  await db.user.update({
    where: { id: session.userId },
    data: { passwordHash: hashPassword(next) },
  });
  redirect("/admin/account?saved=password");
}

export async function unbindGithubAction(formData: FormData) {
  const session = await requireAdminSession();
  if (!session) redirect("/login");
  if (text(formData.get("confirmUnbind")) !== "1") redirect("/admin/account?error=CONFIRM_REQUIRED");

  await db.user.update({
    where: { id: session.userId },
    data: { githubId: null, githubAccessToken: null },
  });
  revalidatePath("/admin/account");
  redirect("/admin/account?saved=unbound");
}

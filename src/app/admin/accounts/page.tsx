/**
 * 文件：src/app/admin/accounts/page.tsx
 * 描述：后台「账号与权限」：建号、角色分配、启停、重置密码、删除；仅 users:manage 可进入。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号与权限——新增管理页，写操作全部走 account-actions 的权限校验。
 * - 2026-12-02: V12 角色改中文标签，账号状态改分组标签，联系方式独立成行便于扫读。
 * - 2026-12-07: V19 视觉一致性——页头接入 AdminPageHeader，保持角色与账号数说明；写操作与权限校验未动。
 * - 2026-12-08: T11 拒绝事件写审计——权限拒绝分支在 redirect 前写一条 permission.denied；判据与跳转未动。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { hasPermission, ROLE_LABELS, ROLES, type Role } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { db } from "@/lib/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  createAccountAction,
  deleteAccountAction,
  setAccountPasswordAction,
  toggleAccountActiveAction,
  updateAccountRoleAction,
} from "@/app/admin/account-actions";

export const metadata: Metadata = { title: "账号与权限", robots: { index: false, follow: false } };
export const instant = false;

const ERROR_TEXT: Record<string, string> = {
  HANDLE_INVALID: "账号标识需 2–40 位字母、数字、连字符或下划线，且以字母数字开头。",
  EMAIL_INVALID: "邮箱格式不正确。",
  PASSWORD_INVALID: "密码需 8–128 字符。",
  ACCOUNT_EXISTS: "账号标识或邮箱已被占用。",
  SELF_DOWNGRADE: "不能降低自己的角色。",
  SELF_DISABLE: "不能停用自己的账号。",
  SELF_DELETE: "不能删除自己的账号。",
  ACCOUNT_MISSING: "账号不存在。",
  CONFIRM_REQUIRED: "请先勾选确认。",
};
const SUCCESS_TEXT: Record<string, string> = {
  created: "账号已创建，可将账号密码交给本人登录。",
  role: "角色已更新。",
  password: "密码已重置。",
  active: "启用状态已更新。",
  deleted: "账号已删除；该账号名下的项目与实践会一并删除。",
};

type Props = {
  searchParams: Promise<{ error?: string; saved?: string }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminAccountsPage({ searchParams }: Props) {
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Faccounts");
  if (!hasPermission(session.role, "users:manage")) {
    await recordPermissionDenial(session, "users:manage", "page", "/admin/accounts");
    redirect("/admin?denied=1");
  }

  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      handle: true,
      email: true,
      name: true,
      company: true,
      phone: true,
      role: true,
      active: true,
      githubId: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  const error = pick(query.error);
  const saved = pick(query.saved);

  return (
    <>
      <AdminPageHeader
        domain="ACCESS · 后台准入" title="账号与权限"
        description={`当前身份：${ROLE_LABELS[session.role as Role]} · 共 ${users.length} 个账号。角色决定后台可见菜单与可执行操作。`}
        actions={<Link href="/admin" className="ui-action">← 返回概览</Link>}
      />

      {error && <p role="alert" className="ui-alert mt-6">{ERROR_TEXT[error] ?? "操作没有完成。"}</p>}
      {saved && <p role="status" className="ui-alert mt-6">{SUCCESS_TEXT[saved] ?? "已保存。"}</p>}

      <section className="ui-panel mt-8 p-5">
        <p className="ui-panel-title">新增账号</p>
        <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
          建号后可用账号密码登录；登录页同时保留 GitHub 登录与测试一键入口。
        </p>
        <form action={createAccountAction} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="ui-field-label">账号标识 *</span>
            <input name="handle" required maxLength={40} className="ui-input" placeholder="例如 zhanglei" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="ui-field-label">邮箱（可空）</span>
            <input name="email" type="email" maxLength={120} className="ui-input" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="ui-field-label">初始密码 *</span>
            <input name="password" type="password" required minLength={8} className="ui-input" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="ui-field-label">角色</span>
            <select name="role" defaultValue="EDITOR" className="ui-input">
              {ROLES.map((role) => (
                <option key={role} value={role}>{ROLE_LABELS[role]}（{role}）</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="ui-field-label">姓名</span>
            <input name="name" maxLength={60} className="ui-input" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="ui-field-label">单位</span>
            <input name="company" maxLength={80} className="ui-input" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="ui-field-label">联系方式</span>
            <input name="phone" maxLength={40} className="ui-input" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="ui-btn ui-btn--primary">创建账号</button>
          </div>
        </form>
      </section>

      <section className="mt-10">
        <p className="ui-section-title">账号列表</p>
        <ul className="ui-panel mt-5 px-4">
          {users.map((user) => (
            <li key={user.id} className="ui-row flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-serif text-base font-medium text-ink">
                  {user.name || user.handle}
                  <span className="ml-2 font-mono text-xs text-ink-soft">@{user.handle}</span>
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="ui-chip">{ROLE_LABELS[user.role as Role]}</span>
                  <span className="ui-chip">{user.active ? "启用" : "已停用"}</span>
                  <span className="ui-chip">{user.passwordHash ? "密码已设" : "仅 GitHub"}</span>
                  <span className="ui-chip">{user.githubId ? "已绑定 GitHub" : "未绑定 GitHub"}</span>
                </p>
                <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
                  {[user.email, user.company, user.phone].filter(Boolean).join(" · ") || "暂无联系方式"}
                </p>
              </div>
              <details className="w-full">
                <summary className="cursor-pointer font-sans text-xs text-ink-soft">管理此账号 ▾</summary>
                <div className="mt-3 flex flex-wrap gap-5 pb-3">
                  <form action={updateAccountRoleAction} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={user.id} />
                    <label className="flex flex-col gap-1 font-sans text-xs text-ink-soft">
                      角色
                      <select name="role" defaultValue={user.role} className="ui-input">
                        {ROLES.map((role) => (
                <option key={role} value={role}>{ROLE_LABELS[role]}（{role}）</option>
              ))}
                      </select>
                    </label>
                    <button type="submit" className="ui-btn">保存</button>
                  </form>
                  <form action={setAccountPasswordAction} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={user.id} />
                    <label className="flex flex-col gap-1 font-sans text-xs text-ink-soft">
                      重置密码
                      <input name="password" type="password" minLength={8} required className="ui-input" />
                    </label>
                    <button type="submit" className="ui-btn">重置</button>
                  </form>
                  <form action={toggleAccountActiveAction} className="self-end">
                    <input type="hidden" name="id" value={user.id} />
                    <button type="submit" className="ui-btn">{user.active ? "停用" : "启用"}</button>
                  </form>
                  <form action={deleteAccountAction} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={user.id} />
                    <label className="flex items-center gap-1 font-sans text-xs text-ink-soft">
                      <input type="checkbox" name="confirmDelete" value="1" required /> 确认删除
                    </label>
                    <button type="submit" className="ui-btn ui-btn--danger">删除</button>
                  </form>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

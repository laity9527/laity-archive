/**
 * 文件：src/app/admin/account/page.tsx
 * 描述：后台「账号设置」：本人姓名/单位/联系方式/邮箱、密码修改、GitHub 绑定与解绑。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号与权限——新增本人账号设置页；GitHub 绑定复用 OAuth 回调的绑定分支。
 * - 2026-12-02: V12 页头角色展示改为中文标签。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { SignInButton } from "@/components/SignInButton";
import { ROLE_LABELS, type Role } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  changeOwnPasswordAction,
  unbindGithubAction,
  updateOwnProfileAction,
} from "@/app/admin/account-actions";

export const metadata: Metadata = { title: "账号设置", robots: { index: false, follow: false } };
export const instant = false;

const ERROR_TEXT: Record<string, string> = {
  EMAIL_INVALID: "邮箱格式不正确。",
  EMAIL_EXISTS: "该邮箱已被其他账号使用。",
  PASSWORD_INVALID: "新密码需 8–128 字符。",
  PASSWORD_MISMATCH: "当前密码不正确。",
  CONFIRM_REQUIRED: "请先勾选确认。",
};
const SUCCESS_TEXT: Record<string, string> = {
  profile: "资料已保存。",
  password: "密码已修改。",
  unbound: "GitHub 已解绑，之后请用账号密码登录。",
  bound: "GitHub 已绑定到当前账号，下次可用 GitHub 一键登录。",
};

type Props = {
  searchParams: Promise<{ error?: string; saved?: string }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminAccountPage({ searchParams }: Props) {
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Faccount");

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      handle: true,
      email: true,
      name: true,
      company: true,
      phone: true,
      role: true,
      githubId: true,
      passwordHash: true,
    },
  });
  if (!user) redirect("/login?callbackUrl=%2Fadmin%2Faccount");

  const error = pick(query.error);
  const saved = pick(query.saved);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-line-strong pb-5">
        <div>
          <p className="ui-kicker">PROFILE · 本人设置</p>
          <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-ink">账号设置</h1>
          <p className="mt-2 font-sans text-xs text-ink-soft">
            @{user.handle} · {ROLE_LABELS[user.role as Role]} · {user.passwordHash ? "已设密码" : "仅 GitHub 登录"}
          </p>
        </div>
        <Link href="/admin" className="ui-action">← 返回概览</Link>
      </div>

      {error && <p role="alert" className="ui-alert mt-6">{ERROR_TEXT[error] ?? "操作没有完成。"}</p>}
      {saved && <p role="status" className="ui-alert mt-6">{SUCCESS_TEXT[saved] ?? "已保存。"}</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="ui-panel p-5">
          <p className="ui-panel-title">基本信息</p>
          <form action={updateOwnProfileAction} className="mt-5 grid gap-4">
            <label className="flex flex-col gap-1">
              <span className="ui-field-label">姓名</span>
              <input name="name" defaultValue={user.name ?? ""} maxLength={60} className="ui-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="ui-field-label">单位</span>
              <input name="company" defaultValue={user.company ?? ""} maxLength={80} className="ui-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="ui-field-label">联系方式</span>
              <input name="phone" defaultValue={user.phone ?? ""} maxLength={40} className="ui-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="ui-field-label">邮箱</span>
              <input name="email" type="email" defaultValue={user.email ?? ""} maxLength={120} className="ui-input" />
            </label>
            <div><button type="submit" className="ui-btn ui-btn--primary">保存资料</button></div>
          </form>
        </section>

        <div className="grid gap-6">
          <section className="ui-panel p-5">
            <p className="ui-panel-title">{user.passwordHash ? "修改密码" : "设置密码"}</p>
            {!user.passwordHash && (
              <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
                当前账号仅用 GitHub 登录；设置密码后即可用账号密码进入后台。
              </p>
            )}
            <form action={changeOwnPasswordAction} className="mt-5 grid gap-4">
              {user.passwordHash && (
                <label className="flex flex-col gap-1">
                  <span className="ui-field-label">当前密码</span>
                  <input name="current" type="password" required className="ui-input" />
                </label>
              )}
              <label className="flex flex-col gap-1">
                <span className="ui-field-label">新密码（8–128 字符）</span>
                <input name="password" type="password" required minLength={8} className="ui-input" />
              </label>
              <div><button type="submit" className="ui-btn">{user.passwordHash ? "修改密码" : "设置密码"}</button></div>
            </form>
          </section>

          <section className="ui-panel p-5">
            <p className="ui-panel-title">GitHub 绑定</p>
            <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
              {user.githubId
                ? `当前已绑定 GitHub（ID ${user.githubId.slice(0, 8)}…），下次可用 GitHub 一键登录。`
                : "当前未绑定 GitHub。绑定后既可用账号密码，也可用 GitHub 一键登录。"}
            </p>
            <div className="mt-5 grid gap-4">
              <SignInButton
                callbackUrl="/admin/account?saved=bound"
                label={user.githubId ? "重新绑定 GitHub" : "绑定 GitHub"}
              />
              {user.githubId && (
                <form action={unbindGithubAction} className="flex items-end gap-3">
                  <label className="flex items-center gap-1 font-sans text-xs text-ink-soft">
                    <input type="checkbox" name="confirmUnbind" value="1" required /> 确认解绑
                  </label>
                  <button type="submit" className="ui-btn">解绑</button>
                </form>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

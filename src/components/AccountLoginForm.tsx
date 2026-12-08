/**
 * 文件：src/components/AccountLoginForm.tsx
 * 描述：后台账号密码登录表单（V10 正式入口）：提交到 Credentials provider "account"，
 *       不缓存密码、不回显账号以外的信息。
 * 作者：张磊
 * 创建日期：2026-12-02
 * 修改记录：
 * - 2026-12-02: V10 账号密码登录——新增正式登录表单，与 GitHub 一键、测试一键入口并存。
 * - 2026-12-07: V20 错误提示与校验——统一走 ERROR_TEXT 单源（区分停用与密码错），密码框空值前置校验，
 *               错误挂 id/aria-describedby/aria-invalid；登录提交与回调判据未动。
 */
"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { ERROR_TEXT } from "@/lib/error-text";

export function AccountLoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const account = String(data.get("account") ?? "").trim();
    const password = String(data.get("password") ?? "");

    if (!account || !password) {
      setError(ERROR_TEXT.LOGIN_001);
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await signIn("account", {
        account,
        password,
        callbackUrl,
        redirect: false,
      });

      if (result?.error) {
        setError(ERROR_TEXT[result.error] ?? ERROR_TEXT.LOGIN_002);
        return;
      }

      window.location.href = result?.url ?? callbackUrl;
    } catch {
      setError(ERROR_TEXT.LOGIN_002);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <label className="flex flex-col gap-1">
        <span className="ui-field-label">账号或邮箱</span>
        <input
          name="account"
          autoComplete="username"
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "account-login-error" : undefined}
          className="ui-input"
          placeholder="账号 handle 或邮箱"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="ui-field-label">密码</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="ui-input"
        />
      </label>
      {error && (
        <p id="account-login-error" role="alert" className="ui-alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="ui-btn ui-btn--primary w-full"
      >
        {pending ? "登录中…" : "账号密码登录"}
      </button>
    </form>
  );
}

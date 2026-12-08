/**
 * 文件：src/components/DevLoginForm.tsx
 * 描述：本地开发用的账号密码登录表单（仅当服务端启用 dev-admin 时渲染）
 * 作者：张磊
 * 创建日期：2026-11-13
 * 修改记录：
 * - 2026-11-13: 初始创建。GitHub OAuth 临时不可用时的本地兜底；密码不写在前端，
 *               只提交给 Credentials provider，由服务端与 DEV_LOGIN_PASSWORD 比对
 * - 2026-12-01: 加 mode="test"：测试阶段一键登录（无用户名/密码框，提交 test-admin）。
 *               默认 mode="dev" 的原表单行为与视觉一字未动。
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——输入框与按钮接入统一字段/按钮层，提交逻辑未动。
 * - 2026-12-07: V20 错误提示——失败文案走 ERROR_TEXT 单源，不再让用户"查看服务端日志"；提交逻辑未动。
 */
"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { ERROR_TEXT } from "@/lib/error-text";

type DevLoginFormProps = {
  callbackUrl: string;
  mode?: "dev" | "test";
};

export function DevLoginForm({
  callbackUrl,
  mode = "dev",
}: DevLoginFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isTest = mode === "test";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) {
      return;
    }

    const data = new FormData(event.currentTarget);
    const username = String(data.get("username") ?? "");
    const password = String(data.get("password") ?? "");

    setPending(true);
    setError(null);

    try {
      const result = await signIn(isTest ? "test-admin" : "dev-admin", {
        username,
        password,
        callbackUrl,
        redirect: false,
      });

      if (result?.error) {
        setError(isTest ? ERROR_TEXT.LOGIN_002 : ERROR_TEXT[result.error] ?? ERROR_TEXT.LOGIN_002);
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
      <p className="font-sans text-xs text-ink-soft">
        {isTest ? "测试模式 · 无需 GitHub 账号或密码" : "本地调试登录 · 仅开发环境"}
      </p>

      {!isTest && (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-sans text-xs text-ink-soft">用户名</span>
            <input
              name="username"
              defaultValue="admin"
              autoComplete="username"
              required
              className="ui-input"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-sans text-xs text-ink-soft">密码</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="ui-input"
            />
          </label>
        </>
      )}

      {error && (
        <p role="alert" className="font-sans text-xs text-ink">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="ui-btn ui-btn--primary w-full"
      >
        {pending ? "登录中…" : isTest ? "一键进入后台" : "本地登录"}
      </button>

      <p className="font-sans text-xs leading-relaxed text-ink-soft">
        {isTest
          ? "由 STUDIO_TEST_LOGIN=1 开启，仅用于本地验证；上线前请删除该环境变量。"
          : "生产构建不启用；密码由服务端 DEV_LOGIN_PASSWORD 提供。"}
      </p>
    </form>
  );
}

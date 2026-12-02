/**
 * 文件：src/lib/dev-login.ts
 * 描述：本地开发用的临时账号密码校验（纯函数）：只在非 production 且配置了 DEV_LOGIN_PASSWORD 时启用
 * 作者：张磊
 * 创建日期：2026-11-13
 * 修改记录：
 * - 2026-11-13: 初始创建。GitHub OAuth 暂时登录失败时的本地兜底；不在源码里写死口令，
 *               生产构建（NODE_ENV=production）一律不启用，避免把调试入口带上线。
 * - 2026-12-01: 负责人授权测试阶段放开后台登录，新增显式开关 isTestLoginEnabled()：
 *               STUDIO_TEST_LOGIN=1 时提供一键登录（无需 GitHub 账号与密码）。
 *               与 dev-admin 的安全边界不同——它刻意能在 production 构建下生效，
 *               仅供本地验证，正式上线前必须从 .env 删除该变量。旧 dev-admin 逻辑一字未动。
 */

/**
 * 测试模式开关：显式 STUDIO_TEST_LOGIN=1 时放开后台一键登录。
 * 刻意不看 NODE_ENV——负责人本地用 npm run start（production 构建）验证后台，
 * 只认这一个变量，避免误用非 production 判断又把入口关掉。
 * 安全边界：默认关闭；只有精确值 "1" 生效（"true"/"0"/空串都不开），
 * 且必须由 .env 显式写出。正式上线前删除该变量即完全恢复 GitHub + 白名单准入。
 */
export function isTestLoginEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (env.STUDIO_TEST_LOGIN ?? "").trim() === "1";
}

export function isDevLoginEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.NODE_ENV !== "production" &&
    typeof env.DEV_LOGIN_PASSWORD === "string" &&
    env.DEV_LOGIN_PASSWORD.length > 0
  );
}

export function verifyDevCredentials(
  username: string,
  password: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  if (!isDevLoginEnabled(env)) {
    return false;
  }

  const expectedUser =
    typeof env.DEV_LOGIN_USER === "string" && env.DEV_LOGIN_USER.trim().length > 0
      ? env.DEV_LOGIN_USER.trim()
      : "admin";

  return username === expectedUser && password === env.DEV_LOGIN_PASSWORD;
}

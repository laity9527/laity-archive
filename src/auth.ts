/**
 * 文件：src/auth.ts
 * 描述：NextAuth 配置：GitHub OAuth（V2.0 Step 4-A）+ JWT 会话（不落库），并统一后台会话的判定入口
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建
 * - 2026-10-30: I012-B 加 pages.signIn / pages.error 指向自建 /login，替换 NextAuth 默认页
 * - 2026-11-04: 按我点名"先取消 github 登录"：GitHub OAuth 与账号 ID 白名单换成 ADMIN_PASSWORD 口令登录
 * - 2026-11-04: 会话里带出 isAdmin 并加 requireAdminSession()，让守卫层与动作层用同一判据；
 *               authorize 加进程内登录节流（应用被直接暴露时的兜底，生产第一道在 nginx limit_req）
 * - 2026-11-04: 加配置体检（I050）：ADMIN_PASSWORD 缺失/短于 12 位、NEXTAUTH_SECRET 缺失/短于 32 位时，
 *               每进程往服务器日志写一条不含值的提示——否则本机漏配只有一个笼统的 401，
 *               排查的人会先去怀疑自己的口令抄错了
 * - 2026-11-04: 会话寿命显式设为 12 小时（v4 默认 30 天），D25：单口令后台的唯一吊销手段
 * - 2026-11-09: V2.0 Step 4-A：换回 GitHub OAuth——Credentials 单口令与 admin-password 节流一并退役；
 *               认领/建号跑在首次登录的 jwt 回调里（v4 的 authorize 是 provider 配置项、不属于 AuthOptions），
 *               按 githubId → handle → 新建 认领旧账号（zhanglei 保留其 12 篇日志）或建新号；
 *               jwt 载荷带 userId（4-B 数据归属用）与 isAdmin（/admin 准入，4-B 改个人控制台后退役）；
 *               配置体检收窄到 NEXTAUTH_SECRET；登录节流由 nginx limit_req（callback 端点）承担
 * - 2026-11-09: V2.0 Step 4-B：/admin 改个人控制台——requireAdminSession 改判 userId 存在性并返回
 *               带 userId 的会话类型；isAdmin 不再进 jwt 与会话（库字段保留，准入不再读它）
 * - 2026-11-09: 修登录回调认领静默跳过：v4 的 jwt 回调里 user 是归一化对象（无 login），
 *               GitHub 原始资料在独立的 profile 参数；认领逻辑改读 profile 并加 try/catch 落日志；
 *               issuer 显式钉住（4.24.15 默认值同此，RFC 9207 的 iss 校验依赖它）
 * - 2026-11-10: V2.0 Step 5 Commit 1：jwt 回调截获 account.access_token，encryptToken 加密后
 *               随认领/建号落库（新建即带 githubId，不再等二次登录补绑）；token 不进 JWT/session
 * - 2026-11-10: Step 5 修复轮：authorization.params.scope 补 public_repo（默认只有 read:user user:email，
 *               读 commits 接口全部 404）；用户需重新登录一次以获得新 scope
 * - 2026-11-13: 临时本地调试登录：仅在非 production 且 DEV_LOGIN_PASSWORD 存在时注册 Credentials
 *               provider（用户名默认 admin，可 DEV_LOGIN_USER 覆盖）；不在源码里写死口令，生产不注册
 * - 2026-11-24: 权限收口 P1：JWT/session 携带 githubHandle，requireAdminSession 统一按
 *               STUDIO_GITHUB_ALLOWLIST 校验；白名单外登录用户不再进入后台
 * - 2026-12-01: 负责人授权测试阶段放开后台：STUDIO_TEST_LOGIN=1 时额外注册 test-admin
 *               Credentials provider，一键登录到白名单首个账号，无需 GitHub 账号与密码。
 *               GitHub provider、白名单纯函数与既有 dev-admin 边界均未改动；删掉开关即恢复原状。
 * - 2026-12-08: V21 会话滑动续期——session.updateAge=1h，JWT 策略下活跃用户每次取会话时若距上次
 *               刷新超过 1h 则重签 token 并顺延 expires；maxAge=12h 是单次会话有效期（闲置 12h 过期），
 *               活跃使用可无限续期。换 NEXTAUTH_SECRET 仍是即时吊销手段。准入判据未动。
 * - 2026-12-08: V24 权限收口——requireAdminSession 增可选 permission 参数，判据仍取 hasPermission；
 *               无权限统一跳 /admin?denied=1；未传参的只读页面与登录判定行为完全不变。
 * - 2026-12-08: T11 拒绝事件写审计——统一入口的权限拒绝分支在 redirect 前写一条 permission.denied；
 *               判据、跳转地址与未授权返回 null 的行为均未动。
 */
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { redirect } from "next/navigation";
import CredentialsProvider from "next-auth/providers/credentials";
import GitHubProvider from "next-auth/providers/github";
import { hasAdminAccess } from "@/lib/admin-access";
import { db } from "@/lib/db";
import {
  isDevLoginEnabled,
  isTestLoginEnabled,
  verifyDevCredentials,
} from "@/lib/dev-login";
import {
  clearLoginFailures,
  isLoginLocked,
  recordLoginFailure,
} from "@/lib/login-throttle";
import { hasPermission, normalizeRole, permissionsForRole, type Permission } from "@/lib/permissions";
import { recordPermissionDenial } from "@/lib/permission-audit";
import { verifyPassword } from "@/lib/password";
import { encryptToken } from "@/lib/token-crypto";

// 配置体检每个进程只做一次：只报"哪一项不合格"，不回显任何值
let advised = false;

function adviseConfiguration() {
  if (advised) {
    return;
  }

  advised = true;

  const secret = (process.env.NEXTAUTH_SECRET ?? "").trim();

  if (!secret) {
    console.warn(
      "[auth] 配置体检：NEXTAUTH_SECRET 未配置，v4 每次启动随机生成、重启即全员失效（本条不含任何值）",
    );
  } else if (secret.length < 32) {
    console.warn("[auth] 配置体检：NEXTAUTH_SECRET 短于 32 位（本条不含任何值）");
  }
}

const providers: NextAuthOptions["providers"] = [
  GitHubProvider({
    // v4 类型要求 string，未配置时回落空串——OAuth 握手会在运行期失败并把错露出来
    clientId: process.env.GITHUB_ID ?? "",
    clientSecret: process.env.GITHUB_SECRET ?? "",
    // RFC 9207：GitHub 回调带 iss 参数，openid-client 会与 issuer 比对；
    // 4.24.15 的内置默认值即此，显式钉住防漂移（缺了它 iss 校验抛 TypeError）
    issuer: "https://github.com/login/oauth",
    // Step 5 修复：补 public_repo scope——默认只有 read:user user:email，
    // 读 commits 接口全部 404。public_repo 足以读公开仓库所有数据，不需要完整 repo 权限
    authorization: {
      params: { scope: "read:user user:email public_repo" },
    },
  }),
];

// V10 正式账号密码登录：与 GitHub provider 并存，凭据来自后台「账号与权限」创建的 User 行。
// 限速按账号键在进程内兜底，生产第一道仍是 nginx；成功即清零失败计数。
providers.push(
  CredentialsProvider({
    id: "account",
    name: "账号密码",
    credentials: {
      account: { label: "账号或邮箱", type: "text" },
      password: { label: "密码", type: "password" },
    },
    async authorize(credentials) {
      const account =
        typeof credentials?.account === "string" ? credentials.account.trim() : "";
      const password =
        typeof credentials?.password === "string" ? credentials.password : "";
      if (!account || !password) return null;
      if (isLoginLocked(account)) return null;

      const user = await db.user.findFirst({
        where: { OR: [{ handle: account }, { email: account }] },
        select: {
          id: true,
          name: true,
          email: true,
          handle: true,
          passwordHash: true,
          active: true,
        },
      });

      if (!user || user.active === false || !verifyPassword(password, user.passwordHash)) {
        recordLoginFailure(account);
        return null;
      }

      clearLoginFailures(account);
      return {
        id: user.id,
        name: user.name ?? user.handle,
        email: user.email ?? "",
      };
    },
  }),
);

// 临时调试入口：生产环境不注册；密码不在源码里，必须由 .env 的 DEV_LOGIN_PASSWORD 提供。
// 登录后仍落到真实的 zhanglei 账号，后台读写与 GitHub 登录同一条 userId 隔离链路。
if (isDevLoginEnabled()) {
  providers.push(
    CredentialsProvider({
      id: "dev-admin",
      name: "本地调试登录",
      credentials: {
        username: { label: "用户名", type: "text" },
        password: { label: "密码", type: "password" },
      },
      async authorize(credentials) {
        const username =
          typeof credentials?.username === "string" ? credentials.username : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";

        if (!verifyDevCredentials(username, password)) {
          return null;
        }

        const handle =
          (process.env.DEV_LOGIN_HANDLE ?? "zhanglei").trim() || "zhanglei";
        const admin = await db.user.findFirst({
          where: { handle },
          select: { id: true, name: true, email: true },
        });

        if (!admin) {
          return null;
        }

        return {
          id: admin.id,
          name: admin.name ?? "本地调试",
          email: admin.email ?? "dev@local",
        };
      },
    }),
  );
}

// 测试阶段一键登录（2026-12-01 负责人授权）：只由 STUDIO_TEST_LOGIN=1 显式开启。
// 与 dev-admin 不同，它刻意能在 production 构建下生效——负责人本地用 npm run start 验证。
// 落到真实用户（白名单首个 handle，DEV_LOGIN_HANDLE 可覆盖），与 GitHub 登录共用同一条
// userId 隔离链路；GitHub provider 与 STUDIO_GITHUB_ALLOWLIST 判定一字未改，删掉开关即恢复原状。
if (isTestLoginEnabled()) {
  providers.push(
    CredentialsProvider({
      id: "test-admin",
      name: "测试一键登录",
      credentials: {},
      async authorize() {
        const allowlist = (process.env.STUDIO_GITHUB_ALLOWLIST ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        const handle =
          (process.env.DEV_LOGIN_HANDLE ?? allowlist[0] ?? "zhanglei").trim() ||
          "zhanglei";

        const admin = await db.user.findFirst({
          where: { handle },
          select: { id: true, name: true, email: true },
        });

        if (!admin) {
          return null;
        }

        return {
          id: admin.id,
          name: admin.name ?? "测试管理员",
          email: admin.email ?? "test@local",
        };
      },
    }),
  );
}

export const authOptions: NextAuthOptions = {
  // 登录页、错误页与退出页都指向自建页：默认页带圆角与浅色主题且是英文，与视觉铁律不符（I012-B / D23）
  // pages.signOut 管的是"直接访问 /api/auth/signout"这条 UI 之外的路径——按钮本身已改走 signOut()
  pages: { signIn: "/login", signOut: "/login", error: "/login" },
  providers,
  // 会话寿命从 v4 默认的 30 天收到 12 小时：换 NEXTAUTH_SECRET 仍是唯一的即时吊销手段。
  // V21 滑动续期：updateAge 让活跃用户每次取会话时重签 token 并顺延 expires（最快每 1h 一次）；
  // maxAge=12h 仍是单次会话有效期，闲置超过 12h 必须重新登录；即时吊销靠换 NEXTAUTH_SECRET。
  session: { strategy: "jwt", maxAge: 12 * 60 * 60, updateAge: 60 * 60 },
  callbacks: {
    // 认领/建号跑在首次登录的 jwt 回调里（v4 的 authorize 是 provider 配置项、不属于 AuthOptions；
    // 后续刷新只带 token——这段逻辑天然只在首次登录执行一次）：
    // 先按 githubId 查（已认领的账号），再按 handle 查（无 githubId 的旧账号），查不到才新建；
    // 查到了但缺 githubId 则当场绑定（幂等）。
    // 注意：user 是 provider.profile() 归一化后的 {id,name,email,image}，没有 login；
    // GitHub 原始资料（含 login）在独立的 profile 参数里——读错对象会让认领静默跳过
    async jwt({ token, user, account, profile }) {
      // dev-admin / test-admin 都在 authorize 里解析到真实账号；直接复用其 id 作为数据归属。
      // githubHandle 取真实 User.handle，仍要过 STUDIO_GITHUB_ALLOWLIST 准入——白名单判定未绕过。
      if (
        user &&
        (account?.provider === "dev-admin" ||
          account?.provider === "test-admin" ||
          account?.provider === "account")
      ) {
        const identity = await db.user.findUnique({
          where: { id: user.id },
          select: { handle: true, role: true, active: true },
        });
        token.userId = user.id;
        token.githubHandle = identity?.handle ?? "";
        token.authMethod = account?.provider === "test-admin" ? "test" : "password";
        token.role = normalizeRole(identity?.role);
        token.active = identity?.active !== false;
        return token;
      }

      if (user && account?.provider === "github") {
        adviseConfiguration();

        const gh = profile as unknown as {
          id: number;
          login: string;
          email?: string | null;
          name?: string | null;
        };

        if (gh?.id && gh?.login) {
          try {
            const githubId = String(gh.id);
            // Step 5：截获 access_token 加密落库（v4 把 tokens 展开进 account）。
            // ENCRYPTION_KEY 缺失时 encryptToken 抛错，整条认领失败走 error=Callback——
            // 配置缺失宁可登录不了，也不静默发一个没有同步能力的会话
            const accessToken =
              typeof account.access_token === "string" ? account.access_token : "";
            const encryptedToken = accessToken ? encryptToken(accessToken) : null;

            // V10：已用账号密码登录时再点 GitHub，是「绑定 GitHub」而不是换账号登录——
            // 把 githubId 与 token 写回当前 userId，保持会话身份与 authMethod 不变。
            if (typeof token.userId === "string" && token.authMethod === "password") {
              const bound = await db.user.update({
                where: { id: token.userId },
                data: {
                  githubId,
                  ...(encryptedToken ? { githubAccessToken: encryptedToken } : {}),
                },
                select: { role: true, active: true },
              });
              token.githubHandle = gh.login;
              token.role = normalizeRole(bound.role);
              token.active = bound.active !== false;
              return token;
            }

            let found = await db.user.findFirst({ where: { githubId } });

            if (!found) {
              found = await db.user.findFirst({ where: { handle: gh.login } });
            }

            let row = found;

            if (!row) {
              row = await db.user.create({
                data: {
                  handle: gh.login,
                  githubId,
                  email: gh.email ?? null,
                  name: gh.name ?? null,
                  githubAccessToken: encryptedToken,
                },
              });
            } else if (!row.githubId || encryptedToken) {
              // 缺 githubId 要绑定；带了新 token 要刷新（GitHub 每次授权可能换发）
              row = await db.user.update({
                where: { id: row.id },
                data: {
                  ...(!row.githubId ? { githubId } : {}),
                  ...(encryptedToken ? { githubAccessToken: encryptedToken } : {}),
                },
              });
            }

            token.userId = row.id;
            token.githubHandle = gh.login;
            // 已设密码的账号属于后台发放的正式账号，GitHub 登录按角色判据放行；
            // 仅 GitHub 来源的存量账号仍走白名单判据。
            token.authMethod = row.passwordHash ? "password" : "github";
            token.role = normalizeRole(row.role);
            token.active = row.active !== false;
          } catch (error) {
            // 落日志后原样上抛：让 NextAuth 走 error=Callback，而不是静默发一个没有 userId 的会话
            console.error("[auth] GitHub 认领/建号失败：", error);
            throw error;
          }
        } else {
          console.error("[auth] GitHub 回调缺少 profile.id/login，认领未执行（本条不含凭据）");
        }
      }

      return token;
    },
    // 把同一个 userId 与 GitHub handle 带到会话对象上，后台准入才能统一按白名单判定
    session({ session, token }) {
      const role = normalizeRole(token.role);
      Object.assign(session, {
        userId: token.userId,
        githubHandle: token.githubHandle,
        authMethod: token.authMethod ?? "github",
        role,
        permissions: permissionsForRole(role),
        active: token.active !== false,
      });

      return session;
    },
  },
};

// 写动作与后台布局唯一该用的会话判定：V5 白名单单管理员模型，
// userId 证明已登录，githubHandle 必须命中 STUDIO_GITHUB_ALLOWLIST 才放行
export type ConsoleSession = Session & {
  userId: string;
  githubHandle: string;
  authMethod: "github" | "password" | "test";
  role: string;
  permissions: readonly string[];
  active: boolean;
};

export async function requireAdminSession(
  permission?: Permission,
): Promise<ConsoleSession | null> {
  const session = await getServerSession(authOptions);

  if (!session) {
    return null;
  }

  const identity = session as Session & {
    userId?: unknown;
    githubHandle?: unknown;
  };

  if (!hasAdminAccess(identity)) {
    return null;
  }

  const consoleSession = identity as ConsoleSession;

  // 权限门禁与会话判定同源：传 permission 时无权限直接跳 denied，
  // 调用方无需各自写 if (!hasPermission(...))，杜绝"页面挡住、动作没挡"的断层。
  if (permission && !hasPermission(consoleSession.role, permission)) {
    await recordPermissionDenial(consoleSession, permission, "session");
    redirect("/admin?denied=1");
  }

  return consoleSession;
}

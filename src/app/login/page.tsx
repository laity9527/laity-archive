/**
 * 文件：src/app/login/page.tsx
 * 描述：后台登录页：左侧产品说明与品牌，右侧登录操作；承接 NextAuth 回跳的 error 码与白名单拒绝提示。
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: I012-B 创建，替换 NextAuth 默认登录页；callbackUrl 只接受本站相对路径，防开放重定向
 * - 2026-11-02: pickParam 与错误文案表改由 src/lib 提供
 * - 2026-11-04: 说明文案从"GitHub 授权 + 白名单"改为后台口令，不写出环境变量名
 * - 2026-11-04: 已登录判定改走 requireAdminSession：只把"带管理员标记的会话"跳进后台
 * - 2026-11-04: 读会话前先 await connection()：预渲染里 NextAuth 会生成 csrf cookie，Cache Components 判为不稳定值
 * - 2026-11-04: safeCallbackUrl 搬到 src/lib/forms.ts 并补上反斜杠判定（D26）
 * - 2026-11-04: 错误横幅补 role="alert"、<main> 补 id="main"（D27）
 * - 2026-11-04: 删掉第二次 await connection()（I059）
 * - 2026-11-09: V2.0 Step 4-A：口令登录换回 GitHub OAuth 一键
 * - 2026-11-13: 显著升级 B3：单列居中改左右分栏（说明 + 登录卡），补「访客无需登录」与品牌收口
 * - 2026-11-13: 临时本地调试登录：仅当服务端启用 dev-admin（非 production + DEV_LOGIN_PASSWORD）时渲染账号密码表单
 * - 2026-11-24: 权限收口 P4：文案改为白名单准入，Proxy 的 denied=1 显示无权限提示
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 * - 2026-12-01: 负责人授权测试阶段放开后台：STUDIO_TEST_LOGIN=1 时右栏改一键登录，GitHub 按钮不渲染
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——登录页改编辑部式双栏 + 操作面板；
 *               回调校验、会话判定、错误文案与登录 provider 一字未动。
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-07: V20 登录流程——测试一键模式下隐藏 GitHub 区块与不一致文案；回调校验与 provider 未动。
*/
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AccountLoginForm } from "@/components/AccountLoginForm";
import { DevLoginForm } from "@/components/DevLoginForm";
import { SignInButton } from "@/components/SignInButton";
import { requireAdminSession } from "@/auth";
import { isDevLoginEnabled, isTestLoginEnabled } from "@/lib/dev-login";
import { ERROR_TEXT } from "@/lib/error-text";
import { pickParam, safeCallbackUrl } from "@/lib/forms";

export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await connection();

  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(pickParam(params.callbackUrl));
  const errorCode = pickParam(params.error);
  const denied = pickParam(params.denied) === "1";

  const session = await requireAdminSession();

  if (session) {
    redirect(callbackUrl);
  }

  const devLoginEnabled = isDevLoginEnabled();
  const testLoginEnabled = isTestLoginEnabled();

  return (
    <main
      id="main"
      className="mx-auto flex min-h-screen max-w-[1100px] flex-col justify-center px-6 py-14"
    >
      <div className="ui-panel grid overflow-hidden md:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="p-8 md:p-12">
          <Link href="/" className="ui-link">← 返回前台</Link>

          <p className="ui-kicker mt-10">ADMINISTRATION · 档案工作台</p>
          <h1 className="ui-display ui-display--compact mt-4">
            后台是写档案的地方。
            <span className="mt-3 block font-sans text-lg font-normal leading-snug text-ink-soft">
              不是另一个网站。
            </span>
          </h1>
          <p className="ui-lede mt-6">
            登录后可以新建项目与实践、从 GitHub 拉取提交草稿、导出全部数据。访客不需要账号，前台的实践与项目档案直接可读。
          </p>

          <dl className="mt-10 grid gap-3 border-t border-line pt-6 sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <dt aria-hidden className="text-brown">◆</dt>
              <dd className="font-sans text-xs text-ink-soft">项目档案</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt aria-hidden className="text-brown">◆</dt>
              <dd className="font-sans text-xs text-ink-soft">工程实践</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt aria-hidden className="text-brown">◆</dt>
              <dd className="font-sans text-xs text-ink-soft">存证与导出</dd>
            </div>
          </dl>

          <p className="ui-kicker mt-10">LAITY ARCHIVE</p>
          <p className="mt-2 font-sans text-xs leading-relaxed text-ink-soft">
            {testLoginEnabled
              ? "测试模式已开启，右栏一键按钮可直接进入后台；上线前请删除 STUDIO_TEST_LOGIN 环境变量。"
              : "后台账号由站主在「账号与权限」发放；账号密码与 GitHub 绑定均可登录。"}
          </p>
        </section>

        <section className="flex flex-col justify-center border-t border-line bg-surface-sunken p-8 md:border-l md:border-t-0">
          <p className="ui-panel-title">后台登录</p>
          <p className="mt-2 font-sans text-xs text-ink-soft">
            {testLoginEnabled ? "测试模式：一键进入后台" : "支持账号密码与 GitHub 登录"}
          </p>

          {denied ? (
            <p role="alert" className="ui-alert mt-5">
              当前 GitHub 账号不在后台白名单中，无法进入后台。如需管理档案，请联系站主调整白名单。
            </p>
          ) : errorCode ? (
            <p role="alert" className="ui-alert mt-5">
              {ERROR_TEXT[errorCode] ?? ERROR_TEXT.Default}
            </p>
          ) : null}

          <div className="mt-6 font-sans text-xs text-ink-soft">账号密码登录</div>
          <div className="mt-2">
            <AccountLoginForm callbackUrl={callbackUrl} />
          </div>

          {!testLoginEnabled && <div className="mt-6 border-t border-line pt-5">
            <SignInButton callbackUrl={callbackUrl} />
            <p className="mt-3 font-sans text-xs leading-relaxed text-ink-soft">
              已绑定 GitHub 的账号可一键登录；未绑定账号的 GitHub 登录仍受白名单限制。
            </p>
          </div>}

          {testLoginEnabled && (
            <div className="mt-6 border-t border-line pt-5">
              <DevLoginForm callbackUrl={callbackUrl} mode="test" />
            </div>
          )}

          {devLoginEnabled && !testLoginEnabled && (
            <div className="mt-6 border-t border-line pt-5">
              <DevLoginForm callbackUrl={callbackUrl} />
            </div>
          )}

          <p className="mt-6 border-t border-line pt-4 font-sans text-xs leading-relaxed text-ink-soft">
            登录后回到你刚才想去的页面。无账号？前台内容无需登录。
          </p>
        </section>
      </div>

      <p className="mt-6 text-center font-mono text-xs tracking-[0.18em] text-ink-soft">
        © 2026 LAITY
      </p>
    </main>
  );
}

/**
 * 文件：src/app/admin/layout.tsx
 * 描述：后台外壳：登录校验（Proxy 之外的第二道）、地标与跳转链接、导航与退出入口
 * 作者：张磊
 * 创建日期：2026-10-30
 * 修改记录：
 * - 2026-10-30: 初始创建
 * - 2026-10-30: 第二道守卫的跳转目标改为自建 /login?callbackUrl=%2Fadmin（I012-B）
 * - 2026-11-02: 更正 instant 注释：false 是退出即时导航校验，不是把路由改成动态
 * - 2026-11-04: 会话判定换 requireAdminSession（与守卫层同一判据）；内容容器改成 main#main 并补"跳到正文"——
 *               后台此前没有地标，键盘用户要 Tab 过整条导航才碰到正文
 * - 2026-11-04: 退出从 <a href="/api/auth/signout"> 换成 SignOutButton：那张框架确认页是全站唯一的英文界面，
 *               样式也是 I012-B 当年替掉的默认卡片（源码 next-auth/core/pages/signout.js 里的 "Are you sure…"）
 * - 2026-11-13: 修标题重复——元信息原为「后台 · Laity 项目档案库」，叠上根布局的模板后输出两次站名；
 *               改回「后台」，由模板补一次站名
 * - 2026-11-13: Phase C 后台外壳——深墨侧栏（AdminNav）+ 右侧内容区，导航从横排改为侧栏，
 *               登录校验仍走 requireAdminSession；移动端侧栏变顶部横滚，不引入抽屉/图标库
 * - 2026-11-16: B1-b 挂 Toast（Suspense 包裹，useSearchParams 需要边界）：操作回执从「页内横幅 + URL 参数」
 *               改为右下角浮层，成功 4.5s 自动收起并清查询串，错误保持到手动关闭
 * - 2026-11-20: a11y 二期 L4：main 容器加 tabIndex={-1}，供 Toast 关闭后程序化交还焦点
 * - 2026-12-01: 授权重构前后台视觉/菜单/排版/操作——加控制台顶栏与快捷入口，内容区改面板化底色；
 *               会话判定、跳转链接与 Toast 逻辑未动。
 * - 2026-12-04: V16 顶栏专业化——内联顶栏抽为 AdminTopbar（面包屑/搜索/主题/账户四区），
 *               挂载后台 ⌘K 命令面板；会话判定、跳转链接与 Toast 逻辑未动。
 * - 2026-12-08: V24 权限收口——命令面板接收会话权限以过滤无权入口；布局鉴权与 Toast 未动。
 * - 2026-12-08: 批次2 步骤①——复用 getAdminOverview 的 draftCount 下传侧栏徽标；顶栏接收权限
 *               以过滤「新建」下拉；内容区 max 1200→1440。鉴权、Toast 与滚动模型未动。
 * - 2026-12-10: V42 / D02——同一 draftCount 一并传顶栏铃铛（同一请求结果，零新增查询）；鉴权与 Toast 未动。
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/auth";
import { getAdminOverview } from "@/lib/projects";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { AdminCommandPalette } from "@/components/admin/AdminCommandPalette";
import { Toast } from "@/components/admin/Toast";

// 后台读会话与数据库，导航进来必然阻塞。instant = false 只用于退出即时导航校验；
// 它是本路由里最高的 instant 配置，因此同时豁免"静态壳非空"校验，并不改变渲染方式
export const instant = false;

export const metadata: Metadata = {
  title: "后台",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // 先声明请求期渲染，再读会话：预渲染里 NextAuth 会生成 csrf cookie，
  // Cache Components 判为不稳定值（blocking-prerender-random）。
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin");
  }

  const userName = session.user?.name ?? "已登录";
  // 草稿数复用概览页同一聚合入口（不另写查询链路）；该函数内部并行取多项统计，
  // 布局每次进入后台都会执行一次——个人站量小可接受，若日后变慢应拆出轻量 count 再评估
  const { draftCount } = await getAdminOverview(session.userId);

  return (
    <div className="min-h-screen bg-surface md:flex">
      <AdminNav userName={userName} permissions={session.permissions} draftCount={draftCount} />
      <div className="min-w-0 flex-1">
        <AdminTopbar userName={userName} permissions={session.permissions} draftCount={draftCount} />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-[1440px] px-5 py-8 md:px-8 md:py-10"
        >
          {children}
        </main>
      </div>
      <AdminCommandPalette permissions={session.permissions} />
      <Suspense fallback={null}>
        <Toast />
      </Suspense>
    </div>
  );
}

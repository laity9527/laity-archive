/**
 * 文件：src/app/admin/health/page.tsx
 * 描述：后台「运行状态」只读健康面板——数据库、AI、GitHub 集成、站点配置、运行环境；
 *       只显示就绪/未配置与脱敏信息，不输出连接串、密钥或任何内部值。
 * 作者：张磊
 * 创建日期：2026-12-04
 * 修改记录：
 * - 2026-12-04: 初始创建（V15 后台扩展），登记折走段 ③。
 * - 2026-12-08: 批次5 步骤②——「配置 AI 接口」按 settings:write 隐藏（指向整页守卫页），「账号设置」保留；只读健康检查未动。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { db } from "@/lib/db";
import { getAiSettingsView } from "@/lib/ai-settings";
import { SITE_CONFIG_ID } from "@/lib/site-config-data";

export const metadata: Metadata = { title: "运行状态", robots: { index: false, follow: false } };
export const instant = false;

type Check = { label: string; ok: boolean; note: string };

export default async function AdminHealthPage() {
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Fhealth");

  const canSettingsWrite = session.permissions.includes("settings:write");

  // 各项独立兜底：任一探测失败不影响整页渲染，最坏显示"不可用"，不外泄连接串与主机信息
  let dbOk = false;
  let counts: { projects: number; logs: number; users: number } | null = null;
  try {
    await db.$queryRaw`SELECT 1`;
    const [projects, logs, users] = await Promise.all([
      db.project.count(), db.trace.count(), db.user.count(),
    ]);
    dbOk = true;
    counts = { projects, logs, users };
  } catch { /* 连接失败时保持默认 */ }

  const ai = await getAiSettingsView();
  const hasEncryptionKey = /^[0-9a-fA-F]{64}$/.test(process.env.ENCRYPTION_KEY ?? "");
  const sourceLabel = ai.source === "database" ? "后台配置" : "环境变量";

  const checks: Check[] = [
    { label: "数据库", ok: dbOk,
      note: dbOk && counts
        ? `连接正常 · ${counts.projects} 个项目 / ${counts.logs} 条实践 / ${counts.users} 个账号`
        : "连接失败或未配置，请检查 DATABASE_URL 与数据库服务" },
    { label: "AI 模型接口", ok: ai.hasKey,
      note: ai.hasKey ? `已就绪 · 来源：${sourceLabel} · 模型 ${ai.modelName}` : "未配置密钥，AI 帮写不可用" },
    { label: "密钥加密", ok: hasEncryptionKey,
      note: hasEncryptionKey ? "ENCRYPTION_KEY 已配置，令牌与密钥加密存储" : "ENCRYPTION_KEY 缺失或格式不对" },
    { label: "GitHub 集成", ok: Boolean(session.githubHandle),
      note: session.githubHandle ? `当前账号已绑定（${session.githubHandle}）` : "当前账号未绑定 GitHub" },
    { label: "站点配置", ok: true, note: `单例行 ${SITE_CONFIG_ID} · 前台标识/外观由此驱动` },
  ];
  const allOk = checks.every((c) => c.ok);

  return (
    <>
      <AdminPageHeader
        domain="SYSTEM · 运维" title="运行状态"
        description="各集成项与依赖的只读快照，用于快速判断哪一处需要配置。所有敏感值均已隐藏。"
        actions={<Link href="/admin" className="ui-btn ui-btn--quiet">返回概览</Link>}
      />

      <section className="ui-panel mt-8 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="ui-panel-title">健康检查</p>
            <p className="mt-2 font-sans text-xs text-ink-soft">
              绿色表示就绪，棕色表示需要配置；本页不修改任何状态。
            </p>
          </div>
          <span className={`ui-chip ${allOk ? "ui-chip--accent" : ""}`}>
            {allOk ? "全部就绪" : `${checks.filter((c) => !c.ok).length} 项待处理`}
          </span>
        </div>
        <ul className="mt-6 grid gap-3">
          {checks.map((check) => (
            <li key={check.label} className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3 last:border-b-0">
              <div className="min-w-0">
                <p className="font-sans text-sm text-ink">{check.label}</p>
                <p className="mt-1 font-sans text-xs leading-relaxed text-ink-soft">{check.note}</p>
              </div>
              <span className={`ui-chip ${check.ok ? "ui-chip--accent" : ""}`}>
                {check.ok ? "就绪" : "待处理"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="ui-panel mt-6 p-5">
        <p className="ui-panel-title">运行环境</p>
        <dl className="ui-form-grid mt-5 max-w-[680px]">
          <div><dt className="font-sans text-xs text-ink-soft">Node 版本</dt>
            <dd className="mt-1 font-mono text-xs text-ink">{process.version}</dd></div>
          <div><dt className="font-sans text-xs text-ink-soft">运行环境</dt>
            <dd className="mt-1 font-sans text-xs text-ink">{process.env.NODE_ENV === "production" ? "生产" : "开发"}</dd></div>
          <div><dt className="font-sans text-xs text-ink-soft">服务器时间（UTC）</dt>
            <dd className="mt-1 font-mono text-xs text-ink">{new Date().toISOString().slice(0, 16).replace("T", " ")}</dd></div>
        </dl>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/admin/ai-settings" className="ui-btn ui-btn--primary" hidden={!canSettingsWrite}>配置 AI 接口</Link>
        <Link href="/admin/account" className="ui-btn">账号设置</Link>
      </div>
    </>
  );
}

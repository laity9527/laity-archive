/**
 * 文件：src/app/admin/logs/import/page.tsx
 * 描述：导入 Markdown：读本地文件→预填标题/slug/正文→保存为草稿（不发布、不覆盖）
 * 作者：张磊
 * 创建日期：2026-11-16
 * 修改记录：
 * - 2026-11-16: 初始创建（评审 G10）。与「新建日志」的区别：新建是空白编辑器，
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
 *               导入面向“已经写好的 .md 文件”。冲突只做“跳过”，不做覆盖——
 *               覆盖是破坏性动作，先让作者在编辑页看到差异再决定
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-08: V21 视觉一致性——页头接入 AdminPageHeader，英文 kicker 改中文；导入逻辑未动。
 * - 2026-12-08: V24 权限收口——导入页需 content:write；导入逻辑未动。
 * - 2026-12-09: V35 坏链修复——空态「新建项目 →」指向不存在的 /admin/projects/new，改指
 *               /admin/projects#project-form 锚点（项目表单实际所在）；导入逻辑未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { MarkdownImportFields } from "@/components/admin/MarkdownImportFields";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { requireAdminSession } from "@/auth";
import { errorTextOf } from "@/lib/error-text";
import { pickParam } from "@/lib/forms";
import { listProjects } from "@/lib/projects";

export const metadata: Metadata = {
  title: "导入 Markdown",
  robots: { index: false, follow: false },
};

// 本页读会话与项目列表，导航进来必然阻塞。instant = false 只用于退出即时导航校验
export const instant = false;

type ImportPageProps = {
  searchParams: Promise<{ error?: string | string[]; field?: string | string[] }>;
};

export default async function ImportLogPage({ searchParams }: ImportPageProps) {
  const params = await searchParams;
  const errorCode = pickParam(params.error);
  const errorField = pickParam(params.field);
  await connection();
  const session = await requireAdminSession("content:write");

  if (!session) {
    redirect("/login?callbackUrl=%2Fadmin%2Flogs%2Fimport");
  }

  const projects = await listProjects(session.userId);
  const today = new Date().toISOString().slice(0, 10);
  const errorText =
    errorCode === "LOG_001"
      ? "slug 已存在，未导入（不会覆盖已有日志）。改一个 slug，或去编辑已有那条。"
      : errorCode
        ? errorTextOf(errorCode, "log", errorField)
        : null;

  return (
    <>
      <AdminPageHeader
        domain="PRACTICE · 工程实践" title="导入 Markdown"
        description="读入一个 .md 文件，首个 # 标题作为标题并移出正文；保存后进编辑页补齐信息。"
        actions={<Link href="/admin/logs" className="ui-action">← 实践列表</Link>}
      />

      <p className="mt-4 max-w-[640px] font-sans text-xs leading-relaxed text-ink-soft">
        读入一个 <code className="font-mono">.md</code> 文件：首个{" "}
        <code className="font-mono"># 标题</code> 作为标题并移出正文，英文文件名推导 slug；
        保存后进编辑页补齐标签与时间，确认无误再发布。
      </p>

      {errorText && (
        <p
          role="alert"
          className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink"
        >
          {errorText}
        </p>
      )}

      {projects.length === 0 ? (
        <p className="mt-8 border-t border-ink py-6 font-sans text-xs text-ink-soft">
          还没有项目，导入需要先选一个归属项目。
          <Link
            href="/admin/projects#project-form"
            className="ml-2 border-b border-ink text-ink"
          >
            新建项目 →
          </Link>
        </p>
      ) : (
        <MarkdownImportFields
          projects={projects.map((project) => ({
            id: project.id,
            name: project.name,
          }))}
          today={today}
        />
      )}
    </>
  );
}

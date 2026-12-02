/**
 * 文件：src/app/admin/topics/page.tsx
 * 描述：后台主题管理：列表（含关联日志数）、新建、改名/描述/排序、删除（有关联日志拒绝）
 * 作者：张磊
 * 创建日期：2026-11-18
 * 修改记录：
 * - 2026-11-18: 初始创建（V5 Phase 1 任务 7）。排序用 sortOrder 整数表单项；删除前必须勾选确认，
 *               有关联日志时由服务端拒绝（TOPIC_003）
 * - 2026-11-20: a11y 二期 L3：确认复选框补 aria-label（带上条目主题名，满足 Label in Name）
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-02: V10 后台可用性——标题区新增可折叠「这是什么 · 怎么用？」说明面板；业务逻辑与路由未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { getAdminTopic, listAdminTopics } from "@/lib/topic-admin";
import { deleteTopicAction, saveTopicAction } from "@/app/admin/topic-actions";

import { AdminHelp } from "@/components/admin/AdminHelp";

export const metadata: Metadata = {
  title: "主题",
  robots: { index: false, follow: false },
};

export const instant = false;

type Props = {
  searchParams: Promise<{
    id?: string | string[];
    error?: string | string[];
    saved?: string | string[];
    deleted?: string | string[];
  }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const ERROR_TEXT: Record<string, string> = {
  TOPIC_001: "主题标识冲突，换一个名称。",
  TOPIC_002: "名称必填且不超过 40 字，描述不超过 120 字，排序必须是整数。",
  TOPIC_003: "该主题仍关联着工程实践，先解绑再删除。",
  TOPIC_004: "主题不存在，或删除前未勾选确认。",
};

export default async function AdminTopicsPage({ searchParams }: Props) {
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Ftopics");

  const id = pick(query.id);
  const [list, editing] = await Promise.all([
    listAdminTopics(),
    id ? getAdminTopic(id) : Promise.resolve(null),
  ]);
  const error = pick(query.error);
  const saved = pick(query.saved);
  const deleted = pick(query.deleted);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="font-sans text-xs text-ink-soft">主题 · 共 {list.length} 个</p>
          <h1 className="mt-2 text-3xl font-medium tracking-tight">主题</h1>
        </div>
        <Link href="/admin" className="border-b border-ink font-sans text-xs text-ink">
          ← 概览
        </Link>
      </div>

      <AdminHelp kind="topics" />

      {error && (
        <p role="alert" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">
          {ERROR_TEXT[error] ?? "操作没有完成。"}
        </p>
      )}
      {saved && <p role="status" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">已保存。</p>}
      {deleted && <p role="status" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">已删除。</p>}

      <form action={saveTopicAction} className="mt-8 grid gap-4 border-y border-hairline py-5 sm:grid-cols-[1fr_2fr_80px_auto]">
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <label className="flex flex-col gap-1 font-sans text-xs text-ink-soft">
          名称
          <input
            name="name"
            required
            maxLength={40}
            defaultValue={editing?.name ?? ""}
            className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="flex flex-col gap-1 font-sans text-xs text-ink-soft">
          描述（可空，≤120 字）
          <input
            name="description"
            maxLength={120}
            defaultValue={editing?.description ?? ""}
            className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="flex flex-col gap-1 font-sans text-xs text-ink-soft">
          排序
          <input
            name="sortOrder"
            type="number"
            defaultValue={editing?.sortOrder ?? 0}
            className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
          />
        </label>
        <div className="flex items-end gap-3">
          <button type="submit" className="border border-ink px-4 py-2 font-sans text-xs text-ink hover:bg-ink hover:text-paper">
            {editing ? "保存修改" : "新建主题"}
          </button>
          {editing && (
            <Link href="/admin/topics" className="border-b border-ink font-sans text-xs text-ink">
              取消
            </Link>
          )}
        </div>
      </form>

      {list.length === 0 ? (
        <p className="mt-8 border-t border-ink py-6 font-sans text-xs text-ink-soft">
          还没有主题。种子数据会初始化 8 个主题（部署与运行时、数据与存证等）。
        </p>
      ) : (
        <ul className="mt-8 border-t border-ink">
          {list.map((item) => (
            <li key={item.id} className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-b border-hairline py-4">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/topics?id=${item.id}`} className="text-base hover:underline hover:decoration-1 hover:underline-offset-4">
                  {item.name}
                </Link>
                <p className="mt-1 font-mono text-[11px] text-ink-soft">{item.slug} · {item.count} 条实践 · 排序 {item.sortOrder}</p>
                {item.description && <p className="mt-1 font-sans text-xs text-ink-soft">{item.description}</p>}
              </div>
              <form action={deleteTopicAction} className="flex items-baseline gap-3 font-sans text-xs">
                <input type="hidden" name="id" value={item.id} />
                <label className="flex items-center gap-1 text-ink-soft">
                  <input
                    type="checkbox"
                    name="confirmDelete"
                    aria-label={`确认删除「${item.name}」`}
                  />
                  确认
                </label>
                <button type="submit" className="border-b border-ink text-ink">删除</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

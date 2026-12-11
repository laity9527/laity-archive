/**
 * 文件：src/app/admin/faqs/page.tsx
 * 描述：后台 FAQ 管理：新建/编辑（含排序）、启用/禁用、软删除
 * 作者：张磊
 * 创建日期：2026-11-19
 * 修改记录：
 * - 2026-11-19: 初始创建（V5 Phase 2 任务 4.2）。排序用 sort 表单项，软删除只翻 deletedAt
 * - 2026-11-20: a11y 二期 L3：启用/确认两个复选框补 aria-label（带上条目问题名，满足 Label in Name）
  * - 2026-12-02: V10 后台可用性——标题区新增可折叠「这是什么 · 怎么用？」说明面板；业务逻辑与路由未动。
 * - 2026-12-08: V21 视觉一致性——页头接入 AdminPageHeader，与其余后台页统一四段结构；增删改排序未动。
 * - 2026-12-08: 批次3——内联字段改用公共 AdminField（必填标记/aria-invalid）；校验与动作未动。
 * - 2026-12-08: V29 写操作权限显示——新建/编辑表单、启用与删除按 content:write 隐藏，列表可读。
 * - 2026-12-10: P1-2 行操作按钮化——「保存状态/删除」改 .admin-op 轻量按钮（删除加 --danger）；表单、权限判据与动作未动。
 * - 2026-12-10: P1-3 未保存反馈——行内启用开关与保存按钮换用客户端组件 FaqEnabledToggle（勾选即标记未保存并突出保存按钮）；表单、动作与取数未动。
 * - 2026-12-10: V43 收尾——该组件改名 EnabledToggle 并改用 label 道具（services 复用同一实现）；本页行为与样式未变。
 * - 2026-12-11: BG-01 列表默认排除软删除项——searchParams 加 showDeleted，传 listFaqs.includeDeleted；
 *               列表上方加「显示已删除项/只看在用」切换链接；表单、权限判据与 action 未动。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { AdminField } from "@/components/admin/AdminFormFields";
import { EnabledToggle } from "@/components/admin/EnabledToggle";
import { getFaq, listFaqs } from "@/lib/faq-admin";
import { deleteFaqAction, saveFaqAction, setFaqEnabledAction } from "@/lib/faq-actions";

import { AdminHelp } from "@/components/admin/AdminHelp";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";

export const metadata: Metadata = {
  title: "FAQ",
  robots: { index: false, follow: false },
};

export const instant = false;

const PAGE_SIZE = 20;

type Props = {
  searchParams: Promise<{
    id?: string | string[];
    error?: string | string[];
    saved?: string | string[];
    enabled?: string | string[];
    deleted?: string | string[];
    showDeleted?: string | string[];
  }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const ERROR_TEXT: Record<string, string> = {
  FAQ_001: "常见问题内容冲突，换一个。",
  FAQ_002: "问题必填且不超过 200 字，回答不超过 20000 字，排序必须是整数。",
  FAQ_003: "常见问题不存在，可能已被删除。",
  FAQ_004: "常见问题状态不能这样变更，或删除前未勾选确认。",
};

export default async function AdminFaqsPage({ searchParams }: Props) {
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();
  if (!session) redirect("/login?callbackUrl=%2Fadmin%2Ffaqs");
  const canWrite = session.permissions.includes("content:write");

  const id = pick(query.id);
  const showDeleted = pick(query.showDeleted) === "1";
  const [list, editing] = await Promise.all([
    listFaqs({ page: 1, pageSize: PAGE_SIZE, includeDeleted: showDeleted }),
    id ? getFaq(id) : Promise.resolve(null),
  ]);
  const error = pick(query.error);
  const saved = pick(query.saved);
  const enabled = pick(query.enabled);
  const deleted = pick(query.deleted);

  return (
    <>
      <AdminPageHeader
        domain="CONTENT · 内容" title="常见问题"
        description={`共 ${list.total} 条，可新建、排序、启用与删除。`}
        actions={<Link href="/admin" className="ui-action">← 概览</Link>}
      />

      <AdminHelp kind="faqs" />

      <p className="mt-6 font-sans text-xs text-ink-soft">
        {showDeleted ? "当前含已删除条目。" : "已隐藏软删除条目。"}
        <Link href={showDeleted ? "/admin/faqs" : "/admin/faqs?showDeleted=1"} className="ml-2 border-b border-ink text-ink">
          {showDeleted ? "只看在用" : "显示已删除项"}
        </Link>
      </p>

      {error && (
        <p role="alert" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">
          {ERROR_TEXT[error] ?? "操作没有完成。"}
        </p>
      )}
      {saved && <p role="status" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">已保存。</p>}
      {enabled && <p role="status" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">启用状态已更新。</p>}
      {deleted && <p role="status" className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">已删除（软删除）。</p>}

      <form action={saveFaqAction} className="mt-8 grid gap-4 border-y border-hairline py-5 sm:grid-cols-[2fr_70px_auto]" hidden={!canWrite}>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <AdminField label="问题" name="question" required maxLength={200} defaultValue={editing?.question ?? ""} />
        <AdminField label="排序" name="sort" type="number" defaultValue={editing?.sort ?? 0} />
        <div className="flex items-end gap-3">
          <button type="submit" className="border border-ink px-4 py-2 font-sans text-xs text-ink hover:bg-ink hover:text-paper">
            {editing ? "保存修改" : "新建常见问题"}
          </button>
          {editing && (
            <Link href="/admin/faqs" className="border-b border-ink font-sans text-xs text-ink">
              取消
            </Link>
          )}
        </div>
        <label className="col-span-full flex flex-col gap-1 font-sans text-xs text-ink-soft">
          回答（≤20000 字）
          <textarea
            name="answer"
            rows={4}
            maxLength={20000}
            defaultValue={editing?.answer ?? ""}
            className="border border-hairline bg-transparent px-3 py-2 text-sm text-ink"
          />
        </label>
      </form>

      {list.items.length === 0 ? (
        <p role="status" className="admin-empty font-sans text-sm text-ink-soft">
          还没有常见问题。新建后默认禁用，启用后才在前台 /faq 展示。
        </p>
      ) : (
        <ul className="mt-8 border-t border-ink">
          {list.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-b border-hairline py-4">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/faqs?id=${item.id}`} className="text-base hover:underline hover:decoration-1 hover:underline-offset-4">
                  {item.question}
                </Link>
                <p className="mt-1 font-mono text-[11px] text-ink-soft">
                  排序 {item.sort} · {item.enabled ? "已启用" : "已禁用"}
                  {item.deletedAt && <> · 已删除</>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-sans text-xs">
                <form action={setFaqEnabledAction} className="flex items-center gap-2" hidden={!canWrite}>
                  <input type="hidden" name="id" value={item.id} />
                  <EnabledToggle label={item.question} enabled={item.enabled} />
                </form>
                <form action={deleteFaqAction} className="flex items-center gap-2" hidden={!canWrite}>
                  <input type="hidden" name="id" value={item.id} />
                  <label className="flex items-center gap-1 text-ink-soft">
                    <input
                      type="checkbox"
                      name="confirmDelete"
                      aria-label={`确认删除「${item.question}」`}
                    />
                    确认
                  </label>
                  <button type="submit" className="admin-op admin-op--danger">删除</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

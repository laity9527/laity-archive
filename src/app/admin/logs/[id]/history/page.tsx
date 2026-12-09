/**
 * 文件：src/app/admin/logs/[id]/history/page.tsx
 * 描述：修订历史：列出全部发布版本（V5 Phase 1 起版本行永不删除），选中一版与当前草稿做行级 diff；
 *       展示版本号、哈希口径与 Git 锚定状态，待锚定版本可重试锚定
 * 作者：张磊
 * 创建日期：2026-11-17
 * 修改记录：
 * - 2026-11-17: 初始创建（V4 P3 §7.6）。发布时把旧版本追加进 TraceRevision；当前版本始终在 Trace 行上，
 *               本页只读，不写库、不发布。列表按创建时间倒序，默认选最新一条；缺 rev 参数不报错。
 *               单侧超过 2000 行由 text-diff 截断并显示提示，不在页面里做大数组计算。
 * - 2026-11-18: V5 Phase 1：版本行永不删除（取消 20 条上限，按版本号倒序）；列表展示 version/hashVersion/
 *               git 锚定状态；待锚定版本提供重试锚定按钮（retryGitAnchorAction，写审计）
 * - 2026-11-20: a11y 二期 L6：主分支文章标题 h1 降级为 h2（源码中第二个 h1），视觉 className 不变
 * - 2026-11-20: a11y 二期回归 F-2：正常分支页级标签 p 改 h1（补齐页面唯一 h1，className 不变、视觉零变化）
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-09: V35 页头字阶统一——页级标题与正文标题 text-3xl → font-sans text-xl text-ink，与 AdminPageHeader 同口径；数据与交互未动。
 * - 2026-12-08: 批次5 步骤①——重试锚定与「返回编辑」按 content:write 隐藏；版本列表/diff/快照只读入口保留。
*/
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdminSession } from "@/auth";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { getLogRevisions } from "@/lib/logs";
import { diffLines, type DiffResult } from "@/lib/text-diff";
import { retryGitAnchorAction } from "@/app/admin/log-actions";

export const metadata: Metadata = {
  title: "修订历史",
  robots: { index: false, follow: false },
};

export const instant = false;

type HistoryPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rev?: string | string[]; anchored?: string | string[] }>;
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatTime(value: Date) {
  return value.toISOString().slice(0, 16).replace("T", " ");
}

const VERDICT_LABELS: Record<string, string> = {
  PENDING: "待验证",
  VERIFIED: "已验证",
  OVERTURNED: "被推翻",
};

function DiffBlock({ title, result }: { title: string; result: DiffResult }) {
  const changed = result.lines.some((line) => line.kind !== "same");

  return (
    <section className="mt-10">
      <h2 className="font-sans text-sm text-ink-soft">{title}</h2>
      {result.truncated && (
        <p className="mt-2 font-sans text-xs text-ink-soft">
          超过 2000 行，只显示前 2000 行；完整内容请直接对照两版原文。
        </p>
      )}
      {!changed ? (
        <p className="mt-3 border-t border-hairline py-4 font-sans text-xs text-ink-soft">
          这一部分没有差异。
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto border-t border-hairline py-3 font-mono text-[13px] leading-relaxed">
          {result.lines.map((line, index) => (
            <div key={`${line.kind}-${index}`} className="flex gap-2 whitespace-pre-wrap break-words">
              <span aria-hidden className="w-3 shrink-0 text-ink-soft">
                {line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " "}
              </span>
              <span className={line.kind === "remove" ? "text-ink-soft line-through" : "text-ink"}>
                {line.text || " "}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default async function HistoryPage({ params, searchParams }: HistoryPageProps) {
  const { id } = await params;
  const query = await searchParams;
  await connection();
  const session = await requireAdminSession();

  if (!session) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/logs/${id}/history`)}`);
  }
  const canWrite = session.permissions.includes("content:write");

  const log = await getLogRevisions(id, session.userId);

  if (!log) {
    return (
      <>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-sans text-xl font-medium tracking-tight text-ink">修订历史</h1>
          <Link href="/admin/logs" className="border-b border-ink font-sans text-xs text-ink">
            ← 实践列表
          </Link>
        </div>
        <p className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">
          LOG_002 · 这条实践不存在，可能已被删除。
        </p>
      </>
    );
  }

  const revisions = log.revisions;
  const selected = revisions.find((item) => item.id === pick(query.rev)) ?? revisions[0] ?? null;

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="font-sans text-xs text-ink-soft">修订历史 · 共 {revisions.length} 版</h1>
          <h2 className="mt-2 font-sans text-xl font-medium tracking-tight text-ink">{log.title}</h2>
        </div>
        {pick(query.anchored) === "1" && (
          <span className="border border-ink px-3 py-1 font-sans text-[11px] text-ink">
            Git 锚定已完成
          </span>
        )}
        <span className="flex flex-wrap items-baseline gap-5 font-sans text-xs">
          <Link href={`/admin/logs/${log.id}/edit`} className="border-b border-ink text-ink" hidden={!canWrite}>
            返回编辑
          </Link>
          <Link href={`/admin/logs/${log.id}/snapshot`} className="border-b border-ink text-ink">
            上次发布快照
          </Link>
        </span>
      </div>

      {!selected ? (
        <p className="mt-8 border-t border-ink py-6 font-sans text-xs text-ink-soft">
          还没有历史版本。首次发布即产版本行，之后每次发布都会追加一版；版本行永不删除。
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside>
              <h2 className="font-sans text-xs text-ink-soft">版本列表</h2>
              <ol className="mt-3 border-t border-hairline">
                {revisions.map((revision) => {
                  const active = revision.id === selected.id;
                  return (
                    <li key={revision.id} className="border-b border-hairline">
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          href={`?rev=${revision.id}`}
                          aria-current={active ? "true" : undefined}
                          className={`block py-3 font-mono text-xs ${
                            active
                              ? "border-l-2 border-brown pl-3 text-ink"
                              : "border-l-2 border-transparent pl-3 text-ink-soft hover:border-ink hover:text-ink"
                          }`}
                        >
                          <span className="block">
                            v{revision.version} · {formatTime(revision.createdAt)} UTC
                          </span>
                          <span className="mt-1 block text-ink-soft">
                            {revision.contentHash.slice(0, 8)}… · hashVersion {revision.hashVersion}
                            {revision.gitSha ? (
                              <> · {revision.gitSha.slice(0, 7)}</>
                            ) : (
                              <> · 待锚定</>
                            )}
                          </span>
                        </Link>
                        {!revision.gitSha && (
                          <form action={retryGitAnchorAction} hidden={!canWrite}>
                            <input type="hidden" name="id" value={log.id} />
                            <input type="hidden" name="rev" value={revision.id} />
                            <SubmitButton
                              label="重试锚定"
                              pendingLabel="锚定中…"
                              className="border border-ink px-3 py-1 font-sans text-[11px] text-ink"
                            />
                          </form>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </aside>

            <div className="min-w-0">
              <div className="border border-ink px-4 py-3 font-sans text-xs leading-relaxed text-ink">
                <p>
                  选中版本 ·{" "}
                  <span className="font-mono">v{selected.version}</span> ·{" "}
                  <span className="font-mono">{formatTime(selected.publishedAt)} UTC</span> ·{" "}
                  <span className="font-mono">{selected.contentHash.slice(0, 8)}…</span> ·{" "}
                  hashVersion {selected.hashVersion} · 裁决快照{" "}
                  {VERDICT_LABELS[selected.verdictAtPublish] ?? selected.verdictAtPublish}
                  {selected.gitSha ? (
                    <> · {selected.gitSha.slice(0, 7)}</>
                  ) : (
                    <> · 待锚定</>
                  )}
                </p>
                <p className="mt-1 text-ink-soft">
                  标题：{selected.title}
                  {selected.title !== log.title ? ` → ${log.title}` : "（与当前一致）"}
                </p>
                {selected.tags.length > 0 && (
                  <p className="mt-1 font-mono text-ink-soft">{selected.tags.join(" · ")}</p>
                )}
                <p className="mt-2 text-ink-soft">
                  下方以「选中版本 → 当前草稿」方向比较：+ 为当前新增，- 为选中版本中被删除。
                </p>
              </div>

              <DiffBlock
                title="BEFORE"
                result={diffLines(selected.beforeContent, log.beforeContent)}
              />
              <DiffBlock
                title="AFTER"
                result={diffLines(selected.afterContent ?? "", log.afterContent ?? "")}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}

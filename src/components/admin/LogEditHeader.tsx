/**
 * 文件：src/components/admin/LogEditHeader.tsx
 * 描述：日志编辑页头部、公开预览入口与操作回执；只消费页面已算好的状态
 * 作者：张磊
 * 创建日期：2026-11-30
 * 修改记录：
 * - 2026-11-30: Phase 3 从编辑页提取头部、预览与回执展示，DOM 与行为保持不变
 * - 2026-12-01: 展示文案口径由「开发日志」改为「工程实践」（含后台与空态/筛选/元数据），路由与数据模型未动
  * - 2026-12-02: V9 术语统一——案例改称工程实践，问答与联系提升为一级菜单；路由与数据模型未动。
 * - 2026-12-09: V35 页头字阶统一——标题 text-3xl → font-sans text-xl text-ink，与 AdminPageHeader 同口径；结构与行为未动。
*/
import Link from "next/link";
import {
  createPreviewLinkAction,
  revokePreviewLinksAction,
} from "@/app/admin/preview-actions";
import { CopyButton } from "@/components/ui/CopyButton";
import { errorCodeChip } from "@/lib/error-text";
import type { getAdminLogById } from "@/lib/logs";
import type { PublishedSnapshot } from "@/lib/published-snapshot";
import { siteUrl } from "@/lib/site";

export type AdminLogForEdit = NonNullable<
  Awaited<ReturnType<typeof getAdminLogById>>
>;

type LogEditHeaderProps = {
  log: AdminLogForEdit;
  snapshot: PublishedSnapshot | null;
  snapshotDiffers: boolean;
  errorCode: string | undefined;
  errorText: string | null;
  saved: string | undefined;
  published: string | undefined;
  receiptHash: string | undefined;
  receiptAt: string | undefined;
  receiptHits: string | undefined;
  hasReceipt: boolean;
  unpublished: string | undefined;
  preview: string | undefined;
  previewExpires: string | undefined;
  previewRevoked: string | undefined;
  previewCount: number;
};

export function LogEditHeader({
  log,
  snapshot,
  snapshotDiffers,
  errorCode,
  errorText,
  saved,
  published,
  receiptHash,
  receiptAt,
  receiptHits,
  hasReceipt,
  unpublished,
  preview,
  previewExpires,
  previewRevoked,
  previewCount,
}: LogEditHeaderProps) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-sans text-xl font-medium tracking-tight text-ink">编辑实践</h1>
        <Link
          href="/admin"
          className="font-mono text-[11px] tracking-[0.2em] text-ink-soft hover:text-ink"
        >
          ← 概览
        </Link>
      </div>

      <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-[11px] text-ink-soft">
        <span className="text-ink">{log.isPublished ? "● 已发布" : "○ 草稿"}</span>
        {log.user && (
          <>
            <span>/u/{log.user.handle}/logs/{log.slug}</span>
            <Link
              href={`/admin/logs/${log.id}/preview`}
              className="border-b border-ink text-ink"
            >
              预览
            </Link>
            <Link
              href={`/admin/logs/${log.id}/history`}
              className="border-b border-ink text-ink"
            >
              修订历史
            </Link>
            {log.isPublished && (
              <Link
                href={`/u/${log.user.handle}/logs/${log.slug}`}
                className="border-b border-ink text-ink"
              >
                看前台
              </Link>
            )}
          </>
        )}
      </p>

      {snapshot && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 font-sans text-[11px] text-ink-soft">
          <span>
            上次发布{" "}
            <span className="font-mono">{snapshot.publishedAt.slice(0, 10)}</span>
          </span>
          <span className="text-ink">
            {snapshotDiffers ? "当前草稿与上次发布不同" : "与上次发布一致"}
          </span>
          <Link
            href={`/admin/logs/${log.id}/snapshot`}
            className="border-b border-ink text-ink"
          >
            查看上次发布版本
          </Link>
        </p>
      )}

      {previewRevoked && (
        <p
          role="alert"
          className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink"
        >
          已撤销该实践的全部预览链接，旧链接下一次请求即失效。
        </p>
      )}

      {preview && (
        <div className="mt-6 border border-ink px-4 py-3 font-sans text-xs text-ink">
          <p>预览链接（24 小时有效，仅持链接者可看）：</p>
          <p className="mt-2 break-all font-mono text-[11px]">
            {siteUrl()}/preview/{preview}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline gap-4 text-ink-soft">
            <span>
              有效期至{" "}
              <span className="font-mono">
                {previewExpires?.slice(0, 16).replace("T", " ") ?? "?"} UTC
              </span>
            </span>
            <CopyButton
              text={`/preview/${preview}`}
              label="复制预览链接"
              withOrigin
            />
          </p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-baseline gap-4 border-t border-hairline pt-4 font-sans text-[11px]">
        <form action={createPreviewLinkAction}>
          <input type="hidden" name="id" value={log.id} />
          <button type="submit" className="border-b border-ink text-ink">
            生成 24 小时预览链接
          </button>
        </form>
        {previewCount > 0 && (
          <form action={revokePreviewLinksAction}>
            <input type="hidden" name="id" value={log.id} />
            <button type="submit" className="border-b border-ink text-ink">
              撤销全部（{previewCount}）
            </button>
          </form>
        )}
        <span className="text-ink-soft">不索引；过期或撤销后自动 404</span>
      </div>

      {errorText && (
        <p
          id="form-error"
          role="alert" className="mt-6 border border-ink px-4 py-3 font-mono text-xs text-ink"
        >
          {errorCodeChip(errorCode ?? "")} · {errorText}
        </p>
      )}

      {saved && (
        <p role="alert" className="mt-6 border border-ink px-4 py-3 font-mono text-xs text-ink">
          已保存{log.isPublished ? "" : "，当前为草稿"}
        </p>
      )}

      {published &&
        (hasReceipt ? (
          <div
            role="status"
            className="mt-6 border border-ink px-4 py-3 font-sans text-xs leading-relaxed text-ink"
          >
            <p className="font-mono text-[10px] tracking-[0.18em] text-ink-soft">
              PUBLISH RECEIPT
            </p>
            <ol className="mt-2 space-y-1">
              <li>
                扫描 · {Number(receiptHits ?? 0)} 处命中
                {Number(receiptHits ?? 0) > 0 ? "，已确认发布" : ""}
              </li>
              <li>
                摘要 · <span className="font-mono">{receiptHash}…</span> 已写入
              </li>
              <li>
                发布时间 ·{" "}
                <span className="font-mono">
                  {receiptAt?.replace("T", " ").slice(0, 19)} UTC
                </span>
              </li>
            </ol>
          </div>
        ) : (
          <p role="alert" className="mt-6 border border-ink px-4 py-3 font-mono text-xs text-ink">
            已发布，前台可见
          </p>
        ))}

      {unpublished && (
        <p role="alert" className="mt-6 border border-ink px-4 py-3 font-mono text-xs text-ink">
          已下架，前台不再可见，历史摘要与发布时间保留
        </p>
      )}

      {log.contentHash && log.publishedAt && (
        <div className="mt-6 border-t border-hairline pt-4 font-mono text-[11px] leading-relaxed text-ink-soft">
          <p>
            <span className="font-sans">{`上次发布 · `}</span>
            <span>{log.publishedAt.toISOString().slice(0, 16).replace("T", " ")} UTC</span>
          </p>
          <p className="break-all">
            <span className="font-sans">{`内容摘要 · `}</span>
            <span>{log.contentHash}</span>
          </p>
          {!log.isPublished && (
            <p className="mt-2">
              这份哈希对应的是上一次发布的正文；重新发布会按当前正文重算。
            </p>
          )}
        </div>
      )}
    </>
  );
}

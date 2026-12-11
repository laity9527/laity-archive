/**
 * 文件：src/components/admin/PublishBatchBar.tsx
 * 描述：发布中心批量动作条（批次2）——可读标签勾选框 + 逐条确认弹窗 + role=status 回执。
 *       确认弹窗用原生 <dialog> showModal：自带焦点捕获与 Esc 关闭、close 后焦点归还触发按钮；
 *       逐条确认（展示标题 + 前 8 字摘要）全部通过后一次性提交批次，服务端逐条复用写路径。
 *       VIEWER 由页面控制不渲染本组件（服务端隐藏写控件，动作层仍有二次鉴权）。
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 批次2 写入闭环创建——勾选/逐条确认/部分成功回执，沿用 ZoomableArticle 的 dialog 焦点惯例。
 * - 2026-12-10: 窗口配平行（使软著材料后窗口切口落在完整源码行）。
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  publishItemsAction,
  unpublishItemsAction,
  type BatchResult,
  type ConfirmItem,
} from "@/app/admin/publish-actions";

export type PublishBatchItem = ConfirmItem & {
  /** 编辑入口，回执里给失败项一个可点的修正链接 */
  editHref?: string;
};

type PublishBatchBarProps = {
  mode: "publish" | "unpublish";
  items: PublishBatchItem[];
};

export function PublishBatchBar({ mode, items }: PublishBatchBarProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [queue, setQueue] = useState<PublishBatchItem[]>([]);
  const [confirmIndex, setConfirmIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<BatchResult | null>(null);

  const actionLabel = mode === "publish" ? "上架所选" : "下架所选";
  const verb = mode === "publish" ? "上架" : "下架";

  // 勾选状态只在组件生命周期内；筛选切换是整页导航（?kind），组件随页面重建自动清空。
  // openConfirm 时用 items.find 定位，旧 key 匹配不到会被过滤，不会误提交已消失的条目。

  // showModal 自带焦点捕获；close 后浏览器把焦点还回打开它的按钮
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (queue.length > 0 && !dialog.open) dialog.showModal();
    if (queue.length === 0 && dialog.open) dialog.close();
  }, [queue.length]);

  function toggle(key: string) {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  function openConfirm() {
    if (selected.length === 0 || busy) return;
    const picked = selected
      .map((key) => items.find((item) => item.key === key))
      .filter((item): item is PublishBatchItem => Boolean(item));
    setReceipt(null);
    setConfirmIndex(0);
    setQueue(picked);
  }

  function cancelConfirm() {
    setQueue([]);
    setConfirmIndex(0);
  }

  async function submitConfirmed() {
    setBusy(true);
    const formData = new FormData();
    for (const item of queue) {
      formData.append("key", item.key);
      formData.append("item", JSON.stringify({ key: item.key, title: item.title, excerpt: item.excerpt }));
    }

    try {
      const result = mode === "publish"
        ? await publishItemsAction(formData)
        : await unpublishItemsAction(formData);
      setReceipt(result);
      setQueue([]);
      setConfirmIndex(0);
      setSelected([]);
      router.refresh();
    } catch {
      // 网络/边界异常：用 role=status 告知用户，不显示半成品数据
      setReceipt({
        ok: false,
        action: mode,
        total: queue.length,
        succeeded: 0,
        failed: queue.length,
        items: queue.map((item) => ({ key: item.key, title: item.title, ok: false, reason: "提交失败，请重试" })),
      });
      setQueue([]);
      setConfirmIndex(0);
    } finally {
      setBusy(false);
    }
  }

  function confirmOne() {
    // 还有下一条：推进索引，继续逐条确认
    if (confirmIndex + 1 < queue.length) {
      setConfirmIndex(confirmIndex + 1);
      return;
    }
    // 最后一条已确认：提交整批（服务端仍逐条处理，部分成功不回滚）
    void submitConfirmed();
  }

  const current = queue[confirmIndex];
  const failedItems = receipt?.items.filter((item) => !item.ok) ?? [];
  const editByKey = new Map(items.map((item) => [item.key, item.editHref]));

  return (
    <div className="ui-panel mt-5" aria-label={`${verb}操作`}>
      <div className="ui-panel-head">
        <span className="ui-panel-title">批量{verb}</span>
        <span aria-live="polite" className="font-sans text-xs text-ink-soft">
          已选 {selected.length} 项
        </span>
      </div>
      <div className="ui-panel-body">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            onClick={openConfirm}
            disabled={selected.length === 0 || busy}
          >
            {actionLabel}
          </button>
          <span className="font-sans text-xs text-ink-soft">
            勾选后逐条确认；{mode === "publish" ? "闸门未通过的条目保留待发布" : "下架后回到待发布"}。
          </span>
        </div>

        <ul className="mt-4">
          {items.map((item) => (
            <li key={item.key} className="ui-row">
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={selected.includes(item.key)}
                  onChange={() => toggle(item.key)}
                  aria-label={`${verb}：${item.title}`}
                  disabled={busy}
                />
                <span className="min-w-0">
                  <span className="block font-serif text-base text-ink">{item.title}</span>
                  <span className="mt-1 block font-sans text-xs text-ink-soft">
                    摘要：{item.excerpt || "（无）"}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        {receipt && (
          <div className="ui-alert mt-4" role="status">
            <p className="font-sans text-xs">
              {receipt.action === "publish" ? "上架" : "下架"}完成：成功 {receipt.succeeded} 条
              {receipt.failed > 0 ? `，失败 ${receipt.failed} 条` : "。"}
            </p>
            {failedItems.length > 0 && (
              <ul className="mt-2 font-sans text-xs text-ink-soft">
                {failedItems.map((item) => (
                  <li key={item.key} className="py-1">
                    {item.title}：{item.reason ?? "失败"}
                    {editByKey.get(item.key) && (
                      <>
                        {" · "}
                        <a href={editByKey.get(item.key)} className="underline">去修正</a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <dialog
        ref={dialogRef}
        className="ui-dialog p-6"
        aria-label={`逐条确认${verb}`}
        onCancel={(event) => {
          event.preventDefault();
          cancelConfirm();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) cancelConfirm();
        }}
      >
        {current && (
          <div>
            <p className="font-sans text-xs text-ink-soft">
              逐条确认 {confirmIndex + 1} / {queue.length}
            </p>
            <h3 className="mt-3 font-serif text-xl text-ink">{current.title}</h3>
            <p className="mt-2 font-sans text-sm text-ink-soft">摘要：{current.excerpt || "（无）"}</p>
            <p className="mt-4 font-sans text-xs text-ink-soft">
              确认后{verb}这一条；取消则本批全部不执行。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className="ui-btn ui-btn--primary" onClick={confirmOne} disabled={busy}>
                {confirmIndex + 1 < queue.length ? "确认并看下一条" : `确认${verb}`}
              </button>
              <button type="button" className="ui-btn ui-btn--quiet" onClick={cancelConfirm} disabled={busy}>
                取消
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

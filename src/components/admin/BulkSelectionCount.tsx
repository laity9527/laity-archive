/**
 * 文件：src/components/admin/BulkSelectionCount.tsx
 * 描述：批量操作条的选中计数——勾选表格复选框后实时显示「已选 N 项」，提交前给明确回执
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 初始创建（V41 / D01）。只做计数显示，不改批量下架语义、权限与表单提交口径。
 */
"use client";

import { useEffect, useState } from "react";

type BulkSelectionCountProps = {
  /** 关联的批量表单 id；复选框通过 form 属性指向它，DOM 上未必位于 form 内 */
  formId: string;
};

export function BulkSelectionCount({ formId }: BulkSelectionCountProps) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    // 复选框用 form="bulk-form" 关联，实际位于表格里，不能用 form.elements 取
    const selected = () =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          `input[form="${formId}"][name="id"][type="checkbox"]`,
        ),
      ).filter((box) => box.checked).length;

    const sync = () => setCount(selected());
    sync();
    // 翻页 / 刷新后复选框整体换批，change 监听覆盖不到，用 focus 事件补一次校准
    document.addEventListener("change", sync);
    document.addEventListener("focusin", sync);
    return () => {
      document.removeEventListener("change", sync);
      document.removeEventListener("focusin", sync);
    };
  }, [formId]);

  return (
    <span
      aria-live="polite"
      className="font-sans text-xs text-ink"
      data-testid="bulk-selected-count"
    >
      已选 {count} 项
    </span>
  );
}

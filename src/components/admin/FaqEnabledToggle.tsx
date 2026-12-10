/**
 * 文件：src/components/admin/FaqEnabledToggle.tsx
 * 描述：FAQ 行的「启用 + 保存状态」控件：勾选变化即标记未保存并突出保存按钮，保存前离开页面给确认
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 初始创建（V43 P1-3）。原实现里勾选与「保存状态」是两个无状态控件，
 *               取消勾选后行内仍显示「已启用」、也没有未保存提示，用户容易误以为开关已生效。
 */
"use client";

import { useEffect, useState } from "react";

type FaqEnabledToggleProps = {
  question: string;
  enabled: boolean;
};

export function FaqEnabledToggle({ question, enabled }: FaqEnabledToggleProps) {
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) return;

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  return (
    <>
      <label className="flex items-center gap-1 text-ink-soft">
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={enabled}
          aria-label={`启用「${question}」`}
          onChange={() => setDirty(true)}
        />
        启用
      </label>
      <button
        type="submit"
        className={dirty ? "admin-op admin-op--dirty" : "admin-op"}
        onClick={() => setDirty(false)}
      >
        保存状态
      </button>
      {dirty && (
        <span role="status" className="admin-op-note">
          有未保存更改
        </span>
      )}
    </>
  );
}

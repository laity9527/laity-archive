/**
 * 文件：src/components/admin/EnabledToggle.tsx
 * 描述：后台列表行的「启用 + 保存状态」控件：勾选变化即标记未保存并突出保存按钮，保存前离开页面给确认
 * 作者：张磊
 * 创建日期：2026-12-10
 * 修改记录：
 * - 2026-12-10: 初始创建（V43 P1-3），当时名为 FaqEnabledToggle，只服务 FAQ 行。
 * - 2026-12-10: V43 收尾——核实 services 的启用开关与 FAQ 写入语义一致（同一守卫、同 enabled==="on"
 *               语义、同 ?error / ?enabled 回传、同审计写入）后改为通用组件并改名；
 *               question 道具改 label，行为与样式一字未动。
 */
"use client";

import { useEffect, useState } from "react";

type EnabledToggleProps = {
  label: string;
  enabled: boolean;
};

export function EnabledToggle({ label, enabled }: EnabledToggleProps) {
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
          aria-label={`启用「${label}」`}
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

/**
 * 文件：src/components/admin/FieldErrorFocus.tsx
 * 描述：后台表单提交失败后的字段定位——URL 带 ?error=&field= 时滚动并聚焦出错字段；
 *       不渲染任何 DOM，只做定位。字段 id 由各表单页的 name/id 提供；
 *       settings 页字段 id 带 cfg- 前缀或为 display-name，由页面传入 resolveId 映射。
 * 作者：张磊
 * 创建日期：2026-12-09
 * 修改记录：
 * - 2026-12-09: 初始创建（T07 解冻）。读取方式沿用 Toast 的已验证先例：useSearchParams 在
 *               当前 PPR 环境下会让组件不水合（Toast 2026-11-16 自测留痕），
 *               改用 useSyncExternalStore 订阅 location.search，语义同读 error/field。
 */
"use client";

import { useEffect, useSyncExternalStore } from "react";

function subscribeToLocation(onChange: () => void) {
  window.addEventListener("popstate", onChange);

  return () => window.removeEventListener("popstate", onChange);
}

function getLocationSearch() {
  return window.location.search;
}

function getServerSearch() {
  return "";
}

export function FieldErrorFocus({
  resolveId,
}: {
  /** 把动作层回传的裸 field 名映射到页面真实元素 id（settings 页用）；缺省即同名 */
  resolveId?: (field: string) => string;
}) {
  const search = useSyncExternalStore(
    subscribeToLocation,
    getLocationSearch,
    getServerSearch,
  );
  const field = new URLSearchParams(search).get("field");

  useEffect(() => {
    if (!field) return;

    const id = resolveId ? resolveId(field) : field;
    const target = document.getElementById(id);

    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  }, [field, resolveId]);

  return null;
}

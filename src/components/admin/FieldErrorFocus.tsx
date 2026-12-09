/**
 * 文件：src/components/admin/FieldErrorFocus.tsx
 * 描述：后台表单提交失败后的字段定位——URL 带 ?error=&field= 时滚动并聚焦出错字段；
 *       不渲染任何 DOM，只做定位。字段 id 由各表单页的 name/id 提供；
 *       settings 页字段 id 带 cfg- 前缀或为 display-name，由页面传可序列化的
 *       idPrefix / fieldIdMap 数据 prop（函数 prop 不能跨 RSC 边界，2026-12-09 补测踩过）。
 * 作者：张磊
 * 创建日期：2026-12-09
 * 修改记录：
 * - 2026-12-09: 初始创建（T07 解冻）。读取方式沿用 Toast 的已验证先例：useSearchParams 在
 *               当前 PPR 环境下会让组件不水合（Toast 2026-11-16 自测留痕），
 *               改用 useSyncExternalStore 订阅 location.search，语义同读 error/field。
 * - 2026-12-09: 补测修复——resolveId 函数 prop 在 settings 页触发 RSC 序列化错误
 *               （函数不能传给客户端组件，整页渲染崩溃）；改为可序列化的
 *               idPrefix + fieldIdMap，settings 页传 { name: "display-name" } 与 "cfg-" 前缀。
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
  idPrefix,
  fieldIdMap,
}: {
  /** 元素 id 前缀（settings 页站点配置字段为 cfg-）；缺省即裸字段名 */
  idPrefix?: string;
  /** 裸字段名 → 元素 id 的显式映射（settings 页 name → display-name） */
  fieldIdMap?: Record<string, string>;
}) {
  const search = useSyncExternalStore(
    subscribeToLocation,
    getLocationSearch,
    getServerSearch,
  );
  const field = new URLSearchParams(search).get("field");

  useEffect(() => {
    if (!field) return;

    const id = fieldIdMap?.[field] ?? (idPrefix ? `${idPrefix}${field}` : field);
    const target = document.getElementById(id);

    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  }, [field, idPrefix, fieldIdMap]);

  return null;
}

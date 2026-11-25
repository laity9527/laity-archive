/**
 * 文件：src/components/site/FallbackPage.tsx
 * 描述：错误与 404 入口共用的品牌兜底页，提供可选重试、导航出口、挂载聚焦与错误播报
 * 作者：张磊
 * 创建日期：2026-11-25
 * 修改记录：
 * - 2026-11-25: 新建共享兜底 UI 与几何品牌常量，统一 error/global-error/not-found 三个入口
 * - 2026-11-25: 首页出口固定为原生锚点，确保 global-error 替换根布局后仍可独立跳转
 * - 2026-11-25: 操作区补细线令牌分隔，统一兜底页的纸白/暖墨/辅助灰/细线/强调棕落点
 * - 2026-11-25: 首页出口改为可选，not-found 可保持日志/作品两个内容入口与原文案一致
 */
"use client";

import { useEffect, useRef } from "react";

export const FALLBACK_BRAND = {
  maxWidth: 720,
  headingSize: 32,
} as const;

type FallbackLink = {
  href: string;
  label: string;
};

type FallbackPageProps = {
  eyebrow: string;
  heading: string;
  description: string;
  retry?: () => void;
  links?: FallbackLink[];
  showHome?: boolean;
  focusOnMount?: boolean;
  announce?: boolean;
};

export function FallbackPage({
  eyebrow,
  heading,
  description,
  retry,
  links,
  showHome = true,
  focusOnMount = false,
  announce = false,
}: FallbackPageProps) {
  const mainRef = useRef<HTMLElement>(null);
  const focusOnMountRef = useRef(focusOnMount);

  useEffect(() => {
    if (focusOnMountRef.current) mainRef.current?.focus();
  }, []);

  return (
    <main
      ref={mainRef}
      id="main"
      tabIndex={-1}
      className="mx-auto px-6 py-24 font-sans"
      style={{ maxWidth: FALLBACK_BRAND.maxWidth }}
    >
      <p className="text-xs text-brown">{eyebrow}</p>
      <h1
        className="mt-6 font-medium leading-tight text-ink"
        style={{ fontSize: FALLBACK_BRAND.headingSize }}
      >
        {heading}
      </h1>
      <p className="mt-4 text-lg text-ink-soft">{description}</p>
      {announce ? (
        <p role="alert" className="sr-only">
          {heading}。{description}
        </p>
      ) : null}
      <div className="mt-10 flex flex-wrap items-baseline gap-x-8 gap-y-4 border-t border-hairline pt-8">
        {retry ? (
          <button
            type="button"
            onClick={retry}
            className="border border-ink bg-paper px-4 py-2 font-sans text-sm text-ink hover:bg-ink hover:text-paper"
          >
            重试
          </button>
        ) : null}
        {/* global-error 会替换根布局，原生锚点不能依赖 next/link 的路由上下文 */}
        {showHome ? (
          <>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="border-b border-ink pb-1 font-sans text-sm text-ink hover:underline hover:decoration-brown hover:decoration-1 hover:underline-offset-4"
            >
              返回首页 →
            </a>
          </>
        ) : null}
        {links?.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="border-b border-ink pb-1 font-sans text-sm text-ink hover:underline hover:decoration-brown hover:decoration-1 hover:underline-offset-4"
          >
            {link.label}
          </a>
        ))}
      </div>
    </main>
  );
}
